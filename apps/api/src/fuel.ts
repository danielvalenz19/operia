import { enforceBranchLimit } from "./operations/saas";
import { createHash, randomUUID } from "node:crypto";
import { Router, type Response } from "express";
import {
  fuels, closingDifferences, fuelAmounts, fuelClosingFilter, fuelClosingInput, fuelCustomerInput, fuelDispatchInput, fuelMovementDay, fuelPaymentInput, fuelPriceInput, fuelReceiptInput, fuelSettingsInput, fuelStationInput,
  lotIdInput, type FuelDispatch, type FuelMovements, type FuelReading, type FuelOverview, type FuelPaymentMethod, type FuelType,
} from "@operia/contracts";
import type { Transaction } from "@operia/database";
import { dateWindow } from "./inventory";
import { ApiError, isDuplicate, useWorkspace } from "./workspace";
import { lockOperations } from "./operations/context";
import { openShift } from "./operations/cash";

export const fuelRouter = Router({ mergeParams: true });
const date = (value: Date) => value.toISOString().slice(0, 10);
const historyPageSize = 25;
const priceFields = { id: true, fuel: true, effectiveOn: true, priceCents: true } as const;
const newestPrice = [{ effectiveOn: "desc" }, { revision: "desc" }] as const;
const dispatchDetails = {
  price: { select: { fuel: true } },
  customer: { select: { id: true, name: true } },
  branch: { select: { id: true, name: true } },
} as const;

function fuelOwner<T>(res: Response, slug: string, run: (tx: Transaction, id: string, userId: string) => Promise<T>, write = false) {
  return useWorkspace(res, slug, async (tx, id, role) => {
    if (role !== "OWNER") throw new ApiError(403, "Solo la persona administradora puede gestionar Gasolineras.");
    if (write) {
      // Price changes, credit-limit checks and payments share a short transaction lock per company.
      await tx.$queryRaw`SELECT 1::int AS locked FROM pg_advisory_xact_lock(hashtextextended(${"fuel:" + id}, 0))`;
    }
    return run(tx, id, res.locals.userId);
  });
}

function body<T>(schema: { safeParse(value: unknown): { success: true; data: T } | { success: false } }, input: unknown, message: string) {
  const result = schema.safeParse(input);
  if (!result.success) throw new ApiError(400, message);
  return result.data;
}

async function requiredSettings(tx: Transaction, organizationId: string) {
  const settings = await tx.fuelSettings.findUnique({ where: { organizationId } });
  if (!settings) throw new ApiError(409, "Activá Gasolineras para continuar.");
  return settings;
}

function displayDispatch(row: Awaited<ReturnType<typeof readDispatches>>[number]): FuelDispatch {
  return {
    id: row.id, branch: row.branch, customer: row.customer, fuel: row.price.fuel, type: row.type,
    businessDate: date(row.businessDate), dueOn: row.dueOn ? date(row.dueOn) : null,
    milliGallons: row.milliGallons, unitPriceCents: row.unitPriceCents,
    discountCents: row.discountCents, totalCents: row.totalCents, outstandingCents: row.outstandingCents,
    plate: row.plate, voucher: row.voucher, paymentMethod: row.paymentMethod, cashShiftId: row.cashShiftId,
  };
}

const closingFields = { id: true, fuel: true, revision: true, received: true, dispatched: true, tanks: true, meters: true, reason: true, createdAt: true } as const;
type ClosingRow = { id: string; fuel: FuelType; revision: number; received: number; dispatched: number; tanks: unknown; meters: unknown; reason: string | null; createdAt: Date };

function displayClosing(row: ClosingRow) {
  return { ...row, tanks: row.tanks as FuelReading[], meters: row.meters as FuelReading[], createdAt: row.createdAt.toISOString() };
}

function readDispatches(tx: Transaction, organizationId: string, branchId?: string, page = 1) {
  return tx.fuelDispatch.findMany({
    where: branchId ? { organizationId, branchId } : { organizationId, outstandingCents: { gt: 0 } },
    include: dispatchDetails,
    orderBy: branchId ? [{ createdAt: "desc" }, { id: "asc" }] : [{ dueOn: "asc" }, { id: "asc" }],
    skip: branchId ? (page - 1) * historyPageSize : undefined,
    take: branchId ? historyPageSize + 1 : undefined,
  });
}

function pageNumber(value: unknown) {
  if (value === undefined) return 1;
  if (typeof value !== "string" || !/^[1-9]\d{0,3}$/.test(value)) throw new ApiError(400, "Página inválida.");
  return Number(value);
}

async function readMovements(tx: Transaction, organizationId: string, branchId: string, day: string, page: number): Promise<FuelMovements> {
  const where = { organizationId, branchId, businessDate: new Date(day) };
  const receipts = await tx.fuelReceipt.findMany({
    where, orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    skip: (page - 1) * historyPageSize, take: historyPageSize + 1,
    select: { id: true, fuel: true, milliGallons: true, totalCostCents: true, supplier: true, reference: true },
  });
  const incoming = await tx.fuelReceipt.groupBy({ where, by: ["fuel"], _sum: { milliGallons: true } });
  const outgoing = await tx.$queryRaw<{ fuel: FuelType; volume: bigint }[]>`
    SELECT p."fuel", SUM(d."milliGallons") AS volume
    FROM "FuelDispatch" d
    JOIN "FuelPrice" p ON p."organizationId" = d."organizationId" AND p."id" = d."priceId"
    WHERE d."organizationId" = ${organizationId}::uuid AND d."branchId" = ${branchId}::uuid AND d."businessDate" = ${day}::date
    GROUP BY p."fuel"`;
  const closings = await tx.fuelClosing.findMany({
    where, distinct: ["fuel"], orderBy: [{ fuel: "asc" }, { revision: "desc" }],
    select: closingFields,
  });
  return {
    day,
    closings: closings.map(displayClosing),
    volumes: fuels.map((fuel) => ({
      fuel,
      received: incoming.find((item) => item.fuel === fuel)?._sum.milliGallons ?? 0,
      dispensed: Number(outgoing.find((item) => item.fuel === fuel)?.volume ?? 0n),
    })),
    receipts: receipts.slice(0, historyPageSize),
    hasMoreReceipts: receipts.length > historyPageSize,
  };
}

async function stationRegisterRows(tx: Transaction, organizationId: string, branchIds: string[]) {
  return tx.cashRegister.findMany({
    where: { organizationId, branchId: { in: branchIds }, kind: "FUEL" }, orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    select: { id: true, branchId: true, name: true, isDefault: true,
      shifts: { orderBy: [{ openedAt: "desc" }, { id: "desc" }], take: 1, select: { id: true, closedAt: true } },
    },
  });
}

function registerChoices(rows: Awaited<ReturnType<typeof stationRegisterRows>>) {
  return rows.map(({ shifts, branchId: _, ...register }) => ({ ...register, openShiftId: shifts[0]?.closedAt === null ? shifts[0].id : null }));
}

fuelRouter.get<"/", { slug: string }>("/", async (req, res) => {
  const branchIdInput = req.query.branch === undefined ? undefined
    : body(lotIdInput, req.query.branch, "Seleccioná una estación válida.");
  const dispatchPage = pageNumber(req.query.dispatchPage);
  const pricePage = pageNumber(req.query.pricePage);
  const receiptPage = pageNumber(req.query.receiptPage);
  const selectedDay = req.query.day === undefined ? undefined : body(fuelMovementDay, req.query.day, "Elegí una fecha válida.");
  const overview = await fuelOwner(res, req.params.slug, async (tx, organizationId): Promise<FuelOverview> => {
    const { today, start } = dateWindow();
    const settings = await tx.fuelSettings.findUnique({ where: { organizationId }, select: { creditEnabled: true } });
    const branches = await tx.branch.findMany({ where: { organizationId }, orderBy: { name: "asc" }, select: { id: true, name: true } });
    if (branchIdInput && !branches.some((branch) => branch.id === branchIdInput)) throw new ApiError(404, "Estación no encontrada.");
    const branchId = branchIdInput ?? branches.find((branch) => branch.name === "Sucursal principal")?.id ?? branches[0]?.id ?? null;
    if (selectedDay && selectedDay > today) throw new ApiError(400, "Elegí hoy o una fecha anterior.");
    const base = { settings, branches, branchId, today, history: [], prices: [], customers: [], open: [], recent: [], hasMorePrices: false, hasMoreDispatches: false, movements: null, cashRegisters: [], shiftTracking: false };
    if (!settings || !branchId) return base;

    const scope = { organizationId, branchId };
    const registers = await stationRegisterRows(tx, organizationId, [branchId]);
    const prices: FuelOverview["prices"] = [];
    for (const fuel of fuels) {
      const price = await tx.fuelPrice.findFirst({
        where: { ...scope, fuel, effectiveOn: { lte: start } }, orderBy: [...newestPrice], select: priceFields,
      });
      if (price) prices.push({ ...price, effectiveOn: date(price.effectiveOn) });
    }
    const history = await tx.fuelPrice.findMany({
      where: scope, orderBy: { revision: "desc" }, select: priceFields,
      skip: (pricePage - 1) * historyPageSize, take: historyPageSize + 1,
    });
    const customers = await tx.fuelCustomer.findMany({ where: { organizationId }, orderBy: { name: "asc" }, select: {
      id: true, name: true, creditCents: true, termsDays: true,
    } });
    const open = await readDispatches(tx, organizationId);
    const recent = await readDispatches(tx, organizationId, branchId, dispatchPage);
    return {
      ...base, customers,
      cashRegisters: registerChoices(registers),
      shiftTracking: registers.some(({ shifts }) => shifts.length > 0),
      open: open.map(displayDispatch),
      movements: await readMovements(tx, organizationId, branchId, selectedDay ?? today, receiptPage),
      recent: recent.slice(0, historyPageSize).map(displayDispatch),
      hasMoreDispatches: recent.length > historyPageSize,
      prices,
      hasMorePrices: history.length > historyPageSize,
      history: history.slice(0, historyPageSize).map((price) => ({ ...price, effectiveOn: date(price.effectiveOn) })),
    };
  });
  res.json(overview);
});

fuelRouter.post<"/receipts", { slug: string }>("/receipts", async (req, res) => {
  const input = body(fuelReceiptInput, req.body, "Revisá los galones recibidos, el proveedor y la fecha.");
  const requestHash = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  const result = await fuelOwner(res, req.params.slug, async (tx, organizationId, recordedBy) => {
    await requiredSettings(tx, organizationId);
    const key = { organizationId, id: input.id };
    const previous = await tx.fuelReceipt.findUnique({ where: { organizationId_id: key } });
    if (previous) {
      if (previous.requestHash !== requestHash) throw new ApiError(409, "El intento ya corresponde a otra recepción.");
      return { created: false, id: previous.id };
    }
    if (input.businessDate > dateWindow().today) throw new ApiError(400, "Registrá una entrada de hoy o de una fecha anterior.");
    const branch = await tx.branch.findUnique({ where: { organizationId_id: { organizationId, id: input.branchId } }, select: { id: true } });
    if (!branch) throw new ApiError(404, "Estación no encontrada.");
    const supplier = input.supplierId ? await tx.supplier.findUnique({
      where: { organizationId_id: { organizationId, id: input.supplierId } }, select: { name: true, active: true },
    }) : null;
    if (input.supplierId && !supplier?.active) throw new ApiError(404, "Proveedor no encontrado.");
    const receipt = await tx.fuelReceipt.create({
      data: { ...input, supplier: supplier?.name ?? input.supplier, organizationId, recordedBy, requestHash, businessDate: new Date(input.businessDate) },
      select: { id: true },
    });
    return { created: true, id: receipt.id };
  }, true);
  res.status(result.created ? 201 : 200).json({ id: result.id });
});

fuelRouter.get<"/closings", { slug: string }>("/closings", async (req, res) => {
  const { branch, fuel, day } = body(fuelClosingFilter, req.query, "Revisá la estación, el combustible y la fecha.");
  const page = pageNumber(req.query.page);
  const data = await fuelOwner(res, req.params.slug, async (tx, organizationId) => {
    const where = { organizationId, branchId: branch, fuel, businessDate: new Date(day) };
    const rows = await tx.fuelClosing.findMany({
      where, orderBy: { revision: "desc" }, select: closingFields,
      skip: (page - 1) * historyPageSize, take: historyPageSize + 1,
    });
    return { records: rows.slice(0, historyPageSize).map(displayClosing), hasNext: rows.length > historyPageSize };
  });
  res.json(data);
});

fuelRouter.post<"/closings", { slug: string }>("/closings", async (req, res) => {
  const input = body(fuelClosingInput, req.body, "Revisá los nombres y las lecturas de tanques y surtidores.");
  const requestHash = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  const result = await fuelOwner(res, req.params.slug, async (tx, organizationId, recordedBy) => {
    await requiredSettings(tx, organizationId);
    const { id, branchId, fuel, businessDate, previousRevision, reason, tanks, meters } = input;
    const key = { organizationId, id };
    const retry = await tx.fuelClosing.findUnique({ where: { organizationId_id: key }, select: { requestHash: true, revision: true } });
    if (retry) {
      if (retry.requestHash !== requestHash) throw new ApiError(409, "El intento ya corresponde a otro cierre.");
      return { id, revision: retry.revision };
    }
    if (businessDate > dateWindow().today) throw new ApiError(400, "Elegí hoy o una fecha anterior.");
    if (!await tx.branch.findUnique({ where: { organizationId_id: { organizationId, id: branchId } }, select: { id: true } })) {
      throw new ApiError(404, "Estación no encontrada.");
    }
    const scope = { organizationId, branchId, fuel, businessDate: new Date(businessDate) };
    const latest = await tx.fuelClosing.findFirst({ where: scope, orderBy: { revision: "desc" }, select: { revision: true } });
    if ((latest?.revision ?? 0) !== previousRevision) throw new ApiError(409, "Hay otra revisión del cierre. Actualizá los movimientos.");
    const movements = await readMovements(tx, organizationId, branchId, businessDate, 1);
    const { received, dispensed: dispatched } = movements.volumes.find((entry) => entry.fuel === fuel)!;
    if (input.received !== received || input.dispatched !== dispatched) {
      throw new ApiError(409, "Los movimientos cambiaron. Actualizá antes de guardar.");
    }
    const totals = closingDifferences({ tanks, meters, received, dispatched });
    if ((previousRevision || totals.tankDifference || totals.meterDifference) && !reason) {
      throw new ApiError(422, "Ingresá un motivo para la diferencia o corrección del cierre.");
    }
    return tx.fuelClosing.create({
      data: { ...scope, id, tanks, meters, received, dispatched, revision: previousRevision + 1, reason, recordedBy, requestHash },
      select: { id: true, revision: true },
    });
  }, true);
  res.json(result);
});

fuelRouter.post<"/settings", { slug: string }>("/settings", async (req, res) => {
  const input = body(fuelSettingsInput, req.body, "Elegí cómo manejar el crédito.");
  const settings = await fuelOwner(res, req.params.slug, (tx, organizationId) => tx.fuelSettings.upsert({
    where: { organizationId }, create: { organizationId, ...input }, update: input, select: { creditEnabled: true },
  }), true);
  res.json(settings);
});

fuelRouter.post<"/stations", { slug: string }>("/stations", async (req, res) => {
  const input = body(fuelStationInput, req.body, "Ingresá un nombre para la estación.");
  try {
    const station = await fuelOwner(res, req.params.slug, async (tx, organizationId) => {
      await requiredSettings(tx, organizationId);
      await enforceBranchLimit(tx, organizationId);
      return tx.branch.create({ data: { organizationId, name: input.name }, select: { id: true, name: true } });
    }, true);
    res.status(201).json(station);
  } catch (error) {
    if (isDuplicate(error)) throw new ApiError(409, "Ya existe una estación o sucursal con ese nombre.");
    throw error;
  }
});

fuelRouter.post<"/prices", { slug: string }>("/prices", async (req, res) => {
  const input = body(fuelPriceInput, req.body, "Revisá el combustible, el precio y su fecha de vigencia.");
  const result = await fuelOwner(res, req.params.slug, async (tx, organizationId, authorizedBy) => {
    await requiredSettings(tx, organizationId);
    if (input.effectiveOn < dateWindow().today) throw new ApiError(400, "Elegí hoy o una fecha futura.");
    const branch = await tx.branch.findUnique({ where: { organizationId_id: { organizationId, id: input.branchId } } });
    if (!branch) throw new ApiError(404, "Estación no encontrada.");
    const scope = { organizationId, branchId: input.branchId, fuel: input.fuel, effectiveOn: new Date(input.effectiveOn) };
    const previous = await tx.fuelPrice.findFirst({ where: scope, orderBy: { revision: "desc" }, select: priceFields });
    if (previous?.priceCents === input.priceCents) return { price: { ...previous, effectiveOn: date(previous.effectiveOn) }, created: false };
    const price = await tx.fuelPrice.create({ data: { ...scope, priceCents: input.priceCents, authorizedBy }, select: priceFields });
    return { price: { ...price, effectiveOn: date(price.effectiveOn) }, created: true };
  }, true);
  res.status(result.created ? 201 : 200).json(result.price);
});

fuelRouter.post<"/customers", { slug: string }>("/customers", async (req, res) => {
  const input = body(fuelCustomerInput, req.body, "Revisá el nombre, el límite y el plazo del cliente.");
  try {
    const result = await fuelOwner(res, req.params.slug, async (tx, organizationId) => {
      if (!(await requiredSettings(tx, organizationId)).creditEnabled) throw new ApiError(409, "El crédito está desactivado.");
      const existing = input.customerId ? await tx.customer.findUnique({
        where: { organizationId_id: { organizationId, id: input.customerId } },
        select: { id: true, name: true, active: true, creditEnabled: true, creditLimitCents: true, creditTermsDays: true },
      }) : null;
      if (input.customerId && !existing?.active) throw new ApiError(404, "Cliente no encontrado.");
      await lockOperations(tx, organizationId);
      const customer = existing ?? await tx.customer.create({
        data: { organizationId, id: randomUUID(), name: input.name, createdBy: res.locals.userId,
          creditEnabled: true, creditLimitCents: input.creditCents, creditTermsDays: input.termsDays }, select: { id: true, name: true },
      });
      if (existing) await tx.customer.update({ where: { organizationId_id: { organizationId, id: customer.id } }, data: {
        creditEnabled: true, creditLimitCents: input.creditCents, creditTermsDays: input.termsDays,
      } });
      return tx.fuelCustomer.create({ data: { ...input, name: customer.name, customerId: customer.id, organizationId }, select: { id: true, customerId: true } });
    }, true);
    res.status(201).json(result);
  } catch (error) {
    if (isDuplicate(error)) throw new ApiError(409, "Ya existe un cliente con ese nombre.");
    throw error;
  }
});

async function stationCash(
  tx: Transaction, organizationId: string, actorId: string, branchId: string,
  cashShiftId: string | undefined, method: FuelPaymentMethod, amountCents: number, reason: string,
) {
  if (method !== "CASH") {
    if (cashShiftId) throw new ApiError(400, "La caja de efectivo se usa solo para cobros en efectivo.");
    return;
  }
  await lockOperations(tx, organizationId);
  if (!cashShiftId) {
    const tracked = await tx.cashShift.findFirst({ where: { organizationId, branchId, register: { kind: "FUEL" } }, select: { id: true } });
    if (tracked) throw new ApiError(409, "Elegí un turno abierto de esta estación para registrar el efectivo.");
    return;
  }
  const shift = await openShift(tx, organizationId, cashShiftId, "FUEL");
  if (shift.branchId !== branchId) throw new ApiError(409, "La caja pertenece a otra estación.");
  await tx.cashMovement.create({ data: { organizationId, shiftId: shift.id, actorId, kind: "SALE", amountCents, reason } });
}

fuelRouter.post<"/customers/:customerId/link", { slug: string; customerId: string }>("/customers/:customerId/link", async (req, res) => {
  const extensionId = body(lotIdInput, req.params.customerId, "Cliente de combustible inválido.");
  const customerId = body(lotIdInput, req.body?.customerId, "Cliente inválido.");
  const result = await fuelOwner(res, req.params.slug, async (tx, organizationId) => {
    const key = { organizationId, id: extensionId };
    const extension = await tx.fuelCustomer.findUnique({ where: { organizationId_id: key }, select: { customerId: true } });
    const customer = await tx.customer.findUnique({ where: { organizationId_id: { organizationId, id: customerId } }, select: {
      active: true, creditLimitCents: true, creditTermsDays: true, creditEnabled: true,
      fuelAccount: { select: { id: true } },
    } });
    if (!extension || !customer?.active) throw new ApiError(404, "Cliente no encontrado.");
    if (extension.customerId === customerId) return { customerId };
    if (extension.customerId || customer.fuelAccount) throw new ApiError(409, "Ya existe un vínculo. Revisá los registros antes de reasignarlos.");
    await lockOperations(tx, organizationId);
    const account = await tx.fuelCustomer.update({ where: { organizationId_id: key }, data: { customerId }, select: { customerId: true, creditCents: true, termsDays: true } });
    await tx.customer.update({ where: { organizationId_id: { organizationId, id: customerId } }, data: {
      creditEnabled: true, creditLimitCents: Math.max(customer.creditLimitCents, account.creditCents),
      creditTermsDays: customer.creditEnabled ? customer.creditTermsDays : account.termsDays,
    } });
    return { customerId: account.customerId };
  }, true);
  res.json(result);
});

fuelRouter.post<"/dispatches", { slug: string }>("/dispatches", async (req, res) => {
  const input = body(fuelDispatchInput, req.body, "Revisá el combustible, los galones, el descuento y el cliente.");
  const requestHash = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  const result = await fuelOwner(res, req.params.slug, async (tx, organizationId, recordedBy) => {
    const key = { organizationId, id: input.id };
    const previous = await tx.fuelDispatch.findUnique({ where: { organizationId_id: key }, include: dispatchDetails });
    if (previous) {
      if (previous.requestHash !== requestHash) throw new ApiError(409, "Este registro ya se usó para otro despacho.");
      return displayDispatch(previous);
    }

    const settings = await requiredSettings(tx, organizationId);
    const { start } = dateWindow();
    const price = await tx.fuelPrice.findFirst({
      where: { organizationId, branchId: input.branchId, fuel: input.fuel, effectiveOn: { lte: start } },
      orderBy: [...newestPrice], select: priceFields,
    });
    if (!price || price.id !== input.expectedPriceId) throw new ApiError(409, "El precio vigente cambió. Revisá el nuevo total y confirmá otra vez.");
    const { total, discount } = fuelAmounts(price.priceCents, input.milliGallons, input.discountPerGallonCents);
    if (total <= 0) throw new ApiError(400, "El total del despacho debe ser mayor que Q0.");

    let dueOn: Date | null = null;
    let sharedCustomerId: string | null = null;
    if (input.type === "CREDIT") {
      if (!input.customerId) throw new ApiError(400, "Elegí un cliente para registrar el despacho al crédito.");
      if (!settings.creditEnabled) throw new ApiError(409, "El crédito está desactivado.");
      const customer = await tx.fuelCustomer.findUnique({ where: { organizationId_id: { organizationId, id: input.customerId } },
        select: { id: true, customerId: true } });
      if (!customer?.customerId) throw new ApiError(404, "El cliente de combustible debe vincularse al directorio compartido.");
      await lockOperations(tx, organizationId);
      const shared = await tx.customer.findUnique({ where: { organizationId_id: { organizationId, id: customer.customerId } },
        select: { id: true, creditEnabled: true, creditBlocked: true, creditLimitCents: true, creditTermsDays: true } });
      if (!shared?.creditEnabled || shared.creditBlocked || shared.creditLimitCents <= 0) {
        throw new ApiError(409, "El cliente no tiene crédito autorizado.");
      }
      const existing = await tx.creditObligation.aggregate({
        where: { organizationId, customerId: shared.id, status: { not: "PAID" } },
        _sum: { amountCents: true, settledCents: true },
      });
      const outstanding = (existing._sum.amountCents ?? 0) - (existing._sum.settledCents ?? 0);
      if (outstanding + total > shared.creditLimitCents) {
        throw new ApiError(409, "Este despacho supera el límite de crédito disponible.");
      }
      dueOn = new Date(start);
      dueOn.setUTCDate(dueOn.getUTCDate() + shared.creditTermsDays);
      sharedCustomerId = shared.id;
    } else if (input.customerId) {
      const customer = await tx.fuelCustomer.findUnique({ where: { organizationId_id: { organizationId, id: input.customerId } }, select: { id: true } });
      if (!customer) throw new ApiError(404, "Cliente no encontrado.");
    }

    if (input.type === "CREDIT" && (input.paymentMethod || input.cashShiftId)) throw new ApiError(400, "El medio de cobro se registra al abonar el crédito.");
    const paymentMethod = input.type === "CASH" ? input.paymentMethod ?? "CASH" : null;
    if (paymentMethod) await stationCash(tx, organizationId, recordedBy, input.branchId, input.cashShiftId, paymentMethod, total, "Despacho de combustible");
    const created = await tx.fuelDispatch.create({
      data: {
        ...key, requestHash, recordedBy, branchId: input.branchId, priceId: price.id, type: input.type,
        businessDate: start, milliGallons: input.milliGallons, unitPriceCents: price.priceCents,
        discountCents: discount, totalCents: total, outstandingCents: dueOn ? total : 0,
        customerId: input.customerId, dueOn, plate: input.plate, voucher: input.voucher, paymentMethod, cashShiftId: input.cashShiftId,
      },
      include: dispatchDetails,
    });
    if (dueOn && sharedCustomerId) await tx.creditObligation.create({ data: {
      organizationId, id: randomUUID(), customerId: sharedCustomerId, branchId: input.branchId, source: "FUEL_DISPATCH",
      fuelDispatchId: input.id, amountCents: total, issuedOn: start, dueOn, status: "OPEN", createdBy: recordedBy,
    } });
    return displayDispatch(created);
  }, true);
  res.json(result);
});

fuelRouter.post<"/payments", { slug: string }>("/payments", async (req, res) => {
  const input = body(fuelPaymentInput, req.body, "Ingresá un importe de abono válido.");
  const result = await fuelOwner(res, req.params.slug, async (tx, organizationId, recordedBy) => {
    const previous = await tx.fuelPayment.findUnique({ where: { organizationId_id: { organizationId, id: input.id } } });
    if (previous) {
      if (previous.dispatchId !== input.dispatchId || previous.amountCents !== input.amountCents || previous.reference !== input.reference
        || (previous.paymentMethod ?? "CASH") !== (input.paymentMethod ?? "CASH") || previous.cashShiftId !== (input.cashShiftId ?? null)) {
        throw new ApiError(409, "Este registro ya se usó para otro abono.");
      }
      return { id: previous.id };
    }
    const dispatch = await tx.fuelDispatch.findUnique({
      where: { organizationId_id: { organizationId, id: input.dispatchId } },
      select: { type: true, outstandingCents: true, branchId: true, customer: { select: { customerId: true } } },
    });
    if (!dispatch || dispatch.type !== "CREDIT") throw new ApiError(404, "Despacho a crédito no encontrado.");
    if (input.amountCents > dispatch.outstandingCents) throw new ApiError(409, "El abono supera el saldo pendiente.");
    const paymentMethod = input.paymentMethod ?? "CASH";
    await lockOperations(tx, organizationId);
    await stationCash(tx, organizationId, recordedBy, dispatch.branchId, input.cashShiftId, paymentMethod, input.amountCents, "Abono de combustible");
    const obligation = await tx.creditObligation.findUnique({ where: { organizationId_fuelDispatchId: { organizationId, fuelDispatchId: input.dispatchId } } });
    if (!obligation || !dispatch.customer?.customerId) throw new ApiError(409, "La cuenta de este despacho requiere revisión antes de registrar el abono.");
    await tx.fuelDispatch.update({
      where: { organizationId_id: { organizationId, id: input.dispatchId } },
      data: { outstandingCents: { decrement: input.amountCents } },
      select: { id: true },
    });
    await tx.fuelPayment.create({ data: { ...input, organizationId, recordedBy, paymentMethod }, select: { id: true } });
    const nextSettled = obligation.settledCents + input.amountCents;
    await tx.creditObligation.update({ where: { organizationId_id: { organizationId, id: obligation.id } }, data: {
      settledCents: nextSettled, status: nextSettled >= obligation.amountCents ? "PAID" : "PARTIAL",
    } });
    await tx.creditPayment.create({ data: {
      organizationId, id: input.id, customerId: dispatch.customer.customerId, branchId: dispatch.branchId,
      amountCents: input.amountCents, method: paymentMethod, reference: input.reference, cashShiftId: input.cashShiftId,
      recordedBy,
    } });
    await tx.creditApplication.create({ data: {
      organizationId, id: randomUUID(), paymentId: input.id, obligationId: obligation.id, amountCents: input.amountCents,
    } });
    return { id: input.id };
  }, true);
  res.json(result);
});

fuelRouter.get<"/customers/:customerId/statement", { slug: string; customerId: string }>("/customers/:customerId/statement", async (req, res) => {
  const customerId = body(lotIdInput, req.params.customerId, "Cliente no encontrado.");
  const page = pageNumber(req.query.page);
  const result = await fuelOwner(res, req.params.slug, async (tx, organizationId) => {
    const customer = await tx.fuelCustomer.findUnique({ where: { organizationId_id: { organizationId, id: customerId } } });
    if (!customer) throw new ApiError(404, "Cliente no encontrado.");
    const where = { organizationId, customerId };
    const count = await tx.fuelDispatch.count({ where });
    const dispatches = await tx.fuelDispatch.findMany({
      where, include: { ...dispatchDetails, payments: {
        select: { id: true, amountCents: true, reference: true, createdAt: true, paymentMethod: true, cashShiftId: true },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      } },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * 25, take: 25,
    });
    const branches = [...new Set(dispatches.map((dispatch) => dispatch.branchId))];
    const stations = await stationRegisterRows(tx, organizationId, branches);
    const cash = branches.map((branchId) => {
      const rows = stations.filter((register) => register.branchId === branchId);
      return { branchId, tracked: rows.some(({ shifts }) => shifts.length > 0), registers: registerChoices(rows) };
    });
    return {
      count, pageSize: 25, cash,
      dispatches: dispatches.map((item) => ({ ...displayDispatch(item), payments: item.payments })),
    };
  });
  res.json(result);
});
