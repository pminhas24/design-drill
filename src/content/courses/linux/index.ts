import type { Course } from "../types.js";
import { start } from "./01-start.js";
import { files } from "./02-files.js";
import { text } from "./03-text.js";
import { pipes } from "./04-pipes.js";
import { permissions } from "./05-permissions.js";
import { services } from "./06-services.js";
import { network } from "./07-network.js";
import { scripts } from "./08-scripts.js";
import { disks } from "./09-disks.js";
import { rescue } from "./10-rescue.js";
import { labs } from "./labs/index.js";
import { capstone, finalTest } from "./11-finals.js";

export const linux: Course = {
  id: "linux",
  title: "Linux and the Command Line",
  units: [start, files, text, pipes, permissions, services, network, scripts, disks, rescue],
  finals: [finalTest, capstone],
  labs,
};
