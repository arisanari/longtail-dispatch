import { riskLevelClass, type RiskVerdict } from "@/lib/risk";

export function RiskBadge({
  risk,
  compact = false,
}: {
  risk: RiskVerdict;
  compact?: boolean;
}) {
  const why = !compact && risk.reasons[0] ? risk.reasons[0].label : null;
  const tooltip = [risk.cite, risk.disclaimer].filter(Boolean).join(" · ");

  return (
    <span
      className={`risk-badge ${riskLevelClass(risk.level)} ${compact ? "compact" : ""}`}
      title={tooltip}
      aria-label={`${risk.label}${why ? `: ${why}` : ""}`}
    >
      <span className="risk-badge-dot" aria-hidden />
      <span className="risk-badge-label">{risk.label}</span>
      {why ? <span className="risk-badge-why">{why}</span> : null}
    </span>
  );
}
