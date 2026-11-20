import type { ReactNode } from "react";

/**
 * Hairline icon set for the editor (16px grid, 1.4px stroke, square caps).
 * Deliberately small and typographic to match the editorial UI.
 */

const PATHS = {
  arrowLeft: <path d="M13 8H3M7 4 3 8l4 4" />,
  arrowUp: <path d="M8 13V3M4 7l4-4 4 4" />,
  arrowDown: <path d="M8 3v10M4 9l4 4 4-4" />,
  chevronDown: <path d="m4 6 4 4 4-4" />,
  plus: <path d="M8 3v10M3 8h10" />,
  layout: <path d="M2.5 2.5h11v3.5h-11zM2.5 8.5h5v5h-5zM10 8.5h3.5M10 11h3.5M10 13.5h3.5" />,
  close: <path d="m4 4 8 8M12 4l-8 8" />,
  more: (
    <g fill="currentColor" stroke="none">
      <circle cx="3.5" cy="8" r="1.1" />
      <circle cx="8" cy="8" r="1.1" />
      <circle cx="12.5" cy="8" r="1.1" />
    </g>
  ),
  link: <path d="M6.5 9.5 9.5 6.5M7 4.5l1-1a2.8 2.8 0 0 1 4 4l-1 1M9 11.5l-1 1a2.8 2.8 0 0 1-4-4l1-1" />,
  unlink: <path d="M7 4.5l1-1a2.8 2.8 0 0 1 4 4l-1 1M9 11.5l-1 1a2.8 2.8 0 0 1-4-4l1-1M2.5 2.5l11 11" />,
  bulletList: (
    <>
      <path d="M6 4h8M6 8h8M6 12h8" />
      <g fill="currentColor" stroke="none">
        <rect x="2" y="3.2" width="1.6" height="1.6" />
        <rect x="2" y="7.2" width="1.6" height="1.6" />
        <rect x="2" y="11.2" width="1.6" height="1.6" />
      </g>
    </>
  ),
  orderedList: (
    <>
      <path d="M6.5 4h7.5M6.5 8h7.5M6.5 12h7.5" />
      <path d="M2.3 2.8h1v2.6M2.1 7.2h1.6l-1.6 2h1.6M2.1 10.8h1.6l-.9 1 .9 1.1H2.1" strokeWidth="1" />
    </>
  ),
  quote: <path d="M3 3v10M6.5 5h7M6.5 8h7M6.5 11h5" />,
  alignLeft: <path d="M2 3.5h12M2 6.5h8M2 9.5h12M2 12.5h8" />,
  alignCenter: <path d="M2 3.5h12M4 6.5h8M2 9.5h12M4 12.5h8" />,
  alignRight: <path d="M2 3.5h12M6 6.5h8M2 9.5h12M6 12.5h8" />,
  codeBlock: (
    <>
      <rect x="2" y="2.5" width="12" height="11" />
      <path d="m6.2 6.3-2 1.7 2 1.7M9.8 6.3l2 1.7-2 1.7" />
    </>
  ),
  code: <path d="m5.5 4.5-3.5 3.5 3.5 3.5M10.5 4.5 14 8l-3.5 3.5" />,
  divider: <path d="M2 8h3M6.5 8h3M11 8h3" />,
  table: (
    <>
      <rect x="2" y="3" width="12" height="10" />
      <path d="M2 6.5h12M2 10h12M6 3v10M10 3v10" />
    </>
  ),
  undo: <path d="M5 3 2 6l3 3M2 6h7.5a3.5 3.5 0 0 1 0 7H6" />,
  redo: <path d="m11 3 3 3-3 3M14 6H6.5a3.5 3.5 0 0 0 0 7H10" />,
  image: (
    <>
      <rect x="2" y="3" width="12" height="10" />
      <path d="m2 11 3.5-3.5 3 3 2-2L14 12" />
      <circle cx="10.5" cy="6" r="1" />
    </>
  ),
  gallery: (
    <>
      <rect x="2" y="2" width="5.3" height="5.3" />
      <rect x="8.7" y="2" width="5.3" height="5.3" />
      <rect x="2" y="8.7" width="5.3" height="5.3" />
      <rect x="8.7" y="8.7" width="5.3" height="5.3" />
    </>
  ),
  embed: (
    <>
      <rect x="2" y="3" width="12" height="10" />
      <path d="M6.5 6v4l3.5-2z" fill="currentColor" />
    </>
  ),
  chart: <path d="M2 2v12h12M4.5 10.5l3-3 2 2 4-4.5" />,
  footnote: <path d="M3 13.5h6.5M6.2 5v8.5M11.8 2v4M10 3l3.6 2M13.6 3 10 5" />,
  callout: (
    <>
      <path d="M2.8 3v10" strokeWidth="2.4" />
      <path d="M6.5 6h7M6.5 10h5" />
    </>
  ),
  pullQuote: <path d="M3 9h3v3.5H3zM3 9c0-2.8 1-4.3 3-4.8M9.5 9h3v3.5h-3zM9.5 9c0-2.8 1-4.3 3-4.8" />,
  heading: <path d="M3 3v10M10 3v10M3 8h7M12.5 8.5l1.5-1v5.5" />,
  paragraph: <path d="M7 13V3h5.5M10.5 3v10M7 3a2.5 2.5 0 0 0 0 5" />,
  eye: (
    <>
      <path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" />
      <circle cx="8" cy="8" r="2" />
    </>
  ),
  history: <path d="M2.5 8a5.5 5.5 0 1 0 1.6-3.9M2.5 2.5V5H5M8 5v3l2 1.5" />,
  sidebar: (
    <>
      <rect x="2" y="2.5" width="12" height="11" />
      <path d="M10 2.5v11" />
    </>
  ),
  trash: <path d="M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5l.7 9h5.6l.7-9" />,
  grip: (
    <g fill="currentColor" stroke="none">
      <circle cx="6" cy="4" r="1" />
      <circle cx="10" cy="4" r="1" />
      <circle cx="6" cy="8" r="1" />
      <circle cx="10" cy="8" r="1" />
      <circle cx="6" cy="12" r="1" />
      <circle cx="10" cy="12" r="1" />
    </g>
  ),
  check: <path d="m3 8.5 3 3 7-7" />,
  warning: <path d="M8 2 14.5 13.5h-13zM8 6.5V10M8 11.6v.4" />,
  highlight: <path d="m9.5 2.5 4 4-6 6H3.5v-4zM2 14.5h12" />,
  external: <path d="M9 2.5h4.5V7M13.5 2.5 7 9M11.5 9.5v4h-9v-9h4" />,
  replace: <path d="M2.5 6h9L9 3.5M13.5 10h-9L7 12.5" />,
  save: <path d="M3 2.5h8l2.5 2.5v8.5h-10.5zM5.5 2.5v3h5v-3M5 13.5v-4h6v4" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className, size = 16 }: { name: IconName; className?: string; size?: number }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="square"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {PATHS[name]}
    </svg>
  );
}
