# Nano Banana Pro — Private Image Generator

Run a **local** image generator using Google’s Nano Banana (Gemini) API. All generation runs from your machine; images are stored in a `generations/` folder on disk.

## Features

- **Models**: Nano Banana Pro (default) and Nano Banana 2
- **Resolution**: 1K, 2K, 4K
- **Aspect ratios**: 1:1, 5:4, 4:5, 3:4, 4:3, 2:3, 3:2, 9:16, 16:9, 21:9
- **Reference images**: Upload several images and combine them with your text prompt (style, composition, editing)
- **Previous generations**: Gallery of past images; click any to use as a reference
- **Settings**: Person generation (allow adult / all / none), optional Google Search grounding for real-time info
- **Visual style**: Higgsfield-style presets (General, Old Anime, Manga, Clay, Cartoon, Voxel, Photorealistic, etc.)

## Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **API key**

   Create a `.env` file in the project root (or copy from `.env.example`):

   ```env
   GEMINI_API_KEY=your_key_here
   ```

   Get a key from [Google AI Studio](https://aistudio.google.com/).  
   **Important:** If you ever shared your key publicly, create a new one in AI Studio and replace it in `.env`.

3. **Run**

   ```bash
   npm start
   ```

   Open [http://localhost:3000](http://localhost:3000).

## Deploy

Set `GEMINI_API_KEY` in your deployment environment (never commit it).

### Render (one-click)

1. Push this repo to GitHub/GitLab.
2. Go to [Render Dashboard](https://dashboard.render.com/) → **New** → **Blueprint**.
3. Connect the repo; Render will use `render.yaml`.
4. In the service **Environment** tab, add `GEMINI_API_KEY` with your key.
5. Deploy. Your app will be at `https://<service-name>.onrender.com`.

**Note:** On Render’s free tier the filesystem is ephemeral — the `generations/` gallery resets on restart. For persistent images, use a paid disk or another option below.

### Railway

1. Push the repo and open [Railway](https://railway.app/).
2. **New Project** → **Deploy from GitHub** and select the repo.
3. Add variable: `GEMINI_API_KEY` = your key.
4. Optional: add a **Volume** and mount it at `generations` for persistent image storage (adjust server to use `process.env.GENERATIONS_PATH` or the mounted path).
5. Deploy; Railway assigns a public URL.

### Docker (VPS, Fly.io, etc.)

```bash
docker build -t nano-banana-pro .
docker run -p 3000:3000 -e GEMINI_API_KEY=your_key nano-banana-pro
```

For persistent generations, mount a volume:

```bash
docker run -p 3000:3000 -e GEMINI_API_KEY=your_key -v $(pwd)/generations:/app/generations nano-banana-pro
```

## Project layout

- `server/index.js` — Express server; proxies requests to Gemini and saves images to `generations/`
- `public/` — Static UI (HTML, CSS, JS)
- `generations/` — Generated images (created on first run, ignored by git)

## API (for your own scripts)

- **POST /api/generate**  
  Body (JSON):  
  `prompt`, `referenceImages` (array of `{ data: base64, mimeType }`), `model` (`nano-banana-pro` | `nano-banana-2`), `imageSize` (`1K` | `2K` | `4K`), `aspectRatio`, `personGeneration`, `useGoogleSearch` (boolean).  
  Returns: `{ imageUrl, success }` or `{ error }`.

- **GET /api/generations**  
  Returns list of `{ id, url, createdAt }` for saved images.
