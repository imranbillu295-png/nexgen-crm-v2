'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  Plane,
  Scale,
  Briefcase,
  Award,
  Calendar,
  CheckSquare,
  FileText,
  BookOpen,
  Building2,
  ShieldCheck,
  PhoneCall,
  Share2,
  Search,
  LogOut,
  Sparkles,
  X,
  Send,
  Bell,
  DollarSign,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  Zap,
  BarChart3,
  Mail,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { isSuperAdmin, type SessionUser } from '@/lib/rbac';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  superAdminOnly?: boolean;
  adminOnly?: boolean;
}

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Core Modules',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/enquiries', label: 'Enquiries', icon: Users },
      { href: '/students', label: 'Admission', icon: GraduationCap },
      { href: '/migration', label: 'Migration', icon: Plane },
      { href: '/art', label: 'ART (Tribunal)', icon: Scale },
      { href: '/jrp', label: 'JRP (Job Ready)', icon: Briefcase },
      { href: '/skills-assessment', label: 'Skills Assessment', icon: Award },
    ],
  },
  {
    label: 'Operations & Records',
    items: [
      { href: '/appointments', label: 'Appointments Schedule', icon: Calendar },
      { href: '/tasks', label: 'Tasks & Follow-ups', icon: CheckSquare },
      { href: '/documents', label: 'Documents', icon: FileText },
      { href: '/courses', label: 'Courses', icon: BookOpen },
      { href: '/providers', label: 'Providers', icon: Building2 },
      { href: '/intakes', label: 'Intakes', icon: Calendar },
      { href: '/visas', label: 'Visa & Compliance', icon: ShieldCheck },
      { href: '/communications', label: 'Communication Log', icon: PhoneCall },
      { href: '/social-integrations', label: 'Social Integrations', icon: Share2 },
      { href: '/automations', label: 'Automations', icon: Zap },
      { href: '/reports', label: 'Director Reports', icon: BarChart3 },
      { href: '/admin/users', label: 'Users & Access', icon: Users, superAdminOnly: true },
      { href: '/admin/duplicates', label: 'Duplicate Review', icon: Users, superAdminOnly: true },
      { href: '/admin/financials', label: 'Invoices & Financials', icon: DollarSign, superAdminOnly: true },
      { href: '/admin/email-agent', label: 'Email Agent', icon: Mail, superAdminOnly: true },
    ],
  },
];

interface NotificationItem {
  id: string;
  title: string;
  type: string;
  href: string;
}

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

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const cacheKey = 'nexgen_notifs_cache';
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Date.now() - parsed.ts < 60_000 && Array.isArray(parsed.items)) {
          setNotifs(parsed.items);
          return;
        }
      }
    } catch {
      // ignore storage errors
    }
    fetch('/api/notifications')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.items) {
          setNotifs(d.items);
          try {
            sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), items: d.items }));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {});
  }, [pathname]);

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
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
      <header className="h-14 bg-[#0F172A] text-white px-4 flex items-center justify-between gap-4 sticky top-0 z-40 shadow-md border-b-2 border-[#C59326]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-1.5 rounded-md bg-white/10 hover:bg-white/20"
            title="Toggle Menu"
          >
            <Menu className="w-4 h-4" />
          </button>
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 font-bold tracking-tight text-base hover:opacity-90"
          >
            <span className="bg-white px-2 py-1 rounded-md shadow-sm flex items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/nexgen-logo.png" alt="NexGen CRM" className="h-7 w-auto object-contain" />
            </span>
          </Link>
          <span className="hidden md:inline-block text-[10px] bg-[#C59326]/20 text-[#FCD34D] border border-[#C59326]/40 px-2 py-0.5 rounded-full font-semibold tracking-wide">
            LIGHTNING EDITION
          </span>
        </div>

        {/* Global Search by phone number / name across CRM */}
        <form onSubmit={handleGlobalSearch} className="flex-1 max-w-md hidden sm:block">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-300 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              data-nocaps="true"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by phone number / name across CRM..."
              className="w-full bg-white/10 border border-white/20 rounded-md pl-9 pr-3 py-1.5 text-sm text-white placeholder:text-slate-300 focus:outline-none focus:bg-white focus:text-[#181818]"
            />
          </div>
        </form>

        {/* Right Controls: Notifications Bell + Einstein AI */}
        <div className="flex items-center gap-2 relative">
          <button
            type="button"
            onClick={() => setNotifOpen(!notifOpen)}
            title="Notifications"
            className="relative p-2 rounded-md bg-white/10 hover:bg-white/20 transition"
          >
            <Bell className="w-4 h-4" />
            {notifs.length > 0 && (
              <span className="absolute -top-1 -right-1 bg-[#C59326] text-white text-[10px] font-bold px-1.5 rounded-full">
                {notifs.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-12 w-80 bg-white text-[#181818] border border-[#DDDBDA] rounded-xl shadow-2xl z-50 overflow-hidden">
              <div className="bg-[#0F172A] text-white px-3 py-2 text-xs font-bold flex justify-between items-center">
                <span>Notifications ({notifs.length})</span>
                <button type="button" onClick={() => setNotifOpen(false)}>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="max-h-64 overflow-y-auto divide-y divide-[#F3F3F3]">
                {notifs.map((n) => (
                  <Link
                    key={n.id}
                    href={n.href}
                    onClick={() => setNotifOpen(false)}
                    className="block p-2.5 text-xs hover:bg-[#FFFBEB]"
                  >
                    <span className="text-[10px] font-bold text-[#C59326] mr-1.5">[{n.type}]</span>
                    <span className="font-medium">{n.title}</span>
                  </Link>
                ))}
                {notifs.length === 0 && (
                  <div className="p-4 text-xs text-slate-400 text-center">No new notifications.</div>
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setAiOpen(!aiOpen)}
            className="flex items-center gap-1.5 bg-[#C59326] hover:bg-[#A67919] text-white text-xs font-semibold px-3 py-1.5 rounded-md transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Einstein AI</span>
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex flex-1 min-h-0 relative">
        {/* Mobile Backdrop */}
        {mobileMenuOpen && (
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          />
        )}

        {/* Clean White Sidebar with Dark Active Selection */}
        <aside
          className={`${
            mobileMenuOpen ? 'fixed inset-y-0 left-0 z-40 flex pt-14' : 'hidden lg:flex'
          } ${
            collapsed ? 'lg:w-[70px]' : 'w-64'
          } bg-white text-[#334155] border-r border-[#DDDBDA] flex-col justify-between shrink-0 transition-all duration-200`}
        >
          {/* Collapse Toggle Bar */}
          <div className="hidden lg:flex items-center justify-between px-3 pt-2.5 pb-1">
            {!collapsed && (
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                Navigation
              </span>
            )}
            <button
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
              className={`p-1.5 rounded-md text-slate-400 hover:text-[#0F172A] hover:bg-[#F3F4F6] transition ${
                collapsed ? 'mx-auto' : ''
              }`}
            >
              {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          </div>

          <nav className="px-2.5 py-2 space-y-4 overflow-y-auto flex-1">
            {NAV_GROUPS.map((group) => (
              <div key={group.label}>
                {!collapsed && (
                  <div className="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    {group.label}
                  </div>
                )}
                <div className="space-y-1">
                  {group.items
                    .filter(
                      (item) =>
                        (!item.superAdminOnly || isSuperAdmin(user)) &&
                        (!item.adminOnly || user?.role === 'SUPER_ADMIN' || user?.role === 'BRANCH_MANAGER')
                    )
                    .map((item) => {
                      const Icon = item.icon;
                      const active = pathname === item.href || pathname.startsWith(item.href + '/');
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          prefetch={true}
                          onClick={() => setMobileMenuOpen(false)}
                          title={collapsed ? item.label : undefined}
                          className={`group flex items-center ${
                            collapsed ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-3 py-2'
                          } rounded-lg text-xs font-medium transition-all ${
                            active
                              ? 'bg-[#0F172A] text-white font-semibold shadow-sm'
                              : 'text-[#334155] hover:bg-[#F3F4F6] hover:text-[#0F172A]'
                          }`}
                        >
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              active ? 'text-[#FCD34D]' : 'text-slate-500 group-hover:text-[#0F172A]'
                            }`}
                          />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </Link>
                      );
                    })}
                </div>
              </div>
            ))}
          </nav>

          {/* Bottom User Card */}
          {user && (
            <div className="p-2.5 border-t border-[#DDDBDA] bg-[#F8FAFC]">
              <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between gap-2'}`}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[#0F172A] text-white flex items-center justify-center text-xs font-bold shrink-0">
                    {user.name?.charAt(0).toUpperCase() || 'U'}
                  </div>
                  {!collapsed && (
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0F172A] truncate">{user.name}</div>
                      <div className="text-[10px] font-semibold text-[#A67919] truncate flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#2E844A] inline-block" />
                        {user.role} • {user.branchCode || 'GLOBAL'}
                      </div>
                    </div>
                  )}
                </div>
                {!collapsed && (
                  <button
                    type="button"
                    onClick={() => signOut({ callbackUrl: '/' })}
                    title="Sign Out"
                    className="p-1.5 rounded-lg bg-white border border-[#DDDBDA] hover:bg-red-50 text-slate-600 hover:text-red-600 transition shrink-0"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}
        </aside>

        {/* Page Content */}
        <main className="flex-1 p-4 md:p-6 overflow-y-auto min-w-0">{children}</main>
      </div>

      {/* Einstein AI Side Drawer */}
      {aiOpen && (
        <div className="fixed right-4 bottom-4 w-96 max-w-[calc(100vw-2rem)] bg-white border border-[#DDDBDA] rounded-xl shadow-2xl z-50 flex flex-col overflow-hidden">
          <div className="bg-[#0F172A] text-white px-4 py-3 flex items-center justify-between border-b-2 border-[#C59326]">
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
              className="flex-1 text-xs border border-[#DDDBDA] rounded-md px-2.5 py-1.5 focus:outline-none focus:border-[#C59326]"
            />
            <button
              type="submit"
              disabled={aiLoading}
              className="bg-[#C59326] text-white px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
