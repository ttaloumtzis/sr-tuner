import { CSSProperties } from "react";

interface IconProps {
  size?: number;
  color?: string;
  style?: CSSProperties;
  strokeWidth?: number;
}

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none" as const,
});

export function IconCheck({ size = 12, color = "currentColor", style, strokeWidth = 2.5 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M20 6L9 17l-5-5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconChevron({ size = 12, color = "currentColor", style, strokeWidth = 2 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M6 9l6 6 6-6" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconInfo({ size = 12, color = "currentColor", style, strokeWidth = 2 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <circle cx="12" cy="12" r="9" stroke={color} strokeWidth={strokeWidth} />
      <path d="M12 11v5.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <circle cx="12" cy="7.75" r="1" fill={color} />
    </svg>
  );
}

export function IconAlert({ size = 12, color = "currentColor", style, strokeWidth = 2 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M12 3.5l9.5 16.5H2.5L12 3.5z" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
      <path d="M12 10v4.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <circle cx="12" cy="17.25" r="1" fill={color} />
    </svg>
  );
}

export function IconAlertTriangle({ size = 12, color = "currentColor", style, strokeWidth = 2 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M12 3.5l9.5 16.5H2.5L12 3.5z" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
      <path d="M12 10v4.5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <circle cx="12" cy="17.25" r="1" fill={color} />
    </svg>
  );
}

export function IconCpu({ size = 12, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <rect x="7" y="7" width="10" height="10" rx="1.5" stroke={color} strokeWidth={strokeWidth} />
      <rect x="10" y="10" width="4" height="4" stroke={color} strokeWidth={strokeWidth} />
      <path d="M9 3v2.5M15 3v2.5M9 18.5V21M15 18.5V21M3 9h2.5M3 15h2.5M18.5 9H21M18.5 15H21" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  );
}

export function IconDatabase({ size = 12, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <ellipse cx="12" cy="6" rx="7.5" ry="3" stroke={color} strokeWidth={strokeWidth} />
      <path d="M4.5 6v12c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3V6" stroke={color} strokeWidth={strokeWidth} />
      <path d="M4.5 12c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3" stroke={color} strokeWidth={strokeWidth} />
    </svg>
  );
}

export function IconSliders({ size = 12, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <circle cx="13" cy="7" r="2.3" stroke={color} strokeWidth={strokeWidth} />
      <circle cx="9" cy="17" r="2.3" stroke={color} strokeWidth={strokeWidth} />
    </svg>
  );
}

export function IconSettings({ size = 12, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <circle cx="12" cy="12" r="3" stroke={color} strokeWidth={strokeWidth} />
      <path
        d="M19.4 13.5a1.7 1.7 0 000-3l-.9-.2a6.9 6.9 0 00-.7-1.7l.5-.8a1.7 1.7 0 00-2.4-2.4l-.8.5a6.9 6.9 0 00-1.7-.7l-.2-.9a1.7 1.7 0 00-3 0l-.2.9a6.9 6.9 0 00-1.7.7l-.8-.5a1.7 1.7 0 00-2.4 2.4l.5.8a6.9 6.9 0 00-.7 1.7l-.9.2a1.7 1.7 0 000 3l.9.2a6.9 6.9 0 00.7 1.7l-.5.8a1.7 1.7 0 002.4 2.4l.8-.5a6.9 6.9 0 001.7.7l.2.9a1.7 1.7 0 003 0l.2-.9a6.9 6.9 0 001.7-.7l.8.5a1.7 1.7 0 002.4-2.4l-.5-.8a6.9 6.9 0 00.7-1.7l.9-.2z"
        stroke={color} strokeWidth={strokeWidth * 0.85} strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconRocket({ size = 14, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M12 2.5c3 1.7 5 5 5 9 0 2-1 4-1 4l-4 4-4-4s-1-2-1-4c0-4 2-7.3 5-9z" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
      <circle cx="12" cy="9.5" r="1.8" stroke={color} strokeWidth={strokeWidth} />
      <path d="M8.5 16.5L6 19.5M15.5 16.5L18 19.5M9.5 19.5l-1 2M14.5 19.5l1 2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  );
}

export function IconLayers({ size = 12, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M12 3l9 4.5-9 4.5-9-4.5L12 3z" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
      <path d="M3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
    </svg>
  );
}

export function IconRewind({ size = 11, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M20 6.5v11L12 12l8-5.5zM12 6.5v11L4 12l8-5.5z" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="round" />
    </svg>
  );
}

// New icons for VerticalNav
export function IconActivity({ size = 18, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M22 12h-4l-3 9L9 3l-3 9H2" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconBarChart({ size = 18, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M3 3v18h18" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <path d="m19 9-5 5-4-4-3 3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconHistory({ size = 18, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M17 1H7a2 2 0 0 0-2 2v20" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7 1h10a2 2 0 0 1 2 2v17" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9 10v10" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <path d="M15 15v5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  );
}

export function IconPlay({ size = 18, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M5 3l14 9-14 9Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconFolder({ size = 18, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconFile({ size = 18, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <polyline points="14 2 14 8 20 8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconDownload({ size = 18, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <polyline points="7 10 12 15 17 10" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <line x1="12" y1="15" x2="12" y2="3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  );
}

export function IconZoomIn({ size = 18, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <circle cx="11" cy="11" r="8" stroke={color} strokeWidth={strokeWidth} />
      <line x1="21" y1="21" x2="16.65" y2="16.65" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <line x1="11" y1="8" x2="11" y2="14" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <line x1="8" y1="11" x2="14" y2="11" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  );
}

export function IconZoomOut({ size = 18, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <circle cx="11" cy="11" r="8" stroke={color} strokeWidth={strokeWidth} />
      <line x1="21" y1="21" x2="16.65" y2="16.65" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
      <line x1="8" y1="11" x2="14" y2="11" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  );
}

export function IconMaximize({ size = 18, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M8 3H5a2 2 0 00-2 2v3M21 8V5a2 2 0 00-2-2h-3M3 16v3a2 2 0 002 2h3M16 21h3a2 2 0 002-2v-3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconMinimize({ size = 18, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M8 3H5a2 2 0 01-2 2v3m18 0V5a2 2 0 00-2-2h-3M3 16v3a2 2 0 012 2h3M16 21h3a2 2 0 012-2v-3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconPause({ size = 18, color = "currentColor", style }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <rect x="6" y="4" width="4" height="16" rx="1" fill={color} />
      <rect x="14" y="4" width="4" height="16" rx="1" fill={color} />
    </svg>
  );
}

export function IconX({ size = 18, color = "currentColor", style, strokeWidth = 2 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M18 6L6 18M6 6l12 12" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconEye({ size = 18, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M1 12a10.5 10.5 0 0120 0 10.5 10.5 0 01-20 0" stroke={color} strokeWidth={strokeWidth} />
      <circle cx="12" cy="12" r="3" fill={color} />
    </svg>
  );
}

export function IconRotateCcw({ size = 18, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3 3v5h5" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconCopy({ size = 18, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <rect x="9" y="9" width="13" height="13" rx="2" stroke={color} strokeWidth={strokeWidth} />
      <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconFolderOpen({ size = 18, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M20 20a2 2 0 002-2V8a2 2 0 00-2-2h-7.9a2 2 0 01-1.69-.9L9.6 3.9A2 2 0 007.93 3H4a2 2 0 00-2 2v13a2 2 0 002 2Z" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M2 10h20" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconImage({ size = 18, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <rect x="3" y="3" width="18" height="18" rx="2" stroke={color} strokeWidth={strokeWidth} />
      <circle cx="8.5" cy="8.5" r="1.5" fill={color} />
      <path d="M21 15l-5-5L5 21" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconLayout({ size = 18, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <rect x="3" y="3" width="18" height="18" rx="2" stroke={color} strokeWidth={strokeWidth} />
      <path d="M3 9h18M9 3v18" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
    </svg>
  );
}

export function IconExpand({ size = 18, color = "currentColor", style, strokeWidth = 1.8 }: IconProps) {
  return (
    <svg {...base(size)} style={style}>
      <path d="M8 3H5a2 2 0 00-2 2v3M21 8V5a2 2 0 00-2-2h-3M3 16v3a2 2 0 002 2h3M16 21h3a2 2 0 002-2v-3" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Export all icons as a namespace for easy importing
export const Icons = {
  IconCheck,
  IconChevron,
  IconInfo,
  IconAlert,
  IconAlertTriangle,
  IconCpu,
  IconDatabase,
  IconSliders,
  IconSettings,
  IconRocket,
  IconLayers,
  IconRewind,
  IconActivity,
  IconBarChart,
  IconHistory,
  IconPlay,
  IconPause,
  IconX,
  IconEye,
  IconRotateCcw,
  IconCopy,
  IconFolderOpen,
  IconImage,
  IconLayout,
  IconExpand,
  IconDownload,
  IconZoomIn,
  IconZoomOut,
  IconMaximize,
  IconMinimize,
  IconFolder,
  IconFile,
};
