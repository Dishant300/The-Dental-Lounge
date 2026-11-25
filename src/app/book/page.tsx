import { redirect } from "next/navigation";
import { getAllSettings, isWebsiteEnabled } from "@/lib/settings";
import { Navbar } from "@/components/site/Navbar";
import { Footer } from "@/components/site/Footer";
import { BookingForm } from "@/components/site/BookingForm";

export const dynamic = "force-dynamic";

export default async function BookPage() {
  const { clinic } = await getAllSettings();
  if (!isWebsiteEnabled(clinic)) redirect("/admin/login");
  return (
    <div className="min-h-screen" data-site-design={clinic.websiteDesign}>
      <Navbar clinicName={clinic.name} />
      <section className="relative overflow-hidden py-16">
        <div className="grad-soft absolute inset-0" />
        <div className="relative mx-auto max-w-3xl px-4 sm:px-6">
          <div className="text-center">
            <p className="grad-text text-sm font-bold uppercase tracking-widest">Online Appointment</p>
            <h1 className="mt-2 text-4xl font-black text-slate-900 dark:text-white">Book with {clinic.doctor}</h1>
            <p className="mt-1 text-sm font-semibold text-slate-600 dark:text-slate-300">{[clinic.doctorDegree, clinic.doctorTitle].filter(Boolean).join(" · ")}</p>
            <p className="mt-3 text-slate-600 dark:text-slate-300">{clinic.hours}</p>
          </div>
          <div className="mt-10">
            <BookingForm whatsapp={clinic.whatsapp} />
          </div>
        </div>
      </section>
      <Footer clinic={clinic} />
    </div>
  );
}
