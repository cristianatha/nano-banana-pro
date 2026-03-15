import "dotenv/config";
import express from "express";
import cors from "cors";
import { GoogleGenAI } from "@google/genai";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
const GENERATIONS_DIR = path.join(__dirname, "..", "generations");

if (!fs.existsSync(GENERATIONS_DIR)) {
  fs.mkdirSync(GENERATIONS_DIR, { recursive: true });
}

app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.static(path.join(__dirname, "..", "public")));
app.use("/generations", express.static(GENERATIONS_DIR));

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.warn("Warning: GEMINI_API_KEY not set. Set it in .env to generate images.");
}

const MODELS = {
  "nano-banana-pro": "gemini-3-pro-image-preview",
  "nano-banana-2": "gemini-3.1-flash-image-preview",
};

app.post("/api/generate", async (req, res) => {
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY not configured. Add it to .env" });
  }

  const {
    prompt,
    referenceImages = [],
    model = "nano-banana-pro",
    imageSize = "1K",
    aspectRatio = "1:1",
    personGeneration = "ALLOW_ADULT",
    useGoogleSearch = false,
  } = req.body;

  if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
    return res.status(400).json({ error: "Prompt is required" });
  }

  const modelId = MODELS[model] || MODELS["nano-banana-pro"];

  const parts = [];
  parts.push({ text: prompt.trim() });

  for (const ref of referenceImages) {
    if (ref.data && ref.mimeType) {
      parts.push({
        inlineData: {
          mimeType: ref.mimeType,
          data: ref.data.replace(/^data:image\/\w+;base64,/, ""),
        },
      });
    }
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const config = {
      responseModalities: ["TEXT", "IMAGE"],
      imageConfig: {
        aspectRatio: aspectRatio,
        imageSize: imageSize,
        ...(personGeneration && { personGeneration }),
      },
      ...(useGoogleSearch && { tools: [{ googleSearch: {} }] }),
    };

    const response = await ai.models.generateContent({
      model: modelId,
      contents: parts,
      config,
    });

    const candidate = response.candidates?.[0];
    if (!candidate?.content?.parts) {
      return res.status(500).json({
        error: "No image in response",
        raw: response?.promptFeedback || response,
      });
    }

    let savedPath = null;
    for (const part of candidate.content.parts) {
      if (part.inlineData) {
        const ext = part.inlineData.mimeType?.includes("png") ? "png" : "jpg";
        const filename = `gen_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const filePath = path.join(GENERATIONS_DIR, filename);
        const buffer = Buffer.from(part.inlineData.data, "base64");
        fs.writeFileSync(filePath, buffer);
        savedPath = `/generations/${filename}`;
        break;
      }
    }

    if (!savedPath) {
      return res.status(500).json({
        error: "No image in model response",
        parts: candidate.content.parts.map((p) => (p.text ? "text" : Object.keys(p)[0])),
      });
    }

    res.json({ imageUrl: savedPath, success: true });
  } catch (err) {
    console.error("Generate error:", err);
    res.status(500).json({
      error: err.message || "Image generation failed",
      details: err.toString(),
    });
  }
});

app.get("/api/generations", (req, res) => {
  try {
    const files = fs.readdirSync(GENERATIONS_DIR);
    const images = files
      .filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
      .map((f) => {
        const stat = fs.statSync(path.join(GENERATIONS_DIR, f));
        return {
          id: f,
          url: `/generations/${f}`,
          createdAt: stat.mtime.getTime(),
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);
    res.json(images);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/health", (req, res) => res.status(200).json({ ok: true }));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Nano Banana Pro running at http://localhost:${PORT}`);
});
