import { boolean, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp } from "drizzle-orm/pg-core";

// Camada autoritativa: toda alteração de moedas, gemas, inventário, XP e resultados passa por aqui,
// somente via rotas de servidor que verificam o ID token do Firebase.
export const players = pgTable("players", {
  uid: text("uid").primaryKey(),
  tag: text("tag").notNull().unique(),
  name: text("name").notNull(),
  photo: text("photo").notNull().default(""),
  bio: text("bio").notNull().default(""),
  region: text("region").notNull().default("BR"),
  coins: integer("coins").notNull().default(500),
  gems: integer("gems").notNull().default(25),
  xp: integer("xp").notNull().default(0),
  seasonId: text("season_id").notNull().default(""),
  seasonXp: integer("season_xp").notNull().default(0),
  passPremium: text("pass_premium").notNull().default(""),
  rp: integer("rp").notNull().default(0),
  wins: integer("wins").notNull().default(0),
  losses: integer("losses").notNull().default(0),
  draws: integer("draws").notNull().default(0),
  goalsFor: integer("goals_for").notNull().default(0),
  goalsAgainst: integer("goals_against").notNull().default(0),
  matches: integer("matches").notNull().default(0),
  cleanSheets: integer("clean_sheets").notNull().default(0),
  loginStreak: integer("login_streak").notNull().default(0),
  lastLogin: text("last_login").notNull().default(""),
  boostCoins: integer("boost_coins").notNull().default(0),
  boostXp: integer("boost_xp").notNull().default(0),
  loadout: jsonb("loadout").notNull().default({}),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [index("players_rp_idx").on(t.rp), index("players_region_idx").on(t.region)]);

export const inventory = pgTable("inventory", {
  uid: text("uid").notNull(),
  itemId: text("item_id").notNull(),
  source: text("source").notNull().default("shop"),
  acquiredAt: timestamp("acquired_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.uid, t.itemId] })]);

export const purchases = pgTable("purchases", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull(),
  kind: text("kind").notNull(),
  refId: text("ref_id").notNull(),
  currency: text("currency").notNull(),
  price: integer("price").notNull(),
  offerKey: text("offer_key").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("purchases_uid_idx").on(t.uid)]);

// Chaves de idempotência: impedem duplicar recompensas (login diário, missões, passe, partidas offline...)
export const claims = pgTable("claims", {
  uid: text("uid").notNull(),
  key: text("key").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.uid, t.key] })]);

export const counters = pgTable("counters", {
  uid: text("uid").notNull(),
  key: text("key").notNull(),
  value: integer("value").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.uid, t.key] })]);

export const matchLog = pgTable("match_log", {
  uid: text("uid").notNull(),
  id: text("id").notNull(),
  mode: text("mode").notNull(),
  result: text("result").notNull(),
  gf: integer("gf").notNull(),
  ga: integer("ga").notNull(),
  duration: integer("duration").notNull(),
  coins: integer("coins").notNull().default(0),
  xp: integer("xp").notNull().default(0),
  rpDelta: integer("rp_delta").notNull().default(0),
  verified: boolean("verified").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.uid, t.id] }), index("match_log_uid_idx").on(t.uid, t.createdAt)]);

export const onlineMatches = pgTable("online_matches", {
  id: text("id").primaryKey(),
  hostUid: text("host_uid").notNull(),
  roomId: text("room_id").notNull(),
  mode: text("mode").notNull(),
  teamSize: integer("team_size").notNull(),
  duration: integer("duration").notNull(),
  home: jsonb("home").notNull(),
  away: jsonb("away").notNull(),
  clubHome: integer("club_home"),
  clubAway: integer("club_away"),
  status: text("status").notNull().default("live"),
  scoreHome: integer("score_home"),
  scoreAway: integer("score_away"),
  startedAt: timestamp("started_at").notNull().defaultNow(),
  finalizedAt: timestamp("finalized_at"),
});

export const matchReports = pgTable("match_reports", {
  matchId: text("match_id").notNull(),
  uid: text("uid").notNull(),
  sh: integer("sh").notNull(),
  sa: integer("sa").notNull(),
  stats: jsonb("stats").notNull().default({}),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.matchId, t.uid] })]);

export const clubs = pgTable("clubs", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  tag: text("tag").notNull().unique(),
  description: text("description").notNull().default(""),
  emblem: jsonb("emblem").notNull().default({}),
  ownerUid: text("owner_uid").notNull(),
  open: boolean("open").notNull().default(true),
  points: integer("points").notNull().default(0),
  wins: integer("wins").notNull().default(0),
  losses: integer("losses").notNull().default(0),
  draws: integer("draws").notNull().default(0),
  goalsFor: integer("goals_for").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const clubMembers = pgTable("club_members", {
  uid: text("uid").primaryKey(),
  clubId: integer("club_id").notNull(),
  role: text("role").notNull().default("member"),
  contributed: integer("contributed").notNull().default(0),
  joinedAt: timestamp("joined_at").notNull().defaultNow(),
}, (t) => [index("club_members_club_idx").on(t.clubId)]);

export const clubInvites = pgTable("club_invites", {
  clubId: integer("club_id").notNull(),
  uid: text("uid").notNull(),
  fromUid: text("from_uid").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.clubId, t.uid] })]);

export const clubMatches = pgTable("club_matches", {
  id: serial("id").primaryKey(),
  matchId: text("match_id").notNull().unique(),
  clubA: integer("club_a").notNull(),
  clubB: integer("club_b").notNull(),
  scoreA: integer("score_a").notNull(),
  scoreB: integer("score_b").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
