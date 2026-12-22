'use client';

import { useState } from 'react';
import { Sparkles, Upload, Loader2, CheckCircle2 } from 'lucide-react';
import type { AutoFillFields } from '@/app/api/ai/scan-doc/route';

export function AiDocAutoFill({
  onExtracted,
}: {
  onExtracted: (fields: AutoFillFields) => void;
}) {
  const [scanning, setScanning] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setScanning(true);
    setMsg(null);
    setErr(null);

    try {
      const fd = new FormData();
      Array.from(fileList).slice(0, 5).forEach((f) => fd.append('files', f));

      const res = await fetch('/api/ai/scan-doc', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || 'Document scan failed.');
        return;
      }
      onExtracted(data.fields || {});
      setMsg(`Scanned ${data.filesScanned} doc(s) with Claude AI — form auto-filled!`);
    } catch {
      setErr('Network error while scanning documents.');
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="p-3 rounded-lg bg-[#0F172A] text-white border border-[#C59326]/60 flex flex-wrap items-center justify-between gap-3">
      <div>
        <div className="text-xs font-bold text-[#FCD34D] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" /> AI Document Scanner (Auto-Fill Form)
        </div>
        <div className="text-[11px] text-slate-300">
          Upload Passport, Visa Grant, CoE, or IELTS/PTE (JPG, PNG, PDF — up to 5 files) to auto-fill all fields.
        </div>
        {msg && (
          <div className="text-[11px] text-emerald-300 font-semibold mt-1 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> {msg}
          </div>
        )}
        {err && <div className="text-[11px] text-red-300 font-semibold mt-1">{err}</div>}
      </div>

      <label className="cursor-pointer bg-[#C59326] hover:bg-[#A67919] text-white px-3 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 shrink-0">
        {scanning ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Scanning...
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
  );
}
