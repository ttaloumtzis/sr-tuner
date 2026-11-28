export type ThemeMode = "light" | "dark" | "custom";

export interface ThemeColors {
  /* Surface backgrounds */
  bg0: string;
  bg1: string;
  bg2: string;
  bg3: string;

  /* Borders */
  border: string;
  border2: string;

  /* Brand / semantic colors */
  green: string;
  "green-dim": string;
  blue: string;
  "blue-dim": string;
  amber: string;
  "amber-dim": string;
  red: string;
  purple: string;
  cyan: string;
  pink: string;
  teal: string;
  orange: string;

  /* Text */
  text: string;
  muted: string;
  dim: string;
}

export interface Theme {
  id: string;
  name: string;
  mode: ThemeMode;
  colors: ThemeColors;
  isBuiltin: boolean;
}

const darkColors: ThemeColors = {
  bg0: "#0d0f11",
  bg1: "#141719",
  bg2: "#1c1f23",
  bg3: "#23272c",
  border: "#2c3038",
  border2: "#363b44",
  green: "#4dba7f",
  "green-dim": "#1a3d2a",
  blue: "#5aabf0",
  "blue-dim": "#1a3650",
  amber: "#f5a623",
  "amber-dim": "#3d2e0a",
  red: "#e05c5c",
  purple: "#b07af0",
  cyan: "#3dd5c8",
  pink: "#d96ba5",
  teal: "#2fa89a",
  orange: "#e8a846",
  text: "#dde3ea",
  muted: "#6b7583",
  dim: "#3d444f",
};

const lightColors: ThemeColors = {
  bg0: "#f8f9fa",
  bg1: "#ffffff",
  bg2: "#e9ecef",
  bg3: "#dee2e6",
  border: "#ced4da",
  border2: "#adb5bd",
  green: "#2e7d32",
  "green-dim": "#c8e6c9",
  blue: "#1976d2",
  "blue-dim": "#bbdefb",
  amber: "#f57f17",
  "amber-dim": "#fff8e1",
  red: "#c62828",
  purple: "#7b1fa2",
  cyan: "#00838f",
  pink: "#c2185b",
  teal: "#00695c",
  orange: "#ef6c00",
  text: "#1a1a2e",
  muted: "#5c6370",
  dim: "#8a9199",
};

export const builtinThemes: Theme[] = [
  {
    id: "dark",
    name: "Dark",
    mode: "dark",
    colors: darkColors,
    isBuiltin: true,
  },
  {
    id: "light",
    name: "Light",
    mode: "light",
    colors: lightColors,
    isBuiltin: true,
  },
];