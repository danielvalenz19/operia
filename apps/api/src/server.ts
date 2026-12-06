import { app } from "./app";

const port = Number(process.env.API_PORT ?? 4000);
app.listen(port, "127.0.0.1", (error) => {
  if (error) throw error;
  console.log(`API de Operia en http://127.0.0.1:${port}`);
});
