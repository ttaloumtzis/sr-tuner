import React from "react";
import { ReactNode } from "react";

interface AppShellProps {
  children: ReactNode;
  header?: ReactNode;
  sidebar?: ReactNode;
  inspector?: ReactNode;
  statusbar?: ReactNode;
  style?: React.CSSProperties;
}

export function AppShell({
  children,
  header,
  sidebar,
  inspector,
  statusbar,
  style,
}: AppShellProps) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateRows: `var(--titlebar-h) 1fr var(--statusbar-h)`,
        gridTemplateColumns: `${sidebar ? "260px" : "0"} 1fr ${inspector ? "320px" : "0"}`,
        height: "100%",
        overflow: "hidden",
        ...style,
      }}
    >
      {header && (
        <div
          style={{
            gridRow: 1,
            gridColumn: "1 / -1",
            zIndex: 10001,
          }}
        >
          {header}
        </div>
      )}
      {sidebar && (
        <aside
          style={{
            gridRow: 2,
            gridColumn: 1,
            borderRight: "1px solid var(--border)",
            background: "var(--bg1)",
            overflow: "auto",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {sidebar}
        </aside>
      )}
      <main
        id="main"
        style={{
          gridRow: 2,
          gridColumn: sidebar ? 2 : 1,
          overflow: "auto",
          background: "var(--bg0)",
          minWidth: 0,
        }}
      >
        {children}
      </main>
      {inspector && (
        <aside
          style={{
            gridRow: 2,
            gridColumn: sidebar ? 3 : 2,
            borderLeft: "1px solid var(--border)",
            background: "var(--bg1)",
            overflow: "auto",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {inspector}
        </aside>
      )}
      {statusbar && (
        <div
          style={{
            gridRow: 3,
            gridColumn: "1 / -1",
            zIndex: 10000,
          }}
        >
          {statusbar}
        </div>
      )}
    </div>
  );
}

export interface SplitViewProps {
  children: ReactNode;
  direction?: "horizontal" | "vertical";
  style?: React.CSSProperties;
}

export function SplitView({
  children,
  direction = "horizontal",
  style,
}: SplitViewProps) {
  // Simple CSS Grid-based split view
  // For production, consider using a proper split-pane library
  const childArray = React.Children.toArray(children);
  const count = childArray.length;

  const template = direction === "horizontal"
    ? `repeat(${count}, 1fr)`
    : `repeat(${count}, 1fr)`;

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: direction === "horizontal" ? template : "1fr",
        gridTemplateRows: direction === "vertical" ? template : "1fr",
        gap: "0",
        height: "100%",
        ...style,
      }}
    >
      {childArray.map((child, i) => (
        <div
          key={i}
          style={{
            minWidth: 0,
            minHeight: 0,
            overflow: "auto",
            borderRight: i < count - 1 && direction === "horizontal" ? "1px solid var(--border)" : undefined,
            borderBottom: i < count - 1 && direction === "vertical" ? "1px solid var(--border)" : undefined,
          }}
        >
          {child}
        </div>
      ))}
    </div>
  );
}