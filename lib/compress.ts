import imageCompression from "browser-image-compression";

export const MAX_FILE_SIZE = 10 * 1024 * 1024;
export const MAX_BATCH_SIZE = 30;

export const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
];

export function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Failed to load image"));
    };
    img.src = url;
  });
}

async function resizeWithCanvas(
  file: File,
  maxWidth?: number,
  maxHeight?: number
): Promise<File> {
  const img = await loadImage(file);
  const { width, height } = img;
  const mw = maxWidth ?? width;
  const mh = maxHeight ?? height;
  const ratio = Math.min(mw / width, mh / height, 1);
  const newW = Math.round(width * ratio);
  const newH = Math.round(height * ratio);

  if (newW === width && newH === height) return file;

  const canvas = document.createElement("canvas");
  canvas.width = newW;
  canvas.height = newH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");

  ctx.drawImage(img, 0, 0, newW, newH);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Resize failed"))),
      file.type || "image/jpeg",
      0.92
    );
  });

  return new File([blob], file.name, { type: file.type || "image/jpeg" });
}

export async function compressImage(
  file: File,
  options: {
    quality: number;
    maxWidth?: number;
    maxHeight?: number;
    convertToWebp: boolean;
  }
): Promise<File> {
  const { quality, maxWidth, maxHeight, convertToWebp } = options;

  let input = file;
  if (maxWidth || maxHeight) {
    input = await resizeWithCanvas(file, maxWidth, maxHeight);
  }

  return imageCompression(input, {
    initialQuality: Math.max(0.01, quality / 100),
    useWebWorker: true,
    fileType: convertToWebp ? "image/webp" : undefined,
  });
}

export function validateImage(file: File): string | null {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    return "Unsupported type — use JPG, PNG, WEBP, or GIF";
  }
  if (file.size > MAX_FILE_SIZE) {
    return "Max file size is 10 MB";
  }
  return null;
}