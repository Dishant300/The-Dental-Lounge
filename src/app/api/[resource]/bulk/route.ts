import { handleError, requirePermission } from "@/lib/auth";
import { bulkCreate, getResource } from "@/lib/crud";
import { parseCSV } from "@/lib/utils";
import { getAllSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ resource: string }> };

export async function POST(req: Request, ctx: Ctx) {
  try {
    const { resource } = await ctx.params;
    await requirePermission(getResource(resource).module, "create");
    const contentType = req.headers.get("content-type") || "";
    let rows: Record<string, unknown>[] = [];
    if (contentType.includes("application/json")) {
      const body = await req.json();
      rows = Array.isArray(body) ? body : Array.isArray(body.rows) ? body.rows : [];
    } else {
      const text = contentType.includes("multipart/form-data")
        ? await (async () => {
            const fd = await req.formData();
            const f = fd.get("file");
            return f instanceof File ? await f.text() : String(f ?? "");
          })()
        : await req.text();
      rows = parseCSV(text);
    }
    if (!rows.length) return Response.json({ error: "No rows found in upload" }, { status: 400 });
    if (resource === "appointments" || resource === "treatment-records") {
      const doctor = (await getAllSettings()).clinic.doctor;
      rows = rows.map((row) => ({ ...row, dentist: row.dentist || doctor }));
    }
    return Response.json(await bulkCreate(resource, rows));
  } catch (e) {
    return handleError(e);
  }
}
