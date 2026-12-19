'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

const COLORS = ['#C59326', '#0F172A', '#2E844A', '#D4A843', '#64748B', '#A67919'];

export function DashboardCharts({
  enquiriesBySource,
  enquiriesByStatus,
}: {
  enquiriesBySource: { name: string; count: number }[];
  enquiriesByStatus: { name: string; count: number }[];
}) {
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
        <h3 className="text-sm font-bold text-[#032D60] mb-3">Leads by Source</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={enquiriesBySource}>
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#C59326" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
        <h3 className="text-sm font-bold text-[#032D60] mb-3">Pipeline Stage Distribution</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={enquiriesByStatus}
                dataKey="count"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={85}
                label={({ name, value }) => `${name} (${value})`}
              >
                {enquiriesByStatus.map((_, index) => (
                  <Cell key={index} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
