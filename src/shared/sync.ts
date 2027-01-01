import type { Progress } from "./daily.js";

/**
 * What a browser sends. `account` and `epoch` are what the server told it last time, and null before the first time: progress
 * made before then belongs to whoever signs in.
 */
export type SyncRequest = { account: string | null; epoch: number | null; progress: Progress };

export type SyncAnswer = {
  /**
   * "merged": `progress` holds what both had.
   * "deleted": the person deleted their progress on another device. This browser's copy must go too.
   * "other_account": this browser's progress belongs to someone else. Nothing of it was saved.
   */
  state: "merged" | "deleted" | "other_account";
  /** Says whose progress this is, and nothing more. */
  account: string;
  /** Goes up each time the progress is deleted. */
  epoch: number;
  progress: Progress;
};
