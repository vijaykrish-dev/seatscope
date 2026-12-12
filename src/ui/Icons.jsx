// SeatScope icon set — 24px grid, 1.8 stroke, round caps. Also exported to Figma's Assets frame.
const P = {
  plane: 'M10.5 21l1.5-1 1.5 1v-2.5l-1-1V13l8 3v-2l-8-5V4.5a1.5 1.5 0 00-3 0V9l-8 5v2l8-3v4.5l-1 1z',
  seat: 'M7 4v9a2 2 0 002 2h7M7 13h9a2 2 0 012 2v3M9 15v5M16 18v2M5 4h4',
  window: 'M8 3h8a4 4 0 014 4v10a4 4 0 01-4 4H8a4 4 0 01-4-4V7a4 4 0 014-4zM7 12h10',
  swap: 'M7 7h13l-3-3M17 17H4l3 3',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  compare: 'M9 4v16M15 4v16M4 8h5M15 16h5M4 16h5M15 8h5',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
  bag: 'M6 7h12l1 13H5zM9 7V5a3 3 0 016 0v2',
  card: 'M3 6h18v12H3zM3 10h18M7 15h4',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3',
  wing: 'M3 14l18-6-2 6-9 2zM10 16l-1 4',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
  filter: 'M4 6h16M7 12h10M10 18h4',
  info: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v6M12 7.5v.5',
  close: 'M6 6l12 12M18 6L6 18',
  map: 'M4 5h16v14H4zM8 9h2M14 9h2M8 13h2M14 13h2M12 5v14',
  cube: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5',
  ticket: 'M4 7h16v3a2 2 0 000 4v3H4v-3a2 2 0 000-4zM14 7v10',
  legroom: 'M6 4v10h8l3 6M6 14l-2 6',
  exit: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10',
  sun: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  drag: 'M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3',
}

export const ICON_NAMES = Object.keys(P)

export default function Icon({ name, size = 18, className = 'icon', title, ...rest }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden={title ? undefined : true} role={title ? 'img' : undefined} {...rest}>
      {title && <title>{title}</title>}
      <path d={P[name]} />
    </svg>
  )
}

export function Logo({ size = 30 }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className="brand-mark" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#0e1630" />
      <circle cx="16" cy="16" r="8.5" fill="none" stroke="#ff5b45" strokeWidth="2.4" />
      <path d="M10 18.5h12M12.5 14.5h7" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="16" cy="16" r="2" fill="#19b4a6" />
    </svg>
  )
}
