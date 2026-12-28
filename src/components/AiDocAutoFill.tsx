'use client';

import { useState } from 'react';
import { Sparkles, Upload, Loader2, CheckCircle2, FileText } from 'lucide-react';
import type { AutoFillFields } from '@/app/api/ai/scan-doc/route';
import type { ScannedUploadedDoc } from '@/lib/storage';

export function AiDocAutoFill({
  onExtracted,
  studentId,
}: {
  onExtracted: (fields: AutoFillFields, uploadedDocs?: ScannedUploadedDoc[]) => void;
  studentId?: string;
}) {
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [scannedFiles, setScannedFiles] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const selected = Array.from(fileList).slice(0, 8);
    setScannedFiles(selected.map((f) => f.name));
    setScanning(true);
    setScanProgress(null);
    setMsg(null);
    setErr(null);

    try {
      // Group files into <= 2.8 MB batches (max 2 files per batch) to stay safely under Vercel's 4.5 MB body limit
      const batches: File[][] = [];
      let currentBatch: File[] = [];
      let currentBytes = 0;
      for (const file of selected) {
        if (file.size > 4.2 * 1024 * 1024) {
          setErr(`"${file.name}" is ${(file.size / 1024 / 1024).toFixed(1)} MB (max 4 MB per file on server). Please compress or split it.`);
          return;
        }
        if (currentBatch.length >= 2 || (currentBatch.length > 0 && currentBytes + file.size > 2.8 * 1024 * 1024)) {
          batches.push(currentBatch);
          currentBatch = [];
          currentBytes = 0;
        }
        currentBatch.push(file);
        currentBytes += file.size;
      }
      if (currentBatch.length > 0) batches.push(currentBatch);

      const mergedFields: AutoFillFields = {};
      const allDocs: ScannedUploadedDoc[] = [];
      const detectedDocTypes = new Set<string>();

      for (let i = 0; i < batches.length; i++) {
        setScanProgress(`Scanning batch ${i + 1}/${batches.length}...`);
        const fd = new FormData();
        if (studentId) fd.append('studentId', studentId);
        batches[i].forEach((f) => fd.append('files', f));

        const res = await fetch('/api/ai/scan-doc', { method: 'POST', body: fd });
        const raw = await res.text();
        let data: {
          error?: string;
          fields?: AutoFillFields;
          uploadedDocs?: ScannedUploadedDoc[];
          filesScanned?: number;
        } = {};
        try {
          data = JSON.parse(raw);
        } catch {
          throw new Error(
            res.status === 413
              ? 'File too large for server limit (max 4 MB per batch).'
              : `Server error (${res.status}): ${raw.slice(0, 120)}`
          );
        }
        if (!res.ok) {
          throw new Error(data.error || `Document scan failed (${res.status}).`);
        }

        const f = data.fields || {};
        if (Array.isArray(f.detectedDocs)) {
          f.detectedDocs.forEach((d) => detectedDocTypes.add(d));
        }
        for (const [k, v] of Object.entries(f)) {
          if (k === 'detectedDocs') continue;
          if (v !== null && v !== undefined && v !== '') {
            (mergedFields as Record<string, unknown>)[k] = v;
          }
        }
        if (Array.isArray(data.uploadedDocs)) {
          allDocs.push(...data.uploadedDocs);
        }
      }

      if (detectedDocTypes.size > 0) {
        mergedFields.detectedDocs = Array.from(detectedDocTypes);
      }

      onExtracted(mergedFields, allDocs);
      const filledCount = Object.entries(mergedFields).filter(
        ([k, v]) => k !== 'detectedDocs' && v !== null && v !== undefined && (!Array.isArray(v) || v.length > 0)
      ).length;
      const docTypes =
        detectedDocTypes.size > 0 ? Array.from(detectedDocTypes).join(', ') : `${selected.length} doc(s)`;
      setMsg(`Detected: ${docTypes} — ${filledCount} fields auto-filled & ${allDocs.length} doc(s) saved!`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Network error while scanning documents.');
    } finally {
      setScanning(false);
      setScanProgress(null);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={`p-3.5 rounded-lg bg-[#0F172A] text-white border transition ${
        dragOver ? 'border-[#FCD34D] ring-2 ring-[#FCD34D]/40' : 'border-[#C59326]/60'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-[#FCD34D] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> AI Document Scanner (Drag &amp; Drop or Upload)
          </div>
          <div className="text-[11px] text-slate-300 mt-0.5">
            Drop Passport, Visa Grant, CoE, Offer Letter, Transcripts, or IELTS/PTE (up to 8 PDF/Images) to auto-fill everything.
          </div>
        </div>

        <label className="cursor-pointer bg-[#C59326] hover:bg-[#A67919] text-white px-3.5 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 shrink-0">
          {scanning ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> {scanProgress || 'AI Scanning...'}
            </>
          ) : (
            <>
              <Upload className="w-3.5 h-3.5" /> Scan Docs &amp; Auto-Fill
            </>
          )}
          <input
            type="file"
            multiple
            accept="image/*,.pdf"
            disabled={scanning}
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
        </label>
      </div>

      {scannedFiles.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {scannedFiles.map((name) => (
            <span
              key={name}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 text-slate-200 text-[10px] font-medium"
            >
              <FileText className="w-3 h-3 text-[#FCD34D]" /> {name}
            </span>
          ))}
        </div>
      )}

      {msg && (
        <div className="text-[11px] text-emerald-300 font-semibold mt-2 flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> {msg}
        </div>
      )}
      {err && <div className="text-[11px] text-red-300 font-semibold mt-2">{err}</div>}
    </div>
  );
}
