"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import {
  LayoutDashboard, Users, CalendarDays, Stethoscope, ClipboardList, Receipt, Calculator, FileSignature, Boxes, TrendingDown,
  Send, FileBarChart, BarChart3, UserCog, ShieldCheck, Settings, LogOut, Bell, Menu, Globe, X, Pill, CalendarCheck2, Banknote,
  ChevronDown, ChevronsLeft, ChevronsRight, Search, GraduationCap, Megaphone, MessageSquareQuote, CopyPlus, type LucideIcon,
} from "lucide-react";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { APP_VERSION } from "@/lib/version";
import { useAdmin, api, setToken } from "@/components/admin/context";
import { reserveAppointmentWhatsApp, sendAppointmentWhatsApp } from "@/components/admin/appointment-whatsapp";

type Item = { href: string; label: string; icon: LucideIcon; module: string };
const GROUPS: { id: string; label: string; items: Item[] }[] = [
  {
    id: "overview",
    label: "Overview",
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard, module: "dashboard" },
      { href: "/admin/analytics", label: "Analytics", icon: BarChart3, module: "analytics" },
      { href: "/admin/reports", label: "MIS Reports", icon: FileBarChart, module: "reports" },
    ],
  },
  {
    id: "frontdesk",
    label: "Front Desk",
    items: [
      { href: "/admin/patients", label: "Patients", icon: Users, module: "patients" },
      { href: "/admin/appointments", label: "Appointments", icon: CalendarDays, module: "appointments" },
      { href: "/admin/notifications", label: "Email / WhatsApp", icon: Send, module: "notifications" },
      { href: "/admin/campaigns", label: "Campaigns & Posters", icon: Megaphone, module: "notifications" },
      { href: "/admin/testimonials", label: "Testimonials", icon: MessageSquareQuote, module: "settings" },
    ],
  },
  {
    id: "clinical",
    label: "Clinical",
    items: [
      { href: "/admin/emr", label: "EMR & Prescriptions", icon: ClipboardList, module: "emr" },
      { href: "/admin/treatments", label: "Treatment Catalog", icon: Stethoscope, module: "treatments" },
      { href: "/admin/medications", label: "Medicines & Rx Rules", icon: Pill, module: "medications" },
      { href: "/admin/education", label: "Patient Education", icon: GraduationCap, module: "education" },
      { href: "/admin/consents", label: "Consent Forms", icon: FileSignature, module: "consents" },
    ],
  },
  {
    id: "billing",
    label: "Billing",
    items: [
      { href: "/admin/quotes", label: "Quotes & Estimator", icon: Calculator, module: "quotes" },
      { href: "/admin/invoices", label: "Invoices", icon: Receipt, module: "invoices" },
      { href: "/admin/expenses", label: "Expenses", icon: TrendingDown, module: "expenses" },
    ],
  },
  {
    id: "operations",
    label: "Team & Stock",
    items: [
      { href: "/admin/attendance", label: "Staff & Attendance", icon: CalendarCheck2, module: "attendance" },
      { href: "/admin/payroll", label: "Payroll", icon: Banknote, module: "payroll" },
      { href: "/admin/inventory", label: "Inventory", icon: Boxes, module: "inventory" },
    ],
  },
  {
    id: "admin",
    label: "Administration",
    items: [
      { href: "/admin/users", label: "Users", icon: UserCog, module: "users" },
      { href: "/admin/roles", label: "Roles & Access", icon: ShieldCheck, module: "roles" },
      { href: "/admin/settings", label: "Settings", icon: Settings, module: "settings" },
      { href: "/admin/clone", label: "Clone Project", icon: CopyPlus, module: "superadmin" },
    ],
  },
];

/** Pages that stay available when the clinic bought the public website only (no clinic management panel). */
const WEBSITE_ONLY_PAGES = ["/admin/appointments", "/admin/testimonials", "/admin/education", "/admin/users", "/admin/roles", "/admin/settings", "/admin/clone"];
const websitePageAllowed = (path: string) => WEBSITE_ONLY_PAGES.some((h) => path === h || path.startsWith(`${h}/`));

type Appt = { id: number; patientName: string; phone?: string | null; date: string; time: string; treatmentType: string | null; createdAt: string };
const COLLAPSE_KEY = "sadc-menu-collapsed";
const MINI_KEY = "sadc-sidebar-mini";

export function AdminShell({ children }: { children: ReactNode }) {
  const { user, can, clinic, toast, openWhatsAppModal } = useAdmin();
  const pathname = usePathname();
  const router = useRouter();
  const websiteOnly = clinic.websiteMode === "website-only";
  const [open, setOpen] = useState(false);
  const [bell, setBell] = useState(false);
  const [unread, setUnread] = useState<Appt[]>([]);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState("");
  const [mini, setMini] = useState(false);
  const [tip, setTip] = useState<{ label: string; top: number; left: number } | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const mobileSearchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read persisted preference after hydration
      setMini(localStorage.getItem(MINI_KEY) === "1");
    } catch {}
  }, []);
  const toggleMini = () => {
    setTip(null);
    setMini((m) => {
      try {
        localStorage.setItem(MINI_KEY, m ? "0" : "1");
      } catch {}
      return !m;
    });
  };
  const showTip = (e: MouseEvent<HTMLElement>, label: string) => {
    const r = e.currentTarget.getBoundingClientRect();
    setTip({ label, top: r.top + r.height / 2, left: r.right + 14 });
  };
  const hideTip = () => setTip(null);
  const focusSearch = () => {
    setTip(null);
    if (window.matchMedia("(min-width: 1024px)").matches) {
      if (mini) toggleMini();
      setTimeout(() => searchRef.current?.focus(), 50);
    } else {
      setOpen(true);
      setTimeout(() => mobileSearchRef.current?.focus(), 320);
    }
  };

  // Ctrl/Cmd+K focuses the menu search, Ctrl/Cmd+B toggles the compact sidebar, Esc closes the mobile drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        focusSearch();
      } else if (mod && e.key.toLowerCase() === "b" && window.matchMedia("(min-width: 1024px)").matches) {
        e.preventDefault();
        toggleMini();
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    try {
      setCollapsed(JSON.parse(localStorage.getItem(COLLAPSE_KEY) || "{}"));
    } catch {}
  }, []);
  const toggleGroup = (id: string) =>
    setCollapsed((c) => {
      const next = { ...c, [id]: !c[id] };
      try {
        localStorage.setItem(COLLAPSE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });

  const loadUnread = () => {
    if (!can("appointments")) return;
    api<{ data: Appt[] }>("/api/appointments?f_isRead=false&limit=10&sort=createdAt").then((d) => setUnread(d.data)).catch(() => {});
  };
  useEffect(() => {
    loadUnread();
    const t = setInterval(loadUnread, 30000);
    return () => clearInterval(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function markRead(id?: number) {
    const ids = id ? [id] : unread.map((u) => u.id);
    await Promise.all(ids.map((i) => api(`/api/appointments/${i}`, { method: "PUT", json: { isRead: true } })));
    setUnread((u) => u.filter((x) => !ids.includes(x.id)));
    toast("Marked as read");
  }

  async function logout() {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch {}
    setToken(null);
    window.location.assign("/admin/login");
  }

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));
  const q = query.trim().toLowerCase();
  const visible = (n: Item) => (n.module === "superadmin" ? user.isSuperAdmin : can(n.module)) && (!websiteOnly || websitePageAllowed(n.href));
  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter((n) => visible(n) && (!q || n.label.toLowerCase().includes(q))) })).filter((g) => g.items.length);
  const firstWebsitePage = GROUPS.flatMap((g) => g.items).find(visible)?.href;
  const pageBlocked = websiteOnly && !websitePageAllowed(pathname);
  // The clinic dashboard has no use without the management panel, so open the first website tool instead.
  useEffect(() => {
    if (websiteOnly && pathname === "/admin" && firstWebsitePage) router.replace(firstWebsitePage);
  }, [websiteOnly, pathname, firstWebsitePage, router]);

  const renderSidebar = (isMini: boolean, mobile: boolean) => (
    <aside
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
      }}
      className={`sidebar-spot relative flex h-full flex-col overflow-hidden rounded-[2rem] border border-white/60 bg-white/90 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.35)] backdrop-blur-xl transition-[width] duration-300 ease-out dark:border-slate-700/60 dark:bg-slate-900/90 ${isMini ? "w-20" : "w-72"}`}
    >
      <div className={`grad relative m-2.5 flex items-center gap-3 overflow-hidden rounded-[1.6rem] text-white shadow-lg ${isMini ? "justify-center px-2 py-3" : "px-4 py-4"}`}>
        <span className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-white/15 animate-blob" />
        <span className="pointer-events-none absolute -bottom-10 left-6 h-20 w-20 rounded-full bg-white/10" />
        <Image unoptimized src="/api/logo" alt="logo" width={44} height={44} className="relative h-11 w-11 shrink-0 rounded-xl bg-white object-contain p-0.5 shadow-md ring-2 ring-white/40 transition-transform duration-500 hover:rotate-[360deg]" />
        {!isMini && (
          <div className="relative min-w-0 leading-tight">
            <p className="truncate font-extrabold">{clinic.name}</p>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-white/80">Clinic ERP</p>
          </div>
        )}
        {mobile && <button className="relative ml-auto rounded-full p-1 transition hover:bg-white/20" onClick={() => setOpen(false)} aria-label="Close menu"><X /></button>}
      </div>
      {isMini ? (
        <button
          onClick={focusSearch}
          onMouseEnter={(e) => showTip(e, "Search menu (Ctrl+K)")}
          onMouseLeave={hideTip}
          aria-label="Search menu"
          className="mx-auto mb-1 grid h-10 w-10 place-items-center rounded-full bg-slate-100 text-slate-500 transition hover:scale-110 hover:text-[var(--p2)] dark:bg-slate-800 dark:text-slate-400"
        >
          <Search size={16} />
        </button>
      ) : (
        <div className="relative mx-3 mb-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            ref={mobile ? mobileSearchRef : searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuery("");
            }}
            placeholder="Search menu…"
            aria-label="Search menu"
            className="w-full rounded-full border border-slate-200 bg-slate-50 py-2 pl-9 pr-12 text-sm outline-none transition focus:border-[var(--p1)] focus:bg-white focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--p1)_18%,transparent)] dark:border-slate-700 dark:bg-slate-800 dark:focus:bg-slate-800"
          />
          {query ? (
            <button onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-slate-400 transition hover:bg-slate-200 hover:text-slate-600 dark:hover:bg-slate-700"><X size={13} /></button>
          ) : (
            <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded-full border border-slate-200 bg-white px-1.5 text-[10px] font-bold text-slate-400 dark:border-slate-600 dark:bg-slate-700 lg:block">⌘K</kbd>
          )}
        </div>
      )}
      <nav onScroll={hideTip} className={`sidebar-scroll flex-1 overflow-y-auto overflow-x-hidden py-2 ${isMini ? "space-y-1 px-2" : "space-y-2 px-3"}`}>
        {groups.length === 0 && <p className="px-3 py-6 text-center text-sm text-slate-400">No menu matches “{query}”</p>}
        {groups.map((g, gi) => {
          const hasActive = g.items.some((n) => isActive(n.href));
          const shut = !isMini && !q && collapsed[g.id] && !hasActive;
          return (
            <div
              key={g.id}
              style={{ animationDelay: `${gi * 50}ms` }}
              className={`animate-fadeUp transition-colors ${isMini ? "rounded-[1.5rem] py-1" : `rounded-[1.75rem] p-1.5 ${hasActive ? "grad-soft" : "bg-slate-50/80 hover:bg-slate-100/80 dark:bg-slate-800/40 dark:hover:bg-slate-800/70"}`}`}
            >
              {isMini ? (
                gi > 0 && <div className="mx-auto mb-1 h-px w-8 rounded-full bg-slate-200 dark:bg-slate-700" />
              ) : (
                <button
                  onClick={() => toggleGroup(g.id)}
                  aria-expanded={!shut}
                  className="flex w-full items-center justify-between rounded-full px-3 py-1.5 text-[11px] font-black uppercase tracking-widest text-slate-500 transition hover:text-[var(--p2)] dark:text-slate-400 dark:hover:text-[var(--p1)]"
                >
                  <span className="flex items-center gap-2">
                    {g.label}
                    {shut && <span className="rounded-full bg-slate-200 px-1.5 text-[9px] text-slate-500 dark:bg-slate-700 dark:text-slate-300">{g.items.length}</span>}
                  </span>
                  <span className={`grid h-5 w-5 place-items-center rounded-full transition-all duration-300 hover:bg-white dark:hover:bg-slate-700 ${shut ? "-rotate-90" : ""}`}>
                    <ChevronDown size={14} />
                  </span>
                </button>
              )}
              <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${shut ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"}`}>
                <div className={`overflow-hidden ${isMini ? "space-y-1" : "space-y-0.5"}`}>
                  {g.items.map((n) => {
                    const active = isActive(n.href);
                    const badge = n.href === "/admin/appointments" && unread.length > 0;
                    return (
                      <Link
                        key={n.href}
                        href={n.href}
                        onClick={() => { setOpen(false); hideTip(); }}
                        onMouseEnter={isMini ? (e) => showTip(e, n.label) : undefined}
                        onMouseLeave={isMini ? hideTip : undefined}
                        aria-label={isMini ? n.label : undefined}
                        aria-current={active ? "page" : undefined}
                        className={`group relative flex items-center rounded-full text-sm font-semibold transition-all duration-200 active:scale-95 ${isMini ? "mx-auto h-12 w-12 justify-center" : "gap-3 py-1.5 pl-1.5 pr-3"} ${active ? "grad text-white shadow-[0_8px_20px_-6px_color-mix(in_srgb,var(--p2)_60%,transparent)]" : `text-slate-600 hover:bg-white hover:shadow-md dark:text-slate-300 dark:hover:bg-slate-800 ${isMini ? "hover:scale-105" : "hover:translate-x-1"}`}`}
                      >
                        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full transition-all duration-300 ${active ? "bg-white/25" : "bg-white text-[var(--p2)] shadow-sm group-hover:-rotate-12 group-hover:scale-110 group-hover:shadow-md dark:bg-slate-700 dark:text-[var(--p1)]"}`}>
                          <n.icon size={16} />
                        </span>
                        {!isMini && <span className="truncate">{n.label}</span>}
                        {!isMini && active && !badge && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_8px_2px_rgba(255,255,255,0.7)]" />}
                        {badge && (
                          isMini ? (
                            <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 animate-pulse place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white ring-2 ring-white dark:ring-slate-900">{unread.length}</span>
                          ) : (
                            <span className={`ml-auto rounded-full px-2 text-[10px] font-black ${active ? "bg-white text-slate-900" : "animate-pulse bg-rose-500 text-white"}`}>{unread.length}</span>
                          )
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </nav>
      <div className={`m-2.5 rounded-[1.6rem] bg-slate-50 p-2 dark:bg-slate-800/60 ${isMini ? "space-y-1.5" : ""}`}>
        {!isMini && (
          <div className="mb-2 flex items-center gap-2.5 rounded-full bg-white px-1.5 py-1.5 shadow-sm dark:bg-slate-900">
            <div className="grad grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-black text-white">{user.name.slice(0, 1)}</div>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-xs font-bold">{user.name}</p>
              <p className="truncate text-[10px] text-slate-500">{user.roleName}</p>
            </div>
            {!mobile && (
              <button onClick={toggleMini} aria-label="Collapse sidebar" className="ml-auto grid h-7 w-7 shrink-0 place-items-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-[var(--p2)] dark:hover:bg-slate-800">
                <ChevronsLeft size={15} />
              </button>
            )}
          </div>
        )}
        <div className={isMini ? "flex flex-col items-center gap-1.5" : "flex gap-2"}>
          {isMini && (
            <button onClick={toggleMini} onMouseEnter={(e) => showTip(e, "Expand sidebar")} onMouseLeave={hideTip} aria-label="Expand sidebar" className="grad grid h-10 w-10 place-items-center rounded-full text-white shadow-md transition hover:scale-110">
              <ChevronsRight size={16} />
            </button>
          )}
          <Link
            href="/"
            target="_blank"
            onMouseEnter={isMini ? (e) => showTip(e, "Website") : undefined}
            onMouseLeave={isMini ? hideTip : undefined}
            aria-label="Website"
            className={`flex items-center justify-center gap-2 rounded-full bg-white text-xs font-bold text-slate-600 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:bg-slate-900 dark:text-slate-300 ${isMini ? "h-10 w-10" : "flex-1 px-3 py-2"}`}
          >
            <Globe size={15} /> {!isMini && "Website"}
          </Link>
          <button
            onClick={logout}
            onMouseEnter={isMini ? (e) => showTip(e, "Logout") : undefined}
            onMouseLeave={isMini ? hideTip : undefined}
            aria-label="Logout"
            className={`flex items-center justify-center gap-2 rounded-full bg-rose-50 text-xs font-bold text-rose-600 transition hover:-translate-y-0.5 hover:bg-rose-500 hover:text-white hover:shadow-md dark:bg-rose-950/30 ${isMini ? "h-10 w-10" : "flex-1 px-3 py-2"}`}
          >
            <LogOut size={15} /> {!isMini && "Logout"}
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className="hidden lg:fixed lg:inset-y-0 lg:z-30 lg:block lg:p-3">{renderSidebar(mini, false)}</div>
      <div className={`fixed inset-0 z-50 flex lg:hidden ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
        <div className={`absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`} onClick={() => setOpen(false)} />
        <div className={`relative h-full p-2.5 transition-transform duration-300 ease-out ${open ? "translate-x-0" : "-translate-x-[110%]"}`}>{renderSidebar(false, true)}</div>
      </div>
      {tip && (
        <div
          className="pointer-events-none fixed z-[60] -translate-y-1/2 rounded-full bg-slate-900 px-3 py-1.5 text-xs font-bold text-white shadow-xl animate-[tipIn_.15s_ease-out] dark:bg-white dark:text-slate-900"
          style={{ top: tip.top, left: tip.left }}
        >
          {tip.label}
        </div>
      )}
      <div className={`flex min-w-0 flex-1 flex-col transition-[padding] duration-300 ease-out ${mini ? "lg:pl-[6.5rem]" : "lg:pl-[19.5rem]"}`}>
        <header className="sticky top-0 z-40 flex items-center gap-2 border-b border-slate-200 bg-white/80 px-3 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80 sm:gap-3 sm:px-6">
          <button className="btn-ghost shrink-0 !p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={18} /></button>
          <div className="min-w-0 flex-1">
            <p className="flex min-w-0 items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
              <span className="truncate">{clinic.name}</span>
              <span className="hidden shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-black text-slate-500 dark:bg-slate-800 dark:text-slate-400 sm:inline">v{APP_VERSION}</span>
            </p>
            <p className="truncate text-xs text-slate-500">{clinic.doctor}</p>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="sm:relative">
              <button onClick={() => setBell(!bell)} aria-label="Notifications" className="relative rounded-xl border border-slate-200 bg-white/70 p-2 text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
                <Bell size={18} />
                {unread.length > 0 && <span className="absolute -right-1 -top-1 grid h-5 w-5 animate-pulse place-items-center rounded-full bg-rose-500 text-[10px] font-black text-white">{unread.length}</span>}
              </button>
              {bell && (
                <div className="fixed inset-x-2 top-[4.25rem] z-50 rounded-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-80 border border-slate-200 bg-white p-3 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">New Online Bookings</p>
                    {unread.length > 0 && <button className="text-xs font-bold text-[var(--p2)] dark:text-[var(--p1)]" onClick={() => markRead()}>Mark all read</button>}
                  </div>
                  {unread.length === 0 && <p className="py-4 text-center text-sm text-slate-500">You&apos;re all caught up 🎉</p>}
                  <div className="max-h-80 space-y-2 overflow-y-auto">
                    {unread.map((u) => (
                      <div key={u.id} className="grad-soft rounded-xl p-3 text-sm">
                        <p className="font-bold">{u.patientName}</p>
                        <p className="text-xs text-slate-600 dark:text-slate-300">{u.treatmentType} · {u.date} at {u.time}</p>
                        <div className="mt-1 flex flex-wrap gap-3 text-xs font-bold">
                          <Link href="/admin/appointments" onClick={() => { setBell(false); markRead(u.id); }} className="text-[var(--p2)] dark:text-[var(--p1)]">Open</Link>
                          <button
                            type="button"
                            className="text-emerald-600 dark:text-emerald-400"
                            onClick={() => {
                              setBell(false);
                              const reservation = reserveAppointmentWhatsApp(u.phone, clinic.doctorWhatsapp || clinic.whatsapp, "scheduled");
                              void sendAppointmentWhatsApp(u.id, "scheduled", reservation, toast, openWhatsAppModal);
                            }}
                          >
                            WhatsApp Doctor &amp; Patient
                          </button>
                          <button onClick={() => markRead(u.id)} className="text-slate-500">Dismiss</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <ThemeSwitcher />
            <div className="hidden items-center gap-2 rounded-xl border border-slate-200 px-3 py-1.5 dark:border-slate-700 sm:flex">
              <div className="grad grid h-8 w-8 place-items-center rounded-full text-xs font-black text-white">{user.name.slice(0, 1)}</div>
              <div className="leading-tight">
                <p className="text-xs font-bold">{user.name}</p>
                <p className="text-[10px] text-slate-500">{user.roleName}</p>
              </div>
            </div>
          </div>
        </header>
        <main className="min-w-0 flex-1 overflow-x-hidden p-3 sm:p-6">
          {pageBlocked ? (
            <div className="card mx-auto mt-10 max-w-lg p-8 text-center">
              <Globe size={36} className="mx-auto text-[var(--p1)]" />
              <h2 className="mt-3 text-lg font-black">Website-only plan</h2>
              <p className="mt-2 text-sm text-slate-500">This clinic uses the public website only, so clinic management tools such as patients, EMR, billing and inventory are switched off. You can still manage online bookings, testimonials, patient education videos and website settings.</p>
              {firstWebsitePage && <Link href={firstWebsitePage} className="btn-primary mt-5">Open website tools</Link>}
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
