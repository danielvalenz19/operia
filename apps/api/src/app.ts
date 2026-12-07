import express, { type Request, type Response, type NextFunction } from "express";
import { fromNodeHeaders, toNodeHandler } from "better-auth/node";
import { asUser, db, selectWorkspace } from "@operia/database";
import { lotFilter, lotIdInput, receiptInput, workspaceInput } from "@operia/contracts";
import { auth } from "./auth";
import { readInventory } from "./inventory";

import { ApiError, isDuplicate, useWorkspace } from "./workspace";
import { fuelRouter } from "./fuel";
import { operationsRouter } from "./operations/index";
import { platformSupport } from "./platform-support";
import { liveBillingWebhook } from "./operations/live-billing";
import { recurrenteWebhook } from "./operations/recurrente-webhook";
import { randomUUID } from "node:crypto";
import { queueEvent } from "./operations/events";
import { acceptInvitation } from "./operations/administration";
import { lockOperations } from "./operations/context";

const workspaceFields = { id: true, name: true, slug: true } as const;

export const app = express();
app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.locals.requestId = randomUUID();
  res.setHeader("X-Request-ID", res.locals.requestId);
  next();
});
app.use("/api/v1/integrations/recurrente/live", liveBillingWebhook);
app.use("/api/v1/integrations/recurrente/webhook", recurrenteWebhook);
app.all("/api/auth/{*path}", toNodeHandler(auth));
app.use("/api/v1/organizations/:slug/operations/catalog/import", express.json({ limit: "128kb" }));
app.use(express.json({ limit: "32kb" }));

app.get("/api/v1/health", async (_req, res) => {
  try {
    await db.$queryRaw`SELECT 1`;
    res.json({ status: "ok" });
  } catch {
    res.status(503).json({ status: "unavailable" });
  }
});

app.use("/api/v1", async (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "POST" && (!req.is("application/json") || req.get("origin") !== new URL(process.env.BETTER_AUTH_URL!).origin)) {
    throw new ApiError(403, "Solicitud no autorizada.");
  }

  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  if (!session) throw new ApiError(401, "Iniciá sesión para continuar.");
  res.locals.userId = session.user.id;
  res.locals.emailVerified = session.user.emailVerified;
  res.locals.twoFactorEnabled = session.user.twoFactorEnabled;
  next();
});

app.use("/api/v1/platform/support", platformSupport);

app.post("/api/v1/invitations/accept", async (req, res) => {
  res.json(await acceptInvitation(res.locals.userId, req.body));
});

app.get("/api/v1/organizations", async (_req, res) => {
  const userId: string = res.locals.userId;
  const rows = await asUser(userId, (tx) => tx.membership.findMany({
    where: { userId },
    orderBy: { organization: { name: "asc" } },
    select: { organization: { select: workspaceFields } },
  }));
  res.json({ organizations: rows.map((row) => row.organization) });
});

app.post("/api/v1/organizations", async (req, res) => {
  const input = workspaceInput.safeParse(req.body);
  if (!input.success) throw new ApiError(400, input.error.issues[0].message);

  const userId: string = res.locals.userId;
  try {
    const organization = await asUser(userId, async (tx) => {
      const created = await tx.organization.create({
        data: { ...input.data, founderId: userId },
        select: workspaceFields,
      });
      await tx.membership.create({ data: { organizationId: created.id, userId, role: "OWNER" } });
      await selectWorkspace(tx, created.id);
      await tx.branch.create({ data: { organizationId: created.id, name: "Sucursal principal" } });
      await queueEvent(tx, { organizationId: created.id, kind: "WORKSPACE_CREATED", referenceId: created.id, title: "Empresa creada", description: "La sucursal principal está lista." });
      return created;
    });
    res.status(201).json(organization);
  } catch (error) {
    if (!isDuplicate(error)) throw error;
    const previous = await asUser(userId, (tx) => tx.organization.findFirst({
      where: { slug: input.data.slug, founderId: userId }, select: workspaceFields,
    }));
    if (previous?.name !== input.data.name) throw new ApiError(409, "Ese identificador ya está en uso.");
    res.json(previous);
  }
});

app.get("/api/v1/organizations/:slug/role", async (req, res) => {
  res.json(await useWorkspace(res, req.params.slug, async (_tx, _id, role) => ({ role })));
});

app.get("/api/v1/organizations/:slug/lots", async (req, res) => {
  const filter = lotFilter.safeParse(req.query);
  if (!filter.success) throw new ApiError(400, "Revisá los filtros.");
  const result = await useWorkspace(res, req.params.slug, (tx, id) => readInventory(tx, id, filter.data));
  res.json(result);
});

app.get("/api/v1/organizations/:slug/lots/:lotId", async (req, res) => {
  const id = lotIdInput.safeParse(req.params.lotId);
  if (!id.success) throw new ApiError(404, "Lote no encontrado.");

  const history = await useWorkspace(res, req.params.slug, (tx, organizationId) => tx.lot.findUnique({
    where: { organizationId_id: { organizationId, id: id.data } },
    select: {
      movements: {
        select: { id: true, createdAt: true, quantity: true, kind: true, reason: true },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 25,
      },
    },
  }));

  if (!history) throw new ApiError(404, "Lote no encontrado.");
  res.json(history);
});

app.post("/api/v1/organizations/:slug/lots", async (req, res) => {
  const input = receiptInput.safeParse(req.body);
  if (!input.success) throw new ApiError(400, "Revisá el producto, lote, vencimiento y cantidad.");
  const { sku, product, branchId, code, expiresAt, quantity } = input.data;
  try {
    const lot = await useWorkspace(res, req.params.slug, async (tx, organizationId, role) => {
      if (role === "CASHIER") throw new ApiError(403, "La cuenta de caja no puede registrar entradas de inventario.");
      await lockOperations(tx, organizationId);
      const branch = await tx.branch.findUnique({ where: { organizationId_id: { organizationId, id: branchId } } });
      if (!branch) throw new ApiError(404, "Sucursal no encontrada.");

      await tx.product.createMany({ data: { organizationId, sku, name: product }, skipDuplicates: true });
      const item = await tx.product.findUniqueOrThrow({ where: { organizationId_sku: { organizationId, sku } } });
      if (!item.trackLots || !item.active) throw new ApiError(409, "Este producto no admite entradas por lote desde esta pantalla.");
      if (item.name !== product) throw new ApiError(409, "El SKU ya corresponde a otro nombre de producto.");
      const received = await tx.lot.create({
        data: { organizationId, branchId, productId: item.id, code, expiresAt: new Date(expiresAt), quantity },
      });
      await tx.stockMovement.create({
        data: { organizationId, lotId: received.id, quantity, actorId: res.locals.userId },
      });
      return { id: received.id };
    });
    res.status(201).json(lot);
  } catch (error) {
    if (isDuplicate(error)) throw new ApiError(409, "Ese lote ya está registrado para este producto y sucursal.");
    throw error;
  }
});

app.use("/api/v1/organizations/:slug/fuel", fuelRouter);
app.use("/api/v1/organizations/:slug/operations", operationsRouter);

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof ApiError) {
    res.status(error.status).json({ message: error.message });
    return;
  }
  if (error instanceof SyntaxError && "status" in error && error.status === 400) {
    res.status(400).json({ message: "Revisá el formato de la solicitud." });
    return;
  }
  const code = typeof error === "object" && error !== null && "code" in error && typeof error.code === "string" ? error.code : undefined;
  console.error(JSON.stringify({ level: "error", requestId: res.locals.requestId, error: error instanceof Error ? error.name : "UnhandledError", code }));
  res.status(500).json({ message: "Ocurrió un error. Volvé a intentarlo." });
});
