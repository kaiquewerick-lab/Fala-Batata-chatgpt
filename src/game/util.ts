// Utilitários puros compartilhados entre cliente e servidor.
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function slug(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export const DAY_MS = 86400000;
export const dayIndex = (ms = Date.now()) => Math.floor(ms / DAY_MS);
// semana começa na segunda (epoch 1970-01-01 foi quinta -> +3)
export const weekIndex = (ms = Date.now()) => Math.floor((dayIndex(ms) + 3) / 7);
export const dayKey = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 10);
export const seasonIdOf = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 7);
export const msToNextDay = (ms = Date.now()) => DAY_MS - (ms % DAY_MS);
export const msToNextWeek = (ms = Date.now()) => {
  const next = (weekIndex(ms) + 1) * 7 - 3;
  return next * DAY_MS - ms;
};

export function shuffle<T>(arr: T[], rnd: () => number) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const fmt = (n: number) => n.toLocaleString("pt-BR");

export function fmtTime(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}:${String(ss).padStart(2, "0")}`;
}
