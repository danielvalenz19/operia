import { Router } from "express";
import { operationPage, purchaseInput, purchaseReturnInput, supplierInput } from "@operia/contracts";
import { dateWindow } from "../inventory";
import { queueEvent } from "./events";
import { ApiError, isDuplicate } from "../workspace";
import { digest, onceOperation, requireBranch, scoped, validate } from "./context";
import { adjustLot, generalStockCode, receiveUnits } from "./stock";

export const purchase = Router({ mergeParams: true });

purchase.get<"/suppliers", { slug: string }>("/suppliers", async (req, res) => {
  const suppliers = await scoped(res, req.params.slug, (tx, organizationId) => tx.supplier.findMany({
    where: { organizationId }, orderBy: { name: "asc" },
  }));
  res.json({ suppliers });
});

purchase.post<"/suppliers", { slug: string }>("/suppliers", async (req, res) => {
  const data = validate(supplierInput, req.body, "Ingresá el nombre del proveedor.");
  try {
    const result = await scoped(res, req.params.slug, (tx, organizationId) => tx.supplier.create({
      data: { ...data, organizationId }, select: { id: true },
    }), { write: true });
    res.status(201).json(result);
  } catch (error) {
    if (isDuplicate(error)) throw new ApiError(409, "Ya existe un proveedor con ese nombre.");
    throw error;
  }
});

purchase.get<"/purchases", { slug: string }>("/purchases", async (req, res) => {
  const page = validate(operationPage, req.query.page, "Página inválida.");
  const result = await scoped(res, req.params.slug, async (tx, organizationId) => {
    const where = { organizationId };
    const receipts = await tx.purchaseReceipt.findMany({
      where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * 25, take: 25,
      include: { branch: { select: { name: true } }, supplier: { select: { name: true } }, items: { include: { lot: { select: { code: true } } } } },
    });
    return { receipts, total: await tx.purchaseReceipt.count({ where }), page };
  });
  res.json(result);
});

purchase.post<"/purchases", { slug: string }>("/purchases", async (req, res) => {
  const data = validate(purchaseInput, req.body, "Revisá el proveedor, documento y los artículos.");
  try {
    const result = await scoped(res, req.params.slug, async (tx, organizationId, actorId) => {
      const { id, branchId, supplierId, document, orderId } = data;
      const referenceHash = digest(data);
      const previous = await tx.purchaseReceipt.findUnique({ where: { organizationId_id: { organizationId, id } } });
      if (previous) {
        if (previous.referenceHash !== referenceHash) throw new ApiError(409, "El registro ya se usó para otra recepción.");
        return { id };
      }
      await requireBranch(tx, organizationId, branchId);
      if (!await tx.supplier.findUnique({ where: { organizationId_id: { organizationId, id: supplierId } } })) {
        throw new ApiError(404, "Proveedor no encontrado.");
      }
      const order = orderId ? await tx.purchaseOrder.findUnique({
        where: { organizationId_id: { organizationId, id: orderId } }, include: { lines: true },
      }) : null;
      if (orderId && (!order || order.branchId !== branchId || order.supplierId !== supplierId || !["APPROVED", "SENT", "PARTIALLY_RECEIVED"].includes(order.state))) {
        throw new ApiError(409, "La orden no admite recepciones para esta sucursal y proveedor.");
      }
      await tx.purchaseReceipt.create({
        data: { id, organizationId, branchId, supplierId, orderId, document, actorId, referenceHash, businessDate: dateWindow().start },
      });
      for (const item of data.items) {
        if (order || item.orderLineId) {
          const line = order?.lines.find((row) => row.id === item.orderLineId);
          if (!line || line.productId !== item.productId || item.quantity > line.planned - line.received) {
            throw new ApiError(409, "La cantidad recibida supera el saldo de una línea de la orden.");
          }
          line.received += item.quantity;
          await tx.purchaseOrderLine.update({ where: { organizationId_id: { organizationId, id: line.id } }, data: { received: line.received } });
        }
        const product = await tx.product.findUnique({ where: { organizationId_id: { organizationId, id: item.productId } } });
        if (!product?.active) throw new ApiError(400, "La recepción contiene un producto inexistente o archivado.");
        if (product.trackLots && (!item.lot || !item.expiresOn)) {
          throw new ApiError(400, `Ingresá el lote y vencimiento de ${product.name}.`);
        }
        const lot = await receiveUnits(tx, {
          organizationId, branchId, productId: product.id,
          code: product.trackLots ? item.lot!.toUpperCase() : generalStockCode,
          expiresAt: product.trackLots ? new Date(item.expiresOn!) : null,
          units: item.quantity, unitCostCents: item.unitCostCents,
        });
        await tx.purchaseItem.create({
          data: { organizationId, receiptId: id, orderLineId: item.orderLineId, lotId: lot.id, sku: product.sku, productName: product.name, quantity: item.quantity, unitCostCents: item.unitCostCents },
        });
        await tx.stockMovement.create({
          data: { organizationId, lotId: lot.id, quantity: item.quantity, actorId, kind: "PURCHASE", referenceId: id, reason: document },
        });
      }
      if (order) await tx.purchaseOrder.update({
        where: { organizationId_id: { organizationId, id: order.id } },
        data: { updatedBy: actorId, state: order.lines.every((line) => line.received === line.planned) ? "RECEIVED" : "PARTIALLY_RECEIVED" },
      });
      await queueEvent(tx, { organizationId, kind: "PURCHASE_RECEIVED", referenceId: id, title: "Recepción de compra confirmada", description: document });
      return { id };
    }, { write: true });
    res.status(201).json(result);
  } catch (error) {
    if (isDuplicate(error)) throw new ApiError(409, "Ese proveedor ya tiene una recepción con este documento.");
    throw error;
  }
});

purchase.post<"/purchases/returns", { slug: string }>("/purchases/returns", async (req, res) => {
  const data = validate(purchaseReturnInput, req.body, "Revisá las unidades devueltas y el motivo.");
  const result = await scoped(res, req.params.slug, (tx, organizationId, actorId) => onceOperation(tx, organizationId, "purchase-return", data, async () => {
    const key = { organizationId_id: { organizationId, id: data.itemId } };
    const receipt = await tx.purchaseItem.findUnique({ where: key });
    if (!receipt) throw new ApiError(404, "Artículo de compra no encontrado.");
    if (receipt.returned + data.quantity > receipt.quantity) throw new ApiError(409, "La devolución supera lo recibido.");
    await adjustLot(tx, organizationId, receipt.lotId, -data.quantity);
    await tx.purchaseItem.update({ where: key, data: { returned: { increment: data.quantity } }, select: { id: true } });
    await tx.stockMovement.create({
      data: { organizationId, lotId: receipt.lotId, quantity: -data.quantity, actorId, kind: "PURCHASE_RETURN", referenceId: receipt.receiptId, reason: data.reason },
    });
    return { id: data.id };
  }), { write: true, owner: true });
  res.json(result);
});
