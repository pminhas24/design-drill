import type { Lab } from "../../../../labs/types.js";
import { clinicRights, firewallRules, openStorage, signInRules } from "./access.js";
import { leakedKey, unsafeSearch } from "./code.js";
import { ransomwareMorning } from "./incident.js";
import { phishingInbox, signInLog } from "./mail.js";

/** In the order of the units. Made-up companies and addresses, and nothing here attacks a real system. */
export const labs: Lab[] = [signInRules, clinicRights, firewallRules, unsafeSearch, leakedKey, openStorage, phishingInbox, signInLog, ransomwareMorning];
