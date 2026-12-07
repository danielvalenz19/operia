import { db } from "@operia/database";
import { sendOperiaMail } from "./mail";

type MailJob = {
  organizationId: string;
  id: string;
  recipient: string;
  subject: string;
  body: string;
  attempts: number;
};

async function deliverReceipt() {
  const [job] = await db.$queryRaw<MailJob[]>`SELECT * FROM operia_claim_receipt_email()`;
  if (!job) return;

  let result: "SENT" | "RETRY" | "REVIEW";
  try {
    const delivery = await sendOperiaMail(job.recipient, job.subject, job.body);
    result = delivery.accepted.length === 1 ? "SENT" : "REVIEW";
  } catch (error) {
    const smtpCode = error && typeof error === "object" && "responseCode" in error ? error.responseCode : undefined;
    // Reintentar solo si SMTP rechazó explícitamente de forma temporal.
    result = typeof smtpCode === "number" && smtpCode >= 400 && smtpCode < 500 ? "RETRY" : "REVIEW";
  }

  await db.$queryRaw`SELECT operia_finish_receipt_email(${job.organizationId}::uuid, ${job.id}::uuid, ${job.attempts}::int, ${result})::text`;
}

export function startReceiptMailWorker() {
  async function tick() {
    try {
      await deliverReceipt();
    } catch {
      console.error("La cola de comprobantes requiere revisión.");
    } finally {
      setTimeout(() => void tick(), 2000).unref();
    }
  }
  void tick();
}
