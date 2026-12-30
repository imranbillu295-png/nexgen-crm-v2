'use client';

import { LightningShell } from '@/components/LightningShell';
import { InteractivePdfEditor, PdfPlacement } from '@/components/InteractivePdfEditor';
import { useEffect, useMemo, useState } from 'react';
import { FileCheck2, Upload, Sparkles, Download, Copy, Loader2, Check, X, ExternalLink, RefreshCw, Search } from 'lucide-react';

interface StudentOption {
  id: string;
  studentCode: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string;
  collegeProvider: string | null;
  courseName: string | null;
}

interface MappedField {
  label: string;
  value: string;
}

export default function FormFillerPage() {
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [studentId, setStudentId] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [showStudentDropdown, setShowStudentDropdown] = useState(false);
  const [emptyForm, setEmptyForm] = useState<File | null>(null);
  const [supportingDocs, setSupportingDocs] = useState<File[]>([]);
  const [extraDetails, setExtraDetails] = useState('');
  const [agencyName, setAgencyName] = useState('Nexgen Education & Migration Consultants');
  const [agencyEmail, setAgencyEmail] = useState('admissions@nexgenconsultants.com.au');
  const [agencyPhone, setAgencyPhone] = useState('0416480501');
  const [declarationDate, setDeclarationDate] = useState(() => {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  });
  const [useStudentNameAsSignature, setUseStudentNameAsSignature] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formTitle, setFormTitle] = useState('');
  const [acroInfo, setAcroInfo] = useState<{ total: number; filled: number } | null>(null);
  const [mappedFields, setMappedFields] = useState<MappedField[]>([]);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [missingValues, setMissingValues] = useState<Record<string, string>>({});
  const [missingDocs, setMissingDocs] = useState<File[]>([]);
  const [refilling, setRefilling] = useState(false);
  const [basePdfBase64, setBasePdfBase64] = useState<string | null>(null);
  const [placements, setPlacements] = useState<PdfPlacement[]>([]);
  const [filledPdfBase64, setFilledPdfBase64] = useState<string | null>(null);
  const [outputFileName, setOutputFileName] = useState('filled-form.pdf');
  const [copied, setCopied] = useState(false);
  const [lastUsage, setLastUsage] = useState<{
    inputTokens: number;
    outputTokens: number;
    costUsd: number;
  } | null>(null);

  const pdfPreviewUrl = useMemo(() => {
    if (!filledPdfBase64) return null;
    try {
      const bytes = Uint8Array.from(atob(filledPdfBase64), (c) => c.charCodeAt(0));
      const blob = new Blob([bytes], { type: 'application/pdf' });
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  }, [filledPdfBase64]);

  const extractClientPdfAnchors = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') return [];
    try {
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.js';
      const buf = await file.arrayBuffer();
      const pdf = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
      const allAnchors: Array<{ page: number; xPct: number; endXPct: number; yPct: number; text: string }> = [];

      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const viewport = page.getViewport({ scale: 1 });
        const tc = await page.getTextContent();
        const pageItems: Array<{ page: number; xPct: number; endXPct: number; yPct: number; text: string }> = [];

        for (const item of tc.items) {
          if (!('str' in item) || !item.str) continue;
          const clean = item.str.replace(/\s+/g, ' ').trim();
          if (clean.length < 2 || clean.length > 55) continue;
          const tx = pdfjs.Util.transform(viewport.transform, item.transform);
          const x = tx[4];
          const y = tx[5];
          const w = item.width || clean.length * 4.5;
          const xPct = Math.max(0, Math.min(99, Number(((x / viewport.width) * 100).toFixed(1))));
          const endXPct = Math.max(xPct, Math.min(99, Number((((x + w) / viewport.width) * 100).toFixed(1))));
          const yPct = Math.max(0, Math.min(99, Number(((y / viewport.height) * 100).toFixed(1))));
          pageItems.push({ page: p, xPct, endXPct, yPct, text: clean });
        }

        pageItems.sort((a, b) => a.yPct - b.yPct || a.xPct - b.xPct);
        // Merge nearby fragments on the same baseline
        const merged: typeof pageItems = [];
        for (const cur of pageItems) {
          const prev = merged[merged.length - 1];
          if (
            prev &&
            Math.abs(prev.yPct - cur.yPct) <= 0.6 &&
            cur.xPct - prev.endXPct >= -1 &&
            cur.xPct - prev.endXPct <= 2.5 &&
            prev.text.length + cur.text.length <= 55
          ) {
            prev.text = `${prev.text} ${cur.text}`.replace(/\s+/g, ' ').trim();
            prev.endXPct = Math.max(prev.endXPct, cur.endXPct);
          } else {
            merged.push({ ...cur });
          }
        }
        // Filter out long instruction prose so form field labels across the entire page are kept
        const formLabels = merged.filter((m) => {
          const t = m.text;
          if (t.startsWith('→') || t.startsWith('•') || t.startsWith('')) return false;
          if (t.includes(':') || t.includes('?')) return true;
          return t.length <= 32;
        });
        allAnchors.push(...formLabels.slice(0, 120));
      }
      return allAnchors;
    } catch {
      return [];
    }
  };

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
    };
  }, [pdfPreviewUrl]);

  useEffect(() => {
    fetch('/api/form-filler')
      .then((r) => {
        if (r.status === 401) {
          setError('Session expired or not signed in. Please sign in to the CRM first.');
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .then((d) => {
        if (d?.students) setStudents(d.students);
      })
      .catch(() => {});
  }, []);

  const handleAutoFill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emptyForm) {
      setError('Please upload an empty PDF or image form first.');
      return;
    }
    setLoading(true);
    setError(null);
    setMappedFields([]);
    setBasePdfBase64(null);
    setPlacements([]);
    setFilledPdfBase64(null);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 58000);
    try {
      const fd = new FormData();
      fd.append('emptyForm', emptyForm);
      if (studentId) fd.append('studentId', studentId);
      if (extraDetails.trim()) fd.append('extraDetails', extraDetails);
      fd.append('agencyName', agencyName);
      fd.append('agencyEmail', agencyEmail);
      fd.append('agencyPhone', agencyPhone);
      fd.append('declarationDate', declarationDate);
      fd.append('useStudentNameAsSignature', String(useStudentNameAsSignature));
      const anchors = await extractClientPdfAnchors(emptyForm);
      if (anchors.length > 0) {
        fd.append('clientAnchors', JSON.stringify(anchors));
      }
      supportingDocs.forEach((doc) => fd.append('supportingDocs', doc));

      const res = await fetch('/api/form-filler', {
        method: 'POST',
        body: fd,
        signal: controller.signal,
      });
      const raw = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = raw ? JSON.parse(raw) : {};
      } catch {
        data = { error: res.ok ? 'Invalid response from server.' : `Server timeout or error (${res.status}). Please try again.` };
      }
      if (!res.ok) {
        setError(String(data.error || 'Failed to auto-fill form'));
        return;
      }

      setFormTitle(String(data.formTitle || emptyForm.name));
      setAcroInfo({ total: Number(data.acroFieldCount || 0), filled: Number(data.filledAcroCount || 0) });
      setMappedFields((data.mappedFields as MappedField[]) || []);
      setMissingFields((data.missingFields as string[]) || []);
      setMissingValues({});
      setMissingDocs([]);
      setBasePdfBase64((data.basePdfBase64 as string) || null);
      setPlacements((data.placements as PdfPlacement[]) || []);
      setFilledPdfBase64((data.filledPdfBase64 as string) || null);
      setOutputFileName(String(data.fileName || 'filled-form.pdf'));
      setLastUsage(
        (data.usage as { inputTokens: number; outputTokens: number; costUsd: number }) || null
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setError('Auto-fill took too long (timeout). Please try with fewer supporting docs or open in PDF Editor directly.');
      } else {
        setError('Network error while auto-filling form.');
      }
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  };

  const downloadPdf = () => {
    if (!filledPdfBase64) return;
    const bytes = Uint8Array.from(atob(filledPdfBase64), (c) => c.charCodeAt(0));
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = outputFileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyAllFields = () => {
    const text = mappedFields.map((f) => `${f.label}: ${f.value}`).join('\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRefillMissing = async () => {
    if (!emptyForm) return;

    // Zero-token fast path: if user only typed missing values without attaching new docs,
    // add them directly to InteractivePdfEditor & mappedFields at $0.00 cost!
    if (missingDocs.length === 0) {
      const filledEntries = Object.entries(missingValues).filter(([, v]) => v.trim());
      if (filledEntries.length > 0) {
        setMappedFields((prev) => [
          ...prev,
          ...filledEntries.map(([label, value]) => ({ label, value: value.trim() })),
        ]);
        setPlacements((prev) => [
          ...prev,
          ...filledEntries.map(([label, value], i) => ({
            id: `manual-missing-${Date.now()}-${i}`,
            page: 1,
            xPct: 48,
            yPct: Math.min(92, 18 + i * 4.5),
            value: value.trim(),
            fontSize: 10,
            bold: false,
            _label: label,
          })),
        ]);
        setMissingFields((prev) => prev.filter((mf) => !missingValues[mf]?.trim()));
        setMissingValues({});
      }
      return;
    }

    setRefilling(true);
    setError(null);
    try {
      const editedLines = mappedFields
        .filter((f) => f.value.trim())
        .map((f) => `${f.label}: ${f.value.trim()}`)
        .join('\n');
      const providedLines = Object.entries(missingValues)
        .filter(([, v]) => v.trim())
        .map(([k, v]) => `${k}: ${v.trim()}`)
        .join('\n');
      const combinedExtra = [extraDetails.trim(), editedLines, providedLines].filter(Boolean).join('\n');

      const fd = new FormData();
      fd.append('emptyForm', emptyForm);
      if (studentId) fd.append('studentId', studentId);
      if (combinedExtra) fd.append('extraDetails', combinedExtra);
      fd.append('agencyName', agencyName);
      fd.append('agencyEmail', agencyEmail);
      fd.append('agencyPhone', agencyPhone);
      fd.append('declarationDate', declarationDate);
      fd.append('useStudentNameAsSignature', String(useStudentNameAsSignature));
      [...supportingDocs, ...missingDocs].slice(0, 10).forEach((doc) => fd.append('supportingDocs', doc));

      const res = await fetch('/api/form-filler', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to re-fill form');
        return;
      }
      setFormTitle(data.formTitle || emptyForm.name);
      setAcroInfo({ total: data.acroFieldCount || 0, filled: data.filledAcroCount || 0 });
      setMappedFields(data.mappedFields || []);
      setMissingFields(data.missingFields || []);
      setMissingValues({});
      setMissingDocs([]);
      setBasePdfBase64(data.basePdfBase64 || null);
      setPlacements(data.placements || []);
      setFilledPdfBase64(data.filledPdfBase64 || null);
      setOutputFileName(data.fileName || 'filled-form.pdf');
      if (data.usage) setLastUsage(data.usage);
    } catch {
      setError('Network error while re-filling missing fields.');
    } finally {
      setRefilling(false);
    }
  };

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm flex flex-wrap justify-between items-center gap-3">
          <div>
            <div className="text-[11px] font-semibold text-[#C59326] uppercase">
              Claude AI • PDF &amp; Document Automation
            </div>
            <h1 className="text-lg font-bold flex items-center gap-2 text-[#0F172A]">
              <FileCheck2 className="w-5 h-5 text-[#C59326]" /> Form Auto-Filler
            </h1>
          </div>
          <div className="text-xs text-slate-500">
            Upload any empty College, Visa, TRA JRP, or OSHC form + select a student or upload docs
          </div>
        </div>

        <form
          onSubmit={handleAutoFill}
          className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-4 text-xs"
        >
          {error && (
            <div className="p-2.5 rounded bg-red-50 border border-red-200 text-red-700 font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="font-bold text-[#0F172A] block mb-1.5">
                1. Empty Form (PDF / Image) *
              </label>
              <label className="flex items-center justify-center gap-2 border-2 border-dashed border-[#D4A843] bg-[#FFFBEB]/60 hover:bg-[#FFFBEB] rounded-lg p-4 cursor-pointer text-[#92400E] font-semibold">
                <Upload className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {emptyForm ? emptyForm.name : 'Click to upload empty PDF / JPG / PNG form'}
                </span>
                <input
                  type="file"
                  accept=".pdf,image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => setEmptyForm(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            <div>
              <label className="font-bold text-[#0F172A] block mb-1.5">
                2. Supporting Client Docs (Multiple files allowed — Passport, IELTS, Marksheets, etc.)
              </label>
              <label className="flex items-center justify-center gap-2 border-2 border-dashed border-[#DDDBDA] bg-[#F8FAFC] hover:bg-slate-100 rounded-lg p-4 cursor-pointer text-slate-700 font-semibold">
                <Upload className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {supportingDocs.length > 0
                    ? `${supportingDocs.length} doc(s) attached — click to add more (up to 10)`
                    : 'Click to attach multiple Passport / IELTS / Transcripts'}
                </span>
                <input
                  type="file"
                  multiple
                  accept=".pdf,image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const picked = Array.from(e.target.files || []);
                    setSupportingDocs((prev) => {
                      const existing = new Set(prev.map((f) => `${f.name}-${f.size}`));
                      const merged = [...prev, ...picked.filter((f) => !existing.has(`${f.name}-${f.size}`))];
                      return merged.slice(0, 10);
                    });
                    e.target.value = '';
                  }}
                />
              </label>
              {supportingDocs.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {supportingDocs.map((doc, idx) => (
                    <span
                      key={`${doc.name}-${idx}`}
                      className="inline-flex items-center gap-1 bg-[#FFFBEB] border border-[#D4A843] text-[#92400E] px-2 py-0.5 rounded text-[11px] font-medium"
                    >
                      <span className="truncate max-w-[180px]">{doc.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setSupportingDocs((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="hover:text-red-700"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="relative">
              <label className="font-bold text-[#0F172A] block mb-1.5">
                3. Select CRM Student (Search by Name, Code, Phone or Email)
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Type student name, code, phone or email..."
                  value={studentSearch}
                  onFocus={() => setShowStudentDropdown(true)}
                  onChange={(e) => {
                    setStudentSearch(e.target.value);
                    setShowStudentDropdown(true);
                    if (!e.target.value.trim()) setStudentId('');
                  }}
                  className="w-full border border-[#DDDBDA] rounded pl-8 pr-8 py-2.5 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#C59326]/40"
                />
                {(studentId || studentSearch) && (
                  <button
                    type="button"
                    onClick={() => {
                      setStudentId('');
                      setStudentSearch('');
                      setShowStudentDropdown(false);
                    }}
                    title="Clear selected student"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-red-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {showStudentDropdown && (
                <div className="absolute z-40 mt-1 w-full max-h-56 overflow-y-auto bg-white border border-[#DDDBDA] rounded-lg shadow-xl divide-y divide-slate-100">
                  {students
                    .filter((s) => {
                      const q = studentSearch.trim().toLowerCase();
                      if (!q) return true;
                      const hay = `${s.firstName} ${s.lastName} ${s.studentCode} ${s.phone} ${s.email || ''}`.toLowerCase();
                      return hay.includes(q);
                    })
                    .slice(0, 30)
                    .map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setStudentId(s.id);
                          setStudentSearch(`${s.firstName} ${s.lastName} (${s.studentCode}) — ${s.phone}`);
                          setShowStudentDropdown(false);
                        }}
                        className={`w-full text-left px-3 py-2 text-xs hover:bg-[#FFFBEB] flex items-center justify-between gap-2 ${
                          studentId === s.id ? 'bg-[#FFFBEB] font-bold text-[#92400E]' : 'text-[#0F172A]'
                        }`}
                      >
                        <span className="truncate">
                          {s.firstName} {s.lastName}{' '}
                          <span className="font-mono text-[#A67919]">({s.studentCode})</span>
                        </span>
                        <span className="text-[11px] text-slate-500 shrink-0">{s.phone}</span>
                      </button>
                    ))}
                  {students.filter((s) => {
                    const q = studentSearch.trim().toLowerCase();
                    if (!q) return true;
                    return `${s.firstName} ${s.lastName} ${s.studentCode} ${s.phone} ${s.email || ''}`
                      .toLowerCase()
                      .includes(q);
                  }).length === 0 && (
                    <div className="px-3 py-2.5 text-xs text-slate-400">No matching student found.</div>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="font-bold text-[#0F172A] block mb-1.5">
                4. Extra Details (Optional)
              </label>
              <textarea
                rows={2}
                placeholder="Paste any extra details not in CRM (e.g. Course start date, Agent code, USI, etc.)"
                value={extraDetails}
                onChange={(e) => setExtraDetails(e.target.value)}
                className="w-full border border-[#DDDBDA] rounded p-2"
              />
            </div>
          </div>

          {/* Always-On Agency & Signature Auto-Fill Defaults */}
          <div className="p-3 bg-[#FFFBEB]/60 border border-[#D4A843]/50 rounded-lg space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[#92400E] text-xs">
                Always Auto-Fill Agency &amp; Signature Defaults
              </span>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0F172A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={useStudentNameAsSignature}
                  onChange={(e) => setUseStudentNameAsSignature(e.target.checked)}
                  className="rounded border-[#DDDBDA]"
                />
                Use Student Name in Signature Fields
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
              <div>
                <label className="text-[10px] font-semibold text-slate-600 block mb-0.5">Agency Name</label>
                <input
                  value={agencyName}
                  onChange={(e) => setAgencyName(e.target.value)}
                  className="w-full border border-[#DDDBDA] rounded p-1.5 bg-white text-xs"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-slate-600 block mb-0.5">Agency / Default Email</label>
                <input
                  value={agencyEmail}
                  onChange={(e) => setAgencyEmail(e.target.value)}
                  className="w-full border border-[#DDDBDA] rounded p-1.5 bg-white text-xs"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-slate-600 block mb-0.5">Agency / Default Contact No</label>
                <input
                  value={agencyPhone}
                  onChange={(e) => setAgencyPhone(e.target.value)}
                  className="w-full border border-[#DDDBDA] rounded p-1.5 bg-white text-xs"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold text-slate-600 block mb-0.5">Today&apos;s / Declaration Date</label>
                <input
                  value={declarationDate}
                  onChange={(e) => setDeclarationDate(e.target.value)}
                  className="w-full border border-[#DDDBDA] rounded p-1.5 bg-white text-xs"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="bg-[#0F172A] hover:bg-slate-800 text-white font-semibold px-5 py-2.5 rounded-md inline-flex items-center gap-2 disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#FCD34D]" />}
              {loading ? 'Reading Form & Auto-Filling...' : 'Auto-Fill Form with AI'}
            </button>
          </div>
        </form>

        {(mappedFields.length > 0 || filledPdfBase64) && (
          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDDBDA] pb-3">
              <div>
                <h2 className="font-bold text-sm text-[#0F172A]">{formTitle}</h2>
                <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2">
                  <span>
                    {acroInfo && acroInfo.total > 0
                      ? `Interactive PDF: ${acroInfo.filled} of ${acroInfo.total} fields filled directly inside PDF`
                      : `Flat PDF: ${mappedFields.length} fields stamped directly onto PDF pages`}
                  </span>
                  {lastUsage && (
                    <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                      Tokens: {lastUsage.inputTokens.toLocaleString()} in / {lastUsage.outputTokens.toLocaleString()} out (~${lastUsage.costUsd.toFixed(4)})
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={refilling}
                  onClick={handleRefillMissing}
                  className="px-3 py-1.5 rounded bg-[#0F172A] hover:bg-slate-800 text-white font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {refilling ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FCD34D]" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5 text-[#FCD34D]" />
                  )}
                  {refilling ? 'Updating PDF...' : 'Apply Edits & Update PDF'}
                </button>
                <button
                  type="button"
                  onClick={copyAllFields}
                  className="px-3 py-1.5 rounded border border-[#DDDBDA] bg-white hover:bg-slate-50 font-semibold inline-flex items-center gap-1.5"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied!' : 'Copy All'}
                </button>
                {pdfPreviewUrl && (
                  <a
                    href={pdfPreviewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded border border-sky-200 bg-sky-50 hover:bg-sky-100 text-[#0176D3] font-semibold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open PDF
                  </a>
                )}
                {filledPdfBase64 && (
                  <button
                    type="button"
                    onClick={downloadPdf}
                    className="px-3.5 py-1.5 rounded bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] border border-[#D4A843] font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Filled PDF
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-4">
              {/* Top: Editable Auto-Filled & Missing Fields */}
              <div className="space-y-4">
                {missingFields.length > 0 && (
                  <div className="bg-[#FFFBEB] border border-[#D4A843] rounded-lg p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-xs text-[#92400E]">
                          Missing Fields ({missingFields.length}) — Type Below &amp; Click Update PDF
                        </div>
                        <div className="text-[11px] text-[#B45309]">
                          Jo fields blank reh gayi hain yahan likhein aur &ldquo;Apply Edits &amp; Update PDF&rdquo; dabayein.
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {missingFields.map((mf) => (
                        <div key={mf} className="bg-white border border-[#D4A843]/60 rounded p-2">
                          <label className="block text-[10px] font-bold text-[#92400E] uppercase mb-1">
                            {mf}
                          </label>
                          <input
                            placeholder={`Enter ${mf}...`}
                            value={missingValues[mf] || ''}
                            onChange={(e) =>
                              setMissingValues((prev) => ({ ...prev, [mf]: e.target.value }))
                            }
                            className="w-full border border-[#DDDBDA] rounded px-2 py-1 text-xs"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 border border-dashed border-[#D4A843] bg-white hover:bg-[#FEF3C7]/40 rounded px-3 py-1.5 cursor-pointer text-[#92400E] font-semibold text-[11px]">
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {missingDocs.length > 0
                            ? `${missingDocs.length} extra file(s) attached`
                            : 'Attach Extra Doc (PDF/Image)'}
                        </span>
                        <input
                          type="file"
                          multiple
                          accept=".pdf,image/jpeg,image/png,image/webp,image/gif"
                          className="hidden"
                          onChange={(e) => setMissingDocs(Array.from(e.target.files || []))}
                        />
                      </label>

                      <button
                        type="button"
                        disabled={refilling}
                        onClick={handleRefillMissing}
                        className="bg-[#0F172A] hover:bg-slate-800 text-white px-3 py-1.5 rounded-md font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                      >
                        {refilling ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5 text-[#FCD34D]" />
                        )}
                        {refilling ? 'Updating...' : 'Apply Edits & Update PDF'}
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Auto-Filled Fields ({mappedFields.length}) — Edit Any Value
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                    {mappedFields.map((field, idx) => (
                      <div key={idx} className="bg-[#F8FAFC] border border-[#DDDBDA] rounded p-2">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                          {field.label}
                        </label>
                        <input
                          value={field.value}
                          onChange={(e) => {
                            const val = e.target.value;
                            setMappedFields((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, value: val } : item))
                            );
                          }}
                          className="w-full border border-[#DDDBDA] rounded px-2 py-1 bg-white text-xs font-medium text-[#0F172A]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Bottom: Sejda-Style Interactive PDF Editor */}
              {(basePdfBase64 || filledPdfBase64) && (
                <InteractivePdfEditor
                  pdfBase64={(basePdfBase64 || filledPdfBase64)!}
                  initialPlacements={placements}
                  fileName={outputFileName}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </LightningShell>
  );
}
