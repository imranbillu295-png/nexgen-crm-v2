'use client';

import { signIn } from 'next-auth/react';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import { ShieldCheck, Lock, Mail } from 'lucide-react';

const ThreeBackdrop = dynamic(
  () => import('@/components/ThreeBackdrop').then((m) => m.ThreeBackdrop),
  { ssr: false }
);

const DEMO_ACCOUNTS = [
  { label: 'ADMIN (SUPER_ADMIN)', email: 'admin@nexgenconsultants.com.au', branch: 'ALL BRANCHES' },
  { label: 'ALI (BRANCH_MANAGER)', email: 'ali@nexgenconsultants.com.au', branch: 'MELBOURNE' },
  { label: 'KOMAL (COUNSELLOR)', email: 'komal@nexgenconsultants.com.au', branch: 'MELBOURNE' },
  { label: 'GURGIRAT (VISA_OFFICER)', email: 'gurgirat@nexgenconsultants.com.au', branch: 'MELBOURNE' },
  { label: 'SABRINA (FRONT_DESK)', email: 'sabrina@nexgenconsultants.com.au', branch: 'HYDERABAD OFFSHORE' },
];

export default function LoginPage() {
  const [email, setEmail] = useState('admin@nexgenconsultants.com.au');
  const [password, setPassword] = useState('NexGen@2026');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const doLogin = async (loginEmail: string, loginPass: string) => {
    setLoading(true);
    setError('');
    const res = await signIn('credentials', {
      email: loginEmail,
      password: loginPass,
      redirect: false,
    });
    if (res?.error || !res?.ok) {
      setLoading(false);
      setError(res?.error ? `Login failed: ${res.error}` : 'Invalid credentials. Please check email & password.');
    } else {
      window.location.assign('/dashboard');
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#0F172A] flex items-center justify-center p-4">
      <ThreeBackdrop className="absolute inset-0 w-full h-full z-0" />
      <div className="relative z-10 w-full max-w-4xl grid md:grid-cols-2 bg-white/95 backdrop-blur-sm rounded-2xl shadow-2xl overflow-hidden border-t-4 border-[#D97706]">
        {/* Left Branding */}
        <div className="p-8 bg-[#0F172A] text-white flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 bg-[#D97706] px-3 py-1 rounded-full text-xs font-semibold mb-6">
              <ShieldCheck className="w-4 h-4" />
              <span>NEXGEN CRM • LIGHTNING EDITION</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight mb-3">NexGen CRM</h1>
            <p className="text-sky-100 text-sm leading-relaxed">
              Education &amp; Migration Consultancy Platform with Salesforce Lightning Workspace,
              5-Role RBAC, Branch Isolation (Melbourne &amp; Hyderabad), Claude AI Lead Scoring,
              and Auto-FollowUp Engine.
            </p>
          </div>
          <div className="mt-8 space-y-2">
            <div className="text-[11px] uppercase tracking-wider text-sky-300 font-semibold">
              Quick Demo Sign-In (Password: NexGen@2026)
            </div>
            <div className="grid gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword('NexGen@2026');
                    doLogin(acc.email, 'NexGen@2026');
                  }}
                  className="text-left px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 transition flex items-center justify-between text-xs"
                >
                  <span className="font-semibold">{acc.label}</span>
                  <span className="text-[10px] text-sky-200">{acc.branch}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Form */}
        <div className="p-8 flex flex-col justify-center">
          <h2 className="text-2xl font-bold text-[#181818] mb-1">Sign In</h2>
          <p className="text-sm text-slate-500 mb-6">Access your NexGen CRM workspace</p>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              doLogin(email, password);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border border-[#DDDBDA] rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-[#0176D3]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full border border-[#DDDBDA] rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-[#0176D3]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#D97706] hover:bg-[#B45309] text-white font-semibold py-2.5 rounded-lg text-sm transition disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign In to NexGen CRM'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
