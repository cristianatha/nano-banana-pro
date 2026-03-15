const promptEl = document.getElementById("prompt");
const refListEl = document.getElementById("refList");
const addRefBtn = document.getElementById("addRefBtn");
const refInput = document.getElementById("refInput");
const modelEl = document.getElementById("model");
const imageSizeEl = document.getElementById("imageSize");
const aspectRatioEl = document.getElementById("aspectRatio");
const personGenerationEl = document.getElementById("personGeneration");
const useGoogleSearchEl = document.getElementById("useGoogleSearch");
const styleEl = document.getElementById("style");
const generateBtn = document.getElementById("generateBtn");
const resultArea = document.getElementById("resultArea");
const resultImage = document.getElementById("resultImage");
const downloadResult = document.getElementById("downloadResult");
const useAsRefBtn = document.getElementById("useAsRefBtn");
const galleryEl = document.getElementById("gallery");
const galleryEmpty = document.getElementById("galleryEmpty");

let referenceImages = [];

addRefBtn.addEventListener("click", () => refInput.click());

refInput.addEventListener("change", (e) => {
  const files = Array.from(e.target.files || []);
  for (const file of files) {
    if (!file.type.startsWith("image/")) continue;
    const reader = new FileReader();
    reader.onload = () => {
      referenceImages.push({ data: reader.result, mimeType: file.type });
      renderRefList();
    };
    reader.readAsDataURL(file);
  }
  refInput.value = "";
});

function renderRefList() {
  refListEl.innerHTML = "";
  referenceImages.forEach((ref, i) => {
    const wrap = document.createElement("div");
    wrap.className = "ref-item";
    const img = document.createElement("img");
    img.src = ref.data;
    img.alt = "Reference";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "remove-ref";
    btn.textContent = "×";
    btn.setAttribute("aria-label", "Remove reference");
    btn.addEventListener("click", () => {
      referenceImages.splice(i, 1);
      renderRefList();
    });
    wrap.appendChild(img);
    wrap.appendChild(btn);
    refListEl.appendChild(wrap);
  });
}

function addReferenceFromUrl(url) {
  fetch(url)
    .then((r) => r.blob())
    .then((blob) => {
      const reader = new FileReader();
      reader.onload = () => {
        referenceImages.push({
          data: reader.result,
          mimeType: blob.type || "image/png",
        });
        renderRefList();
      };
      reader.readAsDataURL(blob);
    })
    .catch(() => showError("Could not load image as reference"));
}

useAsRefBtn.addEventListener("click", () => {
  const src = resultImage.src;
  if (!src) return;
  addReferenceFromUrl(src);
});

function loadGallery() {
  fetch("/api/generations")
    .then((r) => r.json())
    .then((list) => {
      galleryEl.innerHTML = "";
      if (!list.length) {
        galleryEmpty.classList.add("visible");
        return;
      }
      galleryEmpty.classList.remove("visible");
      list.forEach((item) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "gallery-item";
        card.setAttribute("aria-label", "Use as reference");
        const img = document.createElement("img");
        img.src = item.url;
        img.alt = "Previous generation";
        card.appendChild(img);
        card.addEventListener("click", () => addReferenceFromUrl(item.url));
        galleryEl.appendChild(card);
      });
    })
    .catch(() => {
      galleryEmpty.textContent = "Could not load gallery.";
      galleryEmpty.classList.add("visible");
    });
}

loadGallery();

function showError(msg) {
  const existing = document.querySelector(".error-toast");
  if (existing) existing.remove();
  const el = document.createElement("div");
  el.className = "error-toast";
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

generateBtn.addEventListener("click", async () => {
  let prompt = promptEl.value.trim();
  if (!prompt) {
    showError("Enter a prompt.");
    return;
  }
  const stylePrefix = styleEl.value.trim();
  if (stylePrefix) prompt = `${stylePrefix}. ${prompt}`;

  generateBtn.classList.add("loading");
  generateBtn.disabled = true;
  resultArea.hidden = true;

  const payload = {
    prompt,
    referenceImages: referenceImages.map((r) => ({
      data: r.data,
      mimeType: r.mimeType,
    })),
    model: modelEl.value,
    imageSize: imageSizeEl.value,
    aspectRatio: aspectRatioEl.value,
    personGeneration: personGenerationEl.value,
    useGoogleSearch: useGoogleSearchEl.checked,
  };

  try {
    const res = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      showError(data.error || `Error ${res.status}`);
      return;
    }

    if (data.imageUrl) {
      resultImage.src = data.imageUrl;
      downloadResult.href = data.imageUrl;
      downloadResult.download = `nano-banana-${Date.now()}.png`;
      resultArea.hidden = false;
      loadGallery();
    } else {
      showError(data.error || "No image returned");
    }
  } catch (err) {
    showError(err.message || "Request failed");
  } finally {
    generateBtn.classList.remove("loading");
    generateBtn.disabled = false;
  }
});
