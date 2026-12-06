import express, { type Request, type Response, type NextFunction } from "express";
import { fromNodeHeaders, toNodeHandler } from "better-auth/node";
import { asUser, db, selectWorkspace, type Transaction } from "@operia/database";
import { lotFilter, lotIdInput, receiptInput, workspaceInput } from "@operia/contracts";
import { auth } from "./auth";
import { readInventory } from "./inventory";

class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

function isDuplicate(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

const workspaceFields = { id: true, name: true, slug: true } as const;

async function useWorkspace<T>(res: Response, slug: string, run: (tx: Transaction, id: string) => Promise<T>) {
  const userId: string = res.locals.userId;
  return asUser(userId, async (tx) => {
    const membership = await tx.membership.findFirst({
      where: { userId, organization: { slug } },
      select: { organizationId: true },
    });
    if (!membership) throw new ApiError(404, "Espacio de trabajo no encontrado.");
    await selectWorkspace(tx, membership.organizationId);
    return run(tx, membership.organizationId);
  });
}

export const app = express();
app.disable("x-powered-by");
app.all("/api/auth/{*path}", toNodeHandler(auth));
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
  next();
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
        select: { id: true, createdAt: true, quantity: true },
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
    const lot = await useWorkspace(res, req.params.slug, async (tx, organizationId) => {
      const branch = await tx.branch.findUnique({ where: { organizationId_id: { organizationId, id: branchId } } });
      if (!branch) throw new ApiError(404, "Sucursal no encontrada.");

      await tx.product.createMany({ data: { organizationId, sku, name: product }, skipDuplicates: true });
      const item = await tx.product.findUniqueOrThrow({ where: { organizationId_sku: { organizationId, sku } } });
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

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof ApiError) {
    res.status(error.status).json({ message: error.message });
    return;
  }
  if (error instanceof SyntaxError && "status" in error && error.status === 400) {
    res.status(400).json({ message: "Revisá el formato de la solicitud." });
    return;
  }
  console.error(error instanceof Error ? error.name : "Unhandled error");
  res.status(500).json({ message: "Ocurrió un error. Volvé a intentarlo." });
});
