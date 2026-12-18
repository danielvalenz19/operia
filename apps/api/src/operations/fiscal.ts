import { randomUUID } from "node:crypto";
import { Router } from "express";
import { fiscalDocumentInput, fiscalSetupInput, lotIdInput } from "@operia/contracts";
import { ApiError } from "../workspace";
import { digest, requireBranch, scoped, validate } from "./context";
import { makeFiscalSnapshot } from "./fiscal-document";
import { providerJson } from "./provider";
import { openCredentials, sealCredentials } from "./provider-secrets";

const sandbox = "https://testnucgt.digifact.com";
const setupView = { branchId: true, legalName: true, taxId: true, tradeName: true, establishment: true, address: true,
  postalCode: true, department: true, municipality: true, verifiedAt: true, version: true } as const;
const documentView = { saleId: true, branchId: true, recipient: true, state: true, authorization: true, series: true,
  serial: true, totalCents: true, createdAt: true, resolvedAt: true, submittedAt: true,
  sale: { select: { number: true } } } as const;
const secretScope = (org: string, branch: string) => `digifact-test:${org}:${branch}`;
type Params = { slug: string; id: string };

async function digifactLogin(taxId: string, credentials: string) {
  const identity = JSON.parse(credentials) as { username: string; password: string };
  const token = await providerJson(sandbox + "/api/login/get_token", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ Username: `GT.${taxId.padStart(12, "0")}.${identity.username}`, Password: identity.password }) });
  if (typeof token.token !== "string" || !/^[\w.-]{10,4096}$/.test(token.token)) throw new ApiError(502, "Digifact no confirmó las credenciales.");
  return { token: token.token, username: identity.username };
}

export const fiscal = Router({ mergeParams: true });
const root = "/integrations/fel";
fiscal.get<string, { slug: string }>(root + "/documents", async (req, res) => {
  const result = await scoped(res, req.params.slug, async (tx, organizationId) => {
    const setups = await tx.fiscalSetup.findMany({ where: { organizationId }, select: setupView });
    const documents = await tx.fiscalDocument.findMany({ where: { organizationId }, orderBy: { createdAt: "desc" }, take: 80, select: documentView });
    return { setups, documents: documents.map(({ sale, ...document }) => ({
      ...document, ticket: sale.number.toString(),
      state: document.state === "PROCESSING" && document.submittedAt && Date.now() - document.submittedAt.getTime() > 60_000 ? "UNKNOWN_RESULT" : document.state,
    })) };
  }, { owner: true });
  res.setHeader("Cache-Control", "no-store").json(result);
});

fiscal.post<string, { slug: string }>(root + "/setup", async (req, res) => {
  const { username, password, branchId, ...metadata } = validate(fiscalSetupInput, req.body, "Revisá los datos fiscales y las credenciales de pruebas.");
  const record = await scoped(res, req.params.slug, async (tx, organizationId) => {
    await requireBranch(tx, organizationId, branchId);
    const credentials = sealCredentials(secretScope(organizationId, branchId), JSON.stringify({ username, password }));
    const where = { organizationId_branchId: { organizationId, branchId } };
    const previous = await tx.fiscalSetup.findUnique({ where, select: setupView });
    if (!previous) return tx.fiscalSetup.create({ data: { organizationId, branchId, ...metadata, credentials }, select: setupView });
    const changed = Object.entries(metadata).some(([key, value]) => previous[key as keyof typeof metadata] !== value);
    return tx.fiscalSetup.update({ where, data: { ...metadata, credentials, version: changed ? { increment: 1 } : undefined,
      verifiedAt: null, verifiedBy: null }, select: setupView });
  }, { owner: true, write: true });
  res.json(record);
});

fiscal.post<string, Params>(root + "/setup/:id/verify", async (req, res) => {
  const branchId = validate(lotIdInput, req.params.id, "Sucursal inválida.");
  const setup = await scoped(res, req.params.slug, (tx, organizationId) =>
    tx.fiscalSetup.findUnique({ where: { organizationId_branchId: { organizationId, branchId } } }), { owner: true });
  if (!setup) throw new ApiError(404, "Configurá primero el establecimiento de pruebas.");
  await digifactLogin(setup.taxId, openCredentials(secretScope(setup.organizationId, branchId), setup.credentials));
  const result = await scoped(res, req.params.slug, (tx, organizationId, verifiedBy) => tx.fiscalSetup.updateMany({
    where: { organizationId, branchId, version: setup.version, credentials: setup.credentials }, data: { verifiedAt: new Date(), verifiedBy },
  }), { owner: true, write: true });
  if (!result.count) throw new ApiError(409, "La configuración cambió. Verificá la versión actual.");
  res.json({ verified: true });
});

fiscal.post<string, { slug: string }>(root + "/documents", async (req, res) => {
  const input = validate(fiscalDocumentInput, req.body, "Revisá el receptor y confirmá el régimen general de IVA.");
  const result = await scoped(res, req.params.slug, async (tx, organizationId, createdBy) => {
    const key = { organizationId, saleId: input.saleId };
    const existing = await tx.fiscalDocument.findUnique({ where: { organizationId_saleId: key }, select: { ...documentView, snapshot: true } });
    const sale = await tx.retailSale.findUnique({ where: { organizationId_id: { organizationId, id: input.saleId } },
      include: { items: { orderBy: { id: "asc" } }, returns: { select: { id: true }, take: 1 } } });
    if (!sale) throw new ApiError(404, "Venta no encontrada.");
    if (existing) {
      const { snapshot, sale, ...summary } = existing;
      const buyer = (snapshot as { Buyer: { TaxID: string; Name: string; AddressInfo: Record<string, string> } }).Buyer;
      if (buyer.TaxID !== input.recipientId || buyer.Name !== input.recipient ||
        buyer.AddressInfo.Address !== input.recipientAddress || buyer.AddressInfo.City !== input.postalCode
        || buyer.AddressInfo.District !== input.municipality || buyer.AddressInfo.State !== input.department) {
        throw new ApiError(409, "La venta ya tiene un documento con otro receptor.");
      }
      return { ...summary, ticket: sale.number.toString() };
    }
    if (sale.returns.length || sale.creditCents > 0 || sale.items.length > 250) {
      throw new ApiError(409, "La venta requiere revisión fiscal por crédito, devoluciones o cantidad de líneas.");
    }
    const setup = await tx.fiscalSetup.findUnique({ where: { organizationId_branchId: { organizationId, branchId: sale.branchId } } });
    if (!setup?.verifiedAt) throw new ApiError(409, "Verificá el establecimiento de la venta con Digifact.");
    const reference = randomUUID();
    const snapshot = makeFiscalSnapshot(setup, input, sale, reference, new Date());
    const { sale: ticket, ...document } = await tx.fiscalDocument.create({ data: {
      ...key, branchId: sale.branchId, setupVersion: setup.version, recipient: input.recipient, totalCents: sale.totalCents,
      snapshot, reference, createdBy,
    }, select: documentView });
    return { ...document, ticket: ticket.number.toString() };
  }, { owner: true, write: true });
  res.status(201).json(result);
});

fiscal.post<string, Params>(root + "/documents/:id/certify", async (req, res) => {
  const saleId = validate(lotIdInput, req.params.id, "Venta inválida.");
  const read = (claim: boolean, expectedCredentials?: string) => scoped(res, req.params.slug, async (tx, organizationId, submittedBy) => {
    const key = { organizationId, saleId };
    const current = await tx.fiscalDocument.findUnique({ where: { organizationId_saleId: key },
      select: { reference: true, snapshot: true, state: true, branchId: true, setupVersion: true,
        sale: { select: { returns: { select: { id: true }, take: 1 } } } } });
    if (!current) throw new ApiError(404, "Documento fiscal no encontrado.");
    if (current.state !== "READY") return { current, setup: null, key };
    const setup = await tx.fiscalSetup.findUnique({ where: { organizationId_branchId: { organizationId, branchId: current.branchId } } });
    if (!setup?.verifiedAt || setup.version !== current.setupVersion || (expectedCredentials !== undefined && digest(setup.credentials) !== expectedCredentials) || current.sale.returns.length) {
      throw new ApiError(409, "La configuración o la venta cambió. El documento requiere revisión fiscal.");
    }
    if (claim) await tx.fiscalDocument.update({ where: { organizationId_saleId: key }, data: { state: "PROCESSING", submittedAt: new Date(), submittedBy } });
    return { current, setup, key };
  }, { owner: true, write: claim });
  const pending = await read(false);
  if (!pending.setup) { res.json({ state: pending.current.state }); return; }
  const token = await digifactLogin(pending.setup.taxId, openCredentials(secretScope(pending.key.organizationId, pending.setup.branchId), pending.setup.credentials));
  const claimed = await read(true, digest(pending.setup.credentials));
  if (!claimed.setup) { res.json({ state: claimed.current.state }); return; }

  const query = new URLSearchParams({ TAXID: claimed.setup.taxId.padStart(12, "0"), FORMAT: "PDF|XML", USERNAME: token.username });
  let result: { state: string; authorization?: string; series?: string; serial?: string; xml?: Uint8Array<ArrayBuffer>; pdf?: Uint8Array<ArrayBuffer> } = { state: "UNKNOWN_RESULT" };
  try {
    const reply = await providerJson(sandbox + "/api/v2/transform/nuc_json?" + query.toString(), {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: token.token }, body: JSON.stringify(claimed.current.snapshot),
    });
    const code = String(reply.code);
    if (code === "1" && typeof reply.authNumber === "string" && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(reply.authNumber)
      && typeof reply.batch === "string" && /^[a-z\d]{1,40}$/i.test(reply.batch) && /^\d{1,30}$/.test(String(reply.serial))) {
      result = { state: "TEST_CERTIFIED", authorization: reply.authNumber, series: reply.batch, serial: String(reply.serial),
        xml: artifact(reply.responseData1, /^\s*</), pdf: artifact(reply.responseData3, /^%PDF-/) };
    } else if (code === "406" || code === "401") {
      result = { state: "REJECTED" };
    }
  } catch {
    // The provider may have processed the request before the network failed.
  }
  await scoped(res, req.params.slug, (tx) => tx.fiscalDocument.update({ where: { organizationId_saleId: claimed.key },
    data: { ...result, resolvedAt: new Date() }, select: { state: true } }), { owner: true, write: true });
  res.json({ state: result.state });
});

function artifact(value: unknown, magic: RegExp) {
  if (typeof value !== "string" || value.length > 7_000_000 || !/^[a-z\d+/]+={0,2}$/i.test(value)) return;
  const decoded = Buffer.from(value, "base64");
  return magic.test(decoded.subarray(0, 100).toString("utf8")) ? decoded : undefined;
}

fiscal.get<string, Params & { format: string }>(root + "/documents/:id/artifacts/:format", async (req, res) => {
  const saleId = validate(lotIdInput, req.params.id, "Venta inválida.");
  const format = req.params.format;
  if (format !== "xml" && format !== "pdf") throw new ApiError(404, "Formato no encontrado.");
  const record = await scoped(res, req.params.slug, (tx, organizationId) => tx.fiscalDocument.findFirst({
    where: { organizationId, saleId, state: "TEST_CERTIFIED" }, select: { [format]: true },
  }), { owner: true });
  const file = record?.[format];
  if (!file) throw new ApiError(404, "Archivo de pruebas no disponible.");
  res.set({ "Cache-Control": "private, no-store", "Content-Disposition": `attachment; filename="FEL-PRUEBA-${saleId}.${format}"`,
    "X-Content-Type-Options": "nosniff" }).type(format === "pdf" ? "application/pdf" : "application/octet-stream").send(Buffer.from(file));
});
