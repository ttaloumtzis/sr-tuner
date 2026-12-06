import { useState } from "react";
import { Btn } from "../../components/ui/Btn";
import { InlineAlert } from "../../components/ui/InlineAlert";
import { IconRocket, IconPlay, IconAlertTriangle } from "../../components/ui/icons";

interface ValidationResult {
  errors: string[];
  warnings: string[];
}

interface StartTrainingButtonProps {
  disabled: boolean;
  loading: boolean;
  warnings: string[];
  onClick: () => void;
  onValidate: () => ValidationResult;
}

export function StartTrainingButton({
  disabled,
  loading,
  warnings,
  onClick,
  onValidate,
}: StartTrainingButtonProps) {
  const [showConfirm, setShowConfirm] = useState(false);
  const [validation, setValidation] = useState<ValidationResult | null>(null);

  const handleClick = () => {
    const result = onValidate();
    setValidation(result);
    if (result.errors.length > 0) {
      // Show errors inline - they'll appear via InlineAlert below
      return;
    }
    if (result.warnings.length > 0) {
      setShowConfirm(true);
      return;
    }
    onClick();
  };

  const handleConfirm = () => {
    setShowConfirm(false);
    onClick();
  };

  const handleCancel = () => {
    setShowConfirm(false);
  };

  if (loading) {
    return (
      <Btn variant="solid" color="var(--green)" full centered onClick={handleClick} disabled>
        <IconPlay size={13} color="#0d0f11" style={{ animation: "pulse 1.5s ease-in-out infinite" }} />
        Training…
      </Btn>
    );
  }

  if (disabled) {
    return (
      <Btn variant="ghost" full centered onClick={handleClick} disabled>
        Complete setup first
      </Btn>
    );
  }

  const hasWarnings = warnings.length > 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
      {validation?.errors.length && (
        <InlineAlert tone="red">
          <strong>Cannot start:</strong>
          <ul style={{ margin: "var(--space-2) 0 0 var(--space-4)", padding: 0, fontSize: 12 }}>
            {validation.errors.map((e, i) => <li key={i}>{e}</li>)}
          </ul>
        </InlineAlert>
      )}

      {showConfirm && validation && (
        <div style={{
          background: "var(--bg2)", border: "1px solid var(--amber)", borderRadius: "var(--radius-md)",
          padding: "var(--space-3)", fontSize: 12
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, color: "var(--amber)", marginBottom: "var(--space-2)" }}>
            <IconAlertTriangle size={12} />
            <span style={{ fontWeight: 600 }}>Confirm — {validation.warnings.length} warning(s)</span>
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, color: "var(--muted)", lineHeight: 1.8, fontSize: 11 }}>
            {validation.warnings.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
          <div style={{ display: "flex", gap: "var(--space-2)", marginTop: "var(--space-3)" }}>
            <Btn variant="solid" color="var(--amber)" size="sm" onClick={handleConfirm}>
              Start Anyway
            </Btn>
            <Btn variant="ghost" size="sm" onClick={handleCancel}>
              Cancel
            </Btn>
          </div>
        </div>
      )}

      <Btn
        variant={hasWarnings ? "solid" : "solid"}
        color={hasWarnings ? "var(--amber)" : "var(--green)"}
        full
        centered
        onClick={handleClick}
        disabled={disabled}
        style={{ gap: 7 }}
      >
        {hasWarnings ? (
          <>
            <IconAlertTriangle size={13} color="#0d0f11" />
            Start ({warnings.length} warning{warnings.length === 1 ? "" : "s"})
          </>
        ) : (
          <>
            <IconRocket size={13} color="#0d0f11" />
            Start Training
          </>
        )}
      </Btn>
    </div>
  );
}