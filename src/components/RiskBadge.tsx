import { riskLevelClass, type RiskVerdict } from "@/lib/risk";

export function RiskBadge({
  risk,
  compact = false,
}: {
  risk: RiskVerdict;
  compact?: boolean;
}) {
  return (
    <span
      className={`risk-badge ${riskLevelClass(risk.level)} ${compact ? "compact" : ""}`}
      title={`${risk.cite} · ${risk.disclaimer}`}
    >
      <span className="risk-badge-dot" aria-hidden />
      {risk.label}
      {!compact && risk.reasons[0] ? (
        <span className="risk-badge-why">{risk.reasons[0].label}</span>
      ) : null}
    </span>
  );
}
