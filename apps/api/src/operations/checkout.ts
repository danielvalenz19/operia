import { validateSaleQuote } from "./crm-extensions";
import { randomUUID } from "node:crypto";
import { Router } from "express";
import { lotIdInput, operationPage, receiptEmailInput, retailReturnInput, saleInput } from "@operia/contracts";
import type { Transaction } from "@operia/database";
import { ApiError } from "../workspace";
import { readWorkspaceAccess } from "../core-policy";
import { dateWindow } from "../inventory";
import { cashExpected, openShift } from "./cash";
import { dateOnly, digest, onceOperation, requireBranch, scoped, validate } from "./context";
import { adjustLot, receiveUnits } from "./stock";

export const checkout = Router({ mergeParams: true });
const ticketInclude = {
  branch: { select: { name: true } },
  items: { orderBy: { id: "asc" }, include: { serializedItem: { select: { serial: true, imei: true, imei2: true } } } },
  payments: { orderBy: { id: "asc" } },
  returns: { select: { totalCents: true } },
} as const;

async function ticket(tx: Transaction, organizationId: string, id: string) {
  const sale = await tx.retailSale.findUnique({ where: { organizationId_id: { organizationId, id } }, include: ticketInclude });
  if (!sale) throw new ApiError(404, "Ticket no encontrado.");
  const [brand] = await tx.$queryRaw<{ displayName: string; logoData: string | null }[]>`
    SELECT * FROM operia_workspace_brand(${organizationId}::uuid)
  `;
  const { requestHash: _, analyticsKnownCostCents: _known, analyticsUncostedUnits: _missing, returns, number, ...rest } = sale;
  return { ...rest, number: number.toString(), brand: brand ?? null, returned: rest.items.every((item) => item.returned === item.quantity),
    returnedCents: returns.reduce((sum, item) => sum + item.totalCents, 0) };
}

checkout.get<"/sales", { slug: string }>("/sales", async (req, res) => {
  const branchId = validate(lotIdInput, req.query.branch, "Elegí una sucursal.");
  const page = validate(operationPage, req.query.page, "Página inválida.");
  const data = await scoped(res, req.params.slug, async (tx, organizationId) => {
    await requireBranch(tx, organizationId, branchId);
    const where = { organizationId, branchId };
    const records = await tx.retailSale.findMany({
      where, skip: (page - 1) * 25, take: 25, orderBy: { number: "desc" },
      select: { id: true, number: true, totalCents: true, createdAt: true, items: { select: { quantity: true, returned: true } } },
    });
    return {
      records: records.map(({ items, number, ...rest }) => ({ ...rest, number: number.toString(), returned: items.every((item) => item.returned === item.quantity) })),
      total: await tx.retailSale.count({ where }), page,
    };
  }, { checkout: true });
  res.json(data);
});

checkout.get<"/sales/:id", { slug: string; id: string }>("/sales/:id", async (req, res) => {
  const id = validate(lotIdInput, req.params.id, "Ticket inválido.");
  res.json(await scoped(res, req.params.slug, (tx, organizationId) => ticket(tx, organizationId, id), { checkout: true }));
});

const receiptSummary = { id: true, recipient: true, state: true, sentAt: true } as const;
const emailCurrency = new Intl.NumberFormat("es-GT", { style: "currency", currency: "GTQ" });

checkout.get<"/sales/:id/receipt-emails", { slug: string; id: string }>("/sales/:id/receipt-emails", async (req, res) => {
  const saleId = validate(lotIdInput, req.params.id, "Ticket inválido.");
  const records = await scoped(res, req.params.slug, async (tx, organizationId) => {
    if (!await tx.retailSale.findUnique({ where: { organizationId_id: { organizationId, id: saleId } }, select: { id: true } })) {
      throw new ApiError(404, "Ticket no encontrado.");
    }
    return tx.receiptEmail.findMany({ where: { organizationId, saleId }, select: receiptSummary, orderBy: { createdAt: "desc" } });
  }, { checkout: true });
  res.json(records);
});

checkout.post<"/sales/:id/receipt-emails", { slug: string; id: string }>("/sales/:id/receipt-emails", async (req, res) => {
  const saleId = validate(lotIdInput, req.params.id, "Ticket inválido.");
  const { id, email } = validate(receiptEmailInput, req.body, "Ingresá un correo electrónico válido.");
  const queued = await scoped(res, req.params.slug, async (tx, organizationId, actorId) => {
    const previous = await tx.receiptEmail.findUnique({ where: { organizationId_id: { organizationId, id } }, select: { ...receiptSummary, saleId: true } });
    if (previous && (previous.saleId !== saleId || previous.recipient !== email)) throw new ApiError(409, "El intento corresponde a otro correo.");
    const requestKey = { organizationId, saleId, recipient: email };
    const duplicate = await tx.receiptEmail.findUnique({ where: { organizationId_saleId_recipient: requestKey }, select: receiptSummary });
    if (duplicate) return duplicate;
    const sale = await tx.retailSale.findUnique({ where: { organizationId_id: { organizationId, id: saleId } },
      select: { number: true, totalCents: true, businessDate: true, returns: { select: { totalCents: true } } },
    });
    if (!sale) throw new ApiError(404, "Ticket no encontrado.");
    if (await tx.receiptEmail.count({ where: { organizationId, saleId } }) >= 3) {
      throw new ApiError(409, "Este comprobante ya tiene tres destinatarios registrados.");
    }
    const company = await tx.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { name: true } });
    const refunded = sale.returns.reduce((sum, entry) => sum + entry.totalCents, 0);
    const body = [
      company.name,
      `Comprobante de venta ${sale.number} · ${dateOnly(sale.businessDate)}`,
      `Total de la venta: ${emailCurrency.format(sale.totalCents / 100)}`,
      ...(refunded ? [`Monto reintegrado: ${emailCurrency.format(refunded / 100)}`] : []),
      "Este comprobante interno carece de validez como factura FEL.",
    ].join("\n");
    return tx.receiptEmail.create({
      data: { ...requestKey, id, actorId, subject: `Comprobante de venta ${sale.number} · Cuadrevo`, body },
      select: receiptSummary,
    });
  }, { write: true, checkout: true });
  res.status(202).json(queued);
});

checkout.post<"/sales", { slug: string }>("/sales", async (req, res) => {
  const data = validate(saleInput, req.body, "Revisá el carrito, los pagos y el descuento.");
  const result = await scoped(res, req.params.slug, async (tx, organizationId, actorId, role) => {
    const key = { organizationId, id: data.id };
    const requestHash = digest(data);
    const previous = await tx.retailSale.findUnique({ where: { organizationId_id: key }, select: { requestHash: true } });
    if (previous) {
      if (previous.requestHash !== requestHash) throw new ApiError(409, "El intento ya corresponde a otra venta.");
      return ticket(tx, organizationId, data.id);
    }
    if (data.quoteId) {
      if (role !== "OWNER") throw new ApiError(403, "La conversión requiere permiso de administrador.");
      const access = await readWorkspaceAccess(tx, organizationId, req.params.slug, { role, branchRestricted: false });
      const quotes = access.capabilities.find((item) => item.key === "QUOTATIONS");
      if (!quotes?.included || !quotes.enabled) throw new ApiError(403, "Cotizaciones requiere una capacidad habilitada.");
      await validateSaleQuote(tx, organizationId, data, data.quoteId);
    }
    if (data.discountCents && role !== "OWNER") throw new ApiError(403, "El descuento requiere autorización de administrador.");
    if (data.customerId) {
      const linked = await tx.customer.findUnique({ where: { organizationId_id: { organizationId, id: data.customerId } }, select: { active: true } });
      if (!linked?.active) throw new ApiError(404, "Cliente no encontrado.");
    }
    let creditCustomer: { id: string; creditEnabled: boolean; creditBlocked: boolean; creditLimitCents: number; creditTermsDays: number } | null = null;
    let creditDueOn: Date | null = null;
    if (data.creditCents > 0) {
      const access = await readWorkspaceAccess(tx, organizationId, req.params.slug, { role, branchRestricted: false });
      const creditCapability = access.capabilities.find((item) => item.key === "CREDIT_MANAGEMENT");
      if (!creditCapability?.available || !creditCapability.included || !creditCapability.enabled) {
        throw new ApiError(403, "Créditos y cobranzas no están habilitados para esta empresa.");
      }
      creditCustomer = data.customerId ? await tx.customer.findUnique({ where: { organizationId_id: { organizationId, id: data.customerId } },
        select: { id: true, creditEnabled: true, creditBlocked: true, creditLimitCents: true, creditTermsDays: true } }) : null;
      if (!creditCustomer?.creditEnabled || creditCustomer.creditBlocked || creditCustomer.creditLimitCents <= 0) {
        throw new ApiError(409, "El cliente no tiene crédito autorizado.");
      }
      const utilization = await tx.$queryRaw<{ usedCents: bigint }[]>`
        SELECT public.operia_credit_used(${organizationId}::uuid, ${creditCustomer.id}::uuid) AS "usedCents"
      `;
      const outstandingCents = Number(utilization[0]?.usedCents ?? 0n);
      if (outstandingCents + data.creditCents > creditCustomer.creditLimitCents) {
        throw new ApiError(409, "La venta supera el crédito disponible del cliente.");
      }
      const due = data.dueOn ? new Date(`${data.dueOn}T00:00:00.000Z`) : new Date(dateWindow().start);
      if (!data.dueOn) due.setUTCDate(due.getUTCDate() + creditCustomer.creditTermsDays);
      if (data.dueOn && data.dueOn < dateOnly(dateWindow().start)) throw new ApiError(400, "La fecha de vencimiento no puede estar en el pasado.");
      creditDueOn = due;
    }
    const shift = await openShift(tx, organizationId, data.shiftId, "RETAIL");
    if (shift.branchId !== data.branchId) throw new ApiError(409, "Esa caja corresponde a otra sucursal.");
    const { start } = dateWindow();

    const lines = [];
    for (const item of data.items) {
      const product = await tx.product.findUnique({ where: { organizationId_id: { organizationId, id: item.productId } } });
      if (!product?.active || product.restricted) throw new ApiError(409, "El producto está archivado o requiere una venta autorizada.");
      const activeVariants = await tx.productVariant.findMany({ where: { organizationId, productId: product.id, active: true }, select: { id: true } });
      const variant = item.variantId ? await tx.productVariant.findUnique({
        where: { organizationId_productId_id: { organizationId, productId: product.id, id: item.variantId } },
      }) : null;
      if ((item.variantId && !variant?.active) || (!item.variantId && activeVariants.length) || (!!item.variantId && !!item.presentationId)) {
        throw new ApiError(409, `Elegí una variante activa válida de ${product.name}.`);
      }
      const presentation = item.presentationId ? await tx.presentation.findUnique({
        where: { organizationId_id: { organizationId, id: item.presentationId } },
      }) : null;
      if (item.presentationId && (!presentation || presentation.productId !== product.id)) {
        throw new ApiError(409, "La presentación no corresponde al producto.");
      }
      const unitPriceCents = variant?.priceCents ?? presentation?.priceCents ?? product.priceCents;
      if (!unitPriceCents || unitPriceCents !== item.expectedCents) throw new ApiError(409, `El precio de ${product.name} cambió. Actualizá el carrito.`);
      let serializedItem: { id: string; lotId: string; unitCostCents: number | null } | null = null;
      if (product.trackSerialized) {
        if (!item.serializedItemId || item.quantity !== 1 || item.presentationId) {
          throw new ApiError(400, `Elegí una unidad serializada de ${product.name} para registrar la venta.`);
        }
        const matched = await tx.serializedItem.findUnique({
          where: { organizationId_id: { organizationId, id: item.serializedItemId } },
          select: { id: true, productId: true, variantId: true, branchId: true, lotId: true, status: true, unitCostCents: true },
        });
        if (!matched || matched.productId !== product.id || matched.variantId !== item.variantId || matched.branchId !== data.branchId || matched.status !== "AVAILABLE") {
          throw new ApiError(409, `La unidad serializada de ${product.name} ya no está disponible.`);
        }
        serializedItem = { id: matched.id, lotId: matched.lotId, unitCostCents: matched.unitCostCents };
      } else if (item.serializedItemId) {
        throw new ApiError(400, `${product.name} no usa seguimiento serializado.`);
      }
      lines.push({ sku: variant?.sku ?? product.sku, productName: variant ? `${product.name} · ${variant.name}` : product.name,
        factor: presentation?.baseUnits ?? 1, unitName: presentation?.name ?? product.baseUnit, quantity: item.quantity,
        unitPriceCents, productId: product.id, variantId: variant?.id ?? null, serializedItem });
    }
    const gross = lines.reduce((total, item) => total + item.unitPriceCents * item.quantity, 0);
    const totalCents = gross - data.discountCents;
    if (totalCents <= 0 || totalCents > 100000000) throw new ApiError(400, "Revisá el total y el descuento autorizado.");
    if (data.payments.reduce((sum, payment) => sum + payment.amountCents, 0) + data.creditCents !== totalCents) {
      throw new ApiError(400, "Los pagos y el saldo al crédito deben sumar el total de la venta.");
    }
    const paidCash = data.payments.filter((payment) => payment.method === "CASH").reduce((sum, payment) => sum + payment.amountCents, 0);
    const tenderedCents = data.tenderedCents || paidCash;
    if (tenderedCents < paidCash || (!paidCash && tenderedCents)) throw new ApiError(400, "Revisá el efectivo recibido.");
    await tx.retailSale.create({
      data: { ...key, branchId: data.branchId, shiftId: shift.id, customerId: data.customerId, actorId, businessDate: start, requestHash, totalCents,
        creditCents: data.creditCents,
        discountCents: data.discountCents, discountReason: data.discountReason, tenderedCents, changeCents: tenderedCents - paidCash },
      select: { id: true },
    });
    if (data.creditCents > 0 && creditCustomer && creditDueOn) await tx.creditObligation.create({ data: {
      organizationId, id: randomUUID(), customerId: creditCustomer.id, branchId: data.branchId, source: "RETAIL_SALE", saleId: data.id,
      amountCents: data.creditCents, issuedOn: start, dueOn: creditDueOn, status: "OPEN", createdBy: actorId,
    } });

    for (const line of lines) {
      const { productId, serializedItem, ...snapshot } = line;
      const created = await tx.saleLine.create({ data: { ...snapshot, organizationId, saleId: data.id }, select: { id: true } });
      if (serializedItem) {
        const lot = await tx.lot.findUnique({ where: { organizationId_id: { organizationId, id: serializedItem.lotId } } });
        if (!lot || lot.branchId !== data.branchId || lot.productId !== productId || lot.variantId !== line.variantId || lot.quarantined || lot.quantity < 1
          || (lot.expiresAt && lot.expiresAt < start)) {
          throw new ApiError(409, `La unidad serializada de ${line.productName} no tiene existencias vendibles.`);
        }
        await adjustLot(tx, organizationId, lot.id, -1);
        await tx.saleAllocation.create({ data: { organizationId, lineId: created.id, lotId: lot.id, units: 1, unitCostCents: serializedItem.unitCostCents } });
        await tx.serializedItem.update({ where: { organizationId_id: { organizationId, id: serializedItem.id } }, data: {
          status: "SOLD", saleLineId: created.id,
        } });
        await tx.stockMovement.create({ data: {
          organizationId, lotId: lot.id, actorId, quantity: -1, kind: "SALE", referenceId: data.id,
        } });
        continue;
      }
      let remaining = line.quantity * line.factor;
      const lots = await tx.lot.findMany({
        where: { organizationId, branchId: data.branchId, productId, variantId: line.variantId, quantity: { gt: 0 }, quarantined: false,
          OR: [{ expiresAt: null }, { expiresAt: { gte: start } }] },
        orderBy: [{ expiresAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }, { id: "asc" }],
      });
      for (const lot of lots) {
        const used = Math.min(lot.quantity, remaining);
        await adjustLot(tx, organizationId, lot.id, -used);
        await tx.saleAllocation.create({ data: { organizationId, lineId: created.id, lotId: lot.id, units: used, unitCostCents: lot.unitCostCents } });
        await tx.stockMovement.create({
          data: { organizationId, lotId: lot.id, actorId, quantity: -used, kind: "SALE", referenceId: data.id },
        });
        remaining -= used;
        if (!remaining) break;
      }
      if (remaining) throw new ApiError(409, `Existencias vendibles insuficientes para ${line.productName}.`);
    }
    if (data.payments.length) await tx.salePayment.createMany({ data: data.payments.map((payment) => ({ ...payment, organizationId, saleId: data.id })) });
    if (paidCash) await tx.cashMovement.create({ data: {
      organizationId, shiftId: shift.id, actorId, kind: "SALE", amountCents: paidCash, reason: "Venta registrada",
    } });
    if (data.quoteId) {
      await tx.crmQuote.update({
        where: { organizationId_id: { organizationId, id: data.quoteId } },
        data: { state: "CONVERTED", saleId: data.id, shareHash: null, version: { increment: 1 } },
      });
      await tx.crmQuoteEvent.create({ data: { organizationId, id: randomUUID(), quoteId: data.quoteId, actorId, action: "CONVERT" } });
    }
    return ticket(tx, organizationId, data.id);
  }, { write: true, checkout: true });
  res.json(result);
});

checkout.post<"/sales/returns", { slug: string }>("/sales/returns", async (req, res) => {
  const data = validate(retailReturnInput, req.body, "Ingresá el motivo de la devolución.");
  const result = await scoped(res, req.params.slug, (tx, organizationId, actorId) => onceOperation(tx, organizationId, "sale-return", data, async () => {
    const sale = await tx.retailSale.findUnique({
      where: { organizationId_id: { organizationId, id: data.saleId } },
      include: { returns: true, payments: true, creditObligation: true, items: {
        include: { serializedItem: true, allocations: { include: { lot: true } } },
      } },
    });
    if (!sale) throw new ApiError(404, "Venta no encontrada.");

    const shift = await openShift(tx, organizationId, data.shiftId, "RETAIL");
    if (shift.branchId !== sale.branchId) throw new ApiError(409, "La caja debe corresponder a la sucursal de la venta.");
    const selection = data.items ?? sale.items.filter((line) => line.returned < line.quantity)
      .map((line) => ({ lineId: line.id, quantity: line.quantity - line.returned }));
    if (!selection.length || new Set(selection.map((item) => item.lineId)).size !== selection.length) {
      throw new ApiError(409, "Elegí artículos pendientes de devolver.");
    }
    const selected = selection.map((item) => {
      const line = sale.items.find((row) => row.id === item.lineId);
      if (!line || item.quantity > line.quantity - line.returned) throw new ApiError(409, "La devolución supera las unidades pendientes.");
      if (line.serializedItem && item.quantity !== 1) throw new ApiError(400, "La devolución de una unidad serializada debe ser individual.");
      return { ...item, line };
    });
    const gross = sale.items.reduce((sum, line) => sum + line.quantity * line.unitPriceCents, 0);
    const previouslyReturnedGross = sale.items.reduce((sum, line) => sum + line.returned * line.unitPriceCents, 0);
    const currentGross = selected.reduce((sum, item) => sum + item.quantity * item.line.unitPriceCents, previouslyReturnedGross);
    const cumulativeRefund = Number((BigInt(currentGross) * BigInt(sale.totalCents) + BigInt(Math.floor(gross / 2))) / BigInt(gross));
    const refund = cumulativeRefund - sale.returns.reduce((sum, item) => sum + item.totalCents, 0);
    if (refund < 0) throw new ApiError(409, "El saldo de devolución requiere revisión.");
    const creditBalance = sale.creditObligation ? Math.max(0, sale.creditObligation.amountCents - sale.creditObligation.settledCents) : 0;
    const creditAdjustedCents = Math.min(refund, creditBalance);
    const cashRefundCents = refund - creditAdjustedCents;
    if (cashRefundCents && sale.payments.some((payment) => payment.method !== "CASH")) {
      throw new ApiError(409, "Esta devolución requiere conciliación con el medio de pago externo.");
    }
    const cashPaidCents = sale.payments.filter((payment) => payment.method === "CASH").reduce((sum, payment) => sum + payment.amountCents, 0);
    const cashAlreadyRefunded = sale.returns.reduce((sum, item) => sum + item.totalCents - item.creditAdjustedCents, 0);
    if (cashRefundCents > cashPaidCents - cashAlreadyRefunded) throw new ApiError(409, "El reembolso supera el efectivo recibido en la venta.");
    if (cashRefundCents && await cashExpected(tx, organizationId, shift.id, shift.openingCents) < cashRefundCents) {
      throw new ApiError(409, "La caja no tiene suficiente efectivo para esta devolución.");
    }
    let cost = 0n;
    let uncostedUnits = 0;
    for (const { line, quantity } of selected) {
      let remaining = line.factor * quantity;
      for (const allocation of [...line.allocations].sort((a, b) => a.id.localeCompare(b.id))) {
        const units = Math.min(remaining, allocation.units - allocation.returnedUnits);
        if (!units) continue;
        const original = allocation.lot;
        const lot = await receiveUnits(tx, {
          organizationId, branchId: sale.branchId, productId: original.productId, variantId: original.variantId, code: `DEV-${original.id}`,
          expiresAt: original.expiresAt, units, unitCostCents: allocation.unitCostCents, quarantined: true,
        });
        if (line.serializedItem) await tx.serializedItem.update({
          where: { organizationId_id: { organizationId, id: line.serializedItem.id } },
          data: { status: "IN_REVIEW", lotId: lot.id },
        });
        await tx.stockMovement.create({ data: {
          organizationId, lotId: lot.id, actorId, kind: "SALE_RETURN", quantity: units, reason: data.reason, referenceId: data.id,
        } });
        await tx.saleAllocation.update({ where: { organizationId_id: { organizationId, id: allocation.id } }, data: { returnedUnits: { increment: units } } });
        if (allocation.unitCostCents === null) uncostedUnits += units;
        else cost += BigInt(units) * BigInt(allocation.unitCostCents);
        remaining -= units;
        if (!remaining) break;
      }
      if (remaining) throw new ApiError(409, "El detalle de lotes requiere revisión antes de reintegrar la venta.");
      await tx.saleLine.update({
        where: { organizationId_id: { organizationId, id: line.id } },
        data: { returned: { increment: quantity } },
      });
    }
    await tx.retailReturn.create({ data: {
      id: data.id, organizationId, saleId: sale.id, actorId, reason: data.reason, totalCents: refund, creditAdjustedCents,
      knownCostCents: cost, uncostedUnits,
    } });
    if (creditAdjustedCents && sale.creditObligation) {
      const amountCents = sale.creditObligation.amountCents - creditAdjustedCents;
      await tx.creditObligation.update({ where: { organizationId_id: { organizationId, id: sale.creditObligation.id } }, data: {
        amountCents, status: sale.creditObligation.settledCents >= amountCents ? "PAID"
          : sale.creditObligation.settledCents > 0 ? "PARTIAL" : "OPEN",
      } });
    }
    if (cashRefundCents) await tx.cashMovement.create({ data: {
      organizationId, shiftId: shift.id, actorId, kind: "RETURN", amountCents: -cashRefundCents, reason: data.reason,
    } });
    return { id: data.id };
  }), { write: true, owner: true });
  res.json(result);
});
