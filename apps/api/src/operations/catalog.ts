import { randomUUID } from "node:crypto";
import { Router } from "express";
import { catalogImportInput, catalogInput, catalogRowInput, lotIdInput, operationPage, presentationInput, variantInput, type CatalogPage, type ImportIssue } from "@operia/contracts";
import type { Prisma, Transaction } from "@operia/database";
import { ApiError, isDuplicate } from "../workspace";
import { dateWindow } from "../inventory";
import { generalStockCode, receiveUnits } from "./stock";
import { likeFilter, onceOperation, requireBranch, scoped, validate } from "./context";

export const catalog = Router({ mergeParams: true });
const pageSize = 25;

function attributesObject(value: Prisma.JsonValue | null): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}

catalog.get<"/catalog", { slug: string }>("/catalog", async (req, res) => {
  const page = validate(operationPage, req.query.page, "Página inválida.");
  const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 160) : "";
  const category = typeof req.query.category === "string" ? req.query.category.trim().slice(0, 80) : "";
  const status = req.query.status;
  if (status !== undefined && status !== "active" && status !== "archived") throw new ApiError(400, "Revisá el estado del producto.");
  const branchId = req.query.branch === undefined ? undefined : validate(lotIdInput, req.query.branch, "Sucursal inválida.");
  res.json(await scoped(res, req.params.slug, (tx, organizationId) =>
    readCatalog(tx, organizationId, { page, q, category, branchId, status })));
});

export async function readCatalog(tx: Transaction, organizationId: string, {
  page = 1, q = "", category, branchId, status, commercial = false,
}: { page?: number; q?: string; category?: string; branchId?: string; status?: "active" | "archived"; commercial?: boolean }): Promise<CatalogPage> {
  if (branchId) await requireBranch(tx, organizationId, branchId);
  const query = likeFilter(q);
  const where: Prisma.ProductWhereInput = {
    organizationId, category: category || undefined,
    ...(commercial && { restricted: false }),
    active: status === undefined ? undefined : status === "active",
    OR: q ? [
      { sku: query }, { name: query }, { activeIngredient: query }, { presentations: { some: { barcode: query } } },
      { variants: { some: { OR: [{ code: query }, { sku: query }, { barcode: query }, { name: query }] } } },
      ...(!commercial ? [{ serializedItems: { some: { status: "AVAILABLE" as const, branchId, OR: [{ serial: query }, { imei: q }, { imei2: q }] } } }] : []),
    ] : undefined,
  };
  const products = await tx.product.findMany({
    where, orderBy: [{ name: "asc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize,
    include: {
      presentations: { orderBy: { name: "asc" }, select: { id: true, name: true, barcode: true, baseUnits: true, priceCents: true } },
      variants: { orderBy: [{ active: "desc" }, { name: "asc" }], select: {
        id: true, code: true, sku: true, name: true, barcode: true, attributes: true, priceCents: true, unitCostCents: true, active: true,
      } },
    },
  });
  const balances = await tx.lot.groupBy({
    by: ["productId"],
    where: {
      organizationId, branchId, productId: { in: products.map((row) => row.id) }, quarantined: false,
      OR: [{ expiresAt: null }, { expiresAt: { gte: dateWindow().start } }],
    },
    _sum: { quantity: true },
  });
  const available = new Map(balances.map((item) => [item.productId, item._sum.quantity ?? 0]));
  const serialized = await tx.serializedItem.groupBy({
    by: ["productId"],
    where: { organizationId, branchId, productId: { in: products.map((row) => row.id) }, status: "AVAILABLE" },
    _count: { _all: true },
  });
  const serializedAvailable = new Map(serialized.map((item) => [item.productId, item._count._all]));
  const variantBalances = await tx.lot.groupBy({
    by: ["productId", "variantId"],
    where: { organizationId, branchId, productId: { in: products.map((row) => row.id) }, variantId: { not: null }, quarantined: false,
      OR: [{ expiresAt: null }, { expiresAt: { gte: dateWindow().start } }] },
    _sum: { quantity: true },
  });
  const variantSerialized = await tx.serializedItem.groupBy({
    by: ["productId", "variantId"],
    where: { organizationId, branchId, productId: { in: products.map((row) => row.id) }, variantId: { not: null }, status: "AVAILABLE" },
    _count: { _all: true },
  });
  const variantCount = new Map<string, number>();
  for (const item of variantBalances) variantCount.set(`${item.productId}:${item.variantId}`, item._sum.quantity ?? 0);
  for (const item of variantSerialized) variantCount.set(`${item.productId}:${item.variantId}`, item._count._all);
  return { page, pageSize, total: await tx.product.count({ where }), products: products.map((product) => ({
    ...product, available: product.trackSerialized ? serializedAvailable.get(product.id) ?? 0 : available.get(product.id) ?? 0,
    variants: product.variants.map((variant) => ({ ...variant, sku: variant.sku ?? variant.code,
      attributes: attributesObject(variant.attributes), available: variantCount.get(`${product.id}:${variant.id}`) ?? 0 })),
  })) };
}

catalog.get<"/serialized-items", { slug: string }>("/serialized-items", async (req, res) => {
  const branchId = validate(lotIdInput, req.query.branch, "Elegí una sucursal.");
  const productId = req.query.product === undefined ? undefined : validate(lotIdInput, req.query.product, "Producto inválido.");
  const lotId = req.query.lot === undefined ? undefined : validate(lotIdInput, req.query.lot, "Lote inválido.");
  const transferId = req.query.transfer === undefined ? undefined : validate(lotIdInput, req.query.transfer, "Traslado inválido.");
  const status = req.query.status === undefined ? "AVAILABLE" : req.query.status;
  if (!(["AVAILABLE", "RESERVED", "SOLD", "RETURNED", "IN_REVIEW", "DEFECTIVE", "WARRANTY", "IN_TRANSIT"] as const).includes(status as never)) {
    throw new ApiError(400, "Revisá el estado de las unidades serializadas.");
  }
  const page = validate(operationPage, req.query.page, "Página inválida.");
  const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
  const result = await scoped(res, req.params.slug, async (tx, organizationId) => {
    await requireBranch(tx, organizationId, branchId);
    const search = likeFilter(q);
    const where = {
      organizationId, branchId, status: status as "AVAILABLE" | "RESERVED" | "SOLD" | "RETURNED" | "IN_REVIEW" | "DEFECTIVE" | "WARRANTY" | "IN_TRANSIT",
      productId, lotId, transferId,
      product: { active: true, trackSerialized: true },
      AND: [{ OR: [{ variantId: null }, { variant: { is: { active: true } } }] }],
      OR: q ? [{ serial: search }, { imei: { equals: q } }, { imei2: { equals: q } }] : undefined,
    };
    const items = await tx.serializedItem.findMany({
      where, orderBy: [{ receivedAt: "asc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize,
      select: { id: true, productId: true, variantId: true, serial: true, imei: true, imei2: true, unitCostCents: true, status: true,
        product: { select: { name: true, sku: true } }, variant: { select: { name: true, priceCents: true, active: true } } },
    });
    return { items: items.map((item) => ({
      id: item.id, productId: item.productId, productName: item.product.name, sku: item.product.sku,
      variantId: item.variantId, variantName: item.variant?.name ?? null, variantPriceCents: item.variant?.priceCents ?? null, serial: item.serial, imei: item.imei,
      imei2: item.imei2, unitCostCents: item.unitCostCents, status: item.status,
    })), total: await tx.serializedItem.count({ where }), page, pageSize };
  });
  res.json(result);
});

catalog.post<"/catalog/products", { slug: string }>("/catalog/products", async (req, res) => {
  const data = validate(catalogInput, req.body, "Revisá el SKU, nombre, unidad y precio.");
  try {
    const result = await scoped(res, req.params.slug, (tx, organizationId) => tx.product.create({
      data: { ...data, organizationId }, select: { id: true },
    }), { write: true });
    res.status(201).json(result);
  } catch (error) {
    if (isDuplicate(error)) throw new ApiError(409, "Ya existe otro producto con ese SKU.");
    throw error;
  }
});

catalog.post<"/catalog/products/:id", { slug: string; id: string }>("/catalog/products/:id", async (req, res) => {
  const id = validate(lotIdInput, req.params.id, "Producto inválido.");
  const data = validate(catalogInput, req.body, "Revisá el SKU, nombre, unidad y precio.");
  try {
    const result = await scoped(res, req.params.slug, async (tx, organizationId) => {
      const key = { organizationId_id: { organizationId, id } };
      const before = await tx.product.findUnique({ where: key, select: {
        trackLots: true, trackSerialized: true, baseUnit: true, _count: { select: { lots: true, serializedItems: true } },
      } });
      if (!before) throw new ApiError(404, "Producto no encontrado.");
      if (before._count.lots && (before.trackLots !== data.trackLots || before.baseUnit !== data.baseUnit)) {
        throw new ApiError(409, "Un producto con historial conserva su unidad base y su seguimiento por lote.");
      }
      if (before._count.serializedItems && before.trackSerialized !== data.trackSerialized) {
        throw new ApiError(409, "Un producto con unidades serializadas conserva su modalidad de seguimiento.");
      }
      return tx.product.update({ where: key, data, select: { id: true } });
    }, { write: true });
    res.json(result);
  } catch (error) {
    if (isDuplicate(error)) throw new ApiError(409, "Ya existe otro producto con ese SKU.");
    throw error;
  }
});

catalog.post<"/catalog/presentations", { slug: string }>("/catalog/presentations", async (req, res) => {
  const data = validate(presentationInput, req.body, "Revisá el nombre, las unidades y el precio.");
  try {
    const result = await scoped(res, req.params.slug, async (tx, organizationId) => {
      const exists = await tx.product.findUnique({ where: { organizationId_id: { organizationId, id: data.productId } } });
      if (!exists) throw new ApiError(404, "Producto no encontrado.");
      return tx.presentation.create({ data: { ...data, barcode: data.barcode?.toUpperCase() ?? null, organizationId }, select: { id: true } });
    }, { write: true });
    res.status(201).json(result);
  } catch (error) {
    if (isDuplicate(error)) throw new ApiError(409, "El código de barras o el nombre de la presentación ya está en uso.");
    throw error;
  }
});

function variantAttributesKey(attributes: Record<string, string>) {
  const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("es-GT");
  return JSON.stringify(Object.entries(attributes).map(([key, value]) => [normalize(key), normalize(value)]).sort(([a], [b]) => String(a).localeCompare(String(b))));
}

catalog.post<"/catalog/products/:id/variants", { slug: string; id: string }>("/catalog/products/:id/variants", async (req, res) => {
  const productId = validate(lotIdInput, req.params.id, "Producto inválido.");
  const data = validate(variantInput, req.body, "Revisá el SKU, nombre, precio y atributos de la variante.");
  const attributesKey = variantAttributesKey(data.attributes);
  try {
    const result = await scoped(res, req.params.slug, async (tx, organizationId) => {
      const product = await tx.product.findUnique({ where: { organizationId_id: { organizationId, id: productId } }, select: { active: true } });
      if (!product?.active) throw new ApiError(404, "Producto activo no encontrado.");
      if (await tx.productVariant.findFirst({ where: { organizationId, productId, attributesKey }, select: { id: true } })) {
        throw new ApiError(409, "Ya existe una variante con esa combinación de atributos.");
      }
      return tx.productVariant.create({ data: {
        organizationId, productId, id: randomUUID(), code: data.code, sku: data.code, name: data.name,
        barcode: data.barcode?.toUpperCase() ?? null, attributes: data.attributes, attributesKey,
        priceCents: data.priceCents, unitCostCents: data.unitCostCents, active: data.active,
      }, select: { id: true } });
    }, { write: true });
    res.status(201).json(result);
  } catch (error) {
    if (isDuplicate(error)) throw new ApiError(409, "El SKU, código de barras o combinación de atributos ya existe.");
    throw error;
  }
});

catalog.post<"/catalog/products/:id/variants/:variantId", { slug: string; id: string; variantId: string }>("/catalog/products/:id/variants/:variantId", async (req, res) => {
  const productId = validate(lotIdInput, req.params.id, "Producto inválido.");
  const variantId = validate(lotIdInput, req.params.variantId, "Variante inválida.");
  const data = validate(variantInput, req.body, "Revisá el SKU, nombre, precio y atributos de la variante.");
  const attributesKey = variantAttributesKey(data.attributes);
  try {
    const result = await scoped(res, req.params.slug, async (tx, organizationId) => {
      const key = { organizationId_productId_id: { organizationId, productId, id: variantId } };
      const before = await tx.productVariant.findUnique({ where: key, select: {
        code: true, barcode: true, attributesKey: true, _count: { select: { lots: true, serializedItems: true, orderLines: true, saleLines: true } },
      } });
      if (!before) throw new ApiError(404, "Variante no encontrada.");
      const hasHistory = Object.values(before._count).some((count) => count > 0);
      if (hasHistory && (before.code !== data.code || before.barcode !== (data.barcode?.toUpperCase() ?? null) || before.attributesKey !== attributesKey)) {
        throw new ApiError(409, "Una variante con historial conserva su SKU, código de barras y atributos.");
      }
      if (await tx.productVariant.findFirst({ where: { organizationId, productId, id: { not: variantId }, attributesKey }, select: { id: true } })) {
        throw new ApiError(409, "Ya existe otra variante con esa combinación de atributos.");
      }
      return tx.productVariant.update({ where: key, data: {
        code: data.code, sku: data.code, name: data.name, barcode: data.barcode?.toUpperCase() ?? null,
        attributes: data.attributes, attributesKey, priceCents: data.priceCents, unitCostCents: data.unitCostCents, active: data.active,
      }, select: { id: true } });
    }, { write: true });
    res.json(result);
  } catch (error) {
    if (isDuplicate(error)) throw new ApiError(409, "El SKU, código de barras o combinación de atributos ya existe.");
    throw error;
  }
});

async function inspectRows(tx: Transaction, organizationId: string, rows: unknown[], branchId?: string) {
  if (branchId) await requireBranch(tx, organizationId, branchId);
  const parsed = rows.map((raw) => catalogRowInput.safeParse(raw));
  const skus = parsed.flatMap((entry) => entry.success ? [entry.data.sku] : []);
  const existing = new Set((await tx.product.findMany({
    where: { organizationId, sku: { in: skus } }, select: { sku: true },
  })).map((item) => item.sku));
  const seen = new Set<string>();
  const duplicates = new Set(skus.filter((value) => {
    if (seen.has(value)) return true;
    seen.add(value);
    return false;
  }));
  const issues: ImportIssue[] = [];
  const valid = parsed.flatMap((result, index) => {
    const row = index + 2;
    if (!result.success) {
      const field = result.error.issues[0].path.join(".");
      issues.push({ row, message: field ? `Revisá el campo ${field}.` : result.error.issues[0].message });
      return [];
    }
    if (duplicates.has(result.data.sku) || existing.has(result.data.sku)) {
      issues.push({ row, message: `El SKU ${result.data.sku} está duplicado.` });
      return [];
    }
    if (result.data.opening && !branchId) {
      issues.push({ row, message: "Elegí una sucursal para el stock inicial." });
      return [];
    }
    return [result.data];
  });
  return { valid, issues };
}

catalog.post<"/catalog/import/preview", { slug: string }>("/catalog/import/preview", async (req, res) => {
  const input = validate(catalogImportInput, req.body, "Cargá entre 1 y 100 filas.");
  const result = await scoped(res, req.params.slug, (tx, organizationId) => inspectRows(tx, organizationId, input.rows, input.branchId));
  res.json({ valid: result.valid.length, issues: result.issues });
});

catalog.post<"/catalog/import", { slug: string }>("/catalog/import", async (req, res) => {
  const input = validate(catalogImportInput, req.body, "Cargá entre 1 y 100 filas.");
  const result = await scoped(res, req.params.slug, (tx, organizationId, actorId) => onceOperation(tx, organizationId, "catalog-import", input, async () => {
    const preview = await inspectRows(tx, organizationId, input.rows, input.branchId);
    if (preview.issues.length) throw new ApiError(409, "La importación tiene errores. Revisá la vista previa.");
    for (const { opening, ...row } of preview.valid) {
      const product = await tx.product.create({ data: { ...row, organizationId }, select: { id: true } });
      if (opening && input.branchId) {
        const lot = await receiveUnits(tx, {
          organizationId, branchId: input.branchId, productId: product.id,
          code: row.trackLots ? opening.code!.toUpperCase() : generalStockCode,
          expiresAt: row.trackLots ? new Date(opening.expiry!) : null,
          units: opening.quantity, unitCostCents: opening.costCents,
        });
        await tx.stockMovement.create({ data: {
          organizationId, lotId: lot.id, actorId, kind: "RECEIPT", quantity: opening.quantity, referenceId: input.id,
          reason: "Apertura por importación",
        } });
      }
    }
    return { created: preview.valid.length };
  }), { write: true });
  res.json(result);
});

function csvCell(value: string | number | null) {
  const text = value === null ? "" : String(value);
  return `"${(/^\s*[=+@-]|^[\t\r\n]/.test(text) ? "'" : "") + text.replaceAll('"', '""')}"`;
}

catalog.get<"/catalog/export", { slug: string }>("/catalog/export", async (req, res) => {
  const rows = await scoped(res, req.params.slug, (tx, organizationId) => tx.product.findMany({
    where: { organizationId }, orderBy: { sku: "asc" },
    select: { sku: true, name: true, baseUnit: true, category: true, priceCents: true, minimumStock: true },
  }));
  const csv = ["SKU,Nombre,Unidad,Categoría,Precio (Q),Stock mínimo", ...rows.map((row) =>
    [row.sku, row.name, row.baseUnit, row.category, (row.priceCents / 100).toFixed(2), row.minimumStock].map(csvCell).join(","))];
  res.type("text/csv; charset=utf-8").attachment("catalogo-cuadrevo.csv").send("\uFEFF" + csv.join("\r\n"));
});
