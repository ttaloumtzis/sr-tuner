import { useCallback } from "react";

interface SegmentedControlProps {
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  size?: "sm" | "md";
}

export function SegmentedControl({
  options,
  value,
  onChange,
  size = "md",
}: SegmentedControlProps) {
  const handleClick = useCallback(
    (v: string) => () => {
      onChange(v);
    },
    [onChange]
  );

  return (
    <div
      role="tablist"
      aria-label="Segmented control"
      style={{
        display: "flex",
        gap: "var(--space-1)",
        background: "var(--bg3)",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius-md)",
        padding: "2px",
        fontSize: size === "sm" ? 11 : 12,
        fontFamily: "var(--font-sans)",
      }}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            role="tab"
            aria-selected={active}
            onClick={handleClick(option.value)}
            style={{
              flex: 1,
              padding: size === "sm" ? "4px 8px" : "6px 14px",
              background: active ? "var(--primary)" : "transparent",
              border: active ? "1px solid var(--primary)" : "1px solid transparent",
              borderRadius: "var(--radius-full)",
              color: active ? "var(--bg0)" : "var(--text)",
              fontWeight: 500,
              cursor: "pointer",
              whiteSpace: "nowrap",
              transition: "all var(--motion-fast) var(--ease-out)",
            }}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
