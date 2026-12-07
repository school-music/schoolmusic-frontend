const paths = {
  playlist: <><path d="M3 5h13M3 10h11M3 15h7m6 3V5h5" /><ellipse cx="13" cy="18" rx="3" ry="2" fill="currentColor" /></>,
  poll: <><rect x="3" y="3" width="18" height="18" rx="1" /><path d="M7 17v-4m5 4V7m5 10v-7" /></>,
  account: <><circle cx="12" cy="8" r="4" /><path d="M4 21v-2c0-6 16-6 16 0v2Z" /></>,
  palette: <><path d="M12 3a9 9 0 1 0 0 18h1.5a1.5 1.5 0 0 0 1-2.6 1.5 1.5 0 0 1 1-2.6h2a3.5 3.5 0 0 0 3.5-3.5A9 9 0 0 0 12 3Z" /><path d="M7 11h.01M10 7h.01M15 7h.01M18 11h.01" strokeWidth="3" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6m0-10h.01" /></>,
  next: <path d="m9 5 7 7-7 7" />,
  back: <path d="m14 5-7 7 7 7M7 12h14" />,
  sort: <path d="M3 6h18M6 11h12m-9 5h6m-4 5h2" />,
  tower: <><path d="M8 22l4-13 4 13m-7-4h6M8 5a6 6 0 0 0 0 8m8-8a6 6 0 0 1 0 8M5 2a10 10 0 0 0 0 14M19 2a10 10 0 0 1 0 14" /><circle cx="12" cy="9" r="1" /></>,
  music: <><path d="M9 18V5l12-2v12M9 8l12-2" /><ellipse cx="6" cy="18" rx="3" ry="2" /><ellipse cx="18" cy="15" rx="3" ry="2" /></>,
  search: <><circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" /></>,
  settings: <><path d="M10 3h4l.6 2.7 2.2 1.2 2.6-.8 2 3.5-2 1.9v1l2 1.9-2 3.5-2.6-.8-2.2 1.2L14 21h-4l-.6-2.7-2.2-1.2-2.6.8-2-3.5 2-1.9v-1l-2-1.9 2-3.5 2.6.8 2.2-1.2L10 3Z" /><circle cx="12" cy="12" r="3" /></>,
  chart: <path d="M4 20v-7h3v7m3 0V4h3v16m3 0v-10h3v10" />,
  cast: <path d="M3 7V4h18v15h-7M3 11a8 8 0 0 1 8 8m-8-4a4 4 0 0 1 4 4m-4 0h.01" />,
  presentation: <><path d="M2 4h20M4 4v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V4M12 15v6m-4 0 4-4 4 4" /></>,
  shield: <path d="m12 22 5-3a6 6 0 0 0 3-5V5l-8-3-8 3v9a6 6 0 0 0 3 5l5 3Zm-3-10 2 2 4-4" />,
  heart: <path d="M20.8 4.7a5.2 5.2 0 0 0-7.4 0L12 6.1l-1.4-1.4a5.2 5.2 0 0 0-7.4 7.4L12 21l8.8-8.9a5.2 5.2 0 0 0 0-7.4Z" />,
  spotify: <><circle cx="12" cy="12" r="11" stroke="none" fill="currentColor" /><path d="M5.9 9.2c4.3-1.2 8.8-.5 12.2 1.4m-11.3 2c3.3-.9 7-.4 9.8 1.2m-9 2a10 10 0 0 1 7.5.9" stroke="var(--pc-bg, var(--mobile-bg))" strokeWidth="1.5" /></>,
  plus: <path d="M12 4v16M4 12h16" />,
  check: <path d="m5 12 4 4L19 6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  note: <><path d="M11 17V5l7 2v4l-7-2" /><ellipse cx="8" cy="17" rx="3" ry="2" /></>,
}

export default function Icon({ name, filled = false }) {
  return (
    <svg className="ui-icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false"
      fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  )
}
