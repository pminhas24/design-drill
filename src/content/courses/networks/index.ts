import type { Course } from "../types.js";
import { start } from "./01-start.js";
import { home } from "./02-home.js";
import { addresses } from "./03-addresses.js";
import { local } from "./04-local.js";
import { routing } from "./05-routing.js";
import { transport } from "./06-transport.js";
import { services } from "./07-services.js";
import { web } from "./08-web.js";
import { secure } from "./09-secure.js";
import { operate } from "./10-operate.js";
import { capstone, finalTest } from "./11-finals.js";
import { labs } from "./labs/index.js";

/** Original writing, like everything in Design Drill. Facts were checked against the sources linked in each lesson. */
export const networking: Course = {
  id: "networks",
  title: "Networking",
  units: [start, home, addresses, local, routing, transport, services, web, secure, operate],
  finals: [finalTest, capstone],
  labs,
};
