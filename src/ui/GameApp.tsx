"use client";
import { useCallback, useEffect, useRef } from "react";
import { audio } from "@/engine/audio";
import { refreshState } from "@/lib/api";
import { syncDirtyLoadout } from "@/lib/actions";
import { flushQueue, readQueue } from "@/lib/progress";
import { initSettings, useStore } from "@/lib/store";
import { startSocial, stopSocial, syncPublicProfile } from "@/lib/social";
import { watchAuth } from "@/online/auth";
import { ConfirmHost, Toasts } from "./kit";
import Auth from "./screens/Auth";
import Clubs from "./screens/Clubs";
import Competitions from "./screens/Competitions";
import ControlsEditor from "./screens/ControlsEditor";
import GameScreen from "./screens/GameScreen";
import Inventory from "./screens/Inventory";
import Loading from "./screens/Loading";
import Menu from "./screens/Menu";
import Offline from "./screens/Offline";
import Online from "./screens/Online";
import Profile from "./screens/Profile";
import Quests from "./screens/Quests";
import Settings from "./screens/Settings";
import Shop from "./screens/Shop";
import Status from "./screens/Status";

export default function GameApp() {
  const screen = useStore((s) => s.screen), settings = useStore((s) => s.settings), user = useStore((s) => s.user), serverOk = useStore((s) => s.serverStatus === "ok");
  const uid = useRef<string | null>(null);

  useEffect(() => { initSettings(); }, []);
  useEffect(() => {
    const h = document.documentElement;
    h.classList.toggle("bigtext", settings.bigText); h.classList.toggle("hc", settings.highContrast); h.classList.toggle("nomotion", settings.reduceMotion);
    audio.setVolumes(settings.music, settings.sfx, settings.crowd);
  }, [settings]);
  useEffect(() => {
    const unlock = () => { audio.init(); if (useStore.getState().screen !== "game") audio.startMusic("menu"); };
    window.addEventListener("pointerdown", unlock); window.addEventListener("keydown", unlock);
    return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
  }, []);
  useEffect(() => { if (screen !== "game") audio.startMusic("menu"); else audio.startMusic("game"); }, [screen]);

  const sync = useCallback(async () => {
    if (!useStore.getState().user || !useStore.getState().netOnline) return;
    const sent = await flushQueue(); await syncDirtyLoadout();
    if (sent.length) { await refreshState(); useStore.getState().toast(`${sent.length} resultado(s) offline sincronizado(s) com segurança.`, "ok", "cloud"); }
  }, []);
  // autenticação Firebase
  useEffect(() => {
    useStore.getState().setPending(readQueue().length);
    useStore.getState().setNetOnline(navigator.onLine);
    let unsub: (() => void) | undefined;
    try {
      unsub = watchAuth(async (u) => {
        const st = useStore.getState();
        if (u) {
          st.setUser({ uid: u.uid, name: u.displayName || u.email?.split("@")[0] || "Jogador", email: u.email || "", photo: u.photoURL || "" }); st.setGuest(false); uid.current = u.uid;
          st.setServer(st.server, "loading");
          st.setAuthReady(true);
          const s = await refreshState();
          if (s) { startSocial(u.uid, s.player.name); void syncPublicProfile({ uid: u.uid, name: s.player.name, photo: s.player.photo, tag: s.player.tag, bio: s.player.bio, region: s.player.region, level: s.player.level }).catch(() => undefined); await sync(); }
          else startSocial(u.uid, u.displayName || "Jogador");
          const cur = useStore.getState();
          if (cur.screen === "auth") cur.go("menu");
        } else {
          st.setUser(null); stopSocial(); st.setServer(null, "idle"); uid.current = null; st.setAuthReady(true);
          if (st.screen !== "loading" && st.screen !== "auth" && !st.guest && st.screen !== "game") st.go("auth");
        }
      });
    } catch (e) { useStore.getState().setAuthReady(true); useStore.getState().toast(`Firebase indisponível: ${(e as Error).message}`, "err"); }
    const on = () => { useStore.getState().setNetOnline(true); void sync(); }, off = () => useStore.getState().setNetOnline(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    const iv = setInterval(() => { if (readQueue().length) void sync(); }, 30000);
    return () => { unsub?.(); window.removeEventListener("online", on); window.removeEventListener("offline", off); clearInterval(iv); };
  }, [sync]);
  useEffect(() => { if (user && serverOk) void sync(); }, [user, serverOk, sync]);

  const done = useCallback(() => {
    const st = useStore.getState();
    if (st.screen !== "loading") return;
    const guest = typeof localStorage !== "undefined" && localStorage.getItem("bb_guest") === "1";
    if (st.user) st.go("menu"); else if (guest) { st.setGuest(true); st.go("menu"); } else st.go("auth");
  }, []);
  useEffect(() => { const t = setTimeout(done, 9000); return () => clearTimeout(t); }, [done]);

  return (
    <>
      <div className="bb-bg">
        <div className="bb-orb" style={{ width: 340, height: 340, left: "6%", top: "12%", background: "radial-gradient(circle,#22d3ee55,transparent 70%)" }} />
        <div className="bb-orb" style={{ width: 420, height: 420, right: "4%", top: "30%", background: "radial-gradient(circle,#e879f955,transparent 70%)", animationDelay: "-5s" }} />
        <div className="bb-orb" style={{ width: 300, height: 300, left: "40%", bottom: "-6%", background: "radial-gradient(circle,#fbbf2444,transparent 70%)", animationDelay: "-9s" }} />
      </div>
      <div key={screen} className="contents">
        {screen === "loading" && <Loading onDone={done} />}
        {screen === "auth" && <Auth />}
        {screen === "menu" && <Menu />}
        {screen === "shop" && <Shop />}
        {screen === "inventory" && <Inventory />}
        {screen === "profile" && <Profile />}
        {screen === "quests" && <Quests />}
        {screen === "clubs" && <Clubs />}
        {screen === "competitions" && <Competitions />}
        {screen === "online" && <Online />}
        {screen === "offline" && <Offline />}
        {screen === "settings" && <Settings />}
        {screen === "controls" && <ControlsEditor />}
        {screen === "status" && <Status />}
        {screen === "game" && <GameScreen />}
      </div>
      <Toasts />
      <ConfirmHost />
    </>
  );
}
