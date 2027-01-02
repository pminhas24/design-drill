import type { Lab } from "../../../../labs/types.js";
import { cloudNetwork, siteWontLoad } from "./deep.js";
import { homeWifi, planSubnets, switchVlans } from "./office.js";
import { routingTable } from "./routes.js";
import { brokenPadlock, dhcpMixup, dnsMove, packetCapture } from "./traffic.js";

/** In the order of the units. Everything is worked out in the browser, with made-up companies and addresses kept for examples. */
export const labs: Lab[] = [homeWifi, planSubnets, switchVlans, routingTable, packetCapture, dnsMove, dhcpMixup, brokenPadlock, cloudNetwork, siteWontLoad];
