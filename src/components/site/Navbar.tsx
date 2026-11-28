"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { Menu, X, CalendarCheck } from "lucide-react";
import { ThemeSwitcher, GradientPicker, ModeToggle } from "@/components/ThemeSwitcher";

const links = [
  { href: "/#services", label: "Services" },
  { href: "/#doctor", label: "Our Dentist" },
  { href: "/#why", label: "Why Us" },
  { href: "/#testimonials", label: "Patient Care" },
  { href: "/education", label: "Patient Education" },
  { href: "/#location", label: "Location" },
  { href: "/#contact", label: "Contact" },
];

export function Navbar({ clinicName }: { clinicName: string }) {
  const [open, setOpen] = useState(false);
  const split = clinicName.match(/^(.*?)\s+(Dental.*)$/i);
  const brand1 = split ? split[1] : clinicName;
  const brand2 = split ? split[2] : "Dental Care";
  return (
    <header className="sticky top-0 z-40 border-b border-white/40 bg-white/80 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/80">
      <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-3 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <Image unoptimized src="/api/logo" alt={clinicName} width={44} height={44} className="h-10 w-10 shrink-0 rounded-xl bg-white object-contain p-0.5 shadow sm:h-12 sm:w-12" />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-extrabold tracking-tight text-slate-900 sm:text-base dark:text-white">{brand1}</p>
            <p className="grad-text truncate text-[10px] font-bold uppercase tracking-widest sm:text-xs">{brand2}</p>
          </div>
        </Link>
        <nav className="mx-auto hidden items-center gap-6 text-sm font-semibold text-slate-600 lg:flex dark:text-slate-300">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="transition hover:text-[var(--p1)]">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <ThemeSwitcher hidePaletteOnMobile />
          <Link href="/book" className="btn-primary hidden !py-2 md:inline-flex">
            <CalendarCheck size={16} /> Book Appointment
          </Link>
          <Link href="/book" className="btn-primary !p-2 md:hidden" aria-label="Book appointment">
            <CalendarCheck size={16} />
          </Link>
          <button className="btn-ghost !p-2 lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>
      {open && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden dark:border-slate-800 dark:bg-slate-950">
          <div className="flex flex-col gap-3 text-sm font-semibold">
            {links.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)}>
                {l.label}
              </Link>
            ))}
            <Link href="/admin" onClick={() => setOpen(false)}>Staff Login</Link>
            <div className="mt-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Gradient Theme</p>
              <GradientPicker compact />
              <div className="mt-3 flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Mode</p>
                <ModeToggle />
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
