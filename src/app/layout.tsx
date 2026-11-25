import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { getAllSettings } from "@/lib/settings";
import { DEFAULT_THEME } from "@/lib/themes";
import { PWARegister } from "@/components/PWARegister";

export const dynamic = "force-dynamic";

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#154f9c" };

export async function generateMetadata(): Promise<Metadata> {
  let name = "Dental Clinic";
  let doctor = "";
  let tagline = "";
  try {
    const { clinic } = await getAllSettings();
    name = clinic.name;
    doctor = clinic.doctor;
    tagline = clinic.tagline;
  } catch {}
  return {
    title: doctor ? `${name} | ${doctor}` : name,
    applicationName: name,
    description: `${tagline} Book your dental appointment online at ${name}.`.trim(),
    manifest: "/manifest.webmanifest",
    icons: { icon: "/api/logo", apple: [{ url: "/logo.png", sizes: "180x180" }] },
    appleWebApp: { capable: true, statusBarStyle: "default", title: name },
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  let theme = DEFAULT_THEME;
  try {
    theme = (await getAllSettings()).theme;
  } catch {}
  const noFlash = `(function(){try{var s=JSON.parse(localStorage.getItem('sadc-theme')||'null')||{};var g=s.gradient||'${theme.gradient}';var m=s.mode||'${theme.mode}';var r=document.documentElement;r.dataset.theme=g;if(m==='dark')r.classList.add('dark');r.style.colorScheme=m;}catch(e){}})();`;
  return (
    <html lang="en" data-theme={theme.gradient} className={theme.mode === "dark" ? "dark" : ""} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700;800&display=swap" rel="stylesheet" />
        <script dangerouslySetInnerHTML={{ __html: noFlash }} />
      </head>
      <body>
        <ThemeProvider defaultGradient={theme.gradient} defaultMode={theme.mode}>
          <PWARegister />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
