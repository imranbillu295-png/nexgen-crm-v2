'use client';

import { LightningShell } from '@/components/LightningShell';
import { useEffect, useState } from 'react';
import { FileCheck2, Upload, Sparkles, Download, Copy, Loader2, Check } from 'lucide-react';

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
  const [emptyForm, setEmptyForm] = useState<File | null>(null);
  const [supportingDocs, setSupportingDocs] = useState<File[]>([]);
  const [extraDetails, setExtraDetails] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formTitle, setFormTitle] = useState('');
  const [acroInfo, setAcroInfo] = useState<{ total: number; filled: number } | null>(null);
  const [mappedFields, setMappedFields] = useState<MappedField[]>([]);
  const [filledPdfBase64, setFilledPdfBase64] = useState<string | null>(null);
  const [outputFileName, setOutputFileName] = useState('filled-form.pdf');
  const [copied, setCopied] = useState(false);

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
    setFilledPdfBase64(null);

    try {
      const fd = new FormData();
      fd.append('emptyForm', emptyForm);
      if (studentId) fd.append('studentId', studentId);
      if (extraDetails.trim()) fd.append('extraDetails', extraDetails);
      supportingDocs.forEach((doc) => fd.append('supportingDocs', doc));

      const res = await fetch('/api/form-filler', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to auto-fill form');
        return;
      }

      setFormTitle(data.formTitle || emptyForm.name);
      setAcroInfo({ total: data.acroFieldCount || 0, filled: data.filledAcroCount || 0 });
      setMappedFields(data.mappedFields || []);
      setFilledPdfBase64(data.filledPdfBase64 || null);
      setOutputFileName(data.fileName || 'filled-form.pdf');
    } catch {
      setError('Network error while auto-filling form.');
    } finally {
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
                2. Supporting Client Docs (Optional — Passport, IELTS, etc.)
              </label>
              <label className="flex items-center justify-center gap-2 border-2 border-dashed border-[#DDDBDA] bg-[#F8FAFC] hover:bg-slate-100 rounded-lg p-4 cursor-pointer text-slate-700 font-semibold">
                <Upload className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {supportingDocs.length > 0
                    ? `${supportingDocs.length} doc(s): ${supportingDocs.map((d) => d.name).join(', ')}`
                    : 'Optional: attach Passport / IELTS / Transcripts'}
                </span>
                <input
                  type="file"
                  multiple
                  accept=".pdf,image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => setSupportingDocs(Array.from(e.target.files || []))}
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="font-bold text-[#0F172A] block mb-1.5">
                3. Select CRM Student (Auto-loads full profile)
              </label>
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full border border-[#DDDBDA] rounded p-2.5 bg-white"
              >
                <option value="">-- Optional: Select Student from CRM --</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.firstName} {s.lastName} ({s.studentCode}) — {s.phone}
                  </option>
                ))}
              </select>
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

        {mappedFields.length > 0 && (
          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DDDBDA] pb-2.5">
              <div>
                <h2 className="font-bold text-sm text-[#0F172A]">{formTitle}</h2>
                <div className="text-[11px] text-slate-500">
                  {acroInfo && acroInfo.total > 0
                    ? `Interactive PDF: ${acroInfo.filled} of ${acroInfo.total} AcroForm fields filled directly inside PDF`
                    : `Mapped ${mappedFields.length} fields (summary page appended to PDF)`}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={copyAllFields}
                  className="px-3 py-1.5 rounded border border-[#DDDBDA] bg-white hover:bg-slate-50 font-semibold inline-flex items-center gap-1.5"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied!' : 'Copy All'}
                </button>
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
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
        )}
      </div>
    </LightningShell>
  );
}
