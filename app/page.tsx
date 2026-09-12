"use client";

import { useState } from "react";
import { IconPhoto, IconStack2 } from "@tabler/icons-react";
import { Compressor } from "@/components/Compressor";
import { BatchCompressor } from "@/components/BatchCompressor";

type Mode = "single" | "batch";

export default function Page() {
  const [mode, setMode] = useState<Mode>("single");

  return (
    <div className="w-full">
      <div className="mb-6 flex justify-center">
        <div className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setMode("single")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition ${
              mode === "single"
                ? "bg-blue-600 text-white shadow"
                : "text-neutral-600 hover:text-blue-600"
            }`}
          >
            <IconPhoto size={16} />
            Single
          </button>
          <button
            type="button"
            onClick={() => setMode("batch")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition ${
              mode === "batch"
                ? "bg-blue-600 text-white shadow"
                : "text-neutral-600 hover:text-blue-600"
            }`}
          >
            <IconStack2 size={16} />
            Multiple
          </button>
        </div>
      </div>

      {mode === "single" ? <Compressor /> : <BatchCompressor />}
    </div>
  );
}