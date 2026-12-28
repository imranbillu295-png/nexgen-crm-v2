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
  const [dragOver, setDragOver] = useState(false);
  const [scannedFiles, setScannedFiles] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const selected = Array.from(fileList).slice(0, 8);
    setScannedFiles(selected.map((f) => f.name));
    setScanning(true);
    setMsg(null);
    setErr(null);

    try {
      const fd = new FormData();
      if (studentId) fd.append('studentId', studentId);
      selected.forEach((f) => fd.append('files', f));

      const res = await fetch('/api/ai/scan-doc', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || 'Document scan failed.');
        return;
      }
      const fields = (data.fields || {}) as AutoFillFields;
      const uploadedDocs = (data.uploadedDocs || []) as ScannedUploadedDoc[];
      onExtracted(fields, uploadedDocs);
      const docTypes =
        Array.isArray(fields.detectedDocs) && fields.detectedDocs.length > 0
          ? fields.detectedDocs.join(', ')
          : `${data.filesScanned} doc(s)`;
      setMsg(`Detected: ${docTypes} — ${data.filledCount || 0} fields auto-filled! Review & Save.`);
    } catch {
      setErr('Network error while scanning documents.');
    } finally {
      setScanning(false);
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
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> AI Scanning...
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
