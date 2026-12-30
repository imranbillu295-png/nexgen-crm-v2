'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import {
  UploadCloud,
  CheckCircle2,
  ShieldCheck,
  Loader2,
  FileText,
  AlertCircle,
  Lock,
} from 'lucide-react';

interface UploadedDocItem {
  id: string;
  category: string;
  fileName: string;
  createdAt: string;
}

interface PortalInfo {
  student: {
    firstName: string;
    lastName: string;
    studentCode: string;
    documents?: UploadedDocItem[];
  };
}

const CATEGORIES = [
  { value: 'PASSPORT', label: 'Passport' },
  { value: 'COE', label: 'CoE (Confirmation of Enrolment)' },
  { value: 'TRANSCRIPT', label: 'Academic Transcript / Marksheet' },
  { value: 'VISA', label: 'Visa Grant / Notice' },
  { value: 'ENGLISH', label: 'IELTS / PTE / English Test' },
  { value: 'FINANCIAL', label: 'Financial / Bank Document' },
  { value: 'OTHER', label: 'Other Document' },
];

export default function ClientUploadPortalPage() {
  const params = useParams<{ token: string }>();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [info, setInfo] = useState<PortalInfo | null>(null);
  const [loadingInfo, setLoadingInfo] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [category, setCategory] = useState('PASSPORT');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDocItem[]>([]);

  useEffect(() => {
    setLoadingInfo(true);
    fetch(`/api/upload/${params.token}`)
      .then(async (r) => {
        if (!r.ok) {
          const data = await r.json().catch(() => ({}));
          throw new Error(data.error || 'Upload link is invalid or expired.');
        }
        return r.json();
      })
      .then((data: PortalInfo) => {
        setInfo(data);
        setUploadedDocs(data.student?.documents || []);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoadingInfo(false));
  }, [params.token]);

  const handleFileChange = (selected: File | null) => {
    if (uploading) return;
    setError('');
    setSuccessMsg('');
    if (selected && selected.size > 20 * 1024 * 1024) {
      setError('File is too large. Maximum allowed size is 20 MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setFile(null);
      return;
    }
    setFile(selected);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploading || !file) return;

    setUploading(true);
    setError('');
    setSuccessMsg('');

    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('category', category);

      const res = await fetch(`/api/upload/${params.token}`, {
        method: 'POST',
        body: fd,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Upload failed. Please try again.');
      }

      setUploadedDocs((prev) => [
        {
          id: data.id || String(Date.now()),
          category: data.category || category,
          fileName: data.fileName || file.name.toUpperCase(),
          createdAt: data.createdAt || new Date().toISOString(),
        },
        ...prev,
      ]);
      setSuccessMsg(`"${file.name}" uploaded successfully! You can now upload your next document.`);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F1F5F9] via-[#F8FAFC] to-[#E2E8F0] flex items-center justify-center p-4">
      <div className="bg-white border border-[#DDDBDA] rounded-2xl max-w-lg w-full shadow-xl overflow-hidden">
        {/* Top Brand Header */}
        <div className="bg-[#0F172A] px-6 py-4 border-b-2 border-[#C59326] flex items-center justify-between gap-3">
          <div className="bg-white/95 px-2.5 py-1.5 rounded-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/nexgen-logo.png" alt="NexGen Consultants" className="h-8 w-auto object-contain" />
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#FCD34D] bg-white/10 border border-[#C59326]/40 px-3 py-1 rounded-full">
            <ShieldCheck className="w-3.5 h-3.5" /> Secure Document Portal
          </span>
        </div>

        <div className="p-6 space-y-4">
          {loadingInfo && (
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
              <Loader2 className="w-6 h-6 animate-spin text-[#C59326]" />
              <span>Verifying your secure upload link...</span>
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#2E844A]" />
              <span>{successMsg}</span>
            </div>
          )}

          {info && (
            <>
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                    Student Profile
                  </div>
                  <div className="text-sm font-bold text-[#0F172A]">
                    {info.student.firstName} {info.student.lastName}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-md bg-[#FEF3C7] text-[#92400E] border border-[#D4A843]/40 font-mono text-xs font-bold">
                  {info.student.studentCode}
                </span>
              </div>

              {uploading && (
                <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl flex items-center gap-3 text-amber-900 text-xs">
                  <Loader2 className="w-5 h-5 animate-spin text-[#C59326] shrink-0" />
                  <div>
                    <div className="font-bold">Uploading your document... Please wait</div>
                    <div className="text-[11px] text-amber-700">
                      Do not close this page or upload another file until this upload completes.
                    </div>
                  </div>
                </div>
              )}

              <form onSubmit={handleUpload} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
                    1. Select Document Category
                  </label>
                  <select
                    value={category}
                    disabled={uploading}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full border border-[#DDDBDA] rounded-lg px-3 py-2.5 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#C59326]/40 disabled:bg-slate-100 disabled:cursor-not-allowed"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
                    2. Choose File (PDF, JPG, PNG — Max 20 MB)
                  </label>
                  <label
                    className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-5 text-center transition ${
                      uploading
                        ? 'border-slate-200 bg-slate-100 cursor-not-allowed opacity-60'
                        : file
                        ? 'border-[#C59326] bg-[#FFFBEB]/60 cursor-pointer'
                        : 'border-slate-300 hover:border-[#C59326] bg-slate-50/70 cursor-pointer'
                    }`}
                  >
                    <UploadCloud className={`w-7 h-7 mb-1.5 ${file ? 'text-[#C59326]' : 'text-slate-400'}`} />
                    <span className="text-xs font-semibold text-[#0F172A]">
                      {uploading
                        ? 'Upload in progress...'
                        : file
                        ? file.name
                        : 'Click to select a document'}
                    </span>
                    <span className="text-[11px] text-slate-500 mt-0.5">
                      {file
                        ? `${(file.size / 1024 / 1024).toFixed(2)} MB • Ready to upload`
                        : 'Upload one file at a time'}
                    </span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      required
                      disabled={uploading}
                      accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"
                      onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={uploading || !file}
                  className="w-full bg-[#0F172A] hover:bg-[#1E293B] disabled:bg-slate-300 text-white py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition shadow-sm cursor-pointer disabled:cursor-not-allowed"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#FCD34D]" />
                      Uploading... Please wait
                    </>
                  ) : (
                    <>
                      <UploadCloud className="w-4 h-4 text-[#FCD34D]" />
                      Upload Document Securely
                    </>
                  )}
                </button>
              </form>

              {uploadedDocs.length > 0 && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <span>Uploaded Documents ({uploadedDocs.length})</span>
                    <span className="inline-flex items-center gap-1 text-emerald-700 normal-case font-semibold">
                      <Lock className="w-3 h-3" /> Encrypted
                    </span>
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                    {uploadedDocs.map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between gap-2 p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-3.5 h-3.5 text-[#0176D3] shrink-0" />
                          <span className="font-medium text-[#0F172A] truncate">{d.fileName}</span>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                          {d.category}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
