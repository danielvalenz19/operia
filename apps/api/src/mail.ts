import nodemailer from "nodemailer";

const smtp = nodemailer.createTransport({
  host: process.env.OPERIA_SMTP_HOST ?? "127.0.0.1",
  port: Number(process.env.OPERIA_SMTP_PORT ?? 1025),
  secure: process.env.OPERIA_SMTP_SECURE === "true",
  requireTLS: process.env.NODE_ENV === "production",
  auth: process.env.OPERIA_SMTP_USER && process.env.OPERIA_SMTP_PASSWORD ? {
    user: process.env.OPERIA_SMTP_USER,
    pass: process.env.OPERIA_SMTP_PASSWORD,
  } : undefined,
  connectionTimeout: 5000,
  socketTimeout: 7000,
});

export function sendOperiaMail(to: string, subject: string, text: string) {
  return smtp.sendMail({ from: process.env.OPERIA_MAIL_FROM ?? "Cuadrevo <cuentas@operia.test>", to, subject, text });
}

export function queueOperiaMail(to: string, subject: string, text: string) {
  void sendOperiaMail(to, subject, text).catch(() => console.error("No se pudo entregar un correo de Cuadrevo."));
}
