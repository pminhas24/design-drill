import type { CSSProperties } from "react";
import type { Topic } from "../content/types.js";

/** The same in light and dark mode, always under dark text. A new topic without a color fails the type check. */
export const TOPIC_COLORS: Record<Topic, string> = {
  caching: "#FFCB2E",
  "load-balancing": "#8DB9FF",
  databases: "#7FD6E8",
  replication: "#C5AAFF",
  partitioning: "#E8AEF2",
  consistency: "#B4C0FF",
  messaging: "#FF9DC4",
  "api-design": "#FFB59E",
  reliability: "#F0DE6E",
  estimation: "#FF9E5C",
  networking: "#83DCCB",
  storage: "#DCC6A2",
};

/** Hands a topic's color to the stylesheet as --topic. */
export const topicStyle = (topic: Topic) => ({ "--topic": TOPIC_COLORS[topic] }) as CSSProperties;
