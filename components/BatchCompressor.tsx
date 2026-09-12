"use client";

import {
  IconAdjustments,
  IconCheck,
  IconDownload,
  IconLoader2,
  IconPlus,
  IconShieldLock,
  IconTrash,
  IconUpload,
  IconX,
} from "@tabler/icons-react";
import { useCallback, useEffect, useRef, useState } from "react";
import JSZip from "jszip";
import {
  compressImage,
  MAX_BATCH_SIZE,
  validateImage,
} from "@/lib/compress";
import {
  formatBytes,
  getOutputExtension,
  getReductionPercent,
} from "@/lib/utils";

type Status = "queued" | "compressing" | "done" | "error";

interface BatchItem {
  id: string;
  file: File;
  originalUrl: string;
  compressedUrl: string | null;
  compressedFile: File | null;
  status: Status;
  error?: string;
}

let counter = 0;
function nextId(): string {
  counter += 1;
  return `item-${counter}-${Date.now()}`;
}

export function BatchCompressor() {
  const [items, setItems] = useState<BatchItem[]>([]);
  const itemsRef = useRef<BatchItem[]>([]);
  const [quality, setQuality] = useState(80);
  const [maxWidth, setMaxWidth] = useState("");
  const [maxHeight, setMaxHeight] = useState("");
  const [convertToWebp, setConvertToWebp] = useState(false);
  const [processing, setProcessing] = useState(false);
  const processingRef = useRef(false);
  const cancelRef = useRef(false);
  const [zipping, setZipping] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const sync = useCallback((next: BatchItem[]) => {
    itemsRef.current = next;
    setItems(next);
  }, []);

  const updateById = useCallback(
    (id: string, patch: Partial<BatchItem>) => {
      sync(
        itemsRef.current.map((it) =>
          it.id === id ? { ...it, ...patch } : it
        )
      );
    },
    [sync]
  );

  const revoke = useCallback((it: BatchItem) => {
    URL.revokeObjectURL(it.originalUrl);
    if (it.compressedUrl) URL.revokeObjectURL(it.compressedUrl);
  }, []);

  const addFiles = useCallback(
    (files: ArrayLike<File>) => {
      const incoming = Array.from(files);
      if (!incoming.length) return;

      setError(null);
      const current = itemsRef.current;
      const room = MAX_BATCH_SIZE - current.length;
      if (room <= 0) {
        setError(`Maximum ${MAX_BATCH_SIZE} images per batch.`);
        return;
      }

      const slots = incoming.slice(0, room);
      if (incoming.length > room) {
        setError(
          `Batch limit is ${MAX_BATCH_SIZE}. The first ${room} images were added.`
        );
      }

      const valid: BatchItem[] = [];
      const problems: string[] = [];
      slots.forEach((file) => {
        const problem = validateImage(file);
        if (problem) {
          problems.push(`${file.name}: ${problem}`);
          return;
        }
        valid.push({
          id: nextId(),
          file,
          originalUrl: URL.createObjectURL(file),
          compressedUrl: null,
          compressedFile: null,
          status: "queued",
        });
      });

      if (problems.length) setError(problems.join(". "));
      if (valid.length) sync([...current, ...valid]);
    },
    [sync]
  );

  const removeItem = useCallback(
    (id: string) => {
      sync(
        itemsRef.current.filter((it) => {
          if (it.id !== id) return true;
          revoke(it);
          return false;
        })
      );
    },
    [sync, revoke]
  );

  const clearAll = useCallback(() => {
    itemsRef.current.forEach(revoke);
    sync([]);
    setProgress({ done: 0, total: 0 });
  }, [sync, revoke]);

  useEffect(() => {
    cancelRef.current = true;
    return () => itemsRef.current.forEach(revoke);
  }, [revoke]);

  const compressAll = useCallback(async () => {
    if (processingRef.current) return;
    const list = itemsRef.current;
    if (!list.length) return;

    cancelRef.current = false;
    processingRef.current = true;
    setProcessing(true);
    setError(null);

    const total = list.length;
    let done = 0;
    setProgress({ done, total });

    const parsedWidth = maxWidth ? parseInt(maxWidth, 10) : undefined;
    const parsedHeight = maxHeight ? parseInt(maxHeight, 10) : undefined;

    for (let i = 0; i < list.length; i++) {
      if (cancelRef.current) break;
      const item = itemsRef.current[i];

      updateById(item.id, { status: "compressing", error: undefined });

      try {
        const result = await compressImage(item.file, {
          quality,
          maxWidth: parsedWidth && parsedWidth > 0 ? parsedWidth : undefined,
          maxHeight: parsedHeight && parsedHeight > 0 ? parsedHeight : undefined,
          convertToWebp,
        });
        if (cancelRef.current) break;

        if (item.compressedUrl) URL.revokeObjectURL(item.compressedUrl);
        const url = URL.createObjectURL(result);
        updateById(item.id, {
          status: "done",
          compressedFile: result,
          compressedUrl: url,
        });
      } catch {
        if (!cancelRef.current) {
          updateById(item.id, {
            status: "error",
            error: "Compression failed",
          });
        }
      }

      done += 1;
      setProgress({ done, total });
    }

    processingRef.current = false;
    setProcessing(false);
  }, [quality, maxWidth, maxHeight, convertToWebp, updateById]);

  const cancel = useCallback(() => {
    cancelRef.current = true;
  }, []);

  const download = useCallback(
    (it: BatchItem) => {
      if (!it.compressedFile || !it.compressedUrl) return;
      const ext = getOutputExtension(it.compressedFile.type, false);
      const base = it.file.name.replace(/\.[^.]+$/, "");
      const link = document.createElement("a");
      link.href = it.compressedUrl;
      link.download = `${base}-compressed.${ext}`;
      link.click();
    },
    []
  );

  const downloadAll = useCallback(async () => {
    const doneItems = itemsRef.current.filter(
      (it) => it.status === "done" && it.compressedFile
    );
    if (!doneItems.length) return;

    setZipping(true);
    setError(null);
    try {
      const zip = new JSZip();
      const folder = zip.folder("compressed") ?? zip;

      await Promise.all(
        doneItems.map(async (it) => {
          const ext = getOutputExtension(it.compressedFile!.type, false);
          const base = it.file.name.replace(/\.[^.]+$/, "");
          const blob = await it.compressedFile!.arrayBuffer();
          folder.file(`${base}-compressed.${ext}`, blob);
        })
      );

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `compressly-${doneItems.length}-images.zip`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Could not create ZIP file.");
    } finally {
      setZipping(false);
    }
  }, []);

  const doneItems = items.filter((it) => it.compressedFile);
  const compressedCount = items.filter((it) => it.status === "done").length;
  const totalIn = doneItems.reduce((sum, it) => sum + it.file.size, 0);
  const totalOut = doneItems.reduce((sum, it) => sum + (it.compressedFile?.size ?? 0), 0);
  const saved = getReductionPercent(totalIn, totalOut);

  return (
    <div className="w-full">
      {/* Hero */}
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">
          Compress multiple images at once
        </h1>
        <p className="mt-3 text-neutral-500 sm:text-lg">
          Compressed one by one in your browser. Private, fast, and free.
        </p>
        <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-green-200 bg-green-50 px-4 py-1.5 text-sm font-medium text-green-800">
          <IconShieldLock size={16} stroke={2} />
          Files stay on your device — nothing is uploaded or stored
        </p>
      </div>

      {/* Settings */}
      <div className="mb-6 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-neutral-800">
          <IconAdjustments size={18} className="text-blue-600" />
          Settings
          <span className="text-xs font-normal text-neutral-400">
            (shared across all images)
          </span>
        </div>
        <div className="grid items-center gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="batch-quality" className="text-sm font-medium text-neutral-700">
                Quality
              </label>
              <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-semibold text-neutral-600">
                {quality}%
              </span>
            </div>
            <input
              id="batch-quality"
              type="range"
              min={1}
              max={100}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-full bg-neutral-200 accent-blue-600"
            />
          </div>

          <div>
            <label htmlFor="batch-width" className="mb-1.5 block text-sm font-medium text-neutral-700">
              Max width
            </label>
            <input
              id="batch-width"
              type="number"
              min={1}
              placeholder="Auto"
              value={maxWidth}
              onChange={(e) => setMaxWidth(e.target.value)}
              className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <label htmlFor="batch-height" className="mb-1.5 block text-sm font-medium text-neutral-700">
              Max height
            </label>
            <input
              id="batch-height"
              type="number"
              min={1}
              placeholder="Auto"
              value={maxHeight}
              onChange={(e) => setMaxHeight(e.target.value)}
              className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-neutral-200 px-3 py-2.5 transition hover:bg-neutral-50">
            <input
              type="checkbox"
              checked={convertToWebp}
              onChange={(e) => setConvertToWebp(e.target.checked)}
              className="h-4 w-4 rounded border-neutral-300 text-blue-600 focus:ring-blue-500"
            />
            <div>
              <span className="block text-sm font-medium text-neutral-800">
                Convert to WebP
              </span>
              <span className="text-xs text-neutral-500">Best for web</span>
            </div>
          </label>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {items.length === 0 ? (
        /* Empty dropzone */
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            addFiles(e.dataTransfer.files);
          }}
          className={`relative flex flex-col items-center justify-center gap-5 rounded-2xl border-2 border-dashed p-12 transition-all sm:p-16 ${
            dragActive
              ? "border-blue-500 bg-blue-50 scale-[1.01]"
              : "border-neutral-300 bg-white hover:border-blue-400 hover:bg-neutral-50"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files ?? []);
              e.target.value = "";
            }}
          />
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100">
            <IconUpload className="h-8 w-8 text-blue-600" stroke={1.5} />
          </div>
          <div className="text-center">
            <p className="text-lg font-semibold text-neutral-800">
              Drag & drop your images here
            </p>
            <p className="mt-1.5 text-sm text-neutral-500">
              JPG, PNG, WEBP, GIF — up to {MAX_BATCH_SIZE} images, 10 MB each
            </p>
          </div>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.98]"
          >
            Browse files
          </button>
        </div>
      ) : (
        /* Batch view */
        <div className="space-y-5">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-neutral-800">
                {items.length} image{items.length === 1 ? "" : "s"}
                {compressedCount > 0 && (
                  <span className="ml-2 rounded-md bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-700">
                    {compressedCount} compressed
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-xs text-neutral-500">
                {formatBytes(totalIn)} → {formatBytes(totalOut)} saved {saved}%
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!processing ? (
                <>
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50"
                  >
                    <IconPlus size={16} />
                    Add more
                  </button>
                  <button
                    type="button"
                    onClick={compressAll}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                  >
                    <IconCheck size={16} />
                    {compressedCount === items.length ? "Recompress all" : "Compress all"}
                  </button>
                  <button
                    type="button"
                    onClick={downloadAll}
                    disabled={compressedCount === 0 || zipping}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-sm font-medium text-neutral-700 transition hover:border-blue-300 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {zipping ? (
                      <>
                        <IconLoader2 size={16} className="animate-spin" />
                        Creating ZIP…
                      </>
                    ) : (
                      <>
                        <IconDownload size={16} />
                        Download all (.zip)
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={clearAll}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-sm font-medium text-neutral-700 transition hover:border-red-300 hover:text-red-600"
                  >
                    <IconTrash size={16} />
                    Clear
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={cancel}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-100"
                >
                  <IconX size={16} />
                  Stop
                </button>
              )}
              <input
                ref={inputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  addFiles(e.target.files ?? []);
                  e.target.value = "";
                }}
              />
            </div>
          </div>

          {/* Progress */}
          {processing && (
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-neutral-600">
                <span className="inline-flex items-center gap-1.5">
                  <IconLoader2 size={14} className="animate-spin text-blue-600" />
                  Compressing {progress.done} of {progress.total}…
                </span>
                <span>
                  {progress.total > 0
                    ? Math.round((progress.done / progress.total) * 100)
                    : 0}
                  %
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-200">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-200"
                  style={{
                    width: `${
                      progress.total > 0
                        ? (progress.done / progress.total) * 100
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((it) => (
              <div
                key={it.id}
                className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
              >
                <div className="relative flex h-36 items-center justify-center bg-neutral-50">
                  <img
                    src={it.compressedUrl ?? it.originalUrl}
                    alt={it.file.name}
                    className="h-full w-full object-contain"
                  />
                  <div className="absolute left-2 top-2">
                    {it.status === "queued" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-neutral-200/90 px-2 py-0.5 text-[11px] font-medium text-neutral-700">
                        Queued
                      </span>
                    )}
                    {it.status === "compressing" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-600/90 px-2 py-0.5 text-[11px] font-medium text-white">
                        <IconLoader2 size={11} className="animate-spin" />
                        Compressing
                      </span>
                    )}
                    {it.status === "done" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-green-600/90 px-2 py-0.5 text-[11px] font-medium text-white">
                        <IconCheck size={11} />
                        Compressed
                      </span>
                    )}
                    {it.status === "error" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-600/90 px-2 py-0.5 text-[11px] font-medium text-white">
                        Failed
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(it.id)}
                    disabled={processing}
                    aria-label={`Remove ${it.file.name}`}
                    className="absolute right-2 top-2 rounded-full bg-neutral-900/50 p-1.5 text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <IconX size={14} />
                  </button>
                </div>

                <div className="space-y-2.5 p-3.5">
                  <p className="truncate text-sm font-medium text-neutral-800">
                    {it.file.name}
                  </p>
                  <div className="flex items-center justify-between text-xs text-neutral-500">
                    <span className="truncate">{formatBytes(it.file.size)}</span>
                    {it.compressedFile ? (
                      <span className="font-semibold text-green-600">
                        {formatBytes(it.compressedFile.size)} · -
                        {getReductionPercent(it.file.size, it.compressedFile.size)}
                        %
                      </span>
                    ) : (
                      <span className="text-neutral-400">—</span>
                    )}
                  </div>
                  {it.error && (
                    <p className="text-xs font-medium text-red-600">{it.error}</p>
                  )}
                  <button
                    type="button"
                    onClick={() => download(it)}
                    disabled={!it.compressedFile || processing}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <IconDownload size={15} />
                    Download
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}