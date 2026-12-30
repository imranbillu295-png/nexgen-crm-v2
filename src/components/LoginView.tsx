'use client';

import { signIn } from 'next-auth/react';
import { useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  ShieldCheck,
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  Globe2,
  Sparkles,
  Building2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

const ThreeBackdrop = dynamic(
  () => import('@/components/ThreeBackdrop').then((m) => m.ThreeBackdrop),
  { ssr: false }
);

const DEMO_ACCOUNTS = [
  { label: 'ADMIN', role: 'SUPER_ADMIN', email: 'admin@nexgenconsultants.com.au', branch: 'ALL BRANCHES' },
  { label: 'ALI', role: 'BRANCH_MANAGER', email: 'ali@nexgenconsultants.com.au', branch: 'MELBOURNE' },
  { label: 'KOMAL', role: 'COUNSELLOR', email: 'komal@nexgenconsultants.com.au', branch: 'MELBOURNE' },
  { label: 'GURGIRAT', role: 'VISA_OFFICER', email: 'gurgirat@nexgenconsultants.com.au', branch: 'MELBOURNE' },
];

const QUICK_EMAILS = [
  { label: 'Admin', email: 'admin@nexgenconsultants.com.au' },
  { label: 'Komal', email: 'komal@nexgenconsultants.com.au' },
  { label: 'Ali', email: 'ali@nexgenconsultants.com.au' },
];

export function LoginView() {
  const passwordRef = useRef<HTMLInputElement | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const doLogin = async (loginEmail: string, loginPass: string) => {
    setLoading(true);
    setError('');
    const res = await signIn('credentials', {
      email: loginEmail.trim().toLowerCase(),
      password: loginPass,
      redirect: false,
    });
    if (res?.error || !res?.ok) {
      setLoading(false);
      setError('Invalid email or password. Please check your credentials and try again.');
    } else {
      window.location.assign('/dashboard');
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#0F172A] flex items-center justify-center p-4 sm:p-6">
      {/* Subtle 3D Globe + Gold Particles */}
      <ThreeBackdrop className="absolute inset-0 w-full h-full z-0 opacity-85" />

      {/* Ambient radial glow */}
      <div className="pointer-events-none absolute -top-32 -left-32 w-96 h-96 rounded-full bg-[#C59326]/15 blur-3xl z-0" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-sky-500/10 blur-3xl z-0" />

      <div className="relative z-10 w-full max-w-5xl grid lg:grid-cols-12 rounded-3xl overflow-hidden shadow-[0_25px_70px_-15px_rgba(0,0,0,0.65)] border border-white/15 backdrop-blur-xl">
        {/* Left Brand Showcase */}
        <div className="lg:col-span-6 p-8 sm:p-10 bg-gradient-to-br from-[#0F172A]/95 via-[#17253B]/95 to-[#0B1324]/95 text-white flex flex-col justify-between relative">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#C59326] via-[#D4A843] to-[#C59326]" />

          <div>
            <div className="mb-5 inline-block bg-white/95 px-4 py-2.5 rounded-xl shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/nexgen-logo.png" alt="NexGen Education & Migration Consultants" className="h-10 w-auto object-contain" />
            </div>
            <div className="inline-flex items-center gap-2 bg-[#C59326]/20 border border-[#D4A843]/40 text-[#FCD34D] px-3.5 py-1.5 rounded-full text-[11px] font-bold tracking-wider uppercase mb-6 ml-2 align-middle">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Lightning CRM</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight mb-3">
              Education &amp; Migration
              <span className="block text-transparent bg-clip-text bg-gradient-to-r from-[#D4A843] to-[#FDE68A]">
                Command Center
              </span>
            </h1>

            <p className="text-slate-300 text-sm leading-relaxed max-w-md mb-8">
              Unified workspace for Admissions, Migration, ART, JRP, Skills Assessments,
              Australian Financials, and WhatsApp Lead Automation.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-white/5 border border-white/10">
                <Globe2 className="w-4 h-4 text-[#D4A843] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-white">Multi-Branch</div>
                  <div className="text-slate-400 text-[11px]">Melbourne HQ &amp; Hyderabad</div>
                </div>
              </div>
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-white/5 border border-white/10">
                <Sparkles className="w-4 h-4 text-[#D4A843] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-white">Einstein AI</div>
                  <div className="text-slate-400 text-[11px]">Smart Lead Scoring &amp; Notes</div>
                </div>
              </div>
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-white/5 border border-white/10">
                <Building2 className="w-4 h-4 text-[#D4A843] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-white">5-Role RBAC</div>
                  <div className="text-slate-400 text-[11px]">Strict Data &amp; Audit Control</div>
                </div>
              </div>
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-white/5 border border-white/10">
                <ShieldCheck className="w-4 h-4 text-[#D4A843] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-white">Live Sync</div>
                  <div className="text-slate-400 text-[11px]">WhatsApp &amp; Meta Leads</div>
                </div>
              </div>
            </div>
          </div>

          {/* Optional collapsible quick access */}
          <div className="mt-8 pt-5 border-t border-white/10">
            <button
              type="button"
              onClick={() => setShowDemo((v) => !v)}
              className="w-full flex items-center justify-between text-xs font-semibold text-slate-300 hover:text-[#FCD34D] transition"
            >
              <span>Quick Staff Demo Access</span>
              {showDemo ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showDemo && (
              <div className="mt-3 grid gap-1.5">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword('NexGen@2026');
                      doLogin(acc.email, 'NexGen@2026');
                    }}
                    className="text-left px-3 py-2 rounded-lg bg-white/10 hover:bg-[#C59326]/25 border border-white/10 hover:border-[#D4A843]/40 transition flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-bold text-white">{acc.label}</span>
                      <span className="text-slate-400 ml-2 text-[11px]">{acc.role}</span>
                    </div>
                    <span className="text-[10px] font-semibold text-[#FCD34D]">{acc.branch}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="lg:col-span-6 p-8 sm:p-12 bg-white flex flex-col justify-center">
          <div className="mb-8">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#A67919] mb-2">
              <span className="w-2 h-2 rounded-full bg-[#C59326]" />
              Staff Portal
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
              Welcome back
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Sign in with your NexGen Consultants credentials to continue.
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              doLogin(email, password);
            }}
            className="space-y-5"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Work Email
                </label>
                <div className="flex items-center gap-1.5">
                  {QUICK_EMAILS.map((q) => {
                    const active = email.trim().toLowerCase() === q.email;
                    return (
                      <button
                        key={q.email}
                        type="button"
                        onClick={() => {
                          setEmail(q.email);
                          setError('');
                          passwordRef.current?.focus();
                        }}
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                          active
                            ? 'bg-[#0F172A] text-[#FCD34D] border-[#C59326]'
                            : 'bg-slate-100 hover:bg-[#FFFBEB] text-slate-700 border-slate-200 hover:border-[#D4A843]'
                        }`}
                      >
                        {q.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="name@nexgenconsultants.com.au"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C59326]/30 focus:border-[#C59326] transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={passwordRef}
                  type={showPassword ? 'text' : 'password'}
                  required
                  data-nocaps="true"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-11 py-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C59326]/30 focus:border-[#C59326] transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 transition"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-[#C59326] to-[#A67919] hover:from-[#A67919] hover:to-[#92400E] text-white font-semibold py-3 rounded-xl text-sm shadow-lg shadow-[#C59326]/25 transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <span>{loading ? 'Signing in...' : 'Sign In to NexGen CRM'}</span>
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="mt-8 pt-5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
            <span>Protected by 5-Role RBAC</span>
            <span>NexGen CRM • v2.0</span>
          </div>
        </div>
      </div>
    </div>
  );
}
