import type { Lab } from "../../../../labs/types.js";
import { lostRecording, tidyDownloads } from "./files.js";
import { openDoors, sharedFolder } from "./permissions.js";
import { brokenShop, silentRadio } from "./services.js";
import { guestList, missingPages } from "./text.js";
import { backupScript, fullDisk } from "./upkeep.js";

/** In the order of the units. */
export const labs: Lab[] = [lostRecording, tidyDownloads, guestList, missingPages, openDoors, sharedFolder, silentRadio, backupScript, fullDisk, brokenShop];
