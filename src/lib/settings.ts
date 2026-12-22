import { DEFAULT_KEYS, type KeyMap } from "@/engine/input";

export interface TouchBtn { x: number; y: number; s: number }
export type TouchId = "stick" | "kick" | "pass" | "dash" | "emote";
export type TouchLayout = Record<TouchId, TouchBtn>;
export const DEFAULT_TOUCH: TouchLayout = {
  stick: { x: 14, y: 70, s: 1 }, kick: { x: 89, y: 68, s: 1.15 }, pass: { x: 75, y: 80, s: 0.9 }, dash: { x: 91, y: 40, s: 0.95 }, emote: { x: 58, y: 88, s: 0.7 },
};
export interface Settings {
  music: number; sfx: number; crowd: number; quality: "low" | "medium" | "high"; sens: number; vibration: boolean; lang: "pt" | "en" | "es";
  camMode: "follow" | "full"; camZoom: number; camTilt: number; camShake: boolean; mouseAim: boolean; aimAssist: number; showNames: boolean;
  colorblind: boolean; highContrast: boolean; bigText: boolean; reduceMotion: boolean; touch: TouchLayout; touchOpacity: number; keys: KeyMap;
}
export const DEFAULT_SETTINGS: Settings = {
  music: 0.5, sfx: 0.8, crowd: 0.6, quality: "high", sens: 1, vibration: true, lang: "pt", camMode: "follow", camZoom: 1, camTilt: 0.78, camShake: true,
  mouseAim: false, aimAssist: 0.5, showNames: true, colorblind: false, highContrast: false, bigText: false, reduceMotion: false,
  touch: DEFAULT_TOUCH, touchOpacity: 0.8, keys: DEFAULT_KEYS,
};
const KEY = "bb_settings_v1";
export function loadSettings(): Settings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    const s = { ...DEFAULT_SETTINGS, ...(raw || {}), touch: { ...DEFAULT_TOUCH, ...(raw?.touch || {}) }, keys: { ...DEFAULT_KEYS, ...(raw?.keys || {}) } };
    if (!raw && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) s.quality = "medium";
    if (!raw) { const l = navigator.language.slice(0, 2); if (l === "en" || l === "es") s.lang = l; }
    return s;
  } catch { return DEFAULT_SETTINGS; }
}
export function persistSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* quota */ } }
