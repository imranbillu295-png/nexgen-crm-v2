import { LightningShell } from '@/components/LightningShell';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { FileText, Link2 } from 'lucide-react';
import { ServerPaginationLinks } from '@/components/ServerPaginationLinks';

export default async function DocumentsPage({ searchParams }: { searchParams?: { page?: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect('/');
  const page = Math.max(1, Number(searchParams?.page || 1));

  const [docs, tokens] = await Promise.all([
    prisma.document.findMany({
      include: { student: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.uploadToken.findMany({
      include: { student: true },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
  ]);

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
          <div className="text-xs font-semibold text-[#0176D3] uppercase">Client Document Portal</div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#0176D3]" /> Documents &amp; Tokenized Upload Links
          </h1>
        </div>

        <div className="grid lg:grid-cols-2 gap-4">
          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2">
            <h3 className="font-bold text-sm text-[#032D60]">Uploaded Documents ({docs.length})</h3>
            {docs.slice((page - 1) * 15, page * 15).map((d) => (
              <div key={d.id} className="p-2.5 border border-[#F3F3F3] rounded text-xs flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold">{d.fileName}</div>
                  <div className="text-slate-500">
                    <Link href={`/students/${d.studentId}`} className="hover:underline text-[#0176D3] font-semibold">
                      {d.student.firstName} {d.student.lastName}
                    </Link>{' '}
                    • {d.category}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400">{d.uploadedBy}</span>
                  {d.fileUrl && (
                    <a
                      href={d.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2 py-1 rounded bg-sky-50 border border-sky-200 text-[#0176D3] hover:bg-sky-100 font-semibold text-[11px]"
                    >
                      Open
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2">
            <h3 className="font-bold text-sm text-[#032D60]">Active Client Upload Links</h3>
            {tokens.map((t) => (
              <div key={t.id} className="p-2.5 border border-[#F3F3F3] rounded text-xs flex items-center justify-between">
                <div>
                  <div className="font-bold">
                    {t.student.firstName} {t.student.lastName}
                  </div>
                  <div className="text-slate-400 font-mono text-[11px]">/upload/{t.token}</div>
                </div>
                <Link
                  href={`/upload/${t.token}`}
                  target="_blank"
                  className="text-[#0176D3] font-semibold flex items-center gap-1"
                >
                  <Link2 className="w-3.5 h-3.5" /> Open
                </Link>
              </div>
            ))}
          </div>
        </div>
        <ServerPaginationLinks total={docs.length} page={page} pageSize={15} basePath="/documents" />
      </div>
    </LightningShell>
  );
}
