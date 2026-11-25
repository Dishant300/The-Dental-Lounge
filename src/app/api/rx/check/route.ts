import { eq } from "drizzle-orm";
import { db } from "@/db";
import { drugInteractions, medications, patients } from "@/db/schema";
import { handleError, requirePermission } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Warning = { kind: "allergy" | "interaction"; severity: string; title: string; detail: string };
const has = (hay: string, needle: string) => needle.trim().length >= 3 && hay.includes(needle.trim().toLowerCase());

/** Body: { patientId?: number, text: string } – checks a prescription against the patient's allergies and the interaction rules. */
export async function POST(req: Request) {
  try {
    await requirePermission("emr", "view");
    const b = await req.json();
    const txt = String(b.text ?? "").toLowerCase();
    let allergies = "";
    let history = "";
    if (b.patientId) {
      const [p] = await db.select().from(patients).where(eq(patients.id, Number(b.patientId)));
      allergies = (p?.allergies ?? "").toLowerCase();
      history = `${p?.medicalHistory ?? ""} ${p?.notes ?? ""}`.toLowerCase();
    }
    const [meds, rules] = await Promise.all([db.select().from(medications), db.select().from(drugInteractions)]);
    const drugs = meds
      .filter((m) => has(txt, m.name) || (m.genericName ? has(txt, m.genericName) : false))
      .map((m) => ({ label: m.name, terms: [m.name, m.genericName ?? "", m.drugClass ?? ""].map((s) => s.toLowerCase()).filter(Boolean) }));
    const side = (term: string) => {
      const t = term.trim().toLowerCase();
      return { ds: drugs.filter((d) => d.terms.some((x) => x.includes(t))), inText: has(txt, term) };
    };
    const out: Warning[] = [];
    const seen = new Set<string>();
    const push = (w: Warning) => {
      const k = w.kind + w.title;
      if (!seen.has(k)) {
        seen.add(k);
        out.push(w);
      }
    };

    for (const r of rules) {
      const a = side(r.itemA);
      const bb = side(r.itemB);
      const sev = r.severity ?? "moderate";
      if (r.type === "allergy-drug") {
        if (!has(allergies, r.itemA)) continue;
        const hit = bb.ds[0]?.label ?? (bb.inText ? r.itemB : null);
        if (hit) push({ kind: "allergy", severity: sev, title: `Allergy alert: ${hit}`, detail: `Patient allergy on file mentions "${r.itemA}". ${r.description ?? ""}` });
        continue;
      }
      if (r.itemA.trim().toLowerCase() === r.itemB.trim().toLowerCase()) {
        if (a.ds.length >= 2) push({ kind: "interaction", severity: sev, title: a.ds.map((d) => d.label).join(" + "), detail: r.description ?? "" });
        continue;
      }
      const da = a.ds[0]?.label ?? (a.inText ? r.itemA : null);
      const dbb = bb.ds.find((d) => d.label !== a.ds[0]?.label)?.label ?? (bb.inText ? r.itemB : null);
      if (da && dbb) push({ kind: "interaction", severity: sev, title: `${da} + ${dbb}`, detail: r.description ?? "" });
      else if (da && has(history, r.itemB)) push({ kind: "interaction", severity: sev, title: `${da} + ${r.itemB} (in patient history)`, detail: r.description ?? "" });
      else if (dbb && has(history, r.itemA)) push({ kind: "interaction", severity: sev, title: `${dbb} + ${r.itemA} (in patient history)`, detail: r.description ?? "" });
    }
    // Direct match: the allergy text names the drug, its generic or its class
    for (const d of drugs) {
      const tokens = [d.terms[0], d.terms[1], (d.terms[2] ?? "").split(" ")[0]].filter((t) => t && t.length >= 4);
      const t = tokens.find((x) => allergies.includes(x));
      if (t) push({ kind: "allergy", severity: "major", title: `Allergy alert: ${d.label}`, detail: `Patient allergy on file mentions "${t}".` });
    }
    out.sort((x, y) => (x.severity === "major" ? 0 : 1) - (y.severity === "major" ? 0 : 1));
    return Response.json({ warnings: out, recognised: drugs.map((d) => d.label), allergies: allergies || null });
  } catch (e) {
    return handleError(e);
  }
}
