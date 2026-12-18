import { startArmWorker } from "./operations/arm-runtime";
import { app } from "./app";
import { startAnalyticsScheduleWorker } from "./operations/analytics-schedules";
import { startReceiptMailWorker } from "./receipt-mail";

const port = Number(process.env.API_PORT ?? 4000);
const host = process.env.API_HOST ?? "127.0.0.1";
const server = app.listen(port, host, (error) => {
  if (error) throw error;
  startReceiptMailWorker();
  startArmWorker();
  startAnalyticsScheduleWorker();
  console.log(`API de Cuadrevo en http://${host}:${port}`);
});

// The local Next.js rewrite can race with a socket closed during a dev refresh.
if (process.env.NODE_ENV !== "production") server.maxRequestsPerSocket = 1;
