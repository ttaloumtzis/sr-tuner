import { useCallback } from "react";

interface DataTableColumn<T> {
  key: string;
  label: string;
  width?: string | number;
  render?: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  selectedKey?: string | null;
  onRowSelect?: (key: string) => void;
  rowKey: (row: T) => string;
  stripe?: boolean;
}

export function DataTable<T>({
  columns,
  data,
  selectedKey = null,
  onRowSelect,
  rowKey,
  stripe = true,
}: DataTableProps<T>) {
  const handleRowClick = useCallback(
    (row: T) => {
      const key = rowKey(row);
      onRowSelect?.(key);
    },
    [onRowSelect, rowKey]
  );

  const headerHeight = 32;
  const rowHeight = 32;

  return (
    <div style={{ overflow: "auto", outline: "none" }}>
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          fontSize: 11,
          fontFamily: "var(--font-sans)",
          textAlign: "left",
        }}
      >
        <thead>
          <tr
            style={{
              background: "var(--bg1)",
              borderBottom: "1px solid var(--border)",
            }}
          >
            {columns.map((col) => (
              <th
                key={col.key}
                style={{
                  padding: "0 var(--space-2)",
                  height: headerHeight,
                  color: "var(--muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  fontWeight: 600,
                  borderBottom: "1px solid var(--border)",
                  width: col.width,
                }}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => {
            const key = rowKey(row);
            const active = selectedKey === key;
            const striped = stripe && i % 2 === 1;

            return (
              <tr
                key={key}
                style={{
                  height: rowHeight,
                  borderBottom: "1px solid var(--border)",
                  background: active
                    ? "var(--primary-dim)"
                    : striped
                      ? "var(--bg0)"
                      : "var(--bg1)",
                  cursor: "pointer",
                  transition: "background var(--motion-fast) var(--ease-out)",
                }}
                onMouseEnter={(e) => {
                  if (!active) {
                    e.currentTarget.style.background = "var(--bg2)";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!active) {
                    e.currentTarget.style.background = striped ? "var(--bg0)" : "var(--bg1)";
                  }
                }}
                onClick={() => handleRowClick(row)}
              >
                {columns.map((col) => {
                  const rowObj = row as unknown as Record<string, unknown>;
                  const cell = col.render ? col.render(row) : (rowObj[col.key] ?? "");
                  return (
                    <td
                      key={col.key}
                      style={{
                        padding: "0 var(--space-2)",
                        height: rowHeight,
                        color: active ? "var(--bg0)" : "var(--text)",
                        borderLeft: active ? "3px solid var(--primary)" : "none",
                        paddingLeft: active ? "calc(var(--space-2) - 3px)" : "var(--space-2)",
                        verticalAlign: "middle",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        width: col.width,
                      }}
                    >
                      {String(cell)}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
