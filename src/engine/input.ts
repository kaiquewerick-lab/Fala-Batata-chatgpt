import { emptyInput, type InputState } from "./physics";

export interface KeyMap { kick: string; pass: string; dash: string; emote: string }
export const DEFAULT_KEYS: KeyMap = { kick: "Space", pass: "KeyK", dash: "ShiftLeft", emote: "KeyE" };
export const keyLabel = (c: string) => c.replace("Key", "").replace("Digit", "").replace("Left", " ←").replace("Right", " →").replace("Arrow", "Seta ").replace("Space", "Espaço");

export class InputController {
  keys = new Set<string>();
  touch = { mx: 0, my: 0, kick: false, pass: 0, dash: 0, emo: 0, emoSlot: 0 };
  mouse = { x: 0, y: 0, down: false, active: false };
  private passN = 0; private dashN = 0; private emoN = 0; private emoSlot = 0; private lastEmoCycle = 0;
  private padPrev = [false, false, false, false];
  mapping: KeyMap = DEFAULT_KEYS; mouseAim = false; sens = 1; emoteSlots: number[] = [0];
  private el: HTMLElement | null = null; private cleanup: (() => void) | null = null;

  attach(el: HTMLElement) {
    this.el = el;
    const kd = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code) && !e.repeat) {
        if (e.code === this.mapping.pass) this.passN++;
        if (e.code === this.mapping.dash || e.code === "ShiftRight") this.dashN++;
        if (e.code === this.mapping.emote) this.cycleEmote();
        if (/^Digit[1-4]$/.test(e.code)) this.emote(Number(e.code.slice(5)) - 1);
      }
      this.keys.add(e.code);
    };
    const ku = (e: KeyboardEvent) => this.keys.delete(e.code);
    const blur = () => { this.keys.clear(); this.mouse.down = false; };
    const mm = (e: MouseEvent) => { const r = el.getBoundingClientRect(); this.mouse.x = e.clientX - r.left; this.mouse.y = e.clientY - r.top; this.mouse.active = true; };
    const md = (e: MouseEvent) => { if (e.button === 0) this.mouse.down = true; if (e.button === 2) this.passN++; };
    const mu = (e: MouseEvent) => { if (e.button === 0) this.mouse.down = false; };
    const cm = (e: Event) => e.preventDefault();
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku); window.addEventListener("blur", blur);
    el.addEventListener("mousemove", mm); el.addEventListener("mousedown", md); window.addEventListener("mouseup", mu); el.addEventListener("contextmenu", cm);
    this.cleanup = () => {
      window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); window.removeEventListener("blur", blur);
      el.removeEventListener("mousemove", mm); el.removeEventListener("mousedown", md); window.removeEventListener("mouseup", mu); el.removeEventListener("contextmenu", cm);
    };
  }
  detach() { this.cleanup?.(); this.cleanup = null; this.keys.clear(); }
  emote(slot: number) { this.emoSlot = slot; this.emoN++; }
  cycleEmote() {
    const s = this.emoteSlots; if (!s.length) return;
    const idx = s.indexOf(this.lastEmoCycle); this.lastEmoCycle = s[(idx + 1) % s.length]; this.emote(this.lastEmoCycle);
  }
  touchEmote() { this.cycleEmote(); }

  /** aim: vetor do jogador até o mouse no mundo (opcional). */
  read(aim?: { dx: number; dy: number } | null): InputState {
    const s = emptyInput(), k = this.keys;
    let mx = (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) - (k.has("KeyA") || k.has("ArrowLeft") ? 1 : 0);
    let my = (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0) - (k.has("KeyW") || k.has("ArrowUp") ? 1 : 0);
    let kick = k.has(this.mapping.kick) || k.has("KeyJ") || this.mouse.down || this.touch.kick;
    // gamepad
    const pad = typeof navigator !== "undefined" && navigator.getGamepads ? Array.from(navigator.getGamepads()).find((g) => g && g.connected) : null;
    if (pad) {
      const ax = Math.abs(pad.axes[0]) > 0.15 ? pad.axes[0] : 0, ay = Math.abs(pad.axes[1]) > 0.15 ? pad.axes[1] : 0;
      mx += ax; my += ay;
      const b = [pad.buttons[0]?.pressed, pad.buttons[2]?.pressed, pad.buttons[1]?.pressed || pad.buttons[5]?.pressed, pad.buttons[3]?.pressed];
      if (b[0]) kick = true;
      if (b[1] && !this.padPrev[1]) this.passN++;
      if (b[2] && !this.padPrev[2]) this.dashN++;
      if (b[3] && !this.padPrev[3]) this.cycleEmote();
      this.padPrev = b.map(Boolean);
    }
    const l = Math.hypot(mx, my);
    if (l > 1) { mx /= l; my /= l; }
    mx += this.touch.mx * this.sens; my += this.touch.my * this.sens;
    const l2 = Math.hypot(mx, my);
    if (l2 > 1) { mx /= l2; my /= l2; }
    s.mx = mx; s.my = my; s.kick = kick;
    if (this.mouseAim && aim && this.mouse.active) { s.hasAim = true; s.ax = aim.dx; s.ay = aim.dy; }
    s.pass = this.passN + this.touch.pass; s.dash = this.dashN + this.touch.dash;
    s.emo = this.emoN + this.touch.emo > 0 ? (this.emoN + this.touch.emo) * 10 + (this.touch.emo > 0 && this.emoN === 0 ? this.touch.emoSlot : this.emoSlot) : 0;
    return s;
  }
}
