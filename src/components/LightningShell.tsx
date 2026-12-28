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
  Minus,
  Maximize2,
  FileCheck2,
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
      { href: '/form-filler', label: 'Form Auto-Filler', icon: FileCheck2 },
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

function renderAgentTextWithLinks(text: string, onNavigate?: () => void) {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\)|https?:\/\/[^\s)]+)/g);
  return parts.map((part, idx) => {
    const mdMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (mdMatch) {
      const [, label, href] = mdMatch;
      if (href.startsWith('/')) {
        return (
          <Link
            key={idx}
            href={href}
            onClick={onNavigate}
            className="text-[#0176D3] underline font-semibold hover:text-[#032D60]"
          >
            {label}
          </Link>
        );
      }
      return (
        <a
          key={idx}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#0176D3] underline font-semibold hover:text-[#032D60]"
        >
          {label}
        </a>
      );
    }
    if (part.startsWith('http://') || part.startsWith('https://')) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#0176D3] underline font-semibold hover:text-[#032D60]"
        >
          {part}
        </a>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function LightningShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const user = session?.user as SessionUser | undefined;

  const [searchQuery, setSearchQuery] = useState('');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchPreview, setSearchPreview] = useState<Array<{
    key: string;
    badge: string;
    title: string;
    subtitle: string;
    href: string;
  }>>([]);

  const [aiOpen, setAiOpen] = useState(false);
  const [aiMinimized, setAiMinimized] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiMessages, setAiMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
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

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchPreview([]);
      setSearchDropdownOpen(false);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        if (!res.ok) return;
        const d = await res.json();
        const items: Array<{ key: string; badge: string; title: string; subtitle: string; href: string }> = [];
        (d.students || []).slice(0, 5).forEach((s: { id: string; firstName: string; lastName: string; studentCode: string; phone: string; email?: string }) => {
          items.push({
            key: `st-${s.id}`,
            badge: 'Student',
            title: `${s.firstName} ${s.lastName}`,
            subtitle: `${s.studentCode} • ${s.phone}${s.email ? ` • ${s.email}` : ''}`,
            href: `/students/${s.id}`,
          });
        });
        (d.enquiries || []).slice(0, 4).forEach((e: { id: string; firstName: string; lastName: string; phone: string; email?: string; status: string }) => {
          items.push({
            key: `enq-${e.id}`,
            badge: 'Enquiry',
            title: `${e.firstName} ${e.lastName}`,
            subtitle: `${e.status} • ${e.phone}${e.email ? ` • ${e.email}` : ''}`,
            href: `/enquiries?highlight=${e.id}`,
          });
        });
        (d.migrations || []).slice(0, 3).forEach((m: { id: string; caseNumber: string; firstName?: string; lastName?: string; stage: string; student: { firstName: string; lastName: string } }) => {
          items.push({
            key: `mig-${m.id}`,
            badge: 'Migration',
            title: `${m.firstName || m.student.firstName} ${m.lastName || m.student.lastName}`,
            subtitle: `${m.caseNumber} • ${m.stage}`,
            href: `/migration?highlight=${m.id}`,
          });
        });
        (d.jrps || []).slice(0, 3).forEach((j: { id: string; traRef: string; firstName?: string; lastName?: string; currentStep: string; student: { firstName: string; lastName: string } }) => {
          items.push({
            key: `jrp-${j.id}`,
            badge: 'JRP',
            title: `${j.firstName || j.student.firstName} ${j.lastName || j.student.lastName}`,
            subtitle: `${j.traRef} • Step: ${j.currentStep}`,
            href: `/jrp?highlight=${j.id}`,
          });
        });
        (d.arts || []).slice(0, 2).forEach((a: { id: string; tribunalRef: string; firstName?: string; lastName?: string; stage: string; student: { firstName: string; lastName: string } }) => {
          items.push({
            key: `art-${a.id}`,
            badge: 'ART',
            title: `${a.firstName || a.student.firstName} ${a.lastName || a.student.lastName}`,
            subtitle: `${a.tribunalRef} • ${a.stage}`,
            href: `/art?highlight=${a.id}`,
          });
        });
        (d.skills || []).slice(0, 2).forEach((sk: { id: string; authority: string; firstName?: string; lastName?: string; status: string; student: { firstName: string; lastName: string } }) => {
          items.push({
            key: `sk-${sk.id}`,
            badge: 'Skills',
            title: `${sk.firstName || sk.student.firstName} ${sk.lastName || sk.student.lastName}`,
            subtitle: `${sk.authority} • ${sk.status}`,
            href: `/skills-assessment?highlight=${sk.id}`,
          });
        });
        (d.appointments || []).slice(0, 2).forEach((ap: { id: string; clientName: string; clientPhone: string; status: string }) => {
          items.push({
            key: `ap-${ap.id}`,
            badge: 'Appt',
            title: ap.clientName,
            subtitle: `${ap.clientPhone} • ${ap.status}`,
            href: `/appointments?highlight=${ap.id}`,
          });
        });
        setSearchPreview(items);
        setSearchDropdownOpen(true);
      } finally {
        setSearchLoading(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchDropdownOpen(false);
    router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  const askCopilot = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = aiPrompt.trim();
    if (!prompt || aiLoading) return;
    const nextHistory = [...aiMessages, { role: 'user' as const, content: prompt }];
    setAiMessages(nextHistory);
    setAiPrompt('');
    setAiLoading(true);
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, history: nextHistory }),
      });
      const data = await res.json();
      setAiMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data.reply || data.error || 'No response.' },
      ]);
    } catch {
      setAiMessages((prev) => [
        ...prev,
        { role: 'assistant', content: 'Network error while contacting CRM AI Agent.' },
      ]);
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

        {/* Global Search by phone number / name / email across CRM */}
        <form onSubmit={handleGlobalSearch} className="flex-1 max-w-md hidden sm:block relative">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-300 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              data-nocaps="true"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => {
                if (searchPreview.length > 0) setSearchDropdownOpen(true);
              }}
              placeholder="Search name, phone, email, or ref across CRM..."
              className="w-full bg-white/10 border border-white/20 rounded-md pl-9 pr-3 py-1.5 text-sm text-white placeholder:text-slate-300 focus:outline-none focus:bg-white focus:text-[#181818]"
            />
          </div>

          {searchDropdownOpen && (
            <div className="absolute left-0 right-0 top-10 bg-white text-[#181818] border border-[#DDDBDA] rounded-xl shadow-2xl z-50 overflow-hidden">
              <div className="px-3 py-1.5 bg-[#F8FAFC] border-b border-[#DDDBDA] flex justify-between items-center text-[11px] font-semibold text-slate-600">
                <span>
                  {searchLoading
                    ? 'Searching CRM...'
                    : `${searchPreview.length} instant match(es)`}
                </span>
                <button
                  type="button"
                  onClick={() => setSearchDropdownOpen(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-[#F3F3F3]">
                {searchPreview.map((item) => (
                  <Link
                    key={item.key}
                    href={item.href}
                    onClick={() => setSearchDropdownOpen(false)}
                    className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-[#FFFBEB] text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#0F172A] truncate">{item.title}</div>
                      <div className="text-[11px] text-slate-500 truncate">{item.subtitle}</div>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#0F172A] text-[#FCD34D] shrink-0">
                      {item.badge}
                    </span>
                  </Link>
                ))}
                {!searchLoading && searchPreview.length === 0 && (
                  <div className="p-3 text-xs text-slate-500 text-center">
                    No matches found for &ldquo;{searchQuery}&rdquo;
                  </div>
                )}
              </div>
              {searchQuery.trim() && (
                <Link
                  href={`/search?q=${encodeURIComponent(searchQuery.trim())}`}
                  onClick={() => setSearchDropdownOpen(false)}
                  className="block text-center py-2 text-[11px] font-bold text-[#C59326] bg-[#F8FAFC] border-t border-[#DDDBDA] hover:bg-[#FFFBEB]"
                >
                  View all results on Search page →
                </Link>
              )}
            </div>
          )}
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
        <main className="flex-1 p-4 md:p-6 pb-20 md:pb-20 overflow-y-auto min-w-0">{children}</main>
      </div>

      {/* Always-On Floating Bottom-Right CRM AI Agent Button */}
      {!aiOpen && (
        <button
          type="button"
          onClick={() => setAiOpen(true)}
          className="fixed right-5 bottom-5 z-40 flex items-center gap-2 bg-[#0F172A] hover:bg-slate-800 text-white px-4 py-2.5 rounded-full shadow-2xl border-2 border-[#C59326] text-xs font-bold transition-transform hover:scale-105"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <Sparkles className="w-4 h-4 text-[#FCD34D]" />
          <span>CRM AI Agent</span>
        </button>
      )}

      {/* Full-Access CRM AI Agent Drawer */}
      {aiOpen && (
        <div className="fixed right-4 bottom-4 w-[400px] max-w-[calc(100vw-2rem)] bg-white border border-[#DDDBDA] rounded-xl shadow-2xl z-50 flex flex-col overflow-hidden">
          <div className="bg-[#0F172A] text-white px-4 py-3 flex items-center justify-between border-b-2 border-[#C59326]">
            <div className="flex items-center gap-2 font-semibold text-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <Sparkles className="w-4 h-4 text-[#FCD34D]" />
              <span>NexGen CRM AI Agent</span>
            </div>
            <div className="flex items-center gap-2">
              {aiMessages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAiMessages([])}
                  className="text-[10px] text-slate-300 hover:text-white px-1.5 py-0.5 rounded border border-white/20"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setAiMinimized(!aiMinimized);
                }}
                title={aiMinimized ? 'Restore' : 'Minimize'}
                className="p-0.5 rounded hover:bg-white/10"
              >
                {aiMinimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minus className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAiOpen(false);
                  setAiMinimized(false);
                }}
                title="Close"
                className="p-0.5 rounded hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          {!aiMinimized && (
            <>
              <div className="p-3 text-xs space-y-2.5 h-80 overflow-y-auto bg-[#F8FAFC]">
                {aiMessages.length === 0 ? (
                  <div className="text-slate-600 space-y-2">
                    <div className="font-semibold text-[#0F172A]">
                      Main aapka full-access CRM AI Agent hoon (Claude). Kuch bhi boleinge, main CRM mein check ya update kar doonga:
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-[11px] text-slate-500">
                      <li>&ldquo;Pending CoEs dikhao&rdquo;</li>
                      <li>&ldquo;Naya enquiry add karo: Ali 0412345678&rdquo;</li>
                      <li>&ldquo;Rohit Singh ka JRP step JRWA karo&rdquo;</li>
                      <li>&ldquo;Kal 2pm par appointment book karo&rdquo;</li>
                    </ul>
                  </div>
                ) : (
                  aiMessages.map((m, idx) => (
                    <div
                      key={idx}
                      className={`p-2.5 rounded-lg whitespace-pre-wrap leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-[#0F172A] text-white ml-6'
                          : 'bg-white border border-[#DDDBDA] text-slate-800 mr-4'
                      }`}
                    >
                      {m.role === 'assistant' ? renderAgentTextWithLinks(m.content) : m.content}
                    </div>
                  ))
                )}
                {aiLoading && (
                  <div className="text-[11px] text-[#A67919] font-semibold animate-pulse">
                    Agent CRM mein kaam kar raha hai...
                  </div>
                )}
              </div>
              <form onSubmit={askCopilot} className="p-2 border-t border-[#DDDBDA] flex gap-2 bg-white">
                <input
                  type="text"
                  data-nocaps="true"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Order dein (e.g. Create task, Search student, Update JRP)..."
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
            </>
          )}
        </div>
      )}
    </div>
  );
}
