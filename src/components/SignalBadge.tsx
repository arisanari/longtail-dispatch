import type { SignalBadge as Signal } from "@/lib/types";

const TONE_CLASS: Record<Signal["tone"], string> = {
  bull: "badge-bull",
  warn: "badge-warn",
  info: "badge-info",
  risk: "badge-risk",
};

export function SignalBadge({ signal }: { signal: Signal }) {
  return <span className={`signal-badge ${TONE_CLASS[signal.tone]}`}>{signal.label}</span>;
}
