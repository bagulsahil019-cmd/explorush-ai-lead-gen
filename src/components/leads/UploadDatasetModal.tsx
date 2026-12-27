"use client";

import React, { useRef, useState } from "react";
import {
  UploadCloud,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import {
  parseLeadFile,
  type ParsedDataset,
  type ParseStage,
} from "@/lib/spreadsheet-parser";
import { cn } from "@/lib/utils";

export function UploadDatasetModal({
  open,
  onClose,
  onExtracted,
}: {
  open: boolean;
  onClose: () => void;
  onExtracted: (dataset: ParsedDataset) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<ParseStage | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState<string | null>(null);

  const resetState = () => {
    setDragging(false);
    setProcessing(false);
    setProgress(0);
    setStage(null);
    setStatusMessage("");
    setError(null);
  };

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    setError(null);
    setProcessing(true);
    setProgress(2);
    setStage("validating");
    setStatusMessage("Preparing file...");

    try {
      const dataset = await parseLeadFile(file, (pct, st, msg) => {
        setProgress(pct);
        setStage(st);
        setStatusMessage(msg);
      });
      await new Promise((r) => setTimeout(r, 250));
      onExtracted(dataset);
      resetState();
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Unable to parse the uploaded file.";
      setError(msg);
      setProcessing(false);
      setProgress(0);
      setStage(null);
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!processing) {
          resetState();
          onClose();
        }
      }}
      title="Upload CSV / Excel File"
      description="Extract the complete lead dataset from .csv, .xlsx, or .xls files with automatic column mapping and duplicate checks."
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        {/* Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!processing) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (!processing) {
              void handleFile(e.dataTransfer.files?.[0]);
            }
          }}
          onClick={() => !processing && inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !processing) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={cn(
            "relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-all cursor-pointer",
            dragging
              ? "border-blue-500 bg-blue-50/70 scale-[1.01]"
              : "border-slate-300 bg-slate-50/70 hover:border-blue-400 hover:bg-blue-50/40",
            processing && "pointer-events-none opacity-80"
          )}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="hidden"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />

          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-violet-100 text-blue-600 mb-3">
            {processing ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : (
              <UploadCloud className="h-6 w-6" />
            )}
          </div>

          <p className="text-sm font-semibold text-slate-900">
            {dragging
              ? "Drop your spreadsheet here"
              : processing
              ? statusMessage || "Processing file..."
              : "Click to select or drag & drop a file"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Supports <strong>.csv</strong>, <strong>.xlsx</strong>, and{" "}
            <strong>.xls</strong> (up to 25 MB)
          </p>

          <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-400">
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>
              Auto-maps Business Name, Email, Website, Phone, Location &amp; more
            </span>
          </div>
        </div>

        {/* Progress Indicator */}
        {processing && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-blue-900">
              <span className="inline-flex items-center gap-1.5">
                {stage === "done" ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                )}
                {statusMessage}
              </span>
              <span className="tabular-nums font-bold">{progress}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-white overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-600 to-violet-600 transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
            <div>
              <p className="font-semibold">Upload failed</p>
              <p className="mt-0.5 leading-relaxed">{error}</p>
            </div>
          </div>
        )}

        {/* Footer Info */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <span className="text-[11px] text-slate-500">
            Parsed locally in your browser — all columns preserved.
          </span>
          <button
            type="button"
            disabled={processing}
            onClick={() => {
              resetState();
              onClose();
            }}
            className="btn-secondary !py-1.5 !px-3 !text-xs"
          >
            Cancel
          </button>
        </div>
      </div>
    </Modal>
  );
}
