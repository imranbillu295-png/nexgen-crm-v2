'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { LightningShell } from '@/components/LightningShell';
import { Users, ShieldAlert, AlertTriangle, CheckCircle2, UserX, UserCheck, UserPlus, X, Trash2 } from 'lucide-react';
import { isSuperAdmin as checkStrictSuperAdmin, type SessionUser } from '@/lib/rbac';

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
  const isSuperAdmin = checkStrictSuperAdmin(currentUser);

  const [users, setUsers] = useState<UserRow[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'COUNSELLOR',
    branchId: '',
  });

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

  const createStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setBanner(null);
    setError(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newUser.name,
          email: newUser.email,
          password: newUser.password,
          role: newUser.role,
          branchId: newUser.branchId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to add staff');
      } else {
        setBanner(`New staff added: ${data.name} (${data.email}) as ${data.role}`);
        setNewUser({ name: '', email: '', password: '', role: 'COUNSELLOR', branchId: '' });
        setShowAddModal(false);
        await load();
      }
    } finally {
      setCreating(false);
    }
  };

  const deleteStaff = async (u: UserRow) => {
    if (!confirm(`Delete staff account "${u.name}" (${u.email}) permanently?`)) return;
    setSavingId(u.id);
    setBanner(null);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users?id=${encodeURIComponent(u.id)}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to delete user');
      } else {
        setBanner(`Deleted staff account: ${u.name} (${u.email}).`);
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
            <div className="text-xs font-semibold text-[#C59326] uppercase">Administration</div>
            <h1 className="text-xl font-bold flex items-center gap-2 text-slate-900">
              <Users className="w-5 h-5 text-[#C59326]" /> Users &amp; Access Control ({users.length})
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Super Admin only: add new staff, assign roles/branches, and activate or deactivate access.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="bg-[#C59326] hover:bg-[#A67919] text-white text-xs font-semibold px-3.5 py-2 rounded-lg shadow-sm flex items-center gap-1.5 transition"
          >
            <UserPlus className="w-4 h-4" /> Create Staff
          </button>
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
                      <div className="flex items-center gap-1.5">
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
                        <button
                          type="button"
                          title="Delete Staff"
                          disabled={savingId === u.id || u.id === currentUser?.id}
                          onClick={() => deleteStaff(u)}
                          className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#DDDBDA] rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="bg-[#0F172A] text-white px-4 py-3 flex items-center justify-between border-b-2 border-[#C59326]">
              <div className="font-bold text-sm flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#FCD34D]" /> Add New Staff Account
              </div>
              <button type="button" onClick={() => setShowAddModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={createStaff} className="p-4 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                <input
                  required
                  value={newUser.name}
                  onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                  placeholder="e.g. Ayesha Khan"
                  className="w-full border border-[#DDDBDA] rounded-md px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email *</label>
                <input
                  required
                  type="email"
                  data-nocaps="true"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  placeholder="staff@nexgenconsultants.com.au"
                  className="w-full border border-[#DDDBDA] rounded-md px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Password (min 6 chars) *</label>
                <input
                  required
                  type="password"
                  minLength={6}
                  data-nocaps="true"
                  value={newUser.password}
                  onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                  placeholder="Set initial login password"
                  className="w-full border border-[#DDDBDA] rounded-md px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Role</label>
                  <select
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                    className="w-full border border-[#DDDBDA] rounded-md px-2.5 py-2"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Branch</label>
                  <select
                    value={newUser.branchId}
                    onChange={(e) => setNewUser({ ...newUser, branchId: e.target.value })}
                    className="w-full border border-[#DDDBDA] rounded-md px-2.5 py-2"
                  >
                    <option value="">All / Global</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.code.replace(/_[a-z0-9]{4}$/i, '')})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-2 rounded-md border border-[#DDDBDA] text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="bg-[#C59326] hover:bg-[#A67919] text-white px-4 py-2 rounded-md font-semibold disabled:opacity-50"
                >
                  {creating ? 'Creating...' : 'Create Staff Access'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </LightningShell>
  );
}
