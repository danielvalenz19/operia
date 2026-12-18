import { Router } from "express";
import { lotIdInput, operationPage, orderInput, orderStateInput } from "@operia/contracts";
import { ApiError, isDuplicate } from "../workspace";
import { dateOnly, onceOperation, requireBranch, scoped, validate } from "./context";

export const orders = Router({ mergeParams: true });

orders.get<"/orders", { slug: string }>("/orders", async (req, res) => {
  const page = validate(operationPage, req.query.page, "Página inválida.");
  const result = await scoped(res, req.params.slug, async (tx, organizationId) => {
    const where = { organizationId };
    const records = await tx.purchaseOrder.findMany({
      where, skip: (page - 1) * 25, take: 25, orderBy: { createdAt: "desc" },
      include: { branch: { select: { name: true } }, supplier: { select: { name: true } },
        lines: { include: { product: { select: { trackLots: true, trackSerialized: true } }, variant: { select: { id: true, sku: true, code: true, name: true } } }, orderBy: { sku: "asc" } } },
    });
    return { orders: records.map((order) => ({ ...order, expectedOn: order.expectedOn && dateOnly(order.expectedOn) })), total: await tx.purchaseOrder.count({ where }) };
  });
  res.json(result);
});

orders.post<"/orders", { slug: string }>("/orders", async (req, res) => {
  const data = validate(orderInput, req.body, "Revisá el proveedor, número de orden y artículos.");
  try {
    const result = await scoped(res, req.params.slug, (tx, organizationId, actorId) => onceOperation(tx, organizationId, "purchase-order", data, async () => {
      await requireBranch(tx, organizationId, data.branchId);
      if (!await tx.supplier.findUnique({ where: { organizationId_id: { organizationId, id: data.supplierId } } })) {
        throw new ApiError(404, "Proveedor no encontrado.");
      }
      await tx.purchaseOrder.create({
        data: { id: data.id, organizationId, branchId: data.branchId, supplierId: data.supplierId, document: data.document,
          expectedOn: data.expectedOn ? new Date(data.expectedOn) : null, createdBy: actorId, updatedBy: actorId },
      });
      for (const line of data.items) {
        const product = await tx.product.findUnique({ where: { organizationId_id: { organizationId, id: line.productId } } });
        if (!product?.active) throw new ApiError(400, "La orden contiene un producto que no está activo.");
        const activeVariants = await tx.productVariant.findMany({ where: { organizationId, productId: product.id, active: true }, select: { id: true } });
        const variant = line.variantId ? await tx.productVariant.findUnique({
          where: { organizationId_productId_id: { organizationId, productId: product.id, id: line.variantId } },
        }) : null;
        if ((line.variantId && !variant?.active) || (!line.variantId && activeVariants.length)) {
          throw new ApiError(400, `Elegí una variante activa de ${product.name} para la orden.`);
        }
        await tx.purchaseOrderLine.create({ data: {
          organizationId, orderId: data.id, productId: product.id, variantId: line.variantId,
          sku: variant?.sku ?? product.sku, productName: variant ? `${product.name} · ${variant.name}` : product.name, planned: line.quantity,
          unitCostCents: line.unitCostCents, taxCents: line.taxCents,
        } });
      }
      return { id: data.id };
    }), { write: true });
    res.status(201).json(result);
  } catch (error) {
    if (isDuplicate(error)) throw new ApiError(409, "Revisá el número de orden o los productos repetidos.");
    throw error;
  }
});

orders.post<"/orders/:id/state", { slug: string; id: string }>("/orders/:id/state", async (req, res) => {
  const id = validate(lotIdInput, req.params.id, "Orden inválida.");
  const { action } = validate(orderStateInput, req.body, "Elegí una acción válida.");
  const result = await scoped(res, req.params.slug, async (tx, organizationId, actorId) => {
    const where = { organizationId_id: { organizationId, id } };
    const order = await tx.purchaseOrder.findUnique({ where, select: { state: true } });
    if (!order) throw new ApiError(404, "Orden no encontrada.");
    const next = { APPROVE: "APPROVED", SEND: "SENT", CANCEL: "CANCELLED" }[action] as "APPROVED" | "SENT" | "CANCELLED";
    const valid = { APPROVE: ["DRAFT"], SEND: ["APPROVED"], CANCEL: ["DRAFT", "APPROVED", "SENT", "PARTIALLY_RECEIVED"] }[action];
    if (order.state === next) return order;
    if (!valid.includes(order.state)) throw new ApiError(409, "La orden no admite esa acción en su estado actual.");
    return tx.purchaseOrder.update({ where, data: { state: next, updatedBy: actorId }, select: { state: true } });
  }, { write: true, owner: true });
  res.json(result);
});
