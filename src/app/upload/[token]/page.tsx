'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { UploadCloud, CheckCircle2, ShieldCheck } from 'lucide-react';

export default function ClientUploadPortalPage() {
  const params = useParams<{ token: string }>();
  const [info, setInfo] = useState<{ student: { firstName: string; lastName: string; studentCode: string } } | null>(null);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('PASSPORT');
  const [file, setFile] = useState<File | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch(`/api/upload/${params.token}`)
      .then((r) => (r.ok ? r.json() : Promise.reject('Invalid or expired link')))
      .then(setInfo)
      .catch((e) => setError(String(e)));
  }, [params.token]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setError('');
    const fd = new FormData();
    fd.append('file', file);
    fd.append('category', category);
    const res = await fetch(`/api/upload/${params.token}`, { method: 'POST', body: fd });
    if (res.ok) {
      setDone(true);
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error || 'Upload failed. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F3F3] flex items-center justify-center p-4">
      <div className="bg-white border border-[#DDDBDA] rounded-xl max-w-md w-full p-6 shadow-lg space-y-4">
        <div className="pb-2 border-b border-slate-100 flex items-center justify-between gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/nexgen-logo.png" alt="NexGen Consultants" className="h-9 w-auto object-contain" />
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0176D3] bg-sky-50 px-2.5 py-1 rounded-full">
            <ShieldCheck className="w-3.5 h-3.5" /> Secure Portal
          </span>
        </div>

        {error && <div className="p-3 bg-red-50 text-red-700 text-xs rounded">{error}</div>}

        {info && !done && (
          <form onSubmit={handleUpload} className="space-y-4">
            <div className="p-3 bg-sky-50 border border-sky-200 rounded text-xs">
              Uploading for:{' '}
              <span className="font-bold text-[#032D60]">
                {info.student.firstName} {info.student.lastName} ({info.student.studentCode})
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Document Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full border border-[#DDDBDA] rounded p-2 text-xs"
              >
                <option value="PASSPORT">PASSPORT</option>
                <option value="COE">COE</option>
                <option value="TRANSCRIPT">ACADEMIC TRANSCRIPT</option>
                <option value="VISA">VISA GRANT / NOTICE</option>
                <option value="OTHER">OTHER</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Select File</label>
              <input
                type="file"
                required
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="w-full text-xs border border-[#DDDBDA] rounded p-2"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-[#0176D3] text-white py-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-2"
            >
              <UploadCloud className="w-4 h-4" /> Upload Document Securely
            </button>
          </form>
        )}

        {done && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-[#2E844A] mx-auto" />
            <div className="font-bold text-sm text-emerald-900">Document Uploaded!</div>
            <p className="text-xs text-emerald-700">
              Your counsellor at NexGen Consultants has received your file.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
