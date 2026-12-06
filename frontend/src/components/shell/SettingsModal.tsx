import { useState, useEffect, useRef, useMemo } from "react";
import { useThemeStore, type Theme, type ThemeColors } from "../../store/themeStore";
import { Btn, TextInput, Field } from "../ui";
import { ConfirmScrim } from "../ui/ConfirmScrim";

const VALID_HEX_REGEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const validateHex = (v: string) => VALID_HEX_REGEX.test(v);

// Single source of truth for color metadata
const COLOR_META = [
  { key: "bg0", label: "Background 0 (deepest)", group: "Surfaces" },
  { key: "bg1", label: "Background 1 (panels)", group: "Surfaces" },
  { key: "bg2", label: "Background 2 (elevated)", group: "Surfaces" },
  { key: "bg3", label: "Background 3 (inputs)", group: "Surfaces" },
  { key: "border", label: "Border", group: "Borders" },
  { key: "border2", label: "Border 2 (focus)", group: "Borders" },
  { key: "green", label: "Green (primary)", group: "Primary" },
  { key: "green-dim", label: "Green dim", group: "Primary" },
  { key: "blue", label: "Blue", group: "Secondary" },
  { key: "blue-dim", label: "Blue dim", group: "Secondary" },
  { key: "amber", label: "Amber", group: "Warning" },
  { key: "amber-dim", label: "Amber dim", group: "Warning" },
  { key: "red", label: "Red (error)", group: "Error" },
  { key: "purple", label: "Purple", group: "Accents" },
  { key: "cyan", label: "Cyan", group: "Accents" },
  { key: "pink", label: "Pink", group: "Accents" },
  { key: "teal", label: "Teal", group: "Accents" },
  { key: "orange", label: "Orange", group: "Accents" },
  { key: "text", label: "Text primary", group: "Text" },
  { key: "muted", label: "Text muted", group: "Text" },
  { key: "dim", label: "Text dim", group: "Text" },
] as const;

// Derived: label lookup
const COLOR_LABELS = Object.fromEntries(
  COLOR_META.map((m) => [m.key, m.label])
) as Record<keyof ThemeColors, string>;

// Basic (always visible) - 10 core colors
const BASIC_COLOR_KEYS: Array<keyof ThemeColors> = [
  "bg0", "bg1", "bg2", "bg3",
  "text", "muted", "dim",
  "green", "red", "border",
];

// Advanced sections (collapsible)
const ADVANCED_SECTIONS = [
  {
    id: "borders-states",
    label: "Borders & States",
    keys: ["border2", "green-dim", "blue", "blue-dim"] as Array<keyof ThemeColors>,
  },
  {
    id: "warnings-accents",
    label: "Warnings & Accents",
    keys: ["amber", "amber-dim", "purple", "cyan", "pink", "teal", "orange"] as Array<keyof ThemeColors>,
  },
] as const;

import { builtinThemes } from "../../store/themeConstants";

// Simple luminance calculation for contrast checking
function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace(/^#/, "");
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  if (clean.length === 6) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }
  return null;
}

function luminance(r: number, g: number, b: number): number {
  const rsrgb = r / 255;
  const gsrgb = g / 255;
  const bsrgb = b / 255;
  const rlin = rsrgb <= 0.03928 ? rsrgb / 12.92 : Math.pow((rsrgb + 0.055) / 1.055, 2.4);
  const glin = gsrgb <= 0.03928 ? gsrgb / 12.92 : Math.pow((gsrgb + 0.055) / 1.055, 2.4);
  const blin = bsrgb <= 0.03928 ? bsrgb / 12.92 : Math.pow((bsrgb + 0.055) / 1.055, 2.4);
  return 0.2126 * rlin + 0.7152 * glin + 0.0722 * blin;
}

function contrastRatio(hex1: string, hex2: string): number {
  const rgb1 = hexToRgb(hex1);
  const rgb2 = hexToRgb(hex2);
  if (!rgb1 || !rgb2) return 0;
  const l1 = luminance(rgb1.r, rgb1.g, rgb1.b);
  const l2 = luminance(rgb2.r, rgb2.g, rgb2.b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

// Generate harmonious colors from a primary color
function generateFromPrimary(primary: string, isDark: boolean): ThemeColors {
  const rgb = hexToRgb(primary);
  if (!rgb) return builtinThemes[0].colors;

  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const baseBg = isDark ? "#0d0f11" : "#f8f9fa";
  const baseText = isDark ? "#dde3ea" : "#1a1a2e";

  return {
    bg0: baseBg,
    bg1: isDark ? "#141719" : "#ffffff",
    bg2: isDark ? "#1c1f23" : "#e9ecef",
    bg3: isDark ? "#23272c" : "#dee2e6",
    border: isDark ? "#2c3038" : "#ced4da",
    border2: isDark ? "#363b44" : "#adb5bd",
    green: primary,
    "green-dim": hslToHex(hsl.h, Math.min(hsl.s * 0.8, 1), isDark ? 0.15 : 0.85),
    blue: hslToHex(hsl.h + 0.55, hsl.s, hsl.l),
    "blue-dim": hslToHex(hsl.h + 0.55, Math.min(hsl.s * 0.8, 1), isDark ? 0.15 : 0.85),
    amber: hslToHex(hsl.h - 0.25, hsl.s, hsl.l),
    "amber-dim": hslToHex(hsl.h - 0.25, Math.min(hsl.s * 0.8, 1), isDark ? 0.15 : 0.85),
    red: hslToHex(hsl.h - 0.33, hsl.s, Math.max(hsl.l, 0.5)),
    purple: hslToHex(hsl.h + 0.75, hsl.s * 0.8, hsl.l),
    cyan: hslToHex(hsl.h + 0.35, hsl.s * 0.8, hsl.l),
    pink: hslToHex(hsl.h + 0.9, hsl.s * 0.8, hsl.l),
    teal: hslToHex(hsl.h + 0.45, hsl.s * 0.8, hsl.l),
    orange: hslToHex(hsl.h - 0.15, hsl.s * 0.8, hsl.l),
    text: baseText,
    muted: isDark ? "#6b7583" : "#5c6370",
    dim: isDark ? "#3d444f" : "#8a9199",
  };
}

function rgbToHsl(r: number, g: number, b: number) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return { h, s, l };
}

function hslToHex(h: number, s: number, l: number): string {
  h = ((h % 1) + 1) % 1;
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1/6) return p + (q - p) * 6 * t;
    if (t < 1/2) return q;
    if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const r = Math.round(hue2rgb(p, q, h + 1/3) * 255);
  const g = Math.round(hue2rgb(p, q, h) * 255);
  const b = Math.round(hue2rgb(p, q, h - 1/3) * 255);
  return "#" + [r, g, b].map(x => x.toString(16).padStart(2, "0")).join("");
}

// Check contrast against background and text
function getContrastWarnings(_colorKey: keyof ThemeColors, value: string, allColors: ThemeColors): string[] {
  const warnings: string[] = [];
  const bg = allColors.bg1;
  const text = allColors.text;
  const ratioBg = contrastRatio(value, bg);
  const ratioText = contrastRatio(value, text);
  if (ratioBg < 3) warnings.push(`Low contrast vs background (${ratioBg.toFixed(1)}:1)`);
  if (ratioText < 4.5) warnings.push(`Low contrast vs text (${ratioText.toFixed(1)}:1)`);
  return warnings;
}

// ─── Components ───

interface ColorInputProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  warnings?: string[];
}

function ColorInput({ label, value, onChange, warnings = [] }: ColorInputProps) {
  const [error, setError] = useState(false);
  const inputId = useRef(`color-input-${Math.random().toString(36).slice(2)}`).current;

  const normalizeHex = (v: string) => {
    const hex = v.replace(/^#/, "");
    if (hex.length === 3) return "#" + hex.split("").map(c => c + c).join("");
    if (hex.length === 4) return "#" + hex.split("").map(c => c + c).join("");
    if (hex.length === 6 || hex.length === 8) return "#" + hex.slice(0, 6);
    return v;
  };

  const hasWarning = warnings.length > 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 2, flex: "1 1 160px", minWidth: 0 }}>
      <label htmlFor={inputId} style={{ fontSize: 10, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.06em", fontFamily: "var(--font-sans)", whiteSpace: "nowrap", flexShrink: 0 }}>
        {label}
      </label>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-hidden="true"
          style={{
            width: 28,
            height: 22,
            border: "1px solid var(--border)",
            borderRadius: 3,
            cursor: "pointer",
            background: "none",
            padding: 0,
          }}
        />
        <input
          id={inputId}
          type="text"
          value={value}
          onChange={(e) => {
            const v = e.target.value.trim();
            const isValid = validateHex(v);
            setError(!isValid && v !== "");
          }}
          aria-invalid={error}
          aria-describedby={error || hasWarning ? `${inputId}-desc` : undefined}
          style={{
            flex: 1,
            background: "var(--bg3)",
            border: `1px solid ${error ? "var(--red)" : hasWarning ? "var(--amber)" : "var(--border)"}`,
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
      </div>
      {(error || hasWarning) && (
        <span id={`${inputId}-desc`} style={{ fontSize: 9, color: error ? "var(--red)" : "var(--amber)", fontFamily: "var(--font-mono)" }}>
          {error ? "Invalid hex — use #RRGGBB or #RGB (e.g. #4dba7f)" : warnings.join("; ")}
        </span>
      )}
    </div>
  );
}

function CollapsibleSection({ title, children, defaultOpen = false }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{ border: "1px solid var(--border)", borderRadius: 4, overflow: "hidden" }}>
      <button
        onClick={() => setOpen(!open)}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "8px 12px",
          background: "var(--bg2)",
          border: "none",
          color: "var(--text)",
          fontSize: 11,
          fontWeight: 500,
          fontFamily: "var(--font-sans)",
          cursor: "pointer",
          textAlign: "left",
        }}
        aria-expanded={open}
      >
        <span>{title}</span>
        <span style={{ transition: "transform 0.15s", transform: open ? "rotate(180deg)" : "rotate(0deg)" }}>▼</span>
      </button>
      {open && <div style={{ padding: "12px", borderTop: "1px solid var(--border)" }}>{children}</div>}
    </div>
  );
}

function ThemeSelector({ theme, onSelect, onDelete, onDuplicate }: { theme: Theme; onSelect: () => void; onDelete?: () => void; onDuplicate?: () => void }) {
  const isActive = useThemeStore((s) => s.activeThemeId === theme.id);
  const [hovered, setHovered] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const bg = isActive
    ? "var(--green-dim)"
    : hovered
    ? "var(--bg2)"
    : "transparent";
  const border = isActive ? "1px solid var(--green)" : "1px solid transparent";

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onDelete) setShowDeleteConfirm(true);
  };

  const handleDuplicateClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onDuplicate) onDuplicate();
  };

  return (
    <>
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
        {!theme.isBuiltin && onDelete && (
          <button
            onClick={handleDeleteClick}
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
        {theme.isBuiltin && onDuplicate && (
          <button
            onClick={handleDuplicateClick}
            style={{
              background: "none",
              border: "none",
              color: "var(--muted)",
              fontSize: 12,
              cursor: "pointer",
              padding: "2px 6px",
              opacity: 0.6,
            }}
            title="Duplicate & edit"
          >
            ⎘
          </button>
        )}
      </button>
      {showDeleteConfirm && onDelete && (
        <ConfirmScrim
          title="Delete theme"
          message={`Delete "${theme.name}"? This cannot be undone.`}
          confirmLabel="Delete"
          onConfirm={() => { onDelete(); setShowDeleteConfirm(false); }}
          onCancel={() => setShowDeleteConfirm(false)}
          danger
          escToClose
        />
      )}
    </>
  );
}

// ─── ThemeCreator ───

function ThemeCreator({ onCancel, onSave }: { onCancel: () => void; onSave: (name: string, colors: ThemeColors) => void }) {
  const draft = useThemeStore((s) => s.customThemeDraft);
  const activeTheme = useThemeStore((s) => s.getActiveTheme());
  const baseColors = draft ?? activeTheme?.colors ?? builtinThemes[0].colors;
  const isDarkBase = activeTheme?.mode === "dark" || (draft && baseColors.bg0 === "#0d0f11");

  const [name, setName] = useState("");
  const [colors, setColors] = useState<ThemeColors>(baseColors);
  const [baseTheme, setBaseTheme] = useState<"dark" | "light" | "custom">(isDarkBase ? "dark" : "light");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showPreview, setShowPreview] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);

  // Recompute warnings when colors change
  const warnings = useMemo(() => {
    const w: Record<string, string[]> = {};
    (Object.keys(colors) as Array<keyof ThemeColors>).forEach((key) => {
      const ws = getContrastWarnings(key, colors[key], colors);
      if (ws.length > 0) w[key] = ws;
    });
    return w;
  }, [colors]);

  const validateAll = () => {
    const newErrors: Record<string, string> = {};
    if (!name.trim()) {
      newErrors.name = "Theme name is required";
    }
    (Object.keys(colors) as Array<keyof ThemeColors>).forEach((key) => {
      if (!validateHex(colors[key])) {
        newErrors[key] = `${COLOR_LABELS[key]}: invalid hex`;
      }
    });
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleColorChange = (key: keyof ThemeColors, value: string) => {
    setColors((prev: ThemeColors) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => { const next = { ...prev }; delete next[key]; return next; });
    }
  };

  const handleGenerate = () => {
    const primary = colors.green;
    const generated = generateFromPrimary(primary, baseTheme === "dark");
    setColors(generated);
  };

  const handleBaseThemeChange = (theme: "dark" | "light") => {
    setBaseTheme(theme);
    const generated = generateFromPrimary(colors.green, theme === "dark");
    setColors(generated);
  };

  const handleSave = () => {
    if (validateAll()) {
      onSave(name.trim(), colors);
    } else {
      alertRef.current?.focus();
    }
  };

  // Preview card
  const PreviewCard = () => (
    <div
      style={{
        display: "flex",
        gap: 8,
        padding: 12,
        background: colors.bg1,
        border: "1px solid " + colors.border,
        borderRadius: 6,
      }}
    >
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: 4,
          background: colors.bg0,
          border: "1px solid " + colors.border2,
        }}
        title="bg0 (deepest)"
      />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6, justifyContent: "center", minWidth: 0 }}>
        <div
          style={{
            height: 20,
            borderRadius: 3,
            background: colors.bg2,
            border: "1px solid " + colors.border,
          }}
          title="bg2 (elevated)"
        />
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button
            style={{
              padding: "4px 12px",
              borderRadius: 3,
              background: colors.green,
              border: "none",
              color: colors.bg0,
              fontSize: 10,
              fontWeight: 600,
              fontFamily: "var(--font-sans)",
              cursor: "default",
            }}
          >
            Primary
          </button>
          <button
            style={{
              padding: "4px 12px",
              borderRadius: 3,
              background: "transparent",
              border: "1px solid " + colors.border,
              color: colors.text,
              fontSize: 10,
              fontFamily: "var(--font-sans)",
              cursor: "default",
            }}
          >
            Secondary
          </button>
        </div>
        <div
          style={{
            fontSize: 10,
            color: colors.text,
            fontFamily: "var(--font-sans)",
            background: colors.bg3,
            padding: "4px 8px",
            borderRadius: 3,
            border: "1px solid " + colors.border,
          }}
        >
          Sample text on bg3 input background
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
          {["red", "amber", "blue", "purple", "cyan", "teal", "orange"].map((k) => (
            <div
              key={k}
              style={{
                width: 16,
                height: 16,
                borderRadius: 3,
                background: colors[k as keyof ThemeColors],
                border: "1px solid " + colors.border,
              }}
              title={COLOR_LABELS[k as keyof ThemeColors]}
            />
          ))}
        </div>
      </div>
      <div
        style={{
          width: 32,
          height: 32,
          borderRadius: 4,
          background: colors.bg3,
          border: "1px solid " + colors.border2,
        }}
        title="bg3 (inputs)"
      />
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, maxHeight: 520, overflow: "auto" }}>
      {/* Header */}
      <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", fontFamily: "var(--font-mono)" }}>
        Create Custom Theme
      </div>

      {/* Base Theme Selector */}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {(["dark", "light", "custom"] as const).map((t) => (
          <button
            key={t}
            onClick={() => t !== "custom" && handleBaseThemeChange(t)}
            style={{
              padding: "6px 12px",
              borderRadius: 4,
              background: baseTheme === t ? "var(--green-dim)" : "var(--bg3)",
              border: baseTheme === t ? "1px solid var(--green)" : "1px solid var(--border)",
              color: baseTheme === t ? "var(--green)" : "var(--text)",
              fontSize: 11,
              fontFamily: "var(--font-sans)",
              cursor: t === "custom" ? "default" : "pointer",
              opacity: t === "custom" ? 0.5 : 1,
            }}
            disabled={t === "custom"}
          >
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* Generate from Primary */}
      <button
        onClick={handleGenerate}
        style={{
          padding: "6px 12px",
          borderRadius: 4,
          background: "var(--blue-dim)",
          border: "1px solid var(--blue)",
          color: "var(--blue)",
          fontSize: 11,
          fontFamily: "var(--font-sans)",
          cursor: "pointer",
          width: "fit-content",
        }}
        title="Generate all colors from the primary (green) color"
      >
        🎨 Generate from Primary Color
      </button>

      {/* Live Preview Toggle */}
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, color: "var(--muted)", fontFamily: "var(--font-sans)", cursor: "pointer" }}>
        <input
          type="checkbox"
          checked={showPreview}
          onChange={(e) => setShowPreview(e.target.checked)}
          style={{ accentColor: "var(--green)" }}
        />
        Live Preview
      </label>

      {showPreview && <PreviewCard />}

      {/* Error Alert */}
      {Object.keys(errors).length > 0 && (
        <div
          ref={alertRef}
          role="alert"
          tabIndex={-1}
          style={{
            background: "var(--red-dim)",
            border: "1px solid var(--red)",
            borderRadius: 4,
            padding: "8px 12px",
            fontSize: 11,
            color: "var(--red)",
            fontFamily: "var(--font-sans)",
          }}
        >
          <div style={{ fontWeight: 600, marginBottom: 4 }}>Fix the following:</div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 10 }}>
            {Object.entries(errors).map(([key, msg]) => (
              <li key={key}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Theme Name */}
      <Field label="Theme Name">
        <TextInput
          value={name}
          onChange={setName}
          placeholder="My Theme"
          style={{ width: "100%" }}
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? "name-error" : undefined}
        />
        {errors.name && <span id="name-error" style={{ fontSize: 9, color: "var(--red)", fontFamily: "var(--font-mono)" }}>{errors.name}</span>}
      </Field>

      <div style={{ borderTop: "1px solid var(--border)", marginTop: 4 }} />

      {/* BASIC COLORS - Always Visible */}
      <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
        <div style={{ fontSize: 10, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", fontFamily: "var(--font-sans)", paddingLeft: 2 }}>
          Basic Colors
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, minWidth: 0 }}>
          {BASIC_COLOR_KEYS.map((key) => (
            <ColorInput
              key={key}
              label={COLOR_LABELS[key]}
              value={colors[key]}
              onChange={(v) => handleColorChange(key, v)}
              warnings={warnings[key]}
            />
          ))}
        </div>
      </div>

      {/* ADVANCED SECTIONS - Collapsible */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
        <div style={{ fontSize: 10, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", fontFamily: "var(--font-sans)", paddingLeft: 2 }}>
          Advanced
        </div>
        {ADVANCED_SECTIONS.map((section) => (
          <CollapsibleSection key={section.id} title={section.label} defaultOpen={false}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, minWidth: 0 }}>
              {section.keys.map((key) => (
                <ColorInput
                  key={key}
                  label={COLOR_LABELS[key]}
                  value={colors[key]}
                  onChange={(v) => handleColorChange(key, v)}
                  warnings={warnings[key]}
                />
              ))}
            </div>
          </CollapsibleSection>
        ))}
      </div>

      {/* Actions */}
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
        <Btn variant="ghost" onClick={onCancel}>Cancel</Btn>
        <Btn onClick={handleSave}>Save Theme</Btn>
      </div>
    </div>
  );
}

// ─── SettingsModal ───

interface Props {
  open: boolean;
  onClose: () => void;
}

export function SettingsModal({ open, onClose }: Props) {
  if (!open) return null;

  const { themes, activeThemeId, setActiveTheme, addCustomTheme, deleteCustomTheme, setCustomThemeDraft, resetCustomThemeDraft } = useThemeStore();
  const [showCreator, setShowCreator] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);
  const handleKeyDownRef = useRef<((e: KeyboardEvent) => void) | null>(null);

  const activeTheme = themes.find((t) => t.id === activeThemeId);

  // Focus trap - modal lifecycle (mount/unmount)
  useEffect(() => {
    const modal = modalRef.current;
    if (!modal) return;

    previousActiveElement.current = document.activeElement as HTMLElement;

    const focusableSelectors = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    const focusableElements = modal.querySelectorAll<HTMLElement>(focusableSelectors);
    const firstElement = focusableElements[0];

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;

      // Re-query on each keystroke in case DOM changed
      const currentFocusable = modal.querySelectorAll<HTMLElement>(focusableSelectors);
      const currentFirst = currentFocusable[0];
      const currentLast = currentFocusable[currentFocusable.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === currentFirst) {
          e.preventDefault();
          currentLast?.focus();
        }
      } else {
        if (document.activeElement === currentLast) {
          e.preventDefault();
          currentFirst?.focus();
        }
      }
    };

    handleKeyDownRef.current = handleKeyDown;
    modal.addEventListener("keydown", handleKeyDown);
    firstElement?.focus();

    return () => {
      modal.removeEventListener("keydown", handleKeyDown);
      previousActiveElement.current?.focus();
    };
  }, [open]); // only on modal mount/unmount

  // Focus first element when content changes (theme list <-> creator)
  useEffect(() => {
    const modal = modalRef.current;
    if (!modal) return;

    const focusableSelectors = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    const focusableElements = modal.querySelectorAll<HTMLElement>(focusableSelectors);
    const firstElement = focusableElements[0];
    firstElement?.focus();
  }, [showCreator]);

  const handleCreateTheme = () => {
    // Always reset draft to current active theme on open
    setCustomThemeDraft(activeTheme?.colors ?? builtinThemes[0].colors);
    setShowCreator(true);
  };

  const handleSaveTheme = (name: string, colors: ThemeColors) => {
    addCustomTheme(name, colors);
    setShowCreator(false);
    resetCustomThemeDraft();
  };

  // Tab definitions
  const tabs = [
    { id: "theme", label: "Theme", icon: "🎨" },
    { id: "general", label: "General", icon: "⚙️" },
    { id: "advanced", label: "Advanced", icon: "🔧" },
    { id: "about", label: "About", icon: "ℹ️" },
  ] as const;

  const [activeTab, setActiveTab] = useState<typeof tabs[number]["id"]>("theme");

  const renderTabContent = (): React.ReactNode => {
    switch (activeTab) {
      case "theme":
        return (
          <>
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
                      onDuplicate={theme.isBuiltin ? () => {
                        setCustomThemeDraft(theme.colors);
                        setShowCreator(true);
                      } : undefined}
                    />
                  ))}
                </div>

                <div style={{ borderTop: "1px solid var(--border)", marginTop: 4 }} />

                <Btn variant="ghost" onClick={handleCreateTheme} style={{ width: "100%", justifyContent: "center" }}>
                  + Create New Theme
                </Btn>
              </>
            )}
          </>
        );

      case "general":
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", fontFamily: "var(--font-mono)" }}>
              General
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 500, color: "var(--text)", fontFamily: "var(--font-sans)" }}>
                    Auto-save drafts
                  </div>
                  <div style={{ fontSize: 10, color: "var(--muted)", fontFamily: "var(--font-sans)" }}>
                    Automatically save unsaved changes in forms
                  </div>
                </div>
                <input type="checkbox" defaultChecked style={{ accentColor: "var(--green)" }} />
              </label>

              <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 500, color: "var(--text)", fontFamily: "var(--font-sans)" }}>
                    Reduce motion
                  </div>
                  <div style={{ fontSize: 10, color: "var(--muted)", fontFamily: "var(--font-sans)" }}>
                    Disable non-essential animations (respects system setting)
                  </div>
                </div>
                <input type="checkbox" style={{ accentColor: "var(--green)" }} />
              </label>

              <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 500, color: "var(--text)", fontFamily: "var(--font-sans)" }}>
                    Startup behavior
                  </div>
                  <div style={{ fontSize: 10, color: "var(--muted)", fontFamily: "var(--font-sans)" }}>
                    What to show when the app launches
                  </div>
                </div>
                <select
                  style={{
                    background: "var(--bg3)",
                    border: "1px solid var(--border)",
                    borderRadius: 4,
                    padding: "4px 8px",
                    fontSize: 11,
                    color: "var(--text)",
                    fontFamily: "var(--font-sans)",
                  }}
                >
                  <option>Last project</option>
                  <option>Project selector</option>
                  <option>New project wizard</option>
                </select>
              </label>

              <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 500, color: "var(--text)", fontFamily: "var(--font-sans)" }}>
                    Language
                  </div>
                  <div style={{ fontSize: 10, color: "var(--muted)", fontFamily: "var(--font-sans)" }}>
                    Interface language
                  </div>
                </div>
                <select
                  style={{
                    background: "var(--bg3)",
                    border: "1px solid var(--border)",
                    borderRadius: 4,
                    padding: "4px 8px",
                    fontSize: 11,
                    color: "var(--text)",
                    fontFamily: "var(--font-sans)",
                  }}
                >
                  <option>English</option>
                  <option>Spanish</option>
                  <option>French</option>
                  <option>German</option>
                  <option>Japanese</option>
                  <option>Chinese (Simplified)</option>
                </select>
              </label>
            </div>
          </div>
        );

      case "advanced":
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", fontFamily: "var(--font-mono)" }}>
              Advanced
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 500, color: "var(--text)", fontFamily: "var(--font-sans)" }}>
                    Python backend
                  </div>
                  <div style={{ fontSize: 10, color: "var(--muted)", fontFamily: "var(--font-sans)" }}>
                    Backend execution mode
                  </div>
                </div>
                <select
                  style={{
                    background: "var(--bg3)",
                    border: "1px solid var(--border)",
                    borderRadius: 4,
                    padding: "4px 8px",
                    fontSize: 11,
                    color: "var(--text)",
                    fontFamily: "var(--font-sans)",
                  }}
                >
                  <option>Virtual environment (venv)</option>
                  <option>Sidecar container</option>
                </select>
              </label>

              <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 500, color: "var(--text)", fontFamily: "var(--font-sans)" }}>
                    GPU / Backend
                  </div>
                  <div style={{ fontSize: 10, color: "var(--muted)", fontFamily: "var(--font-sans)" }}>
                    Preferred compute backend for training/inference
                  </div>
                </div>
                <select
                  style={{
                    background: "var(--bg3)",
                    border: "1px solid var(--border)",
                    borderRadius: 4,
                    padding: "4px 8px",
                    fontSize: 11,
                    color: "var(--text)",
                    fontFamily: "var(--font-sans)",
                  }}
                >
                  <option>Auto-detect</option>
                  <option>CUDA (NVIDIA)</option>
                  <option>Metal (Apple Silicon)</option>
                  <option>CPU only</option>
                </select>
              </label>

              <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 500, color: "var(--text)", fontFamily: "var(--font-sans)" }}>
                    Log verbosity
                  </div>
                  <div style={{ fontSize: 10, color: "var(--muted)", fontFamily: "var(--font-sans)" }}>
                    Amount of detail in application logs
                  </div>
                </div>
                <select
                  style={{
                    background: "var(--bg3)",
                    border: "1px solid var(--border)",
                    borderRadius: 4,
                    padding: "4px 8px",
                    fontSize: 11,
                    color: "var(--text)",
                    fontFamily: "var(--font-sans)",
                  }}
                >
                  <option>Error only</option>
                  <option>Warning</option>
                  <option>Info (default)</option>
                  <option>Debug</option>
                  <option>Trace</option>
                </select>
              </label>

              <div style={{ borderTop: "1px solid var(--border)", marginTop: 4 }} />

              <div style={{ fontSize: 11, color: "var(--muted)", fontFamily: "var(--font-sans)" }}>
                <strong>Danger Zone</strong>
              </div>
              <button
                style={{
                  padding: "8px 12px",
                  borderRadius: 4,
                  background: "var(--red-dim)",
                  border: "1px solid var(--red)",
                  color: "var(--red)",
                  fontSize: 11,
                  fontFamily: "var(--font-sans)",
                  cursor: "pointer",
                }}
              >
                Reset all settings to defaults
              </button>
            </div>
          </div>
        );

      case "about":
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", fontFamily: "var(--font-mono)" }}>
              About
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12, background: "var(--bg2)", borderRadius: 4, border: "1px solid var(--border)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 32, height: 32, borderRadius: 6, background: "var(--green)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <span style={{ fontSize: 16 }}>🔧</span>
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text)", fontFamily: "var(--font-sans)" }}>SR Tuner</div>
                  <div style={{ fontSize: 11, color: "var(--muted)", fontFamily: "var(--font-mono)" }}>Version 0.1.0</div>
                </div>
              </div>
              <div style={{ fontSize: 11, color: "var(--muted)", fontFamily: "var(--font-sans)", lineHeight: 1.5 }}>
                Super-resolution model training and inference platform.
                Built with React, TypeScript, Tauri, and Python.
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontSize: 11, color: "var(--muted)", fontFamily: "var(--font-sans)" }}>
                <strong>Build:</strong> <span style={{ fontFamily: "var(--font-mono)" }}>{new Date().toISOString().split("T")[0]}</span>
              </div>
              <div style={{ fontSize: 11, color: "var(--muted)", fontFamily: "var(--font-sans)" }}>
                <strong>Runtime:</strong> <span style={{ fontFamily: "var(--font-mono)" }}>Tauri 2.x + Node.js</span>
              </div>
              <div style={{ fontSize: 11, color: "var(--muted)", fontFamily: "var(--font-sans)" }}>
                <strong>Python:</strong> <span style={{ fontFamily: "var(--font-mono)" }}>3.11+</span>
              </div>
            </div>

            <div style={{ borderTop: "1px solid var(--border)", marginTop: 4 }} />

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <button
                style={{
                  padding: "8px 12px",
                  borderRadius: 4,
                  background: "var(--bg3)",
                  border: "1px solid var(--border)",
                  color: "var(--text)",
                  fontSize: 11,
                  fontFamily: "var(--font-sans)",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                Check for updates
              </button>
              <button
                style={{
                  padding: "8px 12px",
                  borderRadius: 4,
                  background: "var(--bg3)",
                  border: "1px solid var(--border)",
                  color: "var(--text)",
                  fontSize: 11,
                  fontFamily: "var(--font-sans)",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                View license
              </button>
              <button
                style={{
                  padding: "8px 12px",
                  borderRadius: 4,
                  background: "var(--bg3)",
                  border: "1px solid var(--border)",
                  color: "var(--text)",
                  fontSize: 11,
                  fontFamily: "var(--font-sans)",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                Report an issue
              </button>
            </div>
          </div>
        );
    }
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
        ref={modalRef}
        style={{
          background: "var(--bg1)",
          border: "1px solid var(--border)",
          borderRadius: 6,
          padding: "20px 24px",
          width: "min(520px, calc(100vw - 48px))",
          maxHeight: "85vh",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Tab Bar */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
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
          <div style={{ display: "flex", gap: 2, background: "var(--bg2)", borderRadius: 4, padding: 2 }}>
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "6px 12px",
                  borderRadius: 3,
                  background: activeTab === tab.id ? "var(--bg1)" : "transparent",
                  border: "none",
                  color: activeTab === tab.id ? "var(--green)" : "var(--muted)",
                  fontSize: 11,
                  fontWeight: activeTab === tab.id ? 600 : 400,
                  fontFamily: "var(--font-sans)",
                  cursor: "pointer",
                  transition: "all 0.15s",
                  whiteSpace: "nowrap",
                }}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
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

        {/* Tab Content */}
        <div style={{ flex: 1, overflow: "auto", minHeight: 0 }}>
          {renderTabContent()}
        </div>
      </div>
    </div>
  );
}