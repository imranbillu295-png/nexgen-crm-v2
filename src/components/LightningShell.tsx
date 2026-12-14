'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import {
  LayoutDashboard,
  Users,
  GitBranch,
  MessageSquare,
  GraduationCap,
  Building2,
  BookOpen,
  Calendar,
  FileText,
  Plane,
  ShieldCheck,
  Scale,
  Briefcase,
  Award,
  CheckSquare,
  BarChart3,
  Bot,
  PhoneCall,
  DollarSign,
  ClipboardList,
  Activity,
  Grid,
  Search,
  LogOut,
  Sparkles,
  X,
  Send,
} from 'lucide-react';
import { useState } from 'react';
import type { SessionUser } from '@/lib/rbac';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  offshoreOnly?: boolean;
  superAdminOnly?: boolean;
}

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Workspace',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/tasks', label: 'Tasks & Auto-FollowUp', icon: CheckSquare },
      { href: '/appointments', label: 'Appointments', icon: Calendar },
      { href: '/chat', label: 'AI Copilot', icon: Bot },
    ],
  },
  {
    label: 'Leads & Enquiries',
    items: [
      { href: '/enquiries', label: 'Enquiries', icon: Users },
      { href: '/enquiries/pipeline', label: 'Lead Pipeline', icon: GitBranch },
      { href: '/whatsapp-queries', label: 'WhatsApp Offshore', icon: MessageSquare, offshoreOnly: true },
    ],
  },
  {
    label: 'Admissions & College',
    items: [
      { href: '/students', label: 'Students', icon: GraduationCap },
      { href: '/applications', label: 'Applications', icon: FileText },
      { href: '/providers', label: 'Providers', icon: Building2 },
      { href: '/courses', label: 'Courses', icon: BookOpen },
      { href: '/intakes', label: 'Intakes', icon: Calendar },
      { href: '/documents', label: 'Document Portal', icon: FileText },
    ],
  },
  {
    label: 'Migration & Compliance',
    items: [
      { href: '/migration', label: 'Migration Cases', icon: Plane },
      { href: '/visas', label: 'Visa Tracker', icon: ShieldCheck },
      { href: '/art', label: 'ART Appeals', icon: Scale },
      { href: '/jrp', label: 'TRA JRP (4-Step)', icon: Briefcase },
      { href: '/skills-assessment', label: 'Skills Assessment', icon: Award },
    ],
  },
  {
    label: 'Analytics & Admin',
    items: [
      { href: '/reports', label: 'Reports', icon: BarChart3 },
      { href: '/communications', label: 'Comm Log', icon: PhoneCall },
      { href: '/admin/financials', label: 'Financials', icon: DollarSign, superAdminOnly: true },
      { href: '/admin/audit', label: 'Audit Trail', icon: ClipboardList },
      { href: '/health', label: 'System Health', icon: Activity },
    ],
  },
];

export function LightningShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;

  const [searchQuery, setSearchQuery] = useState('');
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiReply, setAiReply] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    router.push(`/students?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  const askCopilot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiPrompt }),
      });
      const data = await res.json();
      setAiReply(data.reply || 'No response.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F3F3] text-[#181818] flex flex-col">
      {/* NexGen Navy Global Header */}
      <header className="h-14 bg-[#0F172A] text-white px-4 flex items-center justify-between gap-4 sticky top-0 z-40 shadow-md border-b-2 border-[#D97706]">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 font-bold tracking-tight text-base hover:opacity-90"
          >
            <span className="bg-[#D97706] p-1.5 rounded-md">
              <Grid className="w-4 h-4 text-white" />
            </span>
            <span>NEXGEN CRM</span>
          </Link>
          <span className="hidden md:inline-block text-[11px] bg-[#D97706]/20 text-[#FCD34D] border border-[#D97706]/40 px-2 py-0.5 rounded font-medium">
            LIGHTNING EDITION
          </span>
        </div>

        {/* Global Search */}
        <form onSubmit={handleGlobalSearch} className="flex-1 max-w-md hidden sm:block">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-300 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              data-nocaps="true"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Students, Visas, Enquiries..."
              className="w-full bg-white/10 border border-white/20 rounded-md pl-9 pr-3 py-1.5 text-sm text-white placeholder:text-slate-300 focus:outline-none focus:bg-white focus:text-[#181818]"
            />
          </div>
        </form>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAiOpen(!aiOpen)}
            className="flex items-center gap-1.5 bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-semibold px-3 py-1.5 rounded-md transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Einstein AI</span>
          </button>

          {user && (
            <div className="flex items-center gap-2 bg-white/10 px-2.5 py-1 rounded-md text-xs">
              <div className="text-right leading-tight hidden md:block">
                <div className="font-semibold">{user.name}</div>
                <div className="text-[10px] text-sky-200">
                  {user.role} • {user.branchCode || 'GLOBAL'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: '/login' })}
                title="Sign Out"
                className="p-1 hover:bg-white/15 rounded"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex flex-1 min-h-0">
        {/* Left Navigation Rail */}
        <aside className="w-60 bg-white border-r border-[#DDDBDA] hidden lg:flex flex-col overflow-y-auto shrink-0">
          <nav className="p-3 space-y-4">
            {NAV_GROUPS.map((group) => {
              const visibleItems = group.items.filter((item) => {
                if (item.superAdminOnly && user?.role !== 'SUPER_ADMIN') return false;
                if (
                  item.offshoreOnly &&
                  user?.role !== 'SUPER_ADMIN' &&
                  user?.branchCode !== 'HYDERABAD'
                ) {
                  return false;
                }
                return true;
              });
              if (visibleItems.length === 0) return null;

              return (
                <div key={group.label}>
                  <div className="px-2.5 mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {group.label}
                  </div>
                  <div className="space-y-0.5">
                    {visibleItems.map((item) => {
                      const Icon = item.icon;
                      const active = pathname === item.href || pathname.startsWith(item.href + '/');
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-sm font-medium transition ${
                            active
                              ? 'bg-[#FFFBEB] text-[#B45309] border-l-4 border-[#D97706]'
                              : 'text-[#334155] hover:bg-[#F8FAFC]'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>
        </aside>

        {/* Page Content */}
        <main className="flex-1 p-4 md:p-6 overflow-y-auto min-w-0">{children}</main>
      </div>

      {/* Einstein AI Side Drawer */}
      {aiOpen && (
        <div className="fixed right-4 bottom-4 w-96 max-w-[calc(100vw-2rem)] bg-white border border-[#DDDBDA] rounded-xl shadow-2xl z-50 flex flex-col overflow-hidden">
          <div className="bg-[#0F172A] text-white px-4 py-3 flex items-center justify-between border-b-2 border-[#D97706]">
            <div className="flex items-center gap-2 font-semibold text-sm">
              <Sparkles className="w-4 h-4 text-[#FCD34D]" />
              <span>NexGen Einstein AI (Claude)</span>
            </div>
            <button type="button" onClick={() => setAiOpen(false)}>
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-4 text-xs space-y-3 max-h-72 overflow-y-auto bg-[#F8FAFC]">
            {aiReply ? (
              <div className="whitespace-pre-wrap text-slate-700 leading-relaxed">{aiReply}</div>
            ) : (
              <div className="text-slate-500">
                Ask about pending CoEs, high-priority leads, ART deadlines, or draft a student follow-up message.
              </div>
            )}
          </div>
          <form onSubmit={askCopilot} className="p-2 border-t border-[#DDDBDA] flex gap-2 bg-white">
            <input
              type="text"
              data-nocaps="true"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Ask Einstein AI..."
              className="flex-1 text-xs border border-[#DDDBDA] rounded-md px-2.5 py-1.5 focus:outline-none focus:border-[#0176D3]"
            />
            <button
              type="submit"
              disabled={aiLoading}
              className="bg-[#0176D3] text-white px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
