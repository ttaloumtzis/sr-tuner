import { useState } from "react";
import { useThemeStore, type Theme, type ThemeColors } from "../../store/themeStore";
import { Btn, TextInput, Field } from "../ui";

const COLOR_LABELS: Record<keyof ThemeColors, string> = {
  bg0: "Background 0 (deepest)",
  bg1: "Background 1 (panels)",
  bg2: "Background 2 (elevated)",
  bg3: "Background 3 (inputs)",
  border: "Border",
  border2: "Border 2 (focus)",
  green: "Green (primary)",
  "green-dim": "Green dim",
  blue: "Blue",
  "blue-dim": "Blue dim",
  amber: "Amber",
  "amber-dim": "Amber dim",
  red: "Red (error)",
  purple: "Purple",
  cyan: "Cyan",
  pink: "Pink",
  teal: "Teal",
  orange: "Orange",
  text: "Text primary",
  muted: "Text muted",
  dim: "Text dim",
};

const COLOR_GROUPS = [
  { label: "Surfaces", keys: ["bg0", "bg1", "bg2", "bg3"] as const },
  { label: "Borders", keys: ["border", "border2"] as const },
  { label: "Primary", keys: ["green", "green-dim"] as const },
  { label: "Secondary", keys: ["blue", "blue-dim"] as const },
  { label: "Warning", keys: ["amber", "amber-dim"] as const },
  { label: "Error", keys: ["red"] as const },
  { label: "Accents", keys: ["purple", "cyan", "pink", "teal", "orange"] as const },
  { label: "Text", keys: ["text", "muted", "dim"] as const },
];

interface Props {
  open: boolean;
  onClose: () => void;
}

function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [error, setError] = useState(false);

  const validateHex = (v: string) => /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(v);

  const normalizeHex = (v: string) => {
    const hex = v.replace(/^#/, "");
    if (hex.length === 3) return "#" + hex.split("").map(c => c + c).join("");
    if (hex.length === 4) return "#" + hex.split("").map(c => c + c).join("");
    if (hex.length === 6 || hex.length === 8) return "#" + hex;
    return v;
  };

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 140 }}>
      <label style={{ fontSize: 10, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.06em", fontFamily: "var(--font-sans)", minWidth: 100 }}>
        {label}
      </label>
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={`${label} color picker`}
        style={{
          width: 32,
          height: 24,
          border: "1px solid var(--border)",
          borderRadius: 3,
          cursor: "pointer",
          background: "none",
          padding: 0,
        }}
      />
      <input
        type="text"
        value={value}
        onChange={(e) => {
          const v = e.target.value.trim();
          const isValid = validateHex(v);
          setError(!isValid && v !== "");
        }}
        aria-label={`${label} hex value`}
        aria-invalid={error}
        style={{
          flex: 1,
          background: "var(--bg3)",
          border: `1px solid ${error ? "var(--red)" : "var(--border)"}`,
          borderRadius: 3,
          padding: "3px 8px",
          fontSize: 11,
          color: "var(--text)",
          fontFamily: "var(--font-mono)",
          outline: "none",
        }}
        onBlur={(e) => {
          const v = e.target.value.trim();
          if (validateHex(v)) {
            onChange(normalizeHex(v));
            setError(false);
          } else {
            e.target.value = value;
            setError(false);
          }
        }}
      />
      {error && <span style={{ fontSize: 9, color: "var(--red)", fontFamily: "var(--font-mono)" }}>Invalid hex</span>}
    </div>
  );
}

function ThemeSelector({ theme, onSelect, onDelete }: { theme: Theme; onSelect: () => void; onDelete?: () => void }) {
  const isActive = useThemeStore((s) => s.activeThemeId === theme.id);
  const [hovered, setHovered] = useState(false);

  const bg = isActive
    ? "var(--green-dim)"
    : hovered
    ? "var(--bg2)"
    : "transparent";
  const border = isActive ? "1px solid var(--green)" : "1px solid transparent";

  return (
    <button
      onClick={onSelect}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "10px 12px",
        background: bg,
        border,
        borderRadius: 4,
        width: "100%",
        cursor: "pointer",
        transition: "background 0.15s, border-color 0.15s",
      }}
    >
      <div style={{ flex: 1, textAlign: "left" }}>
        <div style={{ fontSize: 12, fontWeight: 500, color: "var(--text)", fontFamily: "var(--font-sans)" }}>
          {theme.name} {theme.isBuiltin && <span style={{ fontSize: 9, color: "var(--dim)", marginLeft: 6, fontWeight: 400 }}>Built-in</span>}
        </div>
        <div style={{ fontSize: 10, color: "var(--muted)", fontFamily: "var(--font-mono)" }}>
          {theme.mode === "custom" ? "Custom" : theme.mode.charAt(0).toUpperCase() + theme.mode.slice(1)}
        </div>
      </div>
      {onDelete && (
        <button
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
          style={{
            background: "none",
            border: "none",
            color: "var(--muted)",
            fontSize: 14,
            cursor: "pointer",
            padding: "2px 6px",
            opacity: 0.6,
          }}
          title="Delete theme"
        >
          ✕
        </button>
      )}
    </button>
  );
}

import { builtinThemes } from "../../store/themeConstants";

function ThemeCreator({ onCancel, onSave }: { onCancel: () => void; onSave: (name: string, colors: ThemeColors) => void }) {
  const draft = useThemeStore((s) => s.customThemeDraft);
  const activeTheme = useThemeStore((s) => s.getActiveTheme());
  const baseColors = draft ?? activeTheme?.colors ?? builtinThemes[0].colors;
  const [name, setName] = useState("");
  const [colors, setColors] = useState<ThemeColors>(baseColors);

  const handleColorChange = (key: keyof ThemeColors, value: string) => {
    setColors((prev: ThemeColors) => ({ ...prev, [key]: value }));
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, maxHeight: 480, overflow: "auto" }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", fontFamily: "var(--font-mono)" }}>
        Create Custom Theme
      </div>

      <Field label="Theme Name">
        <TextInput
          value={name}
          onChange={setName}
          placeholder="My Theme"
          style={{ width: "100%" }}
        />
      </Field>

      <div style={{ borderTop: "1px solid var(--border)", marginTop: 4 }} />

      {COLOR_GROUPS.map((group) => (
        <div key={group.label} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ fontSize: 10, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", fontFamily: "var(--font-sans)", paddingLeft: 2 }}>
            {group.label}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {group.keys.map((key) => (
              <ColorInput
                key={key}
                label={COLOR_LABELS[key]}
                value={colors[key]}
                onChange={(v) => handleColorChange(key, v)}
              />
            ))}
          </div>
        </div>
      ))}

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
        <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
        <Btn onClick={() => { if (name.trim()) onSave(name.trim(), colors); }}>Save Theme</Btn>
      </div>
    </div>
  );
}

export function SettingsModal({ open, onClose }: Props) {
  if (!open) return null;

  const { themes, activeThemeId, setActiveTheme, addCustomTheme, deleteCustomTheme, setCustomThemeDraft, resetCustomThemeDraft } = useThemeStore();
  const [showCreator, setShowCreator] = useState(false);

  const activeTheme = themes.find((t) => t.id === activeThemeId);

  const handleCreateTheme = () => {
    setCustomThemeDraft(activeTheme?.colors ?? null);
    setShowCreator(true);
  };

  const handleSaveTheme = (name: string, colors: ThemeColors) => {
    addCustomTheme(name, colors);
    setShowCreator(false);
    resetCustomThemeDraft();
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.6)",
        zIndex: 5000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "var(--bg1)",
          border: "1px solid var(--border)",
          borderRadius: 6,
          padding: "20px 24px",
          width: "min(420px, calc(100vw - 48px))",
          maxHeight: "85vh",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span
            style={{
              fontSize: 13,
              fontWeight: 600,
              color: "var(--text)",
              fontFamily: "var(--font-mono)",
            }}
          >
            Settings
          </span>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              color: "var(--muted)",
              fontSize: 16,
              cursor: "pointer",
              padding: "0 2px",
              lineHeight: 1,
            }}
            title="Close"
          >
            ✕
          </button>
        </div>

        {showCreator ? (
          <ThemeCreator onCancel={() => { setShowCreator(false); resetCustomThemeDraft(); }} onSave={handleSaveTheme} />
        ) : (
          <>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", fontFamily: "var(--font-mono)" }}>
              Theme
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {themes.map((theme) => (
                <ThemeSelector
                  key={theme.id}
                  theme={theme}
                  onSelect={() => setActiveTheme(theme.id)}
                  onDelete={!theme.isBuiltin ? () => deleteCustomTheme(theme.id) : undefined}
                />
              ))}
            </div>

            <div style={{ borderTop: "1px solid var(--border)", marginTop: 4 }} />

            <Btn variant="ghost" onClick={handleCreateTheme} style={{ width: "100%", justifyContent: "center" }}>
              + Create New Theme
            </Btn>
          </>
        )}
      </div>
    </div>
  );
}