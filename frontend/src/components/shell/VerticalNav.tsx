import { CSSProperties, ReactNode } from "react";
import * as Icons from "../ui/icons";

interface NavItem {
  id: string;
  label: string;
  icon: string;
}

interface VerticalNavProps {
  activeItem: string;
  onItemClick: (id: string) => void;
  items: NavItem[];
  style?: CSSProperties;
  className?: string;
}

const IconMap: Record<string, (props: { size?: number; color?: string; style?: CSSProperties }) => ReactNode> = {
  IconDatabase: Icons.IconDatabase,
  IconCpu: Icons.IconCpu,
  IconActivity: Icons.IconActivity,
  IconBarChart: Icons.IconBarChart,
  IconHistory: Icons.IconHistory,
  IconPlay: Icons.IconPlay,
  IconSettings: Icons.IconSettings,
  IconFolder: Icons.IconFolder,
  IconFile: Icons.IconFile,
  IconLayers: Icons.IconLayers,
  IconRocket: Icons.IconRocket,
  IconRewind: Icons.IconRewind,
  IconCheck: Icons.IconCheck,
  IconChevron: Icons.IconChevron,
  IconInfo: Icons.IconInfo,
  IconAlert: Icons.IconAlert,
  IconSliders: Icons.IconSliders,
};

export function VerticalNav({
  activeItem,
  onItemClick,
  items,
  style,
  className = "",
}: VerticalNavProps) {
  return (
    <nav
      className={`vertical-nav ${className}`}
      style={{
        display: "flex",
        flexDirection: "column",
        padding: "var(--space-3) var(--space-2)",
        gap: "var(--space-1)",
        height: "100%",
        overflow: "auto",
        ...style,
      }}
      role="navigation"
      aria-label="Main navigation"
    >
      {items.map((item) => {
        const Icon = IconMap[item.icon] || Icons.IconChevron;
        const isActive = activeItem === item.id;

        return (
          <button
            key={item.id}
            role="menuitem"
            aria-current={isActive ? "page" : undefined}
            onClick={() => onItemClick(item.id)}
            className={`nav-item ${isActive ? "nav-item-active" : ""}`}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--space-2)",
              padding: "var(--space-2) var(--space-3)",
              borderRadius: "var(--radius-md)",
              background: isActive ? "var(--primary-dim)" : "transparent",
              border: "none",
              color: isActive ? "var(--primary)" : "var(--muted)",
              fontSize: "12px",
              fontWeight: isActive ? 600 : 400,
              fontFamily: "var(--font-sans)",
              cursor: "pointer",
              transition: "all var(--motion-fast) var(--ease-out)",
              width: "100%",
              textAlign: "left",
              whiteSpace: "nowrap",
            }}
            onMouseEnter={(e) => {
              if (!isActive) {
                e.currentTarget.style.background = "var(--bg2)";
                e.currentTarget.style.color = "var(--text)";
              }
            }}
            onMouseLeave={(e) => {
              if (!isActive) {
                e.currentTarget.style.background = "transparent";
                e.currentTarget.style.color = "var(--muted)";
              }
            }}
          >
            <Icon size={18} color="currentColor" style={{ flexShrink: 0 }} />
            <span style={{ flex: 1 }}>{item.label}</span>
            {isActive && <span className="status-dot status-dot-running" style={{ width: 6, height: 6 }} />}
          </button>
        );
      })}
    </nav>
  );
}