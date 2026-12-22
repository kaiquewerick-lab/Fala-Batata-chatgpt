// @ts-nocheck
const __R = require("react"); __R.useSyncExternalStore = (_s: any, g: any) => g();
import { renderToString } from "react-dom/server";
import { ensurePlayer, buildState } from "/app/src/lib/server/core";
import { pool } from "/app/src/db";
import { useStore } from "/app/src/lib/store";
import { CATS } from "/app/src/game/catalog";
import Menu from "/app/src/ui/screens/Menu";
import Shop from "/app/src/ui/screens/Shop";
import Inventory from "/app/src/ui/screens/Inventory";
import Quests from "/app/src/ui/screens/Quests";
import Profile from "/app/src/ui/screens/Profile";
import Clubs from "/app/src/ui/screens/Clubs";
import Competitions from "/app/src/ui/screens/Competitions";
import Offline from "/app/src/ui/screens/Offline";
import Online from "/app/src/ui/screens/Online";
import Settings from "/app/src/ui/screens/Settings";
import Status from "/app/src/ui/screens/Status";
import Auth from "/app/src/ui/screens/Auth";
import Loading from "/app/src/ui/screens/Loading";
import ControlsEditor from "/app/src/ui/screens/ControlsEditor";
import GameScreen from "/app/src/ui/screens/GameScreen";
import { PreviewModal, ItemCard } from "/app/src/ui/ItemViews";
import { ITEMS } from "/app/src/game/catalog";

async function main() {
  const u = { uid: "test_ssr", name: "SSR Tester", email: "s@s.s", picture: "" };
  await ensurePlayer(u);
  const st: any = JSON.parse(JSON.stringify(await buildState(u.uid)));
  useStore.setState({ server: st, serverStatus: "ok", user: { uid: u.uid, name: u.name, email: u.email, photo: "" }, authReady: true });
  const tryR = (name: string, el: any) => { try { const h = renderToString(el); console.log("OK  ", name, h.length); } catch (e: any) { console.log("FAIL", name, e.message, e.stack?.split("\n").slice(1, 4).join(" | ")); } };
  tryR("Menu", <Menu />);
  for (const t of ["offers", "bundles", ...CATS.map((c) => c.id)]) { useStore.getState().setTab("shop", t); tryR("Shop:" + t, <Shop />); }
  tryR("Inventory", <Inventory />);
  for (const t of ["daily", "weekly", "ach", "pass", "event"]) { useStore.getState().setTab("quests", t); tryR("Quests:" + t, <Quests />); }
  tryR("Profile", <Profile />);
  for (const t of ["browse", "create", "invites", "ranking"]) { useStore.getState().setTab("clubs", t); tryR("Clubs:" + t, <Clubs />); }
  for (const t of ["ranked", "rankings", "season", "offline"]) { useStore.getState().setTab("comp", t); tryR("Comp:" + t, <Competitions />); }
  for (const t of ["quick", "cup", "league", "challenges"]) { useStore.getState().setTab("offline", t); tryR("Offline:" + t, <Offline />); }
  for (const t of ["quick", "rooms", "invites"]) { useStore.getState().setTab("online", t); tryR("Online:" + t, <Online />); }
  tryR("Settings", <Settings />); tryR("Status", <Status />); tryR("Auth", <Auth />); tryR("Loading", <Loading onDone={() => {}} />); tryR("Controls", <ControlsEditor />);
  useStore.setState({ setup: { kind: "offline", mode: "quick", teamSize: 2, oppSize: 2, diff: "normal", duration: 90, arena: "neon", role: "field", startScore: [0, 0], goalLimit: 0, knockout: false } });
  tryR("Game", <GameScreen />);
  let bad = 0; for (const it of ITEMS) { try { renderToString(<ItemCard item={it} onPreview={() => {}} price={it.price} />); renderToString(<PreviewModal item={it} onClose={() => {}} />); } catch (e: any) { bad++; console.log("FAIL item", it.id, e.message); } }
  console.log("items rendered, failures:", bad);
  await pool.query("delete from players where uid='test_ssr'"); await pool.query("delete from inventory where uid='test_ssr'"); await pool.end();
}
main().catch((e) => { console.error("FATAL", e); process.exit(1); });
