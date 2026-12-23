'use client';

import { LightningShell } from '@/components/LightningShell';
import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { FileText, Trash2, Sparkles, Upload, X, Loader2 } from 'lucide-react';
import { MonthFilterBar, matchesMonth } from '@/components/MonthFilterBar';
import { PaginationBar, paginate } from '@/components/PaginationBar';
import type { SessionUser } from '@/lib/rbac';

interface AppRow {
  id: string;
  offerStatus: string;
  coeStatus: string;
  tuitionStatus: string;
  referenceNo: string | null;
  createdAt: string;
  studentId?: string;
  student: { id?: string; firstName: string; lastName: string; studentCode: string };
  provider: { name: string };
  course: { name: string };
  intake: { label: string } | null;
}

export default function ApplicationsPage() {
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'BRANCH_MANAGER';
  const [apps, setApps] = useState<AppRow[]>([]);
  const [coeFilter, setCoeFilter] = useState('ALL');
  const [monthFilter, setMonthFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [showIntakeModal, setShowIntakeModal] = useState(false);
  const [intakeLoading, setIntakeLoading] = useState(false);
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const [intakeSuccess, setIntakeSuccess] = useState<string | null>(null);
  const [driveUrls, setDriveUrls] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [intakeFiles, setIntakeFiles] = useState<File[]>([]);

  const load = async () => {
    const res = await fetch('/api/applications');
    if (res.ok) setApps(await res.json());
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const coe = params.get('coeStatus');
    const m = params.get('month');
    if (coe) setCoeFilter(coe.toUpperCase());
    if (m) setMonthFilter(m);
    load();
  }, []);

  const updateApp = async (id: string, patch: Partial<AppRow>) => {
    await fetch('/api/applications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...patch }),
    });
    load();
  };

  const deleteApp = async (id: string) => {
    if (!confirm('Delete this application?')) return;
    await fetch(`/api/applications?id=${id}`, { method: 'DELETE' });
    load();
  };

  const submitIntake = async (e: React.FormEvent) => {
    e.preventDefault();
    setIntakeLoading(true);
    setIntakeError(null);
    setIntakeSuccess(null);
    try {
      const fd = new FormData();
      fd.append('driveUrls', driveUrls);
      fd.append('senderEmail', senderEmail);
      fd.append('emailSubject', emailSubject);
      fd.append('emailBody', emailBody);
      intakeFiles.forEach((f) => fd.append('files', f));

      const res = await fetch('/api/applications/intake', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setIntakeError(data.error || 'Failed to process intake');
      } else {
        setIntakeSuccess(
          `Created admission for ${data.student?.firstName || ''} ${data.student?.lastName || ''} with ${data.documentsCount ?? 0} document(s).`
        );
        setDriveUrls('');
        setSenderEmail('');
        setEmailSubject('');
        setEmailBody('');
        setIntakeFiles([]);
        load();
      }
    } catch {
      setIntakeError('Network error while processing intake');
    } finally {
      setIntakeLoading(false);
    }
  };

  const filteredApps = apps.filter((a) => {
    if (coeFilter !== 'ALL' && a.coeStatus.toUpperCase() !== coeFilter) return false;
    return matchesMonth(a.createdAt, monthFilter);
  });

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#0176D3] uppercase">College Operations</div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#0176D3]" /> Applications &amp; CoE Tracker ({filteredApps.length})
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setIntakeError(null);
                setIntakeSuccess(null);
                setShowIntakeModal(true);
              }}
              className="bg-[#FEE2E2] hover:bg-[#FECACA] text-[#B91C1C] border border-[#FCA5A5] px-3 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1.5 mr-1"
            >
              <Sparkles className="w-3.5 h-3.5" /> Email / Drive Auto-Fill
            </button>
            {['ALL', 'PENDING', 'RECEIVED', 'CANCELLED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setCoeFilter(st);
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                  coeFilter === st
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-slate-700 border-[#DDDBDA] hover:bg-slate-50'
                }`}
              >
                {st === 'ALL' ? 'All CoE' : `CoE: ${st}`}
              </button>
            ))}
          </div>
        </div>

        <MonthFilterBar
          items={apps}
          getDate={(a) => a.createdAt}
          selectedMonth={monthFilter}
          onSelectMonth={(m) => {
            setMonthFilter(m);
            setPage(1);
          }}
        />

        <div className="bg-white border border-[#DDDBDA] rounded-lg shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#DDDBDA] uppercase text-slate-600">
              <tr>
                <th className="p-3">Ref #</th>
                <th className="p-3">Student</th>
                <th className="p-3">Provider &amp; Course</th>
                <th className="p-3">Intake</th>
                <th className="p-3">Offer Status</th>
                <th className="p-3">CoE Status</th>
                <th className="p-3">Tuition</th>
                {isAdmin && <th className="p-3">Delete</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F3F3]">
              {paginate(filteredApps, page, pageSize).map((a) => (
                <tr key={a.id} className="hover:bg-[#F8FAFC]">
                  <td className="p-3 font-mono font-semibold">{a.referenceNo || '--'}</td>
                  <td className="p-3 font-bold text-[#032D60]">
                    <Link href={`/students/${a.student.id || a.studentId}`} className="hover:underline text-[#0176D3]">
                      {a.student.firstName} {a.student.lastName}
                    </Link>
                    <div className="text-[10px] font-mono text-slate-400">{a.student.studentCode}</div>
                  </td>
                  <td className="p-3">
                    <div className="font-semibold">{a.course.name}</div>
                    <div className="text-slate-400">{a.provider.name}</div>
                  </td>
                  <td className="p-3">{a.intake?.label || '--'}</td>
                  <td className="p-3">
                    {isAdmin ? (
                      <select
                        value={a.offerStatus}
                        onChange={(e) => updateApp(a.id, { offerStatus: e.target.value })}
                        className="border border-[#DDDBDA] rounded px-2 py-1 text-[11px]"
                      >
                        {['APPLIED', 'CONDITIONAL_OFFER', 'FULL_OFFER', 'REJECTED'].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium text-[11px]">
                        {a.offerStatus}
                      </span>
                    )}
                  </td>
                  <td className="p-3">
                    {isAdmin ? (
                      <select
                        value={a.coeStatus}
                        onChange={(e) => updateApp(a.id, { coeStatus: e.target.value })}
                        className="border border-[#DDDBDA] rounded px-2 py-1 text-[11px]"
                      >
                        {['PENDING', 'RECEIVED', 'CANCELLED'].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium text-[11px]">
                        {a.coeStatus}
                      </span>
                    )}
                  </td>
                  <td className="p-3">
                    {isAdmin ? (
                      <select
                        value={a.tuitionStatus}
                        onChange={(e) => updateApp(a.id, { tuitionStatus: e.target.value })}
                        className="border border-[#DDDBDA] rounded px-2 py-1 text-[11px]"
                      >
                        {['PENDING', 'PARTIAL', 'PAID'].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium text-[11px]">
                        {a.tuitionStatus}
                      </span>
                    )}
                  </td>
                  {isAdmin && (
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() => deleteApp(a.id)}
                        title="Delete Application"
                        className="text-red-600 hover:bg-red-50 p-1.5 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          total={filteredApps.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />

        {showIntakeModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <form
              onSubmit={submitIntake}
              className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
            >
              <div className="bg-[#0F172A] text-white px-5 py-3.5 flex justify-between items-center border-b-2 border-[#FCA5A5]">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#FCA5A5]" /> AI Email &amp; Google Drive Admission Auto-Fill
                </h2>
                <button type="button" onClick={() => setShowIntakeModal(false)}>
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-3.5 text-xs">
                <p className="text-slate-600">
                  Paste Google Drive link(s), email text, or upload documents (Passport, Marksheets, IELTS/PTE, CoE/Offer). AI will download the files, save them to Student Documents, and auto-fill the Admission Application for review.
                </p>

                {intakeError && (
                  <div className="p-2.5 rounded bg-red-50 border border-red-200 text-red-700 font-medium">
                    {intakeError}
                  </div>
                )}
                {intakeSuccess && (
                  <div className="p-2.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium">
                    {intakeSuccess}
                  </div>
                )}

                <div>
                  <label className="font-semibold block mb-1">Google Drive Link(s) (File or Public Folder)</label>
                  <textarea
                    rows={2}
                    placeholder="https://drive.google.com/file/d/... or https://drive.google.com/drive/folders/..."
                    value={driveUrls}
                    onChange={(e) => setDriveUrls(e.target.value)}
                    className="w-full border border-[#DDDBDA] rounded p-2"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1">Sender Email (Optional)</label>
                    <input
                      type="email"
                      placeholder="student@example.com"
                      value={senderEmail}
                      onChange={(e) => setSenderEmail(e.target.value)}
                      className="w-full border border-[#DDDBDA] rounded p-2"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Email Subject (Optional)</label>
                    <input
                      placeholder="Admission Documents - Name"
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      className="w-full border border-[#DDDBDA] rounded p-2"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold block mb-1">Email Body / Notes (Optional — Drive links inside are auto-detected)</label>
                  <textarea
                    rows={3}
                    placeholder="Paste email message here..."
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    className="w-full border border-[#DDDBDA] rounded p-2"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1">Upload Email Attachments (PDF / JPG / PNG, up to 8)</label>
                  <label className="flex items-center justify-center gap-2 border-2 border-dashed border-[#FCA5A5] bg-[#FEF2F2]/50 hover:bg-[#FEF2F2] rounded-lg p-4 cursor-pointer text-[#B91C1C] font-semibold">
                    <Upload className="w-4 h-4" />
                    <span>
                      {intakeFiles.length > 0
                        ? `${intakeFiles.length} file(s) selected: ${intakeFiles.map((f) => f.name).join(', ')}`
                        : 'Click to select PDF or image documents'}
                    </span>
                    <input
                      type="file"
                      multiple
                      accept=".pdf,image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => setIntakeFiles(Array.from(e.target.files || []))}
                    />
                  </label>
                </div>
              </div>

              <div className="p-4 border-t border-[#DDDBDA] flex justify-end gap-2 bg-[#F8FAFC]">
                <button
                  type="button"
                  onClick={() => setShowIntakeModal(false)}
                  className="px-4 py-2 text-xs border rounded-md bg-white"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={intakeLoading}
                  className="px-4 py-2 text-xs bg-[#FEE2E2] hover:bg-[#FECACA] text-[#B91C1C] border border-[#FCA5A5] font-semibold rounded-md flex items-center gap-1.5 disabled:opacity-60"
                >
                  {intakeLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Processing...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" /> Scan, Save &amp; Auto-Fill Admission
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </LightningShell>
  );
}
