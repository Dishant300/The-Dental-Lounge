"use client";

import { useState } from "react";
import { Loader2, Mail, MessageCircle, Send } from "lucide-react";
import { api, useAdmin } from "@/components/admin/context";
import { Modal } from "@/components/admin/ui";

type Channel = "whatsapp" | "email";
type Props = {
  type: "appointment" | "invoice" | "quote" | "custom";
  id?: number;
  patientId?: number;
  recipientEmail?: string | null;
  recipientPhone?: string | null;
  /** Pre-written message (used for quotes and other custom documents) */
  presetMessage?: string;
  presetSubject?: string;
  label?: string;
  compact?: boolean;
};

export function SendNotification({ type, id, patientId, recipientEmail, recipientPhone, presetMessage, presetSubject, label, compact }: Props) {
  const { toast, can } = useAdmin();
  const [open, setOpen] = useState(false);
  const [channel, setChannel] = useState<Channel>("whatsapp");
  const [contact, setContact] = useState<{ phone: string; email: string; name: string }>({ phone: "", email: "", name: "" });
  const [recipient, setRecipient] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [looking, setLooking] = useState(false);
  const [result, setResult] = useState<{ status: string; link?: string | null; error?: string | null } | null>(null);

  if (!can("notifications", "create")) return null;

  async function openModal(ch: Channel) {
    const known = { phone: recipientPhone ?? "", email: recipientEmail ?? "", name: "" };
    setChannel(ch);
    setContact(known);
    setRecipient(ch === "email" ? known.email : known.phone);
    setSubject(presetSubject ?? "");
    setMessage(presetMessage ?? "");
    setResult(null);
    setOpen(true);
    // Fetch the patient's saved WhatsApp number and email automatically
    if (id || patientId) {
      setLooking(true);
      try {
        const sp = new URLSearchParams({ type });
        if (id) sp.set("id", String(id));
        if (patientId) sp.set("patientId", String(patientId));
        const c = await api<{ phone: string | null; email: string | null; name: string | null }>(`/api/notifications/recipient?${sp}`);
        const merged = { phone: known.phone || c.phone || "", email: known.email || c.email || "", name: c.name ?? "" };
        setContact(merged);
        setRecipient((cur) => cur || (ch === "email" ? merged.email : merged.phone));
      } catch {
        /* keep whatever we already had */
      } finally {
        setLooking(false);
      }
    }
    if (!presetMessage && (type === "appointment" || type === "invoice") && id) {
      try {
        const draft = await api<{ subject?: string; message?: string }>("/api/notifications/send", {
          method: "POST",
          json: { preview: true, channel: ch, type, id, patientId },
        });
        if (draft.message) setMessage(draft.message);
        if (draft.subject) setSubject(draft.subject);
      } catch {}
    }
  }

  const switchChannel = (ch: Channel) => {
    setChannel(ch);
    setRecipient(ch === "email" ? contact.email : contact.phone);
    setResult(null);
  };

  async function send() {
    setBusy(true);
    try {
      const r = await api<{ status: string; link?: string | null; error?: string | null }>("/api/notifications/send", {
        method: "POST",
        json: { channel, type: type === "quote" ? "custom" : type, id: type === "quote" ? undefined : id, patientId, recipient: recipient || undefined, subject: subject || undefined, message: message || undefined },
      });
      setResult(r);
      if (r.status === "sent") toast(`${channel === "email" ? "Email" : "WhatsApp"} sent successfully`);
      else if (r.link) {
        window.open(r.link, "_blank");
        toast(channel === "email" ? "Opened in your mail app — press send there" : "WhatsApp opened — press send to deliver");
      } else if (r.error) toast(r.error, "err");
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  }

  const missing = !looking && !recipient;
  return (
    <>
      <span className="inline-flex gap-1">
        <button type="button" title="Send on WhatsApp" onClick={() => openModal("whatsapp")} className={`rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 ${compact ? "" : "inline-flex items-center gap-1 text-xs font-bold"}`}>
          <MessageCircle size={16} /> {!compact && (label ?? "WhatsApp")}
        </button>
        <button type="button" title="Send Email" onClick={() => openModal("email")} className={`rounded-lg p-1.5 text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/30 ${compact ? "" : "inline-flex items-center gap-1 text-xs font-bold"}`}>
          <Mail size={16} /> {!compact && "Email"}
        </button>
      </span>
      <Modal open={open} onClose={() => setOpen(false)} title={`Send ${type === "custom" ? "message" : type}${contact.name ? ` to ${contact.name}` : ""}`}>
        <div className="space-y-4">
          <div className="flex gap-2">
            <button type="button" className={`btn ${channel === "whatsapp" ? "grad text-white" : "btn-ghost"}`} onClick={() => switchChannel("whatsapp")}><MessageCircle size={16} /> WhatsApp</button>
            <button type="button" className={`btn ${channel === "email" ? "grad text-white" : "btn-ghost"}`} onClick={() => switchChannel("email")}><Mail size={16} /> Email</button>
          </div>
          <div>
            <label className="label flex items-center gap-2">
              {channel === "email" ? "Patient Email" : "Patient WhatsApp Number"}
              {looking && <Loader2 size={12} className="animate-spin" />}
            </label>
            <input className="input" aria-label="Recipient" value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder={looking ? "Fetching from patient record…" : channel === "email" ? "patient@email.com" : "10-digit mobile"} />
            {missing && <p className="mt-1 text-xs font-semibold text-amber-600">No {channel === "email" ? "email address" : "mobile number"} is saved for this patient — type one above.</p>}
            {!missing && !looking && <p className="mt-1 text-xs text-slate-400">Filled from the patient record. You can change it for this message.</p>}
          </div>
          {channel === "email" && (
            <div><label className="label">Subject {type !== "custom" && type !== "quote" && "(optional — auto-generated)"}</label><input className="input" value={subject} onChange={(e) => setSubject(e.target.value)} /></div>
          )}
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="label !mb-0">Customize Message</label>
              {(type === "appointment" || type === "invoice") && id && (
                <button
                  type="button"
                  className="text-xs font-bold text-[var(--p2)] hover:underline dark:text-[var(--p1)]"
                  onClick={async () => {
                    try {
                      const draft = await api<{ message?: string; subject?: string }>("/api/notifications/send", {
                        method: "POST",
                        json: { preview: true, channel, type, id, patientId },
                      });
                      if (draft.message) setMessage(draft.message);
                      if (draft.subject) setSubject(draft.subject);
                    } catch {}
                  }}
                >
                  Reset to default template
                </button>
              )}
            </div>
            <textarea className="input" rows={7} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Customize your message before sending…" />
          </div>
          {result && (
            <div className={`rounded-xl p-3 text-sm ${result.status === "failed" ? "bg-rose-50 text-rose-700 dark:bg-rose-950/30" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30"}`}>
              <p className="font-bold">Status: {result.status}</p>
              {result.error && <p className="text-xs">{result.error}</p>}
              {result.link && <a href={result.link} target="_blank" rel="noreferrer" className="text-xs underline">Open link again</a>}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Close</button>
            <button type="button" className="btn-primary" disabled={busy || looking || !recipient || (type === "custom" && !message)} onClick={send}><Send size={16} /> {busy ? "Sending…" : "Send Now"}</button>
          </div>
        </div>
      </Modal>
    </>
  );
}
