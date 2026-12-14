import { formatPct } from "./format";

export type MoveDirection = "up" | "down" | "flat";

/** Direction helpers — never produce "up -" or "down +". */
export function moveDirection(change: number): MoveDirection {
  if (!Number.isFinite(change) || Math.abs(change) < 0.5) return "flat";
  return change > 0 ? "up" : "down";
}

export function formatSignedMove(change: number): string {
  const dir = moveDirection(change);
  if (dir === "flat") return `flat at ${Math.abs(change).toFixed(1)}%`;
  if (dir === "up") return `up ${formatPct(change)}`;
  return `down ${Math.abs(change).toFixed(1)}%`;
}
