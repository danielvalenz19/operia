import { Router } from "express";
import { adjustInput, cancelTransferInput, lotIdInput, operationPage, receiveTransferInput, transferInput } from "@operia/contracts";
import type { Transaction } from "@operia/database";
import { queueEvent } from "./events";
import { ApiError } from "../workspace";
import { likeFilter, onceOperation, requireBranch, scoped, validate } from "./context";

export const stock = Router({ mergeParams: true });
export const generalStockCode = "EXISTENCIA-GENERAL";

export async function receiveUnits(tx: Transaction, data: {
  organizationId: string; productId: string; branchId: string; code: string; variantId?: string | null;
  expiresAt: Date | null; units: number; unitCostCents: number | null; quarantined?: boolean;
}) {
  const { units, quarantined, ...key } = data;
  const identity = {
    organizationId: key.organizationId, productId: key.productId, branchId: key.branchId, code: key.code,
    variantId: key.variantId ?? null,
  };
  const lot = await tx.lot.findFirst({ where: identity });
  if (!lot) return tx.lot.create({ data: { ...key, quantity: units, quarantined } });
  if (lot.expiresAt?.getTime() !== key.expiresAt?.getTime() || (lot.quantity > 0 && lot.quarantined !== !!quarantined)) {
    throw new ApiError(409, "El lote ya existe con otro vencimiento o condición de cuarentena.");
  }
  const quantity = lot.quantity + units;
  if (quantity > 10000000) throw new ApiError(409, "El saldo supera el límite operativo del lote.");
  const oldCost = lot.unitCostCents ?? key.unitCostCents;
  const incomingCost = key.unitCostCents ?? oldCost;
  const unitCostCents = oldCost === null || incomingCost === null ? null
    : Math.round((oldCost * lot.quantity + incomingCost * units) / quantity);
  return tx.lot.update({
    where: { organizationId_id: { organizationId: data.organizationId, id: lot.id } },
    data: { quantity, unitCostCents, quarantined },
  });
}

export async function findLot(tx: Transaction, organizationId: string, id: string) {
  const lot = await tx.lot.findUnique({ where: { organizationId_id: { organizationId, id } } });
  if (!lot) throw new ApiError(404, "Lote no encontrado.");
  return lot;
}

export async function adjustLot(tx: Transaction, organizationId: string, id: string, change: number) {
  const updated = await tx.lot.updateMany({
    where: { organizationId, id, quantity: { gte: Math.max(0, -change) } },
    data: { quantity: { increment: change } },
  });
  if (!updated.count) throw new ApiError(409, "Existencias insuficientes para este movimiento.");
}

stock.get<"/stock/movements", { slug: string }>("/stock/movements", async (req, res) => {
  const branch = req.query.branch === undefined ? undefined : validate(lotIdInput, req.query.branch, "Sucursal inválida.");
  const page = validate(operationPage, req.query.page, "Página inválida.");
  const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 160) : "";
  const result = await scoped(res, req.params.slug, async (tx, organizationId) => {
    const search = likeFilter(q);
    const where = { organizationId, lot: {
      branchId: branch,
      OR: q ? [{ code: search }, { product: { name: search } }, { product: { sku: search } }] : undefined,
    } };
    if (branch) await requireBranch(tx, organizationId, branch);
    const movements = await tx.stockMovement.findMany({
      where, skip: (page - 1) * 25, take: 25, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true, kind: true, reason: true, quantity: true, createdAt: true, actor: { select: { name: true } }, lot: {
        select: { code: true, product: { select: { name: true, sku: true } }, branch: { select: { name: true } } },
      } },
    });
    return { movements, total: await tx.stockMovement.count({ where }), page };
  });
  res.json(result);
});

stock.post<"/stock/adjustments", { slug: string }>("/stock/adjustments", async (req, res) => {
  const data = validate(adjustInput, req.body, "Revisá el conteo y el motivo.");
  const result = await scoped(res, req.params.slug, (tx, organizationId, actorId) => onceOperation(tx, organizationId, "adjustment", data, async () => {
    const lot = await findLot(tx, organizationId, data.lotId);
    const change = data.counted - lot.quantity;
    if (!change && lot.quarantined === data.quarantined) throw new ApiError(409, "El conteo y la condición ya coinciden con el registro.");
    await tx.lot.update({
      where: { organizationId_id: { organizationId, id: lot.id } }, data: { quantity: data.counted, quarantined: data.quarantined },
    });
    await tx.stockMovement.create({ data: {
      organizationId, lotId: lot.id, actorId, kind: "ADJUSTMENT", quantity: change, reason: data.reason, referenceId: data.id,
    } });
    return { id: data.id, changed: change };
  }), { write: true, owner: true });
  res.json(result);
});

stock.post<"/stock/transfers", { slug: string }>("/stock/transfers", async (req, res) => {
  const data = validate(transferInput, req.body, "Revisá la sucursal de destino y las unidades.");
  const result = await scoped(res, req.params.slug, (tx, organizationId, actorId) => onceOperation(tx, organizationId, "transfer", data, async () => {
    const lot = await findLot(tx, organizationId, data.lotId);
    if (lot.branchId === data.destinationId) throw new ApiError(400, "El destino debe ser otra sucursal.");
    await requireBranch(tx, organizationId, data.destinationId);
    const product = await tx.product.findUnique({ where: { organizationId_id: { organizationId, id: lot.productId } }, select: { trackSerialized: true } });
    const serialIds = data.serializedItemIds ?? [];
    if (product?.trackSerialized) {
      if (serialIds.length !== data.quantity || new Set(serialIds).size !== serialIds.length) {
        throw new ApiError(400, "Seleccioná una unidad serializada por cada unidad que vas a trasladar.");
      }
      const availableItems = await tx.serializedItem.findMany({ where: {
        organizationId, id: { in: serialIds }, branchId: lot.branchId, productId: lot.productId, lotId: lot.id, status: "AVAILABLE",
      }, select: { id: true } });
      if (availableItems.length !== serialIds.length) throw new ApiError(409, "Una unidad serializada ya no está disponible en ese lote.");
    } else if (serialIds.length) {
      throw new ApiError(400, "El producto no está configurado para seguimiento serializado.");
    }
    await adjustLot(tx, organizationId, lot.id, -data.quantity);
    await tx.stockTransfer.create({ data: {
      id: data.id, organizationId, sourceLotId: lot.id, destinationId: data.destinationId,
      quantity: data.quantity, reason: data.reason, unitCostCents: lot.unitCostCents, quarantined: lot.quarantined, dispatchedBy: actorId,
    } });
    if (serialIds.length) await tx.serializedItem.updateMany({
      where: { organizationId, id: { in: serialIds }, status: "AVAILABLE", branchId: lot.branchId },
      data: { status: "IN_TRANSIT", transferId: data.id },
    });
    await tx.stockMovement.create({ data: {
      organizationId, actorId, reason: data.reason, referenceId: data.id,
      lotId: lot.id, kind: "TRANSFER_OUT", quantity: -data.quantity,
    } });
    await queueEvent(tx, { organizationId, kind: "TRANSFER_SENT", referenceId: data.id, title: "Traslado en tránsito" });
    return { id: data.id };
  }), { write: true });
  res.json(result);
});

stock.get<"/stock/transfers", { slug: string }>("/stock/transfers", async (req, res) => {
  const page = validate(operationPage, req.query.page, "Página inválida.");
  const data = await scoped(res, req.params.slug, async (tx, organizationId) => {
    const where = { organizationId };
    const transfers = await tx.stockTransfer.findMany({
      where, skip: (page - 1) * 25, take: 25, orderBy: [{ dispatchedAt: "desc" }, { id: "asc" }],
      include: {
        destination: { select: { name: true } },
        source: { select: { code: true, branch: { select: { id: true, name: true } }, product: { select: { id: true, name: true, sku: true, trackSerialized: true } } } },
        serializedItems: { select: { id: true, serial: true, imei: true, imei2: true, status: true } },
      },
    });
    return { transfers, total: await tx.stockTransfer.count({ where }) };
  });
  res.json(data);
});

stock.post<"/stock/transfers/receive", { slug: string }>("/stock/transfers/receive", async (req, res) => {
  const data = validate(receiveTransferInput, req.body, "Revisá la cantidad recibida.");
  const result = await scoped(res, req.params.slug, (tx, organizationId, actorId) => onceOperation(tx, organizationId, "transfer-receipt", data, async () => {
    const where = { organizationId_id: { organizationId, id: data.transferId } };
    const transfer = await tx.stockTransfer.findUnique({ where, include: { source: { include: { product: true } }, serializedItems: true } });
    if (!transfer || transfer.status !== "IN_TRANSIT") throw new ApiError(409, "El traslado no está en tránsito.");
    if (data.received > transfer.quantity) throw new ApiError(400, "El conteo supera lo despachado.");
    const discrepancy = data.received !== transfer.quantity;
    if (discrepancy && !data.note) throw new ApiError(400, "Registrá el motivo de la diferencia.");
    const serialIds = data.serializedItemIds ?? [];
    if (transfer.source.product.trackSerialized) {
      const pending = transfer.serializedItems.filter((item) => item.status === "IN_TRANSIT");
      if (serialIds.length !== data.received || new Set(serialIds).size !== serialIds.length
        || serialIds.some((id) => !pending.some((item) => item.id === id))) {
        throw new ApiError(400, "Seleccioná exactamente las unidades serializadas que llegaron.");
      }
    } else if (serialIds.length) {
      throw new ApiError(400, "El traslado no contiene unidades serializadas.");
    }
    let destinationLotId: string | null = null;
    if (data.received) {
      const destination = await receiveUnits(tx, {
        organizationId, productId: transfer.source.productId, variantId: transfer.source.variantId, branchId: transfer.destinationId, code: transfer.source.code,
        expiresAt: transfer.source.expiresAt, units: data.received, unitCostCents: transfer.unitCostCents,
        quarantined: transfer.quarantined || transfer.source.quarantined,
      });
      destinationLotId = destination.id;
      await tx.stockMovement.create({ data: {
        organizationId, actorId, lotId: destination.id, kind: "TRANSFER_IN", quantity: data.received,
        referenceId: transfer.id, reason: data.note ?? "Recepción de traslado",
      } });
    }
    if (serialIds.length && destinationLotId) {
      const moved = await tx.serializedItem.updateMany({ where: {
        organizationId, id: { in: serialIds }, transferId: transfer.id, status: "IN_TRANSIT",
      }, data: { status: "AVAILABLE", branchId: transfer.destinationId, lotId: destinationLotId } });
      if (moved.count !== serialIds.length) throw new ApiError(409, "Una unidad serializada cambió durante la recepción.");
    }
    await tx.stockTransfer.update({ where, data: {
      received: data.received, receivedBy: actorId, receivedAt: new Date(), receivingNote: data.note,
      status: discrepancy ? "DISCREPANCY" : "RECEIVED",
    } });
    await queueEvent(tx, { organizationId, kind: "TRANSFER_RECEIVED", referenceId: transfer.id,
      title: discrepancy ? "Traslado recibido con diferencia" : "Traslado recibido" });
    return { id: transfer.id, received: data.received };
  }), { write: true, owner: true });
  res.json(result);
});

stock.post<"/stock/transfers/cancel", { slug: string }>("/stock/transfers/cancel", async (req, res) => {
  const data = validate(cancelTransferInput, req.body, "Registrá el motivo de cancelación.");
  const result = await scoped(res, req.params.slug, (tx, organizationId, actorId) => onceOperation(tx, organizationId, "transfer-cancel", data, async () => {
    const where = { organizationId_id: { organizationId, id: data.transferId } };
    const transfer = await tx.stockTransfer.findUnique({ where, include: { source: { include: { product: true } }, serializedItems: true } });
    if (!transfer || transfer.status !== "IN_TRANSIT") throw new ApiError(409, "El traslado ya se cerró.");
    const restored = await receiveUnits(tx, {
      organizationId, productId: transfer.source.productId, variantId: transfer.source.variantId, branchId: transfer.source.branchId, code: transfer.source.code,
      expiresAt: transfer.source.expiresAt, units: transfer.quantity, unitCostCents: transfer.unitCostCents,
      quarantined: transfer.quarantined || transfer.source.quarantined,
    });
    await tx.stockMovement.create({ data: {
      organizationId, actorId, lotId: restored.id, kind: "TRANSFER_IN", quantity: transfer.quantity,
      referenceId: transfer.id, reason: data.reason,
    } });
    if (transfer.source.product.trackSerialized) {
      const serialIds = transfer.serializedItems.filter((item) => item.status === "IN_TRANSIT").map((item) => item.id);
      const restoredItems = await tx.serializedItem.updateMany({ where: {
        organizationId, id: { in: serialIds }, transferId: transfer.id, status: "IN_TRANSIT",
      }, data: { status: "AVAILABLE", transferId: null } });
      if (restoredItems.count !== serialIds.length || serialIds.length !== transfer.quantity) {
        throw new ApiError(409, "No se pudieron restablecer todas las unidades serializadas del traslado.");
      }
    }
    await tx.stockTransfer.update({ where, data: { status: "CANCELLED", receivedBy: actorId, receivedAt: new Date(), receivingNote: data.reason } });
    await queueEvent(tx, { organizationId, kind: "TRANSFER_CANCELLED", referenceId: transfer.id, title: "Traslado cancelado y reintegrado" });
    return { id: transfer.id };
  }), { write: true, owner: true });
  res.json(result);
});
