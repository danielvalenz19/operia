import express from "express";
import { Webhook } from "svix";
import { db } from "@operia/database";
import { ApiError } from "../workspace";

type EventPayload = {
  event_type?: unknown;
  status?: unknown;
  id?: unknown;
  sandbox_id?: unknown;
  amount_in_cents?: unknown;
  currency?: unknown;
  checkout?: { id?: unknown; live_mode?: unknown };
};

export const recurrenteWebhook = express.Router();
recurrenteWebhook.post("/", express.raw({ type: "application/json", limit: "128kb" }), async (req, res) => {
  const secret = process.env.OPERIA_RECURRENTE_WEBHOOK_SECRET;
  const sandbox = process.env.OPERIA_RECURRENTE_SANDBOX_ID;
  if (!secret || !sandbox) throw new ApiError(503, "Webhook de Recurrente sin configurar.");
  const id = req.get("svix-id") ?? "";
  const timestamp = req.get("svix-timestamp") ?? "";
  const signature = req.get("svix-signature") ?? "";
  if (!Buffer.isBuffer(req.body) || !/^msg_[A-Za-z0-9_]{1,100}$/.test(id)) throw new ApiError(400, "Evento inválido.");
  try {
    new Webhook(secret).verify(req.body, {
      "svix-id": id, "svix-timestamp": timestamp, "svix-signature": signature,
    });
  } catch {
    throw new ApiError(401, "Firma de Recurrente inválida.");
  }
  let raw: unknown;
  try { raw = JSON.parse(req.body.toString("utf8")); } catch { throw new ApiError(400, "Evento inválido."); }
  if (!raw || typeof raw !== "object") throw new ApiError(400, "Evento inválido.");
  const verified = raw as EventPayload & { data?: EventPayload };
  const event = "data" in verified && verified.data ? verified.data : verified as EventPayload;
  if (event.event_type !== "intent.succeeded" || event.status !== "succeeded") { res.status(202).json({ accepted: false }); return; }
  if ((event.sandbox_id ?? verified.sandbox_id) !== sandbox || event.checkout?.live_mode !== false) throw new ApiError(403, "El evento no corresponde al sandbox.");
  if (typeof event.id !== "string" || !/^in_[A-Za-z0-9]+$/.test(event.id) || typeof event.checkout.id !== "string"
    || !/^ch_[A-Za-z0-9]+$/.test(event.checkout.id) || typeof event.amount_in_cents !== "number"
    || !Number.isInteger(event.amount_in_cents) || event.amount_in_cents < 1 || event.amount_in_cents > 100000000 || event.currency !== "GTQ") {
    throw new ApiError(400, "Revisá el identificador, monto y moneda informados.");
  }
  const [result] = await db.$queryRaw<{ recorded: boolean }[]>`
    SELECT operia_recurrente_paid(${id}, ${event.checkout.id}, ${event.id}, ${event.amount_in_cents}::int) AS recorded
  `;
  res.status(result?.recorded ? 200 : 202).json({ accepted: !!result?.recorded });
});
