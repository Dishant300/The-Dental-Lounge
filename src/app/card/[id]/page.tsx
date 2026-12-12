import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { getStore } from "@netlify/blobs";
import { getAllSettings, isWebsiteEnabled } from "@/lib/settings";
import { CARD_ID_RE } from "@/lib/birthday-card";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

/** Finds the stored card file (cards are saved as .jpg, older ones may be .png). */
async function findCard(id: string) {
  if (!CARD_ID_RE.test(id)) return null;
  const store = getStore("birthday-cards");
  for (const ext of ["jpg", "png"]) {
    const meta = await store.getMetadata(`${id}.${ext}`).catch(() => null);
    if (meta) return `/api/patients/birthday/card/${id}.${ext}`;
  }
  return null;
}

async function clinicInfo() {
  try {
    const { clinic } = await getAllSettings();
    return { name: clinic.name, website: isWebsiteEnabled(clinic) };
  } catch {
    return { name: "Your dental clinic", website: false };
  }
}

/** Absolute site origin, so WhatsApp can fetch the preview image. */
async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  return host ? `${h.get("x-forwarded-proto") ?? "https"}://${host}` : process.env.URL ?? "";
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const path = await findCard(id);
  const image = path ? `${await origin()}${path}` : null;
  const { name } = await clinicInfo();
  const title = `🎂 Happy Birthday! A card from ${name}`;
  return {
    title,
    description: "Wishing you a lifetime of healthy, happy smiles.",
    robots: { index: false, follow: false },
    openGraph: image ? { title, description: "Wishing you a lifetime of healthy, happy smiles.", images: [{ url: image, width: 1080, height: 1080 }], type: "website" } : undefined,
    twitter: image ? { card: "summary_large_image", title, images: [image] } : undefined,
  };
}

export default async function BirthdayCardPage({ params }: Props) {
  const { id } = await params;
  const image = await findCard(id);
  if (!image) notFound();
  const { name, website } = await clinicInfo();
  return (
    <main className="grid min-h-screen place-items-center bg-gradient-to-br from-pink-50 via-white to-sky-50 p-4 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <section className="w-full max-w-lg text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt={`Birthday greeting card from ${name}`} width={1080} height={1080} className="h-auto w-full rounded-3xl shadow-2xl" />
        <p className="mt-5 text-sm text-slate-500">With love from {name} 💐</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <a href={image} download="birthday-card.jpg" className="btn-ghost">Save card</a>
          {website && <Link href="/" className="btn-primary">Visit {name}</Link>}
        </div>
      </section>
    </main>
  );
}
