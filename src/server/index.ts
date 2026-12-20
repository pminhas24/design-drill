import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === "production";
const clientDir = isProd ? path.resolve(here, "../../client") : undefined;
const port = Number(process.env.PORT ?? 3000);

createApp(clientDir).listen(port, () => {
  console.log(`design-drill server on http://localhost:${port}`);
});
