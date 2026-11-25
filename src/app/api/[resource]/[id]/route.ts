import { handleError, requirePermission } from "@/lib/auth";
import { deleteResource, getOne, getResource, updateResource } from "@/lib/crud";
import { removeInvoicePayments, syncInvoicePayment } from "@/lib/invoice-sync";
import { syncFollowUpAppointment } from "@/lib/follow-up";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ resource: string; id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const { resource, id } = await ctx.params;
    await requirePermission(getResource(resource).module, "view");
    return Response.json(await getOne(resource, Number(id)));
  } catch (e) {
    return handleError(e);
  }
}

export async function PUT(req: Request, ctx: Ctx) {
  try {
    const { resource, id } = await ctx.params;
    await requirePermission(getResource(resource).module, "edit");
    const body = await req.json();
    const before = resource === "invoices" || resource === "treatment-records" ? await getOne(resource, Number(id)) : null;
    const updated = await updateResource(resource, Number(id), body);
    if (resource === "invoices" && before) await syncInvoicePayment(before, updated, body.paymentMethod);
    if (resource === "treatment-records") {
      await syncFollowUpAppointment(updated, before);
      return Response.json(await getOne(resource, Number(id)));
    }
    return Response.json(updated);
  } catch (e) {
    return handleError(e);
  }
}

export const PATCH = PUT;

export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const { resource, id } = await ctx.params;
    const user = await requirePermission(getResource(resource).module, "delete");
    if (resource === "users" && Number(id) === user.id) {
      return Response.json({ error: "You cannot delete your own account" }, { status: 400 });
    }
    if (resource === "invoices") await removeInvoicePayments(Number(id));
    if (resource === "treatment-records") {
      const record = await getOne(resource, Number(id));
      await syncFollowUpAppointment({ ...record, followUpDate: null }, record);
    }
    return Response.json(await deleteResource(resource, Number(id)));
  } catch (e) {
    return handleError(e);
  }
}
