import type { ReactNode } from "react";

const P: Record<string, ReactNode> = {
  disc: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3" /><path d="M12 3a9 9 0 0 1 9 9" /></>,
  burst: <path d="M12 2l2.2 6.3L21 9l-5 4.3 1.5 6.7L12 16.5 6.5 20 8 13.3 3 9l6.8-.7z" />,
  trail: <><path d="M3 17c4 0 4-10 9-10s4 10 9 10" /><circle cx="19" cy="17" r="1.3" /><circle cx="5" cy="17" r="1" /></>,
  crown: <path d="M3 18h18l-1.5-10-4.5 4-3-6-3 6-4.5-4z" />,
  dance: <><circle cx="12" cy="5" r="2" /><path d="M12 8v6l-4 6M12 14l4 6M7 10l5-2 5 2" /></>,
  smile: <><circle cx="12" cy="12" r="9" /><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" /></>,
  gift: <><rect x="3" y="8" width="18" height="4" /><path d="M12 8v13M5 12v9h14v-9M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5" /></>,
  bolt: <path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  star: <path d="M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.600 5.800 21.100l1.400-7L2 9.300l7-.8z" />,
  shop: <><path d="M3 9l1-5h16l1 5M4 9v11h16V9M9 20v-6h6v6" /><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" /></>,
  bag: <><path d="M5 8h14l-1 13H6z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></>,
  users: <><circle cx="9" cy="8" r="3.500" /><path d="M2 20c0-3.500 3-5.500 7-5.500s7 2 7 5.500M16 5a3.500 3.500 0 0 1 0 7M18 14.500c2.500.8 4 2.600 4 5.500" /></>,
  trophy: <path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4v2a4 4 0 0 0 4 4M16 6h4v2a4 4 0 0 1-4 4M12 14v4M8 21h8" />,
  quests: <path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" />,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.900 4.900l2.100 2.100M17 17l2.100 2.100M4.900 19.100L7 17M17 7l2.100-2.100" /></>,
  play: <path d="M7 4l13 8-13 8z" />,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>,
  wifi: <path d="M2 9a15 15 0 0 1 20 0M5 12.500a10 10 0 0 1 14 0M8.500 16a5 5 0 0 1 7 0M12 20h.01" />,
  back: <path d="M15 5l-7 7 7 7" />,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  check: <path d="M5 12l5 5 9-10" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  flame: <path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z" />,
  shield: <path d="M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5z" />,
  swords: <path d="M14 4l6-1-1 6-9 9-3-1-1-3zM10 4L4 3l1 6 3 3M5 19l3-3M19 19l-3-3" />,
  bell: <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4" />,
  music: <><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></>,
  volume: <path d="M4 9v6h4l5 4V5L8 9zM16 8a5 5 0 0 1 0 8M19 5a9 9 0 0 1 0 14" />,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>,
  key: <><circle cx="8" cy="15" r="4" /><path d="M11 12l9-9M16 7l3 3" /></>,
  camera: <><path d="M4 8h3l2-3h6l2 3h3v12H4z" /><circle cx="12" cy="13" r="4" /></>,
  flag: <path d="M5 21V4M5 4h13l-3 4 3 4H5" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  refresh: <path d="M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5" />,
  cloud: <path d="M7 18a5 5 0 0 1-.500-10 6 6 0 0 1 11.500 1.500A4 4 0 0 1 17 18z" />,
  home: <path d="M3 11l9-8 9 8M5 10v10h14V10" />,
  heart: <path d="M12 21s-8-5-8-11a5 5 0 0 1 8-3 5 5 0 0 1 8 3c0 6-8 11-8 11z" />,
  paw: <><circle cx="6" cy="10" r="2" /><circle cx="10" cy="6" r="2" /><circle cx="14" cy="6" r="2" /><circle cx="18" cy="10" r="2" /><path d="M12 12c-3 0-5 3-5 5s2 3 5 2c3 1 5 0 5-2s-2-5-5-5z" /></>,
  wing: <path d="M3 5c6 0 10 4 10 9v5c-4 0-6-2-7-5-2-1-3-5-3-9zM13 10c3-3 6-4 8-4 0 5-3 8-8 9" />,
  skull: <><path d="M5 12a7 7 0 0 1 14 0v4l-3 1v3H8v-3l-3-1z" /><circle cx="9.500" cy="12" r="1.500" /><circle cx="14.500" cy="12" r="1.500" /></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M4 16V6a2 2 0 0 1 2-2h10" /></>,
  send: <path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14" />,
  pause: <path d="M8 5v14M16 5v14" />,
  fullscreen: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  bot: <><rect x="4" y="8" width="16" height="11" rx="3" /><path d="M12 4v4M9 13h.01M15 13h.01M9 17h6" /></>,
  tag: <path d="M3 12V4h8l10 10-8 8zM7.500 8h.01" />,
  link: <path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1" />,
  logout: <path d="M9 4H4v16h5M16 8l4 4-4 4M20 12H9" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.500h.01" /></>,
  hand: <path d="M7 11V5a1.500 1.500 0 0 1 3 0v5M10 10V3.500a1.500 1.500 0 0 1 3 0V10M13 10V5a1.500 1.500 0 0 1 3 0v7M16 12V8a1.500 1.500 0 0 1 3 0v7a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-3l-3-5a1.500 1.500 0 0 1 2.500-1.500L7 14" />,
};

export function Icon({ n, size = 20, className = "", stroke = 2.2, fill }: { n: string; size?: number; className?: string; stroke?: number; fill?: boolean }) {
  if (n === "coin") return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className}><defs><radialGradient id="gc" cx="35%" cy="30%"><stop offset="0" stopColor="#fff7bd" /><stop offset=".5" stopColor="#fbbf24" /><stop offset="1" stopColor="#b45309" /></radialGradient></defs><circle cx="12" cy="12" r="10" fill="url(#gc)" stroke="#78350f" strokeWidth="1.2" /><circle cx="12" cy="12" r="6.500" fill="none" stroke="#b45309" strokeWidth="1.200" /><path d="M12 8v8M9.500 10.500c0-1 1-1.500 2.500-1.500s2.500.7 2.500 1.600c0 2.200-5 1-5 3.300 0 .9 1 1.600 2.500 1.600s2.500-.6 2.500-1.500" fill="none" stroke="#92400e" strokeWidth="1.200" strokeLinecap="round" /></svg>
  );
  if (n === "gem") return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className}><defs><linearGradient id="gg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#a5f3fc" /><stop offset=".5" stopColor="#22d3ee" /><stop offset="1" stopColor="#6366f1" /></linearGradient></defs><path d="M6 3h12l4 6-10 13L2 9z" fill="url(#gg)" stroke="#1e3a8a" strokeWidth="1.200" strokeLinejoin="round" /><path d="M2 9h20M9 3l-2 6 5 13 5-13-2-6M7 9l5 13 5-13" fill="none" stroke="rgba(255,255,255,.55)" strokeWidth=".9" strokeLinejoin="round" /></svg>
  );
  if (n === "google") return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className}><path fill="#FFC107" d="M43.600 20.100H42V20H24v8h11.300A12 12 0 1 1 24 12c3 0 5.800 1.100 7.900 3l5.700-5.700A20 20 0 1 0 44 24c0-1.300-.1-2.600-.4-3.900z" /><path fill="#FF3D00" d="M6.300 14.700l6.600 4.800A12 12 0 0 1 24 12c3 0 5.800 1.100 7.900 3l5.700-5.700A20 20 0 0 0 6.300 14.700z" /><path fill="#4CAF50" d="M24 44c5.200 0 9.900-2 13.400-5.200l-6.200-5.200A12 12 0 0 1 12.700 28l-6.500 5A20 20 0 0 0 24 44z" /><path fill="#1976D2" d="M43.600 20.100H42V20H24v8h11.300a12 12 0 0 1-4.100 5.600l6.200 5.200C37 39.200 44 34 44 24c0-1.300-.1-2.600-.4-3.900z" /></svg>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" className={className}>{P[n] ?? P.info}</svg>
  );
}
