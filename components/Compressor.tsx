"use client";

import {
  IconAdjustments,
  IconDownload,
  IconLoader2,
  IconPhoto,
  IconRefresh,
  IconShieldLock,
  IconUpload,
} from "@tabler/icons-react";
import imageCompression from "browser-image-compression";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  formatBytes,
  getOutputExtension,
  getReductionPercent,
} from "@/lib/utils";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
];

function loadImage(file: File): Promise<HTMLImageElement> {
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

async function compressImage(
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

export function Compressor() {
  const [file, setFile] = useState<File | null>(null);
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [compressedUrl, setCompressedUrl] = useState<string | null>(null);
  const [compressedFile, setCompressedFile] = useState<File | null>(null);
  const [quality, setQuality] = useState(80);
  const [maxWidth, setMaxWidth] = useState("");
  const [maxHeight, setMaxHeight] = useState("");
  const [convertToWebp, setConvertToWebp] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [naturalSize, setNaturalSize] = useState<{
    width: number;
    height: number;
  } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const originalUrlRef = useRef<string | null>(null);
  const compressedUrlRef = useRef<string | null>(null);

  const revokeBlobUrls = useCallback(() => {
    if (originalUrlRef.current) {
      URL.revokeObjectURL(originalUrlRef.current);
      originalUrlRef.current = null;
    }
    if (compressedUrlRef.current) {
      URL.revokeObjectURL(compressedUrlRef.current);
      compressedUrlRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    revokeBlobUrls();
    if (inputRef.current) inputRef.current.value = "";
    setFile(null);
    setOriginalUrl(null);
    setCompressedUrl(null);
    setCompressedFile(null);
    setNaturalSize(null);
    setMaxWidth("");
    setMaxHeight("");
    setQuality(80);
    setConvertToWebp(false);
    setError(null);
  }, [revokeBlobUrls]);

  useEffect(() => {
    return () => revokeBlobUrls();
  }, [revokeBlobUrls]);

  const handleFile = useCallback(
    async (selected: File | undefined) => {
      if (!selected) return;

      if (!ACCEPTED_TYPES.includes(selected.type)) {
        setError("Please upload JPG, PNG, WEBP, or GIF images.");
        return;
      }

      if (selected.size > MAX_FILE_SIZE) {
        setError("Maximum file size is 10 MB.");
        return;
      }

      reset();

      const url = URL.createObjectURL(selected);
      originalUrlRef.current = url;
      setFile(selected);
      setOriginalUrl(url);
      setError(null);

      try {
        const img = await loadImage(selected);
        setNaturalSize({ width: img.width, height: img.height });
        setMaxWidth(String(img.width));
        setMaxHeight(String(img.height));
      } catch {
        setError("Could not read image dimensions.");
      }
    },
    [reset]
  );

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDragActive(false);
      handleFile(e.dataTransfer.files?.[0]);
    },
    [handleFile]
  );

  useEffect(() => {
    if (!file) return;

    let cancelled = false;

    const run = async () => {
      setIsCompressing(true);
      setError(null);

      try {
        const parsedWidth = maxWidth ? parseInt(maxWidth, 10) : undefined;
        const parsedHeight = maxHeight ? parseInt(maxHeight, 10) : undefined;

        const result = await compressImage(file, {
          quality,
          maxWidth: parsedWidth && parsedWidth > 0 ? parsedWidth : undefined,
          maxHeight: parsedHeight && parsedHeight > 0 ? parsedHeight : undefined,
          convertToWebp,
        });

        if (cancelled) return;

        if (compressedUrlRef.current) {
          URL.revokeObjectURL(compressedUrlRef.current);
        }

        const url = URL.createObjectURL(result);
        compressedUrlRef.current = url;
        setCompressedUrl(url);
        setCompressedFile(result);
      } catch {
        if (!cancelled) {
          setError("Compression failed. Try a different image or settings.");
        }
      } finally {
        if (!cancelled) setIsCompressing(false);
      }
    };

    const timer = setTimeout(run, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [file, quality, maxWidth, maxHeight, convertToWebp]);

  const handleDownload = () => {
    if (!compressedFile || !file) return;

    const ext = getOutputExtension(file.type, convertToWebp);
    const baseName = file.name.replace(/\.[^.]+$/, "");
    const link = document.createElement("a");
    link.href = compressedUrl!;
    link.download = `${baseName}-compressed.${ext}`;
    link.click();
  };

  const reduction =
    file && compressedFile
      ? getReductionPercent(file.size, compressedFile.size)
      : 0;

  if (!file) {
    return (
      <div className="w-full">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">
            Compress images instantly
          </h1>
          <p className="mt-3 text-neutral-500 sm:text-lg">
            Reduce file size in your browser. Private, fast, and free.
          </p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-green-200 bg-green-50 px-4 py-1.5 text-sm font-medium text-green-800">
            <IconShieldLock size={16} stroke={2} />
            Files stay on your device — nothing is uploaded or stored
          </p>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={onDrop}
          className={`relative flex flex-col items-center justify-center gap-5 rounded-2xl border-2 border-dashed p-12 transition-all sm:p-16 ${
            dragActive
              ? "border-blue-500 bg-blue-50 scale-[1.01]"
              : "border-neutral-300 bg-white hover:border-blue-400 hover:bg-neutral-50"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />

          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100">
            <IconUpload className="h-8 w-8 text-blue-600" stroke={1.5} />
          </div>

          <div className="text-center">
            <p className="text-lg font-semibold text-neutral-800">
              Drag & drop your image here
            </p>
            <p className="mt-1.5 text-sm text-neutral-500">
              JPG, PNG, WEBP, GIF — up to 10 MB
            </p>
          </div>

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.98]"
          >
            Browse files
          </button>

          {error && (
            <p className="text-sm font-medium text-red-600">{error}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-neutral-900 sm:text-2xl">
            {file.name}
          </h1>
          <p className="mt-0.5 text-sm text-neutral-500">
            {naturalSize
              ? `${naturalSize.width} × ${naturalSize.height}px · ${formatBytes(file.size)}`
              : formatBytes(file.size)}
          </p>
        </div>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50"
        >
          <IconRefresh size={16} />
          New image
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        {/* Controls */}
        <aside className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center gap-2 text-sm font-semibold text-neutral-800">
            <IconAdjustments size={18} className="text-blue-600" />
            Settings
          </div>

          <div className="space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="quality" className="text-sm font-medium text-neutral-700">
                  Quality
                </label>
                <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-semibold text-neutral-600">
                  {quality}%
                </span>
              </div>
              <input
                id="quality"
                type="range"
                min={1}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-full bg-neutral-200 accent-blue-600"
              />
              <div className="mt-1 flex justify-between text-xs text-neutral-400">
                <span>Smaller file</span>
                <span>Better quality</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="maxWidth" className="mb-1.5 block text-sm font-medium text-neutral-700">
                  Max width
                </label>
                <input
                  id="maxWidth"
                  type="number"
                  min={1}
                  placeholder="Auto"
                  value={maxWidth}
                  onChange={(e) => setMaxWidth(e.target.value)}
                  className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
              <div>
                <label htmlFor="maxHeight" className="mb-1.5 block text-sm font-medium text-neutral-700">
                  Max height
                </label>
                <input
                  id="maxHeight"
                  type="number"
                  min={1}
                  placeholder="Auto"
                  value={maxHeight}
                  onChange={(e) => setMaxHeight(e.target.value)}
                  className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-neutral-200 px-3 py-3 transition hover:bg-neutral-50">
              <input
                type="checkbox"
                checked={convertToWebp}
                onChange={(e) => setConvertToWebp(e.target.checked)}
                className="h-4 w-4 rounded border-neutral-300 text-blue-600 focus:ring-blue-500"
              />
              <div>
                <span className="text-sm font-medium text-neutral-800">
                  Convert to WebP
                </span>
                <p className="text-xs text-neutral-500">
                  Best compression for web
                </p>
              </div>
            </label>

            <button
              type="button"
              onClick={handleDownload}
              disabled={!compressedFile || isCompressing}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isCompressing ? (
                <>
                  <IconLoader2 size={18} className="animate-spin" />
                  Compressing…
                </>
              ) : (
                <>
                  <IconDownload size={18} />
                  Download
                </>
              )}
            </button>
          </div>
        </aside>

        {/* Preview */}
        <div className="space-y-4">
          {/* Stats bar */}
          {compressedFile && !isCompressing && (
            <div className="grid grid-cols-3 gap-3">
              <StatCard label="Original" value={formatBytes(file.size)} />
              <StatCard label="Compressed" value={formatBytes(compressedFile.size)} accent />
              <StatCard label="Saved" value={`${reduction}%`} accent />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <PreviewCard
              title="Original"
              src={originalUrl!}
              badge={formatBytes(file.size)}
            />
            <PreviewCard
              title="Compressed"
              src={compressedUrl}
              badge={
                compressedFile ? formatBytes(compressedFile.size) : undefined
              }
              loading={isCompressing}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white px-4 py-3 text-center shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">
        {label}
      </p>
      <p
        className={`mt-1 text-lg font-bold ${accent ? "text-blue-600" : "text-neutral-900"}`}
      >
        {value}
      </p>
    </div>
  );
}

function PreviewCard({
  title,
  src,
  badge,
  loading,
}: {
  title: string;
  src: string | null;
  badge?: string;
  loading?: boolean;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-2.5">
        <span className="text-sm font-semibold text-neutral-700">{title}</span>
        {badge && (
          <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-600">
            {badge}
          </span>
        )}
      </div>
      <div className="relative flex min-h-[220px] items-center justify-center bg-neutral-50 p-4 sm:min-h-[280px]">
        {loading ? (
          <div className="flex flex-col items-center gap-2 text-neutral-400">
            <IconLoader2 size={28} className="animate-spin text-blue-500" />
            <span className="text-sm">Processing…</span>
          </div>
        ) : src ? (
          <img
            src={src}
            alt={`${title} preview`}
            className="max-h-[320px] w-full rounded-lg object-contain"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-neutral-400">
            <IconPhoto size={28} />
            <span className="text-sm">No preview</span>
          </div>
        )}
      </div>
    </div>
  );
}
