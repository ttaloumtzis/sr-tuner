import { useState, useEffect, useRef } from "react";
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

// Derived: groups in order
const GROUP_ORDER = ["Surfaces", "Borders", "Primary", "Secondary", "Warning", "Error", "Accents", "Text"] as const;
const COLOR_GROUPS = GROUP_ORDER.map((label) => ({
  label,
  keys: COLOR_META.filter((m) => m.group === label).map((m) => m.key) as Array<keyof ThemeColors>,
}));

interface Props {
  open: boolean;
  onClose: () => void;
}

function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [error, setError] = useState(false);
  const inputId = useRef(`color-input-${Math.random().toString(36).slice(2)}`).current;

  const normalizeHex = (v: string) => {
    const hex = v.replace(/^#/, "");
    if (hex.length === 3) return "#" + hex.split("").map(c => c + c).join("");
    if (hex.length === 4) return "#" + hex.split("").map(c => c + c).join("");
    if (hex.length === 6 || hex.length === 8) return "#" + hex.slice(0, 6); // strip alpha, design system uses opaque
    return v;
  };

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, flex: "1 1 180px", minWidth: 0 }}>
      <label htmlFor={inputId} style={{ fontSize: 10, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.06em", fontFamily: "var(--font-sans)", whiteSpace: "nowrap", flexShrink: 0 }}>
        {label}
      </label>
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-hidden="true"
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
        id={inputId}
        type="text"
        value={value}
        onChange={(e) => {
          const v = e.target.value.trim();
          const isValid = validateHex(v);
          setError(!isValid && v !== "");
        }}
        aria-invalid={error}
        aria-describedby={error ? `${inputId}-error` : undefined}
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
      {error && <span id={`${inputId}-error`} style={{ fontSize: 9, color: "var(--red)", fontFamily: "var(--font-mono)" }}>Invalid hex — use #RRGGBB or #RGB (e.g. #4dba7f)</span>}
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

import { builtinThemes } from "../../store/themeConstants";

function ThemeCreator({ onCancel, onSave }: { onCancel: () => void; onSave: (name: string, colors: ThemeColors) => void }) {
  const draft = useThemeStore((s) => s.customThemeDraft);
  const activeTheme = useThemeStore((s) => s.getActiveTheme());
  const baseColors = draft ?? activeTheme?.colors ?? builtinThemes[0].colors;
  const [name, setName] = useState("");
  const [colors, setColors] = useState<ThemeColors>(baseColors);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const alertRef = useRef<HTMLDivElement>(null);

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

  const handleSave = () => {
    if (validateAll()) {
      onSave(name.trim(), colors);
    } else {
      alertRef.current?.focus();
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, maxHeight: 480, overflow: "auto" }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", fontFamily: "var(--font-mono)" }}>
        Create Custom Theme
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", fontSize: 10, color: "var(--muted)", fontFamily: "var(--font-sans)" }}>
        {COLOR_GROUPS.map((group) => (
          <span
            key={group.label}
            style={{
              padding: "2px 8px",
              borderRadius: 10,
              background: "var(--bg3)",
              border: "1px solid var(--border)",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              transition: "all 0.15s",
            }}
          >
            {group.label}
          </span>
        ))}
      </div>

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
                color: "#0d0f11",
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

      {COLOR_GROUPS.map((group) => (
        <div key={group.label} style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
          <div style={{ fontSize: 10, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", fontFamily: "var(--font-sans)", paddingLeft: 2 }}>
            {group.label}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, minWidth: 0 }}>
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
        <Btn onClick={handleSave}>Save Theme</Btn>
      </div>
    </div>
  );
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
          width: "min(480px, calc(100vw - 48px))",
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
      </div>
    </div>
  );
}