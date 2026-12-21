import { LightningShell } from '@/components/LightningShell';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { BookOpen } from 'lucide-react';
import { ServerPaginationLinks } from '@/components/ServerPaginationLinks';

export default async function CoursesPage({ searchParams }: { searchParams?: { page?: string } }) {
  const user = await getCurrentUser();
  if (!user) redirect('/');
  const page = Math.max(1, Number(searchParams?.page || 1));

  const courses = await prisma.course.findMany({
    include: { provider: true, intakes: true },
    orderBy: { name: 'asc' },
  });

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
          <div className="text-xs font-semibold text-[#0176D3] uppercase">Academic Catalog</div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#0176D3]" /> Courses ({courses.length})
          </h1>
        </div>
        <div className="bg-white border border-[#DDDBDA] rounded-lg shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#DDDBDA] uppercase text-slate-600">
              <tr>
                <th className="p-3">Course Name</th>
                <th className="p-3">Provider</th>
                <th className="p-3">CRICOS</th>
                <th className="p-3">Level</th>
                <th className="p-3">Duration</th>
                <th className="p-3">Tuition Fee</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F3F3]">
              {courses.slice((page - 1) * 15, page * 15).map((c) => (
                <tr key={c.id}>
                  <td className="p-3 font-bold text-[#032D60]">{c.name}</td>
                  <td className="p-3">{c.provider.name}</td>
                  <td className="p-3 font-mono">{c.cricosCode || '--'}</td>
                  <td className="p-3">{c.level}</td>
                  <td className="p-3">{c.durationWks} weeks</td>
                  <td className="p-3 font-semibold">${c.tuitionFee.toLocaleString()} AUD</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ServerPaginationLinks total={courses.length} page={page} pageSize={15} basePath="/courses" />
      </div>
    </LightningShell>
  );
}
