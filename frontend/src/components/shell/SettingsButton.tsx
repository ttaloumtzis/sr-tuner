import { useState } from "react";
import { useThemeStore } from "../../store/themeStore";
import { IconSettings } from "../ui";

interface SettingsButtonProps {
  size?: "sm" | "lg";
  onClick?: () => void;
}

export function SettingsButton({ size = "sm", onClick }: SettingsButtonProps) {
  const [hovered, setHovered] = useState(false);
  const setSettingsOpen = useThemeStore((s) => s.setSettingsOpen);

  const styles = {
    background: "none",
    border: "none",
    color: hovered ? "var(--text)" : "var(--muted)",
    cursor: "pointer",
    padding: size === "lg" ? "4px 8px" : "0 4px",
    borderRadius: 4,
    transition: "background 0.15s, color 0.15s",
    fontSize: size === "lg" ? 18 : 14,
    lineHeight: 1,
  };

  return (
    <button
      onClick={onClick ?? (() => setSettingsOpen(true))}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={styles}
      title="Settings"
      aria-label="Open settings"
    >
      <IconSettings size={size === "lg" ? 18 : 14} />
    </button>
  );
}