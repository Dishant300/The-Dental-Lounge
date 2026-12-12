import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { and, asc, desc, eq, gte, sql } from "drizzle-orm";
import { Sparkles, ShieldCheck, HeartPulse, Star, Award, Clock3, Smile, Stethoscope, CalendarCheck, Phone, MessageCircle, MapPin, Navigation } from "lucide-react";
import { db } from "@/db";
import { testimonials, treatments } from "@/db/schema";
import { getAllSettings, isWebsiteEnabled } from "@/lib/settings";
import { formatINR } from "@/lib/utils";
import { mapEmbedUrl, mapLink } from "@/lib/clinic-id";
import { indianWhatsAppNumber } from "@/lib/phone";
import { Navbar } from "@/components/site/Navbar";
import { Footer } from "@/components/site/Footer";
import { BookingForm } from "@/components/site/BookingForm";
import { Reviews } from "@/components/site/Reviews";
import { getGoogleReviews } from "@/lib/google-reviews";

export const dynamic = "force-dynamic";

const ICONS = [Sparkles, ShieldCheck, HeartPulse, Smile, Stethoscope, Award];

export default async function HomePage() {
  const { clinic } = await getAllSettings();
  if (!isWebsiteEnabled(clinic)) redirect("/admin/login");
  const services = await db.select().from(treatments).where(eq(treatments.isActive, true)).limit(12);
  const [google, publicTestimonials] = await Promise.all([
    getGoogleReviews(clinic).then((r) => r.data),
    db
      .select({
        id: testimonials.id,
        patientName: testimonials.patientName,
        treatment: testimonials.treatment,
        rating: testimonials.rating,
        quote: testimonials.quote,
        link: testimonials.link,
        youtubeId: testimonials.youtubeId,
        source: testimonials.source,
        reviewDate: testimonials.reviewDate,
      })
      .from(testimonials)
      // Only 4★ and 5★ reviews are showcased on the public website.
      .where(and(eq(testimonials.isActive, true), gte(testimonials.rating, 4)))
      .orderBy(asc(testimonials.sortOrder), sql`${testimonials.reviewDate} desc nulls last`, desc(testimonials.createdAt))
      .limit(24)
      .catch((e) => {
        console.error("Testimonials query failed", e);
        return [];
      }),
  ]);
  const specialties = clinic.doctorSpecialties.split(/\n|,/).map((x) => x.trim()).filter(Boolean);

  const carePromises = [
    { title: "Clear conversations", text: "We explain your care options and invite questions before treatment begins." },
    { title: "Appointments that fit", text: "Request a convenient slot online and our clinic team will confirm it." },
    { title: "Care centred on you", text: "Your dentist considers your concerns, health history and treatment goals." },
  ];

  const embedUrl = mapEmbedUrl(clinic);
  const directionsUrl = mapLink(clinic);

  return (
    <div className="min-h-screen" data-site-design={clinic.websiteDesign}>
      <Navbar clinicName={clinic.name} />

      {/* HERO */}
      <section className="site-hero relative overflow-hidden">
        <div className="grad-soft absolute inset-0" />
        <div className="grad absolute -left-32 -top-32 h-96 w-96 rounded-full opacity-30 blur-3xl animate-blob" />
        <div className="absolute -right-20 top-40 h-80 w-80 rounded-full bg-[var(--p3)] opacity-20 blur-3xl animate-blob" style={{ animationDelay: "4s" }} />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          <div className="animate-fadeUp">
            <span className="grad inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white shadow">
              <Sparkles size={14} /> {clinic.tagline}
            </span>
            <h1 className="mt-6 text-4xl font-black leading-[1.05] tracking-tight text-slate-900 sm:text-5xl lg:text-6xl dark:text-white">
              Your Brightest Smile <br />
              <span className="grad-text">Starts Here.</span>
            </h1>
            <p className="site-copy mt-6 max-w-xl text-lg text-slate-600 dark:text-slate-300">
              {clinic.tagline} Welcome to <b>{clinic.name}</b>, led by <b>{clinic.doctor}</b>{clinic.doctorDegree ? ` (${clinic.doctorDegree})` : ""}. {clinic.doctorBio}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/book" className="btn-primary px-6 py-3 text-base">
                <CalendarCheck size={18} /> Book Appointment Online
              </Link>
              <a href={`https://wa.me/${indianWhatsAppNumber(clinic.whatsapp)}`} target="_blank" rel="noreferrer" className="btn-ghost px-6 py-3 text-base">
                <MessageCircle size={18} className="text-emerald-500" /> WhatsApp Us
              </a>
            </div>
            <div className="mt-10 grid max-w-md grid-cols-3 gap-2 sm:gap-4">
              {[
                [clinic.doctorDegree || "Qualified", "Doctor Credentials"],
                [String(services.length), "Treatments Offered"],
                ["Online", "Appointment Booking"],
              ].map(([v, l]) => (
                <div key={l} className="card p-4 text-center">
                  <p className="grad-text text-base font-black sm:text-2xl">{v}</p>
                  <p className="text-[10px] font-semibold text-slate-500 sm:text-xs">{l}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="relative animate-fadeUp" style={{ animationDelay: "0.2s" }}>
            <div className="grad absolute -inset-3 rounded-[2.5rem] opacity-40 blur-2xl" />
            <Image src="/images/hero-dental.jpg" alt="Modern dental clinic" width={900} height={700} priority className="relative aspect-[4/3] w-full rounded-[2rem] object-cover shadow-2xl" />
            <div className="card absolute -bottom-6 left-2 flex items-center gap-3 p-3 shadow-xl animate-float sm:-left-8 sm:p-4">
              <div className="grad grid h-12 w-12 place-items-center rounded-xl text-white"><ShieldCheck /></div>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">100% Sterilised</p>
                <p className="text-xs text-slate-500">International hygiene protocols</p>
              </div>
            </div>
            <div className="card absolute right-2 top-4 hidden items-center gap-3 p-3 shadow-xl animate-float sm:flex sm:-right-6 sm:p-4" style={{ animationDelay: "2s" }}>
              <Image unoptimized src="/api/logo" alt="logo" width={44} height={44} className="h-11 w-11 rounded-xl bg-white object-contain p-0.5" />
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">Painless Dentistry</p>
                <p className="text-xs text-slate-500">Laser & digital technology</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SERVICES */}
      <section id="services" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="text-center">
          <p className="grad-text text-sm font-bold uppercase tracking-widest">Our Services</p>
          <h2 className="mt-2 text-3xl font-black text-slate-900 sm:text-4xl dark:text-white">Complete Dental Care Under One Roof</h2>
          <p className="mx-auto mt-3 max-w-2xl text-slate-600 dark:text-slate-300">Transparent pricing. World-class materials. Treatments tailored to you.</p>
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s, i) => {
            const Icon = ICONS[i % ICONS.length];
            return (
              <div key={s.id} className="card group relative overflow-hidden p-6 transition hover:-translate-y-1 hover:shadow-xl">
                <div className="grad pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-10 transition group-hover:scale-150" />
                <div className="grad grid h-12 w-12 place-items-center rounded-xl text-white shadow"><Icon size={22} /></div>
                <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">{s.name}</h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{s.description}</p>
                <div className="mt-4 flex items-center justify-between">
                  <span className="badge grad-soft text-slate-700 dark:text-slate-200">{s.category}</span>
                  <span className="text-sm font-bold text-slate-700 dark:text-slate-200">from {formatINR(s.price)}</span>
                </div>
                <Link href={`/book?treatment=${encodeURIComponent(s.name)}`} className="mt-4 inline-flex text-sm font-bold text-[var(--p2)] hover:underline dark:text-[var(--p1)]">Book this →</Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* DOCTOR */}
      <section id="doctor" className="site-doctor relative overflow-hidden py-20">
        <div className="grad-soft absolute inset-0" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <div className="grad absolute -inset-2 rounded-[2rem] opacity-50 blur-xl" />
            <Image unoptimized src="/api/doctor-photo" alt={clinic.doctor} width={600} height={800} className="relative aspect-[3/4] w-full rounded-[2rem] object-cover shadow-2xl" />
          </div>
          <div className="lg:col-span-3">
            <p className="grad-text text-sm font-bold uppercase tracking-widest">Meet Your Dentist</p>
            <h2 className="mt-2 text-3xl font-black text-slate-900 sm:text-4xl dark:text-white">{clinic.doctor}</h2>
            <p className="mt-1 text-lg font-semibold text-slate-600 dark:text-slate-300">{[clinic.doctorDegree, clinic.doctorTitle].filter(Boolean).join(" · ")}</p>
            {clinic.doctorBio && <p className="mt-5 whitespace-pre-line text-slate-600 dark:text-slate-300">{clinic.doctorBio}</p>}
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {specialties.map((t) => (
                <li key={t} className="flex items-center gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                  <span className="grad grid h-6 w-6 shrink-0 place-items-center rounded-full text-white"><Star size={12} fill="currentColor" /></span>{t}
                </li>
              ))}
            </ul>
            <Link href="/book" className="btn-primary mt-8 px-6 py-3">Consult {clinic.doctor}</Link>
          </div>
        </div>
      </section>

      {/* WHY US */}
      <section id="why" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="text-center">
          <p className="grad-text text-sm font-bold uppercase tracking-widest">Why Choose Us</p>
          <h2 className="mt-2 text-3xl font-black text-slate-900 sm:text-4xl dark:text-white">Dentistry That Feels Different</h2>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-4">
          {[
            [ShieldCheck, "Strict Sterilisation", "Autoclaved instruments & single-use consumables for every patient."],
            [Clock3, "On-time Appointments", "Online booking, instant WhatsApp confirmations & zero waiting."],
            [HeartPulse, "Gentle & Painless", "Modern anaesthesia and laser techniques for anxiety-free care."],
            [Award, "Transparent Pricing", "Digital invoices on email/WhatsApp. No hidden charges, ever."],
          ].map(([Icon, title, desc], i) => {
            const I = Icon as typeof ShieldCheck;
            return (
              <div key={i} className="card relative p-6 text-center transition hover:-translate-y-1 hover:shadow-xl">
                <div className="grad mx-auto grid h-14 w-14 place-items-center rounded-2xl text-white shadow-lg"><I size={26} /></div>
                <h3 className="mt-4 font-bold text-slate-900 dark:text-white">{title as string}</h3>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{desc as string}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* CARE PROMISES */}
      <section id="promise" className="relative overflow-hidden py-20">
        <div className="grad absolute inset-0 opacity-95" />
        <div className="relative mx-auto max-w-7xl px-4 text-white sm:px-6">
          <div className="text-center">
            <p className="text-sm font-bold uppercase tracking-widest text-white/80">The {clinic.name} Promise</p>
            <h2 className="mt-2 text-3xl font-black sm:text-4xl">Thoughtful care, at every visit</h2>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {carePromises.map((item) => (
              <div key={item.title} className="rounded-2xl border border-white/20 bg-white/10 p-6 backdrop-blur">
                <div className="grad-soft grid h-11 w-11 place-items-center rounded-xl"><HeartPulse size={20} /></div>
                <h3 className="mt-4 text-lg font-bold">{item.title}</h3>
                <p className="mt-2 text-sm text-white/85">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* REVIEWS & TESTIMONIALS */}
      <Reviews clinicName={clinic.name} google={google} testimonials={publicTestimonials} reviewUrl={clinic.feedbackUrl?.trim() || ""} />

      {/* BOOKING */}
      <section id="book" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="grid items-start gap-10 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <p className="grad-text text-sm font-bold uppercase tracking-widest">Book Online</p>
            <h2 className="mt-2 text-3xl font-black text-slate-900 sm:text-4xl dark:text-white">Reserve Your Slot in 60 Seconds</h2>
            <p className="mt-4 text-slate-600 dark:text-slate-300">Choose a convenient date and time. Our front desk is notified instantly and will confirm via call or WhatsApp.</p>
            <div className="card mt-6 space-y-3 p-5 text-sm">
              <p className="flex items-center gap-2 font-semibold"><Clock3 size={16} className="text-[var(--p1)]" /> {clinic.hours}</p>
              <p className="flex items-center gap-2 font-semibold"><Phone size={16} className="text-[var(--p1)]" /> {clinic.phone}</p>
            </div>
          </div>
          <div className="lg:col-span-3">
            <BookingForm whatsapp={clinic.whatsapp} />
          </div>
        </div>
      </section>

      {/* LOCATION */}
      {embedUrl && (
        <section id="location" className="mx-auto max-w-7xl px-4 pb-4 sm:px-6">
          <div className="text-center">
            <p className="grad-text text-sm font-bold uppercase tracking-widest">Find Us</p>
            <h2 className="mt-2 text-3xl font-black text-slate-900 sm:text-4xl dark:text-white">Visit {clinic.name}</h2>
          </div>
          <div className="card mt-10 grid overflow-hidden lg:grid-cols-3">
            <div className="space-y-4 p-6 text-sm sm:p-8">
              <p className="flex gap-3 font-semibold text-slate-700 dark:text-slate-200"><MapPin size={18} className="mt-0.5 shrink-0 text-[var(--p1)]" /> {clinic.address}</p>
              <p className="flex gap-3 text-slate-600 dark:text-slate-300"><Clock3 size={18} className="mt-0.5 shrink-0 text-[var(--p1)]" /> {clinic.hours}</p>
              <p className="flex gap-3 text-slate-600 dark:text-slate-300"><Phone size={18} className="mt-0.5 shrink-0 text-[var(--p1)]" /> <a href={`tel:${clinic.phone}`} className="hover:underline">{clinic.phone}</a></p>
              {directionsUrl && (
                <a href={directionsUrl} target="_blank" rel="noreferrer" className="btn-primary mt-2 inline-flex">
                  <Navigation size={16} /> Get Directions
                </a>
              )}
            </div>
            <iframe
              title={`Map showing ${clinic.name}`}
              src={embedUrl}
              className="h-80 w-full border-0 lg:col-span-2 lg:h-full lg:min-h-[340px]"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        </section>
      )}

      <Footer clinic={clinic} />
    </div>
  );
}
