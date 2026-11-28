"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, Download, Share2 } from "lucide-react";
import type { ClinicInfo } from "@/lib/notify";
import type { CampaignLanguage, FestivalMotif } from "@/lib/festivals";
import { useAdmin } from "@/components/admin/context";

export type PosterLayout = "royal" | "spotlight" | "editorial";

export type PosterConfig = {
  festivalKey: string;
  language: CampaignLanguage;
  aspect: "square" | "portrait";
  layout: PosterLayout;
  motif: FestivalMotif;
  aiBackdrop: string | null;
  backdropStrength: number; // 0.25 .. 0.9
  from: string;
  to: string;
  accent: string;
  titleEn: string;
  titleHi: string;
  subtitleEn: string;
  subtitleHi: string;
  messageEn: string;
  messageHi: string;
  offerBadge: string;
  customBgUrl?: string | null;
};

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

function drawMandala(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, color: string, alpha: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  for (const [rFactor, petals] of [
    [0.32, 12],
    [0.54, 16],
    [0.78, 24],
    [1.0, 32],
  ] as const) {
    const r = radius * rFactor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < petals; i++) {
      const a = (i * Math.PI * 2) / petals;
      const next = ((i + 0.5) * Math.PI * 2) / petals;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
      ctx.quadraticCurveTo(Math.cos(next) * r * 1.12, Math.sin(next) * r * 1.12, Math.cos(a + (Math.PI * 2) / petals) * r * 0.72, Math.sin(a + (Math.PI * 2) / petals) * r * 0.72);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawVectorMotif(ctx: CanvasRenderingContext2D, motif: FestivalMotif, W: number, H: number, accent: string, hasPhoto: boolean) {
  ctx.save();
  drawMandala(ctx, W * 0.5, H * 0.44, W * 0.42, accent, hasPhoto ? 0.08 : 0.16);

  if (!hasPhoto) {
    if (motif === "tricolor") {
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = "#ff9933";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W, 0);
      ctx.lineTo(W, 48);
      ctx.quadraticCurveTo(W * 0.5, 96, 0, 48);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = 0.2;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(W * 0.84, H * 0.26, 120, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12;
        ctx.beginPath();
        ctx.moveTo(W * 0.84, H * 0.26);
        ctx.lineTo(W * 0.84 + Math.cos(a) * 116, H * 0.26 + Math.sin(a) * 116);
        ctx.stroke();
      }

      ctx.globalAlpha = 0.9;
      ctx.fillStyle = "#138808";
      ctx.beginPath();
      ctx.moveTo(0, H - 40);
      ctx.quadraticCurveTo(W * 0.5, H - 80, W, H - 40);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();
    } else if (motif === "diyas") {
      for (const cx of [145, W - 145]) {
        const cy = H - 220;
        const glow = ctx.createRadialGradient(cx, cy - 36, 4, cx, cy - 36, 110);
        glow.addColorStop(0, "rgba(253, 224, 71, 0.9)");
        glow.addColorStop(1, "rgba(253, 224, 71, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy - 36, 110, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.moveTo(cx, cy - 74);
        ctx.quadraticCurveTo(cx + 24, cy - 30, cx, cy - 12);
        ctx.quadraticCurveTo(cx - 24, cy - 30, cx, cy - 74);
        ctx.fill();

        ctx.fillStyle = "#fef08a";
        ctx.beginPath();
        ctx.moveTo(cx, cy - 55);
        ctx.quadraticCurveTo(cx + 10, cy - 30, cx, cy - 16);
        ctx.quadraticCurveTo(cx - 10, cy - 30, cx, cy - 55);
        ctx.fill();

        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 62, 22, 0, 0, Math.PI);
        ctx.fill();
      }
    } else if (motif === "colors") {
      const splashes: [number, number, number, string][] = [
        [120, 180, 125, "#fde047"],
        [W - 110, 210, 140, "#38bdf8"],
        [150, H - 270, 110, "#4ade80"],
        [W - 140, H - 260, 130, "#fb7185"],
      ];
      for (const [x, y, r, col] of splashes) {
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (motif === "marigold" || motif === "lotus") {
      const cols = [accent, "#fb7185", "#f97316", "#fde047"];
      for (let i = 0; i <= 16; i++) {
        const x = (W / 16) * i;
        const y = 34 + Math.sin((i / 16) * Math.PI) * 32;
        ctx.globalAlpha = 0.88;
        ctx.fillStyle = cols[i % cols.length];
        ctx.beginPath();
        ctx.arc(x, y, 16, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Sparkling gold bokeh highlights
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = accent;
  for (const [sx, sy, sr] of [
    [98, 128, 7],
    [W - 95, 118, 9],
    [76, H * 0.52, 6],
    [W - 82, H * 0.54, 7],
    [W * 0.2, H - 235, 6],
    [W * 0.8, H - 235, 6],
  ]) {
    ctx.beginPath();
    ctx.moveTo(sx, sy - sr * 2);
    ctx.quadraticCurveTo(sx, sy, sx + sr * 2, sy);
    ctx.quadraticCurveTo(sx, sy, sx, sy + sr * 2);
    ctx.quadraticCurveTo(sx, sy, sx - sr * 2, sy);
    ctx.quadraticCurveTo(sx, sy, sx, sy - sr * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function PosterCanvas({
  config,
  clinic,
  onDataUrl,
}: {
  config: PosterConfig;
  clinic: ClinicInfo;
  onDataUrl?: (dataUrl: string) => void;
}) {
  const { toast } = useAdmin();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  const [bgImg, setBgImg] = useState<HTMLImageElement | null>(null);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => setLogoImg(img);
    img.onerror = () => setLogoImg(null);
    img.src = "/api/logo";
  }, []);

  const activePhotoUrl = config.customBgUrl || config.aiBackdrop;
  useEffect(() => {
    if (!activePhotoUrl) {
      setBgImg(null);
      return;
    }
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => setBgImg(img);
    img.onerror = () => setBgImg(null);
    img.src = activePhotoUrl;
  }, [activePhotoUrl]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const W = 1080;
    const H = config.aspect === "portrait" ? 1350 : 1080;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // 1. Base gradient + AI Artwork Background
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, config.from);
    grad.addColorStop(1, config.to);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    const hasPhoto = Boolean(bgImg);
    if (bgImg) {
      ctx.save();
      const scale = Math.max(W / bgImg.width, H / bgImg.height);
      const dw = bgImg.width * scale;
      const dh = bgImg.height * scale;
      ctx.drawImage(bgImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
      ctx.restore();

      // Studio radial scrim: keeps edges vibrant & luminous while center remains crystal-clear for typography
      const centerGlow = ctx.createRadialGradient(W * 0.5, H * 0.45, 40, W * 0.5, H * 0.45, W * 0.68);
      const a = Math.max(0.25, Math.min(0.88, config.backdropStrength));
      centerGlow.addColorStop(0, `rgba(9, 14, 28, ${a})`);
      centerGlow.addColorStop(0.65, `rgba(9, 14, 28, ${a * 0.62})`);
      centerGlow.addColorStop(1, `rgba(9, 14, 28, ${a * 0.2})`);
      ctx.fillStyle = centerGlow;
      ctx.fillRect(0, 0, W, H);
    } else {
      const vig = ctx.createRadialGradient(W * 0.5, H * 0.42, 40, W * 0.5, H * 0.42, W * 0.72);
      vig.addColorStop(0, "rgba(255,255,255,0.12)");
      vig.addColorStop(1, "rgba(9,14,28,0.42)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }

    // 2. Mandala filigree + sparkle overlay
    drawVectorMotif(ctx, config.motif, W, H, config.accent, hasPhoto);

    // 3. Layout-specific frame
    const goldGrad = ctx.createLinearGradient(120, 0, W - 120, 0);
    goldGrad.addColorStop(0, "#fef08a");
    goldGrad.addColorStop(0.45, config.accent);
    goldGrad.addColorStop(0.7, "#fde68a");
    goldGrad.addColorStop(1, config.accent);

    if (config.layout === "royal") {
      ctx.save();
      ctx.strokeStyle = goldGrad;
      ctx.globalAlpha = 0.68;
      ctx.lineWidth = 3;
      roundRect(ctx, 26, 26, W - 52, H - 52, 42);
      ctx.stroke();
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 1.5;
      roundRect(ctx, 38, 38, W - 76, H - 76, 34);
      ctx.stroke();
      ctx.restore();
    } else if (config.layout === "spotlight") {
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.42)";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
      ctx.lineWidth = 2;
      roundRect(ctx, 56, 210, W - 112, H - 410, 44);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 4. Header Pill: Gold-rimmed Clinic Logo + Clinic Name + Tagline
    const topY = 58;
    const logoSize = 104;
    const logoX = config.layout === "editorial" ? 68 : 74;

    if (config.layout !== "editorial") {
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.56)";
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 1.5;
      roundRect(ctx, 52, topY - 12, W - 104, logoSize + 24, 64);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 5;
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(logoX + logoSize / 2, topY + logoSize / 2, logoSize / 2 + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(logoX + logoSize / 2, topY + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
      ctx.clip();
      // Fit the whole logo inside the circle (contain), preserving its aspect ratio.
      const box = logoSize * 0.74;
      const ratio = Math.min(box / logoImg.naturalWidth, box / logoImg.naturalHeight) || 1;
      const dw = logoImg.naturalWidth * ratio;
      const dh = logoImg.naturalHeight * ratio;
      ctx.drawImage(logoImg, logoX + (logoSize - dw) / 2, topY + (logoSize - dh) / 2, dw, dh);
      ctx.restore();
    }

    const brandX = logoX + logoSize + 24;
    ctx.textAlign = "left";
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#ffffff";
    ctx.font = '800 35px "Noto Sans Devanagari", system-ui, -apple-system, sans-serif';
    ctx.fillText(clinic.name, brandX, topY + 44, W - brandX - 78);
    ctx.fillStyle = goldGrad;
    ctx.font = '700 20px "Noto Sans Devanagari", system-ui, -apple-system, sans-serif';
    ctx.fillText(clinic.tagline || "Better Care. Healthier Smile.", brandX, topY + 79, W - brandX - 78);
    ctx.restore();

    // 5. Centerpiece Bilingual Typography
    const centerX = W / 2;
    let y = config.aspect === "portrait" ? 310 : 258;
    ctx.textAlign = "center";

    const showEn = config.language === "en" || config.language === "bilingual";
    const showHi = config.language === "hi" || config.language === "bilingual";

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;

    if (showEn && config.titleEn.trim()) {
      ctx.fillStyle = goldGrad;
      ctx.font = '900 72px Georgia, "Times New Roman", system-ui, serif';
      for (const ln of wrapLines(ctx, config.titleEn, W - 150)) {
        ctx.fillText(ln, centerX, y);
        y += 78;
      }
    }

    if (showHi && config.titleHi.trim()) {
      ctx.fillStyle = "#ffffff";
      ctx.font = `800 ${config.language === "hi" ? 64 : 46}px "Noto Sans Devanagari", system-ui, sans-serif`;
      for (const ln of wrapLines(ctx, config.titleHi, W - 150)) {
        ctx.fillText(ln, centerX, y);
        y += config.language === "hi" ? 74 : 56;
      }
    }

    y += 10;
    if (showEn && config.subtitleEn.trim()) {
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      ctx.font = "700 27px system-ui, -apple-system, sans-serif";
      for (const ln of wrapLines(ctx, config.subtitleEn, W - 170)) {
        ctx.fillText(ln, centerX, y);
        y += 36;
      }
    }
    if (showHi && config.subtitleHi.trim()) {
      ctx.fillStyle = "rgba(254, 240, 138, 0.94)";
      ctx.font = '700 25px "Noto Sans Devanagari", system-ui, sans-serif';
      for (const ln of wrapLines(ctx, config.subtitleHi, W - 170)) {
        ctx.fillText(ln, centerX, y);
        y += 35;
      }
    }
    ctx.restore();

    // 6. Greeting Card
    const cardTop = y + 18;
    const footerH = 166;
    const cardMaxBottom = H - footerH - (config.offerBadge.trim() ? 98 : 34);
    const cardH = Math.max(145, Math.min(config.aspect === "portrait" ? 350 : 245, cardMaxBottom - cardTop));

    if (config.layout !== "spotlight") {
      ctx.save();
      ctx.fillStyle = "rgba(9, 14, 28, 0.56)";
      ctx.strokeStyle = "rgba(255,255,255,0.26)";
      ctx.lineWidth = 2;
      roundRect(ctx, 84, cardTop, W - 168, cardH, 30);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    let ty = cardTop + 46;
    if (showEn && config.messageEn.trim()) {
      ctx.fillStyle = "#ffffff";
      ctx.font = `600 ${config.language === "en" ? 29 : 23}px system-ui, -apple-system, sans-serif`;
      for (const ln of wrapLines(ctx, config.messageEn, W - 210).slice(0, 4)) {
        ctx.fillText(ln, centerX, ty);
        ty += config.language === "en" ? 39 : 32;
      }
    }
    if (showHi && config.messageHi.trim()) {
      ty += showEn ? 14 : 0;
      ctx.fillStyle = "rgba(241,245,249,0.95)";
      ctx.font = `600 ${config.language === "hi" ? 28 : 22}px "Noto Sans Devanagari", system-ui, sans-serif`;
      for (const ln of wrapLines(ctx, config.messageHi, W - 210).slice(0, 4)) {
        if (ty > cardTop + cardH - 18) break;
        ctx.fillText(ln, centerX, ty);
        ty += config.language === "hi" ? 38 : 31;
      }
    }

    // 7. Gold Offer / Camp Pill
    if (config.offerBadge.trim()) {
      const badgeY = cardTop + cardH + 20;
      ctx.save();
      ctx.fillStyle = goldGrad;
      ctx.shadowColor = "rgba(0,0,0,0.35)";
      ctx.shadowBlur = 16;
      roundRect(ctx, 118, badgeY, W - 236, 62, 31);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = "#0f172a";
      ctx.font = '800 24px "Noto Sans Devanagari", system-ui, sans-serif';
      ctx.fillText(config.offerBadge, centerX, badgeY + 40, W - 270);
    }

    // 8. Bottom Clinic + Doctor + Contact Strip
    const footY = H - footerH;
    ctx.save();
    ctx.fillStyle = "rgba(9, 14, 28, 0.90)";
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 1.5;
    roundRect(ctx, 44, footY, W - 88, footerH - 34, 26);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = '800 27px "Noto Sans Devanagari", system-ui, sans-serif';
    const docLine = `${clinic.doctor}${clinic.doctorDegree ? ` · ${clinic.doctorDegree}` : ""}`;
    ctx.fillText(docLine, 76, footY + 46, W - 430);

    ctx.fillStyle = "rgba(226,232,240,0.85)";
    ctx.font = '500 20px "Noto Sans Devanagari", system-ui, sans-serif';
    ctx.fillText(clinic.address, 76, footY + 84, W - 430);

    ctx.textAlign = "right";
    ctx.fillStyle = goldGrad;
    ctx.font = "800 27px system-ui, -apple-system, sans-serif";
    ctx.fillText(`📞 ${clinic.phone}`, W - 76, footY + 46, 340);

    ctx.fillStyle = "rgba(226,232,240,0.78)";
    ctx.font = "600 18px system-ui, -apple-system, sans-serif";
    ctx.fillText(clinic.email, W - 76, footY + 84, 340);

    if (onDataUrl) {
      try {
        onDataUrl(canvas.toDataURL("image/png"));
      } catch {}
    }
  }, [bgImg, clinic, config, logoImg, onDataUrl]);

  useEffect(() => {
    draw();
    document.fonts?.ready.then(draw).catch(() => {});
  }, [draw]);

  const downloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `${config.festivalKey || "campaign"}-poster.png`;
    a.click();
    toast("Poster PNG downloaded");
  };

  const copyPosterImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Could not generate image");
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      toast("Poster copied — press Ctrl+V (Paste) in WhatsApp!");
    } catch {
      toast("Clipboard image copy not supported in this browser — use Download PNG", "err");
    }
  };

  const sharePoster = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setSharing(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Failed");
      const file = new File([blob], `${config.festivalKey}-poster.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: config.titleEn,
          text: `${config.titleEn} · ${clinic.name}`,
          files: [file],
        });
      } else {
        downloadPng();
      }
    } catch {} finally {
      setSharing(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-xl dark:border-slate-700">
        <canvas ref={canvasRef} className="block h-auto w-full" />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary flex-1" onClick={downloadPng}>
          <Download size={16} /> Download PNG Poster
        </button>
        <button type="button" className="btn-ghost flex-1" onClick={copyPosterImage}>
          <Copy size={16} /> Copy Image for WhatsApp
        </button>
        <button type="button" className="btn-ghost" disabled={sharing} onClick={sharePoster} aria-label="Share poster">
          <Share2 size={16} /> Share
        </button>
      </div>
    </div>
  );
}
