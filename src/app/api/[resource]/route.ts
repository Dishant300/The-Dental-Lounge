import { HttpError, handleError, requirePermission } from "@/lib/auth";
import { createResource, deleteAllResource, getOne, getResource, listResource, resourceColumns } from "@/lib/crud";
import { toCSV } from "@/lib/utils";
import { syncInvoicePayment } from "@/lib/invoice-sync";
import { syncFollowUpAppointment } from "@/lib/follow-up";
import { getAllSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ resource: string }> };

export async function GET(req: Request, ctx: Ctx) {
  try {
    const { resource } = await ctx.params;
    const def = getResource(resource);
    const sp = new URL(req.url).searchParams;
    const format = sp.get("format");
    await requirePermission(def.module, format === "csv" ? "export" : "view");
    if (sp.get("template") === "1") {
      await requirePermission(def.module, "create");
      const cols = resourceColumns(resource).filter((c) => c !== "passwordHash");
      return new Response(toCSV([], resource === "users" ? [...cols, "password"] : cols), {
        headers: { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="${resource}-template.csv"` },
      });
    }
    if (format === "csv") sp.set("limit", "5000");
    const result = await listResource(resource, sp);
    if (format === "csv") {
      return new Response(toCSV(result.data), {
        headers: { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="${resource}-export.csv"` },
      });
    }
    return Response.json(result);
  } catch (e) {
    return handleError(e);
  }
}

export async function POST(req: Request, ctx: Ctx) {
  try {
    const { resource } = await ctx.params;
    const def = getResource(resource);
    await requirePermission(def.module, "create");
    const body = await req.json();
    if ((resource === "appointments" || resource === "treatment-records") && !body.dentist) {
      body.dentist = (await getAllSettings()).clinic.doctor;
    }
    const created = await createResource(resource, body);
    if (resource === "invoices") await syncInvoicePayment(null, created, body.paymentMethod);
    if (resource === "treatment-records") {
      await syncFollowUpAppointment(created);
      return Response.json(await getOne(resource, Number(created.id)), { status: 201 });
    }
    return Response.json(created, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}

/** "Delete All": removes every record matching the page's current search and filters. */
export async function DELETE(req: Request, ctx: Ctx) {
  try {
    const { resource } = await ctx.params;
    const def = getResource(resource);
    const user = await requirePermission(def.module, "delete");
    if (!user.canDeleteAll) throw new HttpError(403, "Only the Super Admin can use Delete All");
    const sp = new URL(req.url).searchParams;
    if (sp.get("confirm") !== "DELETE") {
      return Response.json({ error: "Confirmation required to delete all records" }, { status: 400 });
    }
    return Response.json(await deleteAllResource(resource, sp, resource === "users" ? [user.id] : []));
  } catch (e) {
    return handleError(e);
  }
}
