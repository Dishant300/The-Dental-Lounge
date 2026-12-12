import Link from "next/link";
import Image from "next/image";
import { MapPin, Phone, Mail, Clock, Navigation } from "lucide-react";
import { mapLink } from "@/lib/clinic-id";
import { indianWhatsAppNumber } from "@/lib/phone";
import type { ClinicInfo } from "@/lib/notify";
import { PWAInstallButton } from "@/components/PWAInstallButton";

export function Footer({ clinic }: { clinic: ClinicInfo }) {
  return (
    <footer id="contact" className="relative mt-24 overflow-hidden text-white">
      <div className="grad absolute inset-0" />
      <div className="absolute inset-0 bg-slate-900/30" />
      <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-3">
            <Image unoptimized src="/api/logo" alt={clinic.name} width={56} height={56} className="h-14 w-14 rounded-xl bg-white object-contain p-0.5" />
            <div>
              <p className="text-xl font-extrabold">{clinic.name}</p>
              <p className="text-sm text-white/80">{clinic.tagline}</p>
              <p className="text-xs text-white/70">{clinic.doctor}{clinic.doctorDegree ? ` · ${clinic.doctorDegree}` : ""}</p>
            </div>
          </div>
          <p className="mt-5 max-w-sm text-sm text-white/80">
            Led by {clinic.doctor}{clinic.doctorDegree ? ` · ${clinic.doctorDegree}` : ""}, we blend advanced dental technology with gentle, personalised care for every smile.
          </p>
        </div>
        <div className="space-y-3 text-sm">
          <p className="text-lg font-bold">Visit Us</p>
          <p className="flex gap-2"><MapPin size={18} className="shrink-0" /> {clinic.address}</p>
          <p className="flex gap-2"><Phone size={18} className="shrink-0" /> <a href={`tel:${clinic.phone}`}>{clinic.phone}</a></p>
          <p className="flex gap-2"><Mail size={18} className="shrink-0" /> <a href={`mailto:${clinic.email}`}>{clinic.email}</a></p>
          <p className="flex gap-2"><Clock size={18} className="shrink-0" /> {clinic.hours}</p>
          {mapLink(clinic) && (
            <a href={mapLink(clinic)} target="_blank" rel="noreferrer" className="flex gap-2 font-semibold hover:underline"><Navigation size={18} className="shrink-0" /> Get Directions on Google Maps</a>
          )}
        </div>
        <div className="space-y-3 text-sm">
          <p className="text-lg font-bold">Quick Links</p>
          <Link href="/book" className="block hover:underline">Book an Appointment</Link>
          <a href={`https://wa.me/${indianWhatsAppNumber(clinic.whatsapp)}`} target="_blank" rel="noreferrer" className="block hover:underline">Chat on WhatsApp</a>
          <Link href="/#services" className="block hover:underline">Our Services</Link>
          <Link href="/education" className="block hover:underline">Patient Education Videos</Link>
          <PWAInstallButton />
          <Link href="/admin" className="block hover:underline">Staff Login</Link>
        </div>
      </div>
      <div className="relative border-t border-white/20 py-4 text-center text-xs text-white/80">
        © {new Date().getFullYear()}{" "}
        <a
          href="https://itbeyondhorizons.in/"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold underline underline-offset-2 hover:text-white"
        >
          ITBeyondHorizons
        </a>
        . All rights reserved.
      </div>
    </footer>
  );
}
