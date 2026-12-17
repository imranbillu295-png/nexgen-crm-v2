'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { LightningShell } from '@/components/LightningShell';
import { Users, ShieldAlert, AlertTriangle, CheckCircle2, UserX, UserCheck } from 'lucide-react';
import type { SessionUser } from '@/lib/rbac';

interface BranchOption {
  id: string;
  code: string;
  name: string;
}

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  branchId: string | null;
  branch: BranchOption | null;
  createdAt: string;
}

const ROLES = ['SUPER_ADMIN', 'BRANCH_MANAGER', 'COUNSELLOR', 'VISA_OFFICER', 'FRONT_DESK'];

export default function AdminUsersPage() {
  const { data: session, status: sessionStatus } = useSession();
  const currentUser = session?.user as SessionUser | undefined;
  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN';

  const [users, setUsers] = useState<UserRow[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const res = await fetch('/api/admin/users');
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users || []);
      setBranches(data.branches || []);
    }
  };

  useEffect(() => {
    if (isSuperAdmin) load();
  }, [isSuperAdmin]);

  const updateUser = async (id: string, patch: { role?: string; branchId?: string | null; active?: boolean }) => {
    setSavingId(id);
    setBanner(null);
    setError(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...patch }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to update user');
      } else {
        setBanner(`Updated ${data.name} (${data.email}).`);
        await load();
      }
    } finally {
      setSavingId(null);
    }
  };

  if (sessionStatus !== 'loading' && !isSuperAdmin) {
    return (
      <LightningShell>
        <div className="bg-white border border-rose-200 rounded-xl p-8 text-center max-w-lg mx-auto mt-10 shadow-sm">
          <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto mb-3" />
          <h1 className="text-lg font-bold text-slate-900">Super Admin Only</h1>
          <p className="text-xs text-slate-600 mt-1">
            User management is restricted to Super Admin accounts.
          </p>
        </div>
      </LightningShell>
    );
  }

  const flaggedSabrina = users.filter(
    (u) => u.name.toLowerCase().includes('sabrina') || u.email.toLowerCase().includes('sabrina')
  );

  return (
    <LightningShell>
      <div className="space-y-4">
        <div className="bg-white border border-[#DDDBDA] rounded-xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#0176D3] uppercase">Administration</div>
            <h1 className="text-xl font-bold flex items-center gap-2 text-slate-900">
              <Users className="w-5 h-5 text-[#0176D3]" /> Users &amp; Access Control ({users.length})
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage migrated staff roles, branch assignments, and active/inactive access.
            </p>
          </div>
        </div>

        {flaggedSabrina.length > 0 && (
          <div className="bg-amber-50 border border-amber-300 text-amber-900 rounded-xl p-4 text-xs flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Flagged Legacy User Detected (Not Auto-Deleted)</div>
              <p className="mt-0.5">
                {flaggedSabrina.map((u) => `${u.name} (${u.email}) — ${u.active ? 'ACTIVE' : 'INACTIVE'}`).join(', ')}.
                Deactivate this user below if they should no longer access the CRM.
              </p>
            </div>
          </div>
        )}

        {banner && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {banner}
          </div>
        )}

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" /> {error}
          </div>
        )}

        <div className="bg-white border border-[#DDDBDA] rounded-xl shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#DDDBDA] uppercase text-slate-600">
              <tr>
                <th className="p-3">Staff Name</th>
                <th className="p-3">Email</th>
                <th className="p-3">Role</th>
                <th className="p-3">Branch</th>
                <th className="p-3">Status</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F3F3]">
              {users.map((u) => {
                const isFlagged = u.name.toLowerCase().includes('sabrina') || u.email.toLowerCase().includes('sabrina');
                return (
                  <tr key={u.id} className={isFlagged ? 'bg-amber-50/50' : 'hover:bg-[#F8FAFC]'}>
                    <td className="p-3 font-bold text-[#032D60]">
                      {u.name}
                      {isFlagged && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-200 text-amber-900 text-[10px] font-semibold">
                          FLAGGED
                        </span>
                      )}
                    </td>
                    <td className="p-3 font-mono text-slate-600">{u.email}</td>
                    <td className="p-3">
                      <select
                        value={u.role}
                        disabled={savingId === u.id}
                        onChange={(e) => updateUser(u.id, { role: e.target.value })}
                        className="border border-[#DDDBDA] rounded px-2 py-1 text-[11px] bg-white"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3">
                      <select
                        value={u.branchId || ''}
                        disabled={savingId === u.id}
                        onChange={(e) => updateUser(u.id, { branchId: e.target.value || null })}
                        className="border border-[#DDDBDA] rounded px-2 py-1 text-[11px] bg-white"
                      >
                        <option value="">All Branches</option>
                        {branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          u.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {u.active ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </td>
                    <td className="p-3">
                      <button
                        type="button"
                        disabled={savingId === u.id || u.id === currentUser?.id}
                        onClick={() => updateUser(u.id, { active: !u.active })}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold disabled:opacity-40 ${
                          u.active
                            ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        {u.active ? (
                          <>
                            <UserX className="w-3.5 h-3.5" /> Deactivate
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-3.5 h-3.5" /> Reactivate
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </LightningShell>
  );
}
