'use client';

import { LightningShell } from '@/components/LightningShell';
import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { canAccessFinancials, type SessionUser } from '@/lib/rbac';
import {
  DollarSign,
  FileDown,
  Plus,
  Trash2,
  Pencil,
  Landmark,
  X,
  TrendingUp,
  ShieldAlert,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

interface InvoiceItemRow {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

interface BankAccountRow {
  id: string;
  bankName: string;
  accountName: string;
  bsbOrIfsc: string;
  accountNumber: string;
  payId: string | null;
  currency: string;
  status: string;
  balance: number;
}

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  status: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  notes: string | null;
  bankAccountId: string | null;
  bankAccount: BankAccountRow | null;
  student: { id: string; firstName: string; lastName: string; studentCode: string };
  branch: { name: string };
  items: InvoiceItemRow[];
}

interface StudentOption {
  id: string;
  firstName: string;
  lastName: string;
  studentCode: string;
}

interface Summary {
  totalBilled: number;
  totalCollected: number;
  totalPending: number;
  monthlyBreakdown: { month: string; billed: number; collected: number; pending: number }[];
}

const AU_BANKS = [
  'Commonwealth Bank (CBA)',
  'ANZ Bank',
  'Westpac',
  'National Australia Bank (NAB)',
  'Macquarie Bank',
  'ING Australia',
  'Bendigo Bank',
  'Bank of Queensland (BOQ)',
  'Suncorp Bank',
  'St.George Bank',
  'Other Australian Bank',
];

export default function FinancialsPage() {
  const { data: session, status: sessionStatus } = useSession();
  const currentUser = session?.user as SessionUser | undefined;
  const allowed = canAccessFinancials(currentUser);

  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [summary, setSummary] = useState<Summary>({
    totalBilled: 0,
    totalCollected: 0,
    totalPending: 0,
    monthlyBreakdown: [],
  });
  const [banks, setBanks] = useState<BankAccountRow[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [tab, setTab] = useState<'INVOICES' | 'BANKS'>('INVOICES');

  const [showInvModal, setShowInvModal] = useState(false);
  const [editingInvId, setEditingInvId] = useState<string | null>(null);
  const [invForm, setInvForm] = useState({
    studentId: '',
    dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    paidAmount: 0,
    bankAccountId: '',
    notes: '',
  });
  const [invItems, setInvItems] = useState([{ description: 'Consultancy Processing Fee', quantity: 1, unitPrice: 550 }]);

  const [showBankModal, setShowBankModal] = useState(false);
  const [editingBankId, setEditingBankId] = useState<string | null>(null);
  const [bankForm, setBankForm] = useState({
    bankName: '',
    accountName: '',
    bsbOrIfsc: '',
    accountNumber: '',
    payId: '',
    currency: 'AUD',
    status: 'LINKED',
    balance: 0,
  });

  const load = async () => {
    const [iRes, bRes, sRes] = await Promise.all([
      fetch('/api/invoices'),
      fetch('/api/bank-accounts'),
      fetch('/api/students'),
    ]);
    if (iRes.ok) {
      const data = await iRes.json();
      setInvoices(data.invoices || []);
      setSummary(data.summary || { totalBilled: 0, totalCollected: 0, totalPending: 0, monthlyBreakdown: [] });
    }
    if (bRes.ok) {
      const bData = await bRes.json();
      setBanks(bData);
      if (bData.length > 0 && !invForm.bankAccountId) {
        setInvForm((f) => ({ ...f, bankAccountId: bData[0].id }));
      }
    }
    if (sRes.ok) {
      const sData = await sRes.json();
      setStudents(sData);
      if (sData.length > 0 && !invForm.studentId) {
        setInvForm((f) => ({ ...f, studentId: sData[0].id }));
      }
    }
  };

  useEffect(() => {
    if (allowed) load();
  }, [allowed]);

  if (sessionStatus !== 'loading' && !allowed) {
    return (
      <LightningShell>
        <div className="bg-white border border-rose-200 rounded-xl p-8 text-center max-w-lg mx-auto mt-10 shadow-sm">
          <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto mb-3" />
          <h1 className="text-lg font-bold text-slate-900">Super Admin Only</h1>
          <p className="text-xs text-slate-600 mt-1">
            Invoices &amp; Financials are restricted to Super Admin accounts.
          </p>
        </div>
      </LightningShell>
    );
  }

  const saveInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/invoices', {
      method: editingInvId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        editingInvId
          ? { id: editingInvId, ...invForm }
          : { ...invForm, items: invItems }
      ),
    });
    if (res.ok) {
      setShowInvModal(false);
      setEditingInvId(null);
      load();
    }
  };

  const deleteInvoice = async (id: string) => {
    if (!confirm('Delete this invoice?')) return;
    await fetch(`/api/invoices?id=${id}`, { method: 'DELETE' });
    load();
  };

  const saveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/bank-accounts', {
      method: editingBankId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editingBankId ? { id: editingBankId, ...bankForm } : bankForm),
    });
    if (res.ok) {
      setShowBankModal(false);
      setEditingBankId(null);
      load();
    }
  };

  const deleteBank = async (id: string) => {
    if (!confirm('Disconnect & delete this bank account?')) return;
    await fetch(`/api/bank-accounts?id=${id}`, { method: 'DELETE' });
    load();
  };

  const totalAudBankBalance = banks
    .filter((b) => b.currency === 'AUD')
    .reduce((s, b) => s + b.balance, 0);

  return (
    <LightningShell>
      <div className="space-y-4">
        {/* Header */}
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm flex flex-wrap justify-between items-center gap-3">
          <div>
            <div className="text-xs font-semibold text-[#C59326] uppercase">
              Company Revenue • Invoices • Bank Linking (SUPER_ADMIN)
            </div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-[#2E844A]" /> Financials, Invoices &amp; Bank Accounts
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingBankId(null);
                setBankForm({
                  bankName: AU_BANKS[0],
                  accountName: '',
                  bsbOrIfsc: '',
                  accountNumber: '',
                  payId: '',
                  currency: 'AUD',
                  status: 'LINKED',
                  balance: 0,
                });
                setShowBankModal(true);
              }}
              className="bg-[#0F172A] text-white px-3 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5"
            >
              <Landmark className="w-3.5 h-3.5 text-[#FCD34D]" /> Link Bank Account
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingInvId(null);
                setInvItems([{ description: 'Consultancy Processing Fee', quantity: 1, unitPrice: 550 }]);
                setShowInvModal(true);
              }}
              className="bg-[#C59326] hover:bg-[#A67919] text-white px-3 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Create Invoice
            </button>
          </div>
        </div>

        {/* Monthly Revenue KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
            <div className="text-xs text-slate-500 font-semibold">Total Billed</div>
            <div className="text-2xl font-bold text-[#0F172A] mt-1">
              ${summary.totalBilled.toLocaleString()} AUD
            </div>
          </div>
          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
            <div className="text-xs text-slate-500 font-semibold">Total Collected</div>
            <div className="text-2xl font-bold text-[#2E844A] mt-1">
              ${summary.totalCollected.toLocaleString()} AUD
            </div>
          </div>
          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
            <div className="text-xs text-slate-500 font-semibold">Pending / Due</div>
            <div className="text-2xl font-bold text-[#A67919] mt-1">
              ${summary.totalPending.toLocaleString()} AUD
            </div>
          </div>
          <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
            <div className="text-xs text-slate-500 font-semibold">Linked Bank Balance (AUD)</div>
            <div className="text-2xl font-bold text-[#0176D3] mt-1">
              ${totalAudBankBalance.toLocaleString()} AUD
            </div>
          </div>
        </div>

        {/* Monthly Revenue Chart */}
        <div className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm">
          <div className="flex items-center gap-2 font-bold text-sm text-[#0F172A] mb-3">
            <TrendingUp className="w-4 h-4 text-[#C59326]" /> Monthly Company Revenue (Billed vs Collected)
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.monthlyBreakdown}>
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="billed" name="Billed ($)" fill="#0F172A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="collected" name="Collected ($)" fill="#2E844A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="pending" name="Pending ($)" fill="#C59326" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('INVOICES')}
            className={`px-4 py-2 rounded-md text-xs font-semibold border ${
              tab === 'INVOICES' ? 'bg-[#0F172A] text-white border-[#0F172A]' : 'bg-white border-[#DDDBDA]'
            }`}
          >
            Invoices ({invoices.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('BANKS')}
            className={`px-4 py-2 rounded-md text-xs font-semibold border ${
              tab === 'BANKS' ? 'bg-[#0F172A] text-white border-[#0F172A]' : 'bg-white border-[#DDDBDA]'
            }`}
          >
            Linked Bank Accounts ({banks.length})
          </button>
        </div>

        {/* Invoices Tab */}
        {tab === 'INVOICES' && (
          <div className="space-y-3">
            {invoices.map((inv) => (
              <div key={inv.id} className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2 text-xs">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <span className="font-mono font-bold text-[#A67919]">{inv.invoiceNumber}</span>
                    <span className="mx-2">•</span>
                    <span className="font-bold text-[#0F172A]">
                      {inv.student.firstName} {inv.student.lastName}
                    </span>
                    <span className="ml-2 text-slate-400">({inv.branch.name})</span>
                    {inv.bankAccount && (
                      <span className="ml-2 text-[#0176D3] font-semibold">
                        • Bank: {inv.bankAccount.bankName}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">
                      Paid ${inv.paidAmount.toFixed(2)} / ${inv.totalAmount.toFixed(2)} AUD
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">
                      {inv.status}
                    </span>
                    <a
                      href={`/api/invoices/${inv.id}/pdf`}
                      target="_blank"
                      className="bg-[#0F172A] text-white px-2.5 py-1 rounded font-semibold flex items-center gap-1"
                    >
                      <FileDown className="w-3.5 h-3.5" /> PDF
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingInvId(inv.id);
                        setInvForm({
                          studentId: inv.student.id,
                          dueDate: inv.dueDate,
                          paidAmount: inv.paidAmount,
                          bankAccountId: inv.bankAccountId || banks[0]?.id || '',
                          notes: inv.notes || '',
                        });
                        setShowInvModal(true);
                      }}
                      title="Record Payment / Edit Invoice"
                      className="text-[#0176D3] hover:bg-sky-50 p-1.5 rounded"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteInvoice(inv.id)}
                      title="Delete Invoice"
                      className="text-red-600 hover:bg-red-50 p-1.5 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="bg-[#F8FAFC] rounded p-2 space-y-1">
                  {inv.items.map((it) => (
                    <div key={it.id} className="flex justify-between">
                      <span>{it.description} (x{it.quantity})</span>
                      <span className="font-semibold">${it.amount.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Linked Bank Accounts Tab */}
        {tab === 'BANKS' && (
          <div className="space-y-3">
            <div className="p-3 bg-[#FFFBEB] border border-[#D4A843] rounded-lg text-xs text-[#92400E]">
              <strong>Australian Bank Linking (BSB + Account # + NPP PayID):</strong> Apne Australian business bank accounts (CBA, ANZ, Westpac, NAB, etc.) link karein aur har AUD Invoice payment ke saath reconcile karein. Live automatic Australian bank feed ke liye <strong>Basiq / Xero / Stripe AU</strong> connect kiya ja sakta hai.
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              {banks.map((b) => (
                <div key={b.id} className="bg-white border border-[#DDDBDA] rounded-lg p-4 shadow-sm space-y-2 text-xs">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="font-bold text-sm text-[#0F172A]">{b.bankName}</div>
                      <div className="text-slate-500">{b.accountName}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                        {b.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingBankId(b.id);
                          setBankForm({
                            bankName: b.bankName,
                            accountName: b.accountName,
                            bsbOrIfsc: b.bsbOrIfsc,
                            accountNumber: b.accountNumber,
                            payId: b.payId || '',
                            currency: b.currency,
                            status: b.status,
                            balance: b.balance,
                          });
                          setShowBankModal(true);
                        }}
                        className="text-[#0176D3] hover:bg-sky-50 p-1 rounded"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBank(b.id)}
                        className="text-red-600 hover:bg-red-50 p-1 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#F3F3F3]">
                    <div><span className="text-slate-400">BSB:</span> <strong>{b.bsbOrIfsc}</strong></div>
                    <div><span className="text-slate-400">Account #:</span> <strong>{b.accountNumber}</strong></div>
                    <div><span className="text-slate-400">PayID (NPP):</span> <strong>{b.payId || '--'}</strong></div>
                    <div><span className="text-slate-400">Balance:</span> <strong className="text-[#2E844A]">{b.currency} ${b.balance.toLocaleString()}</strong></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Create / Edit Invoice Modal */}
        {showInvModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <form onSubmit={saveInvoice} className="bg-white rounded-xl max-w-lg w-full p-5 space-y-3 text-xs shadow-2xl">
              <div className="flex justify-between items-center border-b pb-2">
                <h2 className="font-bold text-base text-[#0F172A]">
                  {editingInvId ? 'Record Payment / Edit Invoice' : 'Create New Invoice'}
                </h2>
                <button type="button" onClick={() => setShowInvModal(false)}><X className="w-4 h-4" /></button>
              </div>

              {!editingInvId && (
                <div>
                  <label className="font-semibold block mb-1">Student *</label>
                  <select required value={invForm.studentId} onChange={(e) => setInvForm({ ...invForm, studentId: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>{s.firstName} {s.lastName} ({s.studentCode})</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold block mb-1">Due Date</label>
                  <input type="date" value={invForm.dueDate} onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" />
                </div>
                <div>
                  <label className="font-semibold block mb-1">Paid Amount ($)</label>
                  <input type="number" value={invForm.paidAmount} onChange={(e) => setInvForm({ ...invForm, paidAmount: Number(e.target.value) })} className="w-full border border-[#DDDBDA] rounded p-2" />
                </div>
              </div>

              <div>
                <label className="font-semibold block mb-1">Deposit to Linked Bank Account</label>
                <select value={invForm.bankAccountId} onChange={(e) => setInvForm({ ...invForm, bankAccountId: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">
                  <option value="">-- None / Cash --</option>
                  {banks.map((b) => (
                    <option key={b.id} value={b.id}>{b.bankName} ({b.accountNumber})</option>
                  ))}
                </select>
              </div>

              {!editingInvId && (
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold">Line Items</span>
                    <button type="button" onClick={() => setInvItems([...invItems, { description: '', quantity: 1, unitPrice: 0 }])} className="text-[#0176D3] font-semibold">+ Add Item</button>
                  </div>
                  {invItems.map((it, idx) => (
                    <div key={idx} className="grid grid-cols-5 gap-1.5">
                      <input required placeholder="Description" value={it.description} onChange={(e) => { const n = [...invItems]; n[idx].description = e.target.value; setInvItems(n); }} className="col-span-3 border border-[#DDDBDA] rounded p-1.5" />
                      <input type="number" min={1} placeholder="Qty" value={it.quantity} onChange={(e) => { const n = [...invItems]; n[idx].quantity = Number(e.target.value); setInvItems(n); }} className="border border-[#DDDBDA] rounded p-1.5" />
                      <input type="number" min={0} placeholder="Price" value={it.unitPrice} onChange={(e) => { const n = [...invItems]; n[idx].unitPrice = Number(e.target.value); setInvItems(n); }} className="border border-[#DDDBDA] rounded p-1.5" />
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label className="font-semibold block mb-1">Notes</label>
                <input value={invForm.notes} onChange={(e) => setInvForm({ ...invForm, notes: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowInvModal(false)} className="px-3 py-1.5 border rounded">Cancel</button>
                <button type="submit" className="px-4 py-1.5 bg-[#C59326] text-white rounded font-semibold">Save Invoice</button>
              </div>
            </form>
          </div>
        )}

        {/* Link / Edit Bank Account Modal */}
        {showBankModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <form onSubmit={saveBank} className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 text-xs shadow-2xl">
              <div className="flex justify-between items-center border-b pb-2">
                <h2 className="font-bold text-base text-[#0F172A]">
                  {editingBankId ? 'Edit Australian Bank Account' : 'Link Australian Bank Account'}
                </h2>
                <button type="button" onClick={() => setShowBankModal(false)}><X className="w-4 h-4" /></button>
              </div>
              <div>
                <label className="font-semibold block mb-1">Australian Bank *</label>
                <select required value={bankForm.bankName} onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2">
                  {AU_BANKS.map((bank) => <option key={bank}>{bank}</option>)}
                </select>
              </div>
              <input required placeholder="Account Name (e.g. NexGen Education Pty Ltd)" value={bankForm.accountName} onChange={(e) => setBankForm({ ...bankForm, accountName: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" />
              <div className="grid grid-cols-2 gap-2">
                <input required placeholder="BSB (e.g. 063-000)" maxLength={7} value={bankForm.bsbOrIfsc} onChange={(e) => setBankForm({ ...bankForm, bsbOrIfsc: e.target.value })} className="border border-[#DDDBDA] rounded p-2" />
                <input required placeholder="Account Number (6-10 digits)" value={bankForm.accountNumber} onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })} className="border border-[#DDDBDA] rounded p-2" />
              </div>
              <input placeholder="PayID (Email / ABN / Mobile)" value={bankForm.payId} onChange={(e) => setBankForm({ ...bankForm, payId: e.target.value })} className="w-full border border-[#DDDBDA] rounded p-2" />
              <div className="grid grid-cols-3 gap-2">
                <select value={bankForm.currency} onChange={(e) => setBankForm({ ...bankForm, currency: e.target.value })} className="border border-[#DDDBDA] rounded p-2">
                  <option>AUD</option>
                  <option>NZD</option>
                  <option>USD</option>
                </select>
                <select value={bankForm.status} onChange={(e) => setBankForm({ ...bankForm, status: e.target.value })} className="border border-[#DDDBDA] rounded p-2">
                  <option>LINKED</option>
                  <option>PENDING_VERIFICATION</option>
                  <option>DISCONNECTED</option>
                </select>
                <input type="number" placeholder="Balance" value={bankForm.balance} onChange={(e) => setBankForm({ ...bankForm, balance: Number(e.target.value) })} className="border border-[#DDDBDA] rounded p-2" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowBankModal(false)} className="px-3 py-1.5 border rounded">Cancel</button>
                <button type="submit" className="px-4 py-1.5 bg-[#0F172A] text-white rounded font-semibold">Save Bank Account</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </LightningShell>
  );
}
