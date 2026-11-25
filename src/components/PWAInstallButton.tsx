"use client";

import { useEffect, useState } from "react";
import { Download, ExternalLink, Smartphone, X } from "lucide-react";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [help, setHelp] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as InstallPrompt); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); setHelp(false); };
    setInstalled(window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!prompt) { setHelp(true); return; }
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setPrompt(null);
  }

  return (
    <>
      {!installed && (
        <button type="button" onClick={install} aria-label="Install clinic app" title="Install clinic app" className={compact ? "btn-ghost !rounded-full !p-2" : "btn-ghost"}>
          <Download size={compact ? 16 : 15} /> {!compact && "Install App"}
        </button>
      )}
      {help && (
        <div className="fixed inset-0 z-[120] grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm" onMouseDown={() => setHelp(false)}>
          <div className="card w-full max-w-md p-6" onMouseDown={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2"><span className="grad grid h-10 w-10 place-items-center rounded-xl text-white"><Smartphone size={20} /></span><div><h2 className="font-bold">Add to your home screen</h2><p className="text-xs text-slate-500">Install this clinic app on your phone</p></div></div>
              <button type="button" aria-label="Close" className="btn-ghost !p-2" onClick={() => setHelp(false)}><X size={16} /></button>
            </div>
            <div className="mt-5 space-y-3 text-sm text-slate-600 dark:text-slate-300">
              <p><b>iPhone / iPad:</b> open this page in Safari, tap <b>Share</b>, then choose <b>Add to Home Screen</b>.</p>
              <p><b>Android:</b> open in Chrome, tap the <b>⋮</b> menu, then choose <b>Install app</b> or <b>Add to Home screen</b>.</p>
              <p className="flex items-center gap-1 text-xs text-slate-400"><ExternalLink size={13} /> Installation is offered by the browser when the site is served over HTTPS.</p>
            </div>
            <button className="btn-primary mt-5 w-full" onClick={() => setHelp(false)}>Got it</button>
          </div>
        </div>
      )}
    </>
  );
}
