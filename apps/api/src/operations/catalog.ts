import { Router } from "express";
import { catalogImportInput, catalogInput, catalogRowInput, lotIdInput, operationPage, presentationInput, type CatalogPage, type ImportIssue } from "@operia/contracts";
import type { Transaction } from "@operia/database";
import { ApiError, isDuplicate } from "../workspace";
import { dateWindow } from "../inventory";
import { generalStockCode, receiveUnits } from "./stock";
import { likeFilter, onceOperation, requireBranch, scoped, validate } from "./context";

export const catalog = Router({ mergeParams: true });
const pageSize = 25;

catalog.get<"/catalog", { slug: string }>("/catalog", async (req, res) => {
  const page = validate(operationPage, req.query.page, "Página inválida.");
  const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 160) : "";
  const category = typeof req.query.category === "string" ? req.query.category.trim().slice(0, 80) : "";
  const status = req.query.status;
  if (status !== undefined && status !== "active" && status !== "archived") throw new ApiError(400, "Revisá el estado del producto.");
  const data = await scoped(res, req.params.slug, async (tx, organizationId): Promise<CatalogPage> => {
    const branchId = req.query.branch === undefined ? undefined : validate(lotIdInput, req.query.branch, "Sucursal inválida.");
    if (branchId) await requireBranch(tx, organizationId, branchId);
    const query = likeFilter(q);
    const where = {
      organizationId, category: category || undefined,
      active: status === undefined ? undefined : status === "active",
      OR: q ? [
        { sku: query }, { name: query }, { activeIngredient: query }, { presentations: { some: { barcode: query } } },
      ] : undefined,
    };
    const products = await tx.product.findMany({
      where, orderBy: [{ name: "asc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize,
      include: { presentations: { orderBy: { name: "asc" }, select: { id: true, name: true, barcode: true, baseUnits: true, priceCents: true } } },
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
    return { page, pageSize, total: await tx.product.count({ where }), products: products.map((product) => ({ ...product, available: available.get(product.id) ?? 0 })) };
  });
  res.json(data);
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
      const before = await tx.product.findUnique({ where: key, select: { trackLots: true, baseUnit: true, _count: { select: { lots: true } } } });
      if (!before) throw new ApiError(404, "Producto no encontrado.");
      if (before._count.lots && (before.trackLots !== data.trackLots || before.baseUnit !== data.baseUnit)) {
        throw new ApiError(409, "Un producto con historial conserva su unidad base y su seguimiento por lote.");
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
  res.type("text/csv; charset=utf-8").attachment("catalogo-operia.csv").send("\uFEFF" + csv.join("\r\n"));
});
