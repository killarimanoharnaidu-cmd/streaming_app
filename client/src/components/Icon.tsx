import React from 'react';

export type IconName =
  | 'home'
  | 'compass'
  | 'library'
  | 'download'
  | 'settings'
  | 'search'
  | 'play'
  | 'pause'
  | 'heart'
  | 'plus'
  | 'close'
  | 'chevronLeft'
  | 'chevronRight'
  | 'chevronDown'
  | 'chevronUp'
  | 'volume'
  | 'volumeMute'
  | 'brightness'
  | 'lock'
  | 'unlock'
  | 'subtitles'
  | 'speed'
  | 'timer'
  | 'cast'
  | 'pip'
  | 'fullscreen'
  | 'fullscreenExit'
  | 'camera'
  | 'list'
  | 'info'
  | 'repeat'
  | 'shuffle'
  | 'trash'
  | 'edit'
  | 'check'
  | 'user'
  | 'eye'
  | 'eyeOff'
  | 'folder'
  | 'film'
  | 'music'
  | 'cloud'
  | 'sparkles'
  | 'arrowRight'
  | 'more'
  | 'upload'
  | 'pin'
  | 'shield'
  | 'sun'
  | 'moon'
  | 'palette'
  | 'bell'
  | 'globe'
  | 'storage'
  | 'network'
  | 'kids'
  | 'star'
  | 'clock'
  | 'rotate'
  | 'grid'
  | 'filter'
  | 'skipBack'
  | 'skipForward'
  | 'rewind'
  | 'forward'
  | 'wifi'
  | 'link'
  | 'trending'
  | 'tv'
  | 'eyeOpen'
  | 'logout'
  | 'key'
  | 'scissors'
  | 'aspect'
  | 'audio'
  | 'equalizer'
  | 'add'
  | 'remove'
  | 'playlist'
  | 'history'
  | 'spark'
  | 'bedtime';

const P: Record<IconName, React.ReactNode> = {
  home: <path d="M3 10.5 12 3l9 7.5M5.5 9.5V20h13V9.5" />,
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5z" />
    </>
  ),
  library: (
    <>
      <rect x="3" y="4" width="5" height="16" rx="1.5" />
      <rect x="10" y="4" width="5" height="16" rx="1.5" />
      <path d="m17.5 5.5 3.2 14-4.2.9" />
    </>
  ),
  download: <path d="M12 3v11m0 0 4.2-4.2M12 14l-4.2-4.2M4 17.5V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1.5" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.5-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.5l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 11a2 2 0 1 1 0 4z" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m16.5 16.5 4 4" />
    </>
  ),
  play: <path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none" />,
  pause: (
    <>
      <rect x="7" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none" />
      <rect x="13.4" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  heart: <path d="M12 20s-7.5-4.6-7.5-9.6A4.4 4.4 0 0 1 12 7.4a4.4 4.4 0 0 1 7.5 3c0 5-7.5 9.6-7.5 9.6z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  chevronLeft: <path d="m14.5 5-7 7 7 7" />,
  chevronRight: <path d="m9.5 5 7 7-7 7" />,
  chevronDown: <path d="m5 9.5 7 7 7-7" />,
  chevronUp: <path d="m5 14.5 7-7 7 7" />,
  volume: (
    <>
      <path d="M4 9.5h3l4-3.5v12l-4-3.5H4z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" />
    </>
  ),
  volumeMute: (
    <>
      <path d="M4 9.5h3l4-3.5v12l-4-3.5H4z" />
      <path d="m15.5 9.5 5 5m0-5-5 5" />
    </>
  ),
  brightness: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7" />
    </>
  ),
  unlock: (
    <>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7.8A4 4 0 0 1 15.6 6" />
    </>
  ),
  subtitles: (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="3" />
      <path d="M6.5 11h4M6.5 14.5h3M13 11h4.5M13 14.5h3.5" />
    </>
  ),
  speed: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 12l4-3.5" />
    </>
  ),
  timer: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4.5l3 2M9 2.5h6" />
    </>
  ),
  cast: (
    <>
      <path d="M3 19.5a1.5 1.5 0 0 1 3 0 1.5 1.5 0 0 1-3 0zM3 15.5a7 7 0 0 1 7 7M3 11.5a11 11 0 0 1 11 11" />
      <path d="M8 5h11a2 2 0 0 1 2 2v9" />
    </>
  ),
  pip: (
    <>
      <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
      <rect x="12" y="11" width="8" height="7" rx="1.5" fill="currentColor" stroke="none" />
    </>
  ),
  fullscreen: <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5A1.5 1.5 0 0 1 18.5 20H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" />,
  fullscreenExit: <path d="M9 4v3.5A1.5 1.5 0 0 1 7.5 9H4M15 4v3.5A1.5 1.5 0 0 0 16.5 9H20M20 15h-3.5A1.5 1.5 0 0 0 15 16.5V20M4 15h3.5A1.5 1.5 0 0 1 9 16.5V20" />,
  camera: (
    <>
      <path d="M3 8.5A2 2 0 0 1 5 6.5h2l1.4-2h7.2L17 6.5h2a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <circle cx="12" cy="12.5" r="3.5" />
    </>
  ),
  list: <path d="M8 6.5h12M8 12h12M8 17.5h12M4 6.5h.01M4 12h.01M4 17.5h.01" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5M12 7.8h.01" />
    </>
  ),
  repeat: <path d="M17 3.5 20 6.5l-3 3M20 6.5H7a3.5 3.5 0 0 0-3.5 3.5M7 20.5 4 17.5l3-3M4 17.5h13a3.5 3.5 0 0 0 3.5-3.5" />,
  shuffle: <path d="M16 4.5 20 8l-4 3.5M16 12.5 20 16l-4 3.5M4 8h4.5l7 8H20M4 16h4.5l2.2-2.6M20 8h-3" />,
  trash: <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.2a1.8 1.8 0 0 0 1.8 1.8h5.8a1.8 1.8 0 0 0 1.8-1.8L17.5 7M10 11v6M14 11v6" />,
  edit: <path d="M4 20h4l11-11a2.5 2.5 0 0 0-3.5-3.5L4.5 16.5z" />,
  check: <path d="m5 12.5 4.5 4.5L19 6.5" />,
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.8" />
      <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeOpen: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M4 4.5l16 15M9.9 6.1A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.7 3.6M6.4 8A17.4 17.4 0 0 0 2.5 12S6 18.5 12 18.5a9.7 9.7 0 0 0 3.3-.6" />
    </>
  ),
  folder: <path d="M3 7.5A2 2 0 0 1 5 5.5h3.6l1.8 2.2H19a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
  film: (
    <>
      <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
      <path d="M8 4.5v15M16 4.5v15M3 9.5h5M3 14.5h5M16 9.5h5M16 14.5h5" />
    </>
  ),
  music: (
    <>
      <circle cx="7" cy="17.5" r="3" />
      <circle cx="18" cy="15" r="3" />
      <path d="M10 17.5V6l11-2.5V15" />
    </>
  ),
  cloud: <path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9.7a4.4 4.4 0 0 1-.6 8.8z" />,
  sparkles: <path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />,
  spark: <path d="M12 3.5l2 5.6 5.5 1.9-5.5 1.9-2 5.6-2-5.6L4.5 11l5.5-1.9z" />,
  arrowRight: <path d="M4 12h15m0 0-5.5-5.5M19 12l-5.5 5.5" />,
  more: (
    <>
      <circle cx="6" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="18" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </>
  ),
  upload: <path d="M12 20V8m0 0 4.2 4.2M12 8 7.8 12.2M4 5.5V4h16v1.5" />,
  pin: (
    <>
      <path d="M12 21s6-6.1 6-10.5a6 6 0 1 0-12 0C6 14.9 12 21 12 21z" />
      <circle cx="12" cy="10.5" r="2.3" />
    </>
  ),
  shield: <path d="M12 3 5 6v6c0 4.4 3 7.7 7 9 4-1.3 7-4.6 7-9V6z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2v2.4M12 19.6V22M2 12h2.4M19.6 12H22M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M19.1 4.9l-1.7 1.7M6.6 17.4l-1.7 1.7" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />,
  palette: (
    <>
      <path d="M12 21a9 9 0 1 1 9-9c0 2.2-1.8 3.4-3.6 3.4h-1.6a1.9 1.9 0 0 0-1.4 3.2A1.9 1.9 0 0 1 12 21z" />
      <circle cx="8" cy="10" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="12" cy="7.5" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="16" cy="10" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  bell: (
    <>
      <path d="M18 15.5V11a6 6 0 1 0-12 0v4.5L4.5 18h15z" />
      <path d="M10 21h4" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
    </>
  ),
  storage: (
    <>
      <ellipse cx="12" cy="6" rx="8" ry="3" />
      <path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
    </>
  ),
  network: <path d="M12 21v-7M5 4h14M7.5 4v5.5a4.5 4.5 0 0 0 9 0V4M3 21h18" />,
  wifi: <path d="M2.5 8.5a15 15 0 0 1 19 0M5.5 12a10.5 10.5 0 0 1 13 0M8.8 15.5a5.6 5.6 0 0 1 6.4 0M12 19.5h.01" />,
  kids: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 10h.01M15.5 10h.01M8.5 14.5a4.5 4.5 0 0 0 7 0" />
    </>
  ),
  star: <path d="m12 3.5 2.7 5.6 6.1.8-4.5 4.2 1.2 6-5.5-3-5.5 3 1.2-6L3.2 9.9l6.1-.8z" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5V12l3.5 2" />
    </>
  ),
  history: (
    <>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1M3.5 4.5V10H9" />
      <path d="M12 8v4.5l3 1.8" />
    </>
  ),
  rotate: <path d="M20 12a8 8 0 1 1-2.4-5.7M20 4.5V10h-5.5" />,
  grid: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
    </>
  ),
  filter: <path d="M3.5 5.5h17l-6.5 7.5v6l-4-2v-4z" />,
  skipBack: (
    <>
      <path d="M18 5.5v13l-9-6.5z" fill="currentColor" stroke="none" />
      <path d="M6 5v14" />
    </>
  ),
  skipForward: (
    <>
      <path d="M6 5.5v13l9-6.5z" fill="currentColor" stroke="none" />
      <path d="M18 5v14" />
    </>
  ),
  rewind: <path d="M11 6.5v11L3 12zM21 6.5v11L13 12z" />,
  forward: <path d="M13 6.5v11l8-5.5zM3 6.5v11l8-5.5z" />,
  link: <path d="M10 13.5a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 1 0-5.7-5.7l-1.4 1.4M14 10.5a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 1 0 5.7 5.7l1.4-1.4" />,
  trending: <path d="m3 17 6-6 4 4 8-8M21 7h-5.5M21 7v5.5" />,
  tv: (
    <>
      <rect x="2.5" y="6.5" width="19" height="12" rx="2.5" />
      <path d="m8 3 4 3.5L16 3" />
    </>
  ),
  logout: <path d="M15 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-2M10 12h11m0 0-3.5-3.5M21 12l-3.5 3.5" />,
  key: (
    <>
      <circle cx="8" cy="8" r="4" />
      <path d="m11 11 9 9M17 17l2-2M14 14l2-2" />
    </>
  ),
  scissors: (
    <>
      <circle cx="6" cy="6" r="2.6" />
      <circle cx="6" cy="18" r="2.6" />
      <path d="M8.2 7.6 20 18M8.2 16.4 20 6" />
    </>
  ),
  aspect: (
    <>
      <rect x="2.5" y="5.5" width="19" height="13" rx="2" />
      <path d="M7 12h10M12 9v6" />
    </>
  ),
  audio: <path d="M4 10v4M8 6.5v11M12 9v6M16 5v14M20 9.5v5" />,
  equalizer: <path d="M6 20V9M6 5V3M12 20v-8M12 8V3M18 20v-4M18 12V3M3 9h6M9 8h6M15 12h6" />,
  add: <path d="M12 5v14M5 12h14" />,
  remove: <path d="M5 12h14" />,
  playlist: <path d="M4 6.5h11M4 12h11M4 17.5h7M18.5 12v7.5M18.5 12l3-1v7.5" />,
  bedtime: <path d="M13 3.5a8.5 8.5 0 1 0 7.5 12.2A7 7 0 0 1 13 3.5z" />,
};

export function Icon({
  name,
  size = 20,
  strokeWidth = 1.8,
  className,
  style,
}: {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
      focusable="false"
    >
      {P[name] || P.film}
    </svg>
  );
}
