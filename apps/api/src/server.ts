import { app } from "./app";

const port = Number(process.env.API_PORT ?? 4000);
const host = process.env.API_HOST ?? "127.0.0.1";
app.listen(port, host, (error) => {
  if (error) throw error;
  console.log(`API de Operia en http://${host}:${port}`);
});
