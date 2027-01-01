import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { servicesFromEnv } from "./publik.js";

try {
  process.loadEnvFile();
} catch (e) {
  // No .env file: the host sets the environment.
  if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
}

const here = path.dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === "production";
const clientDir = isProd ? path.resolve(here, "../../client") : undefined;
const port = Number(process.env.PORT ?? 3000);

const { publik, progress } = servicesFromEnv(process.env);
const server = createApp(clientDir, publik, progress).listen(port, () => {
  console.log(`design-drill server on http://localhost:${port}`);
});
// The host asks before it stops the server. Finish the requests under way first.
process.once("SIGTERM", () => server.close(() => process.exit(0)));
