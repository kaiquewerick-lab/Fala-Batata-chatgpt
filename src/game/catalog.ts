import { dayIndex, hashStr, mulberry32, shuffle, slug, weekIndex } from "./util";

export type Rarity = "common" | "rare" | "epic" | "legendary" | "mythic" | "exclusive";
export const RARITIES: Record<Rarity, { label: string; color: string; order: number }> = {
  common: { label: "Comum", color: "#9ca3af", order: 0 },
  rare: { label: "Raro", color: "#38bdf8", order: 1 },
  epic: { label: "Épico", color: "#a855f7", order: 2 },
  legendary: { label: "Lendário", color: "#fbbf24", order: 3 },
  mythic: { label: "Mítico", color: "#f43f5e", order: 4 },
  exclusive: { label: "Exclusivo", color: "#22d3ee", order: 5 },
};

export type Cat = "disc" | "goalfx" | "trail" | "emote" | "accessory" | "celebration" | "special";
export const CATS: { id: Cat; label: string; icon: string }[] = [
  { id: "disc", label: "Discos", icon: "disc" },
  { id: "goalfx", label: "Efeitos de Gol", icon: "burst" },
  { id: "trail", label: "Trilhas", icon: "trail" },
  { id: "accessory", label: "Acessórios", icon: "crown" },
  { id: "celebration", label: "Animações", icon: "dance" },
  { id: "emote", label: "Emotes", icon: "smile" },
  { id: "special", label: "Especiais", icon: "gift" },
];

export type Pattern =
  | "plain" | "ring" | "stripes" | "star" | "hex" | "spiral" | "flame" | "bolt" | "checker" | "gear"
  | "petal" | "eye" | "skull" | "yin" | "wave" | "target" | "crown" | "cross" | "dots" | "diamond"
  | "heart" | "moon" | "snow";
export type Material = "matte" | "metal" | "glass" | "neon" | "holo";
export type DiscFxKind = "none" | "sparks" | "flames" | "bubbles" | "stars" | "electric" | "snow" | "petals" | "pixels" | "orbit";
export interface DiscDesign { p: Pattern; a: string; b: string; c: string; fx: DiscFxKind; mat: Material; pulse?: boolean }

export type GoalFxKind =
  | "confetti" | "fireworks" | "shockwave" | "lightning" | "fire" | "beam" | "stars" | "hearts" | "snow" | "petals"
  | "pixels" | "blackhole" | "meteors" | "galaxy" | "bubbles" | "coins" | "runes" | "sonic" | "aurora" | "vortex";
export type TrailKind = "line" | "dots" | "sparks" | "flame" | "rainbow" | "smoke" | "stars" | "bubbles" | "electric" | "petals" | "pixel" | "ghost";
export type AccKind = "halo" | "crown" | "horns" | "antenna" | "headphones" | "shades" | "wings" | "bow" | "sprout" | "mohawk" | "ears" | "tophat" | "partyhat" | "visor" | "spikes" | "orbit" | "laurel" | "cape";
export type CeleKind = "spin" | "jump" | "shake" | "pulse" | "dance" | "flip" | "rocket" | "glitch" | "float" | "yoyo";
export type Currency = "coins" | "gems";
export type Pal = [string, string, string];

export interface Item {
  id: string;
  cat: Cat;
  name: string;
  desc: string;
  rarity: Rarity;
  cur: Currency;
  price: number;
  src: "shop" | "starter" | "pass" | "event" | "ach";
  limited?: boolean;
  disc?: DiscDesign;
  fx?: { kind: GoalFxKind; pal: Pal };
  trail?: { kind: TrailKind; pal: [string, string] };
  emote?: { glyph: string; anim: "pop" | "shake" | "bounce" | "spin" };
  acc?: { kind: AccKind; color: string };
  cele?: { kind: CeleKind };
  special?: { kind: "frame" | "title" | "boost"; pal?: Pal; value?: string; boost?: "coins" | "xp"; charges?: number };
}

export const iid = (cat: Cat, name: string) => `${cat}:${slug(name)}`;
export const GEM_COIN_RATE = 40;

const BASE: Record<Cat, Partial<Record<Rarity, [Currency, number]>>> = {
  disc: { common: ["coins", 400], rare: ["coins", 1400], epic: ["coins", 4200], legendary: ["gems", 160], mythic: ["gems", 480] },
  goalfx: { common: ["coins", 300], rare: ["coins", 1000], epic: ["coins", 3200], legendary: ["gems", 130], mythic: ["gems", 400] },
  trail: { common: ["coins", 250], rare: ["coins", 800], epic: ["coins", 2600], legendary: ["gems", 110], mythic: ["gems", 320] },
  emote: { common: ["coins", 150], rare: ["coins", 500], epic: ["coins", 1600], legendary: ["gems", 80], mythic: ["gems", 200] },
  accessory: { common: ["coins", 300], rare: ["coins", 900], epic: ["coins", 2800], legendary: ["gems", 120], mythic: ["gems", 360] },
  celebration: { common: ["coins", 500], rare: ["coins", 700], epic: ["coins", 2200], legendary: ["gems", 100], mythic: ["gems", 300] },
  special: { common: ["coins", 400], rare: ["coins", 1200], epic: ["gems", 60], legendary: ["gems", 140], mythic: ["gems", 320] },
};

function priceFor(cat: Cat, rarity: Rarity, name: string): { cur: Currency; price: number } {
  const b = BASE[cat][rarity];
  if (!b) return { cur: "coins", price: 0 };
  const j = 0.9 + (hashStr(name) % 5) * 0.05;
  const step = b[0] === "gems" ? 5 : 10;
  return { cur: b[0], price: Math.max(step, Math.round((b[1] * j) / step) * step) };
}

const ITEMS_ARR: Item[] = [];
const LIMITED_NAMES = new Set([
  "Sakura Noturna", "Coroa de Ouro", "Cristal Ártico", "Caveira Neon", "Rainha das Neves", "Samurai Carmesim",
  "Era Glacial", "Jardim Encantado", "Cerejeira", "Cofre do Dragão", "Fênix Renascida", "Portal Cósmico",
]);
function add(cat: Cat, name: string, rarity: Rarity, desc: string, extra: Partial<Item>, src: Item["src"] = "shop") {
  const starter = src === "starter";
  const pr = starter || rarity === "exclusive" ? { cur: "coins" as Currency, price: 0 } : priceFor(cat, rarity, name);
  ITEMS_ARR.push({
    id: iid(cat, name), cat, name, desc, rarity, ...pr, src,
    limited: LIMITED_NAMES.has(name) || undefined, ...extra,
  });
}

// ---------------------------------------------------------------- DISCOS
type DD = [string, Rarity, Pattern, string, string, string, DiscFxKind?, Material?, ("starter" | "pass" | "event" | "ach")?];
const PAT_LABEL: Record<Pattern, string> = {
  plain: "liso", ring: "anéis concêntricos", stripes: "listras radiais", star: "estrela de cinco pontas", hex: "favo hexagonal",
  spiral: "espiral hipnótica", flame: "labaredas", bolt: "raios", checker: "xadrez polar", gear: "engrenagens", petal: "pétalas",
  eye: "olho vigilante", skull: "caveira", yin: "redemoinho yin-yang", wave: "ondas", target: "alvo", crown: "coroa", cross: "cruz",
  dots: "pontos", diamond: "diamantes", heart: "coração", moon: "lua crescente", snow: "cristal de gelo",
};
const MAT_LABEL: Record<Material, string> = { matte: "acabamento fosco", metal: "metal polido", glass: "vidro translúcido", neon: "brilho neon", holo: "holográfico" };
const DISCS: DD[] = [
  ["Clássico Azul", "common", "ring", "#2563eb", "#93c5fd", "#ffffff", "none", "matte", "starter"],
  ["Clássico Vermelho", "common", "ring", "#dc2626", "#fca5a5", "#ffffff", "none", "matte", "starter"],
  ["Verde Gramado", "common", "stripes", "#16a34a", "#bbf7d0", "#ffffff"],
  ["Laranja Cítrico", "common", "dots", "#f97316", "#fed7aa", "#ffffff"],
  ["Violeta Suave", "common", "target", "#7c3aed", "#ddd6fe", "#ffffff"],
  ["Amarelo Sol", "common", "cross", "#eab308", "#fef08a", "#422006"],
  ["Rosa Chiclete", "common", "dots", "#ec4899", "#fbcfe8", "#ffffff"],
  ["Grafite", "common", "checker", "#374151", "#9ca3af", "#f3f4f6"],
  ["Turquesa", "common", "wave", "#0d9488", "#99f6e4", "#ffffff"],
  ["Vinho", "common", "diamond", "#7f1d1d", "#fca5a5", "#fde68a"],
  ["Marinho", "common", "star", "#1e3a8a", "#60a5fa", "#ffffff"],
  ["Menta", "common", "hex", "#10b981", "#a7f3d0", "#064e3b"],
  ["Areia", "common", "spiral", "#d6a75b", "#fde7b0", "#78350f"],
  ["Prata Fosco", "common", "gear", "#9ca3af", "#e5e7eb", "#374151", "none", "metal"],
  ["Neon Ciano", "rare", "ring", "#06b6d4", "#67e8f9", "#ffffff", "sparks", "neon"],
  ["Neon Magenta", "rare", "star", "#d946ef", "#f5d0fe", "#ffffff", "sparks", "neon"],
  ["Chama Azul", "rare", "flame", "#1d4ed8", "#38bdf8", "#e0f2fe", "flames"],
  ["Trovão", "rare", "bolt", "#facc15", "#1e293b", "#ffffff", "electric"],
  ["Engrenagem Cobre", "rare", "gear", "#b45309", "#fbbf24", "#451a03", "none", "metal"],
  ["Pétala Rosa", "rare", "petal", "#f472b6", "#fce7f3", "#be185d", "petals"],
  ["Olho de Gato", "rare", "eye", "#84cc16", "#1a2e05", "#ecfccb"],
  ["Onda Marinha", "rare", "wave", "#0284c7", "#7dd3fc", "#ffffff", "bubbles"],
  ["Xadrez Ônix", "rare", "checker", "#0f172a", "#e2e8f0", "#64748b", "none", "metal"],
  ["Colmeia", "rare", "hex", "#f59e0b", "#451a03", "#fef3c7"],
  ["Vórtice Roxo", "rare", "spiral", "#6d28d9", "#c4b5fd", "#ffffff", "orbit"],
  ["Coração Pulsante", "rare", "heart", "#e11d48", "#fecdd3", "#ffffff", "none", "matte"],
  ["Lua Crescente", "rare", "moon", "#1e1b4b", "#fde047", "#c7d2fe", "stars"],
  ["Gelo Fino", "rare", "snow", "#67e8f9", "#ecfeff", "#0e7490", "snow", "glass"],
  ["Alvo Preciso", "rare", "target", "#b91c1c", "#ffffff", "#1f2937"],
  ["Cruz Templária", "rare", "cross", "#e5e7eb", "#b91c1c", "#7f1d1d", "none", "metal"],
  ["Dragão Esmeralda", "epic", "flame", "#059669", "#6ee7b7", "#022c22", "flames", "metal"],
  ["Plasma Elétrico", "epic", "bolt", "#3b82f6", "#a5f3fc", "#ffffff", "electric", "neon"],
  ["Yin-Yang Cósmico", "epic", "yin", "#0f172a", "#f8fafc", "#a78bfa", "orbit"],
  ["Rubi Real", "epic", "diamond", "#be123c", "#fda4af", "#fff1f2", "stars", "glass"],
  ["Sakura Noturna", "epic", "petal", "#831843", "#f9a8d4", "#fdf2f8", "petals"],
  ["Caveira Neon", "epic", "skull", "#a3e635", "#1a2e05", "#ecfccb", "sparks", "neon"],
  ["Coroa de Ouro", "epic", "crown", "#ca8a04", "#fde047", "#713f12", "stars", "metal"],
  ["Tempestade Solar", "epic", "spiral", "#f97316", "#fde047", "#7c2d12", "flames", "neon"],
  ["Cristal Ártico", "epic", "snow", "#38bdf8", "#e0f2fe", "#0c4a6e", "snow", "glass"],
  ["Matrix Pixel", "epic", "checker", "#22c55e", "#052e16", "#bbf7d0", "pixels", "neon"],
  ["Olho do Vazio", "epic", "eye", "#7c3aed", "#000000", "#e9d5ff", "orbit", "neon"],
  ["Engrenagem Steampunk", "epic", "gear", "#92400e", "#fcd34d", "#1c1917", "sparks", "metal"],
  ["Onda Profunda", "epic", "wave", "#1d4ed8", "#67e8f9", "#eff6ff", "bubbles", "glass"],
  ["Alvo Carmesim", "epic", "target", "#ef4444", "#fecaca", "#450a0a", "sparks", "neon"],
  ["Fênix Dourada", "legendary", "flame", "#f59e0b", "#dc2626", "#fef08a", "flames", "holo"],
  ["Galáxia Viva", "legendary", "spiral", "#312e81", "#a78bfa", "#f0abfc", "stars", "holo"],
  ["Imperador Sombrio", "legendary", "crown", "#111827", "#a855f7", "#fde047", "orbit", "metal"],
  ["Trovão de Zeus", "legendary", "bolt", "#fde047", "#1d4ed8", "#ffffff", "electric", "holo"],
  ["Dragão de Jade", "legendary", "flame", "#047857", "#34d399", "#fef9c3", "flames", "metal"],
  ["Rainha das Neves", "legendary", "snow", "#bae6fd", "#818cf8", "#ffffff", "snow", "holo"],
  ["Samurai Carmesim", "legendary", "eye", "#7f1d1d", "#fca5a5", "#fbbf24", "petals", "metal"],
  ["Cyber Reaper", "legendary", "skull", "#06b6d4", "#0f172a", "#f0abfc", "pixels", "neon"],
  ["Sol Eterno", "legendary", "star", "#fbbf24", "#ea580c", "#ffffff", "sparks", "holo"],
  ["Lótus Celestial", "legendary", "petal", "#a78bfa", "#f0abfc", "#fef9c3", "orbit", "holo"],
  ["Singularidade", "mythic", "spiral", "#050510", "#a78bfa", "#38bdf8", "orbit", "holo"],
  ["Aurora Divina", "mythic", "wave", "#34d399", "#818cf8", "#f472b6", "stars", "holo"],
  ["Titã Prismático", "mythic", "diamond", "#f0abfc", "#67e8f9", "#fde047", "sparks", "holo"],
  ["Ragnarok", "mythic", "bolt", "#ef4444", "#fde047", "#1e293b", "flames", "holo"],
  ["Coração do Cosmos", "mythic", "heart", "#ec4899", "#6366f1", "#ffffff", "stars", "holo"],
  ["Imortal", "mythic", "skull", "#e5e7eb", "#7c3aed", "#22d3ee", "orbit", "holo"],
  ["Disco Fundador", "exclusive", "crown", "#facc15", "#ffffff", "#92400e", "stars", "holo", "ach"],
  ["Campeão da Temporada", "exclusive", "star", "#22d3ee", "#a78bfa", "#ffffff", "orbit", "holo", "pass"],
  ["Eclipse Real", "exclusive", "moon", "#0b0b1f", "#facc15", "#fb7185", "flames", "holo", "event"],
  ["Troféu Lendário", "exclusive", "cross", "#fde047", "#f59e0b", "#7c2d12", "sparks", "holo", "ach"],
];
const RDESC: Record<Rarity, string> = {
  common: "Um visual limpo para entrar em campo.", rare: "Design marcante com detalhes especiais.",
  epic: "Efeitos visuais impressionantes que chamam atenção.", legendary: "Acabamento premiado e aura inconfundível.",
  mythic: "Um artefato raro que poucos jogadores possuem.", exclusive: "Item exclusivo — não pode ser comprado.",
};
for (const [name, r, p, a, b, c, fx = "none", mat = "matte", src] of DISCS) {
  add("disc", name, r, `${RDESC[r]} Padrão de ${PAT_LABEL[p]} com ${MAT_LABEL[mat]}.`, {
    disc: { p, a, b, c, fx, mat, pulse: p === "heart" },
  }, src ?? "shop");
}

// ---------------------------------------------------------------- EFEITOS DE GOL
type FD = [string, Rarity, GoalFxKind, Pal, ("starter" | "pass" | "event" | "ach")?];
const FX_DESC: Record<GoalFxKind, string> = {
  confetti: "Uma explosão de confetes coloridos cobre o estádio.", fireworks: "Fogos de artifício estouram sobre a arena.",
  shockwave: "Ondas de choque expansivas varrem o gramado.", lightning: "Raios caem do céu direto na meta.",
  fire: "Colunas de fogo irrompem do gol.", beam: "Um feixe de energia atravessa o campo.",
  stars: "Estrelas despencam em chuva brilhante.", hearts: "Corações flutuam por toda a arquibancada.",
  snow: "Uma nevasca congelante cai sobre o estádio.", petals: "Pétalas dançam ao vento da comemoração.",
  pixels: "Pixels retrô se desmancham em glitch.", blackhole: "Um buraco negro engole a luz do gol.",
  meteors: "Meteoros incandescentes cruzam o céu.", galaxy: "Uma galáxia inteira se forma sobre a rede.",
  bubbles: "Bolhas brilhantes sobem da rede.", coins: "Uma chuva de moedas de ouro cai no campo.",
  runes: "Runas místicas giram em um selo arcano.", sonic: "Anéis sônicos distorcem o ar.",
  aurora: "Cortinas de aurora iluminam a arena.", vortex: "Um vórtice de energia suga o estádio.",
};
const FXS: FD[] = [
  ["Festa de Confete", "common", "confetti", ["#f43f5e", "#38bdf8", "#facc15"], "starter"],
  ["Chuva Dourada", "rare", "confetti", ["#fbbf24", "#f59e0b", "#fef3c7"]],
  ["Carnaval Neon", "epic", "confetti", ["#22d3ee", "#e879f9", "#a3e635"]],
  ["Fogos de Artifício", "common", "fireworks", ["#f43f5e", "#facc15", "#38bdf8"]],
  ["Grande Finale", "rare", "fireworks", ["#34d399", "#60a5fa", "#fbbf24"]],
  ["Réveillon Estelar", "epic", "fireworks", ["#f0abfc", "#fde047", "#67e8f9"]],
  ["Supernova Fest", "legendary", "fireworks", ["#ffffff", "#fb923c", "#a78bfa"]],
  ["Onda de Choque", "common", "shockwave", ["#38bdf8", "#e0f2fe", "#0369a1"]],
  ["Pulso Sísmico", "rare", "shockwave", ["#f59e0b", "#fde68a", "#78350f"]],
  ["Big Bang", "epic", "shockwave", ["#f472b6", "#ffffff", "#7c3aed"]],
  ["Raio Azul", "rare", "lightning", ["#60a5fa", "#ffffff", "#1d4ed8"]],
  ["Tempestade Roxa", "epic", "lightning", ["#c084fc", "#f5d0fe", "#6b21a8"]],
  ["Fúria de Zeus", "legendary", "lightning", ["#fde047", "#ffffff", "#f59e0b"]],
  ["Chamas do Gol", "common", "fire", ["#f97316", "#fde047", "#b91c1c"]],
  ["Explosão Vulcânica", "rare", "fire", ["#ef4444", "#fb923c", "#450a0a"]],
  ["Inferno Carmesim", "epic", "fire", ["#be123c", "#fb7185", "#1f0000"]],
  ["Fênix Renascida", "legendary", "fire", ["#fbbf24", "#ef4444", "#fff7ed"]],
  ["Feixe de Energia", "rare", "beam", ["#22d3ee", "#ecfeff", "#0e7490"]],
  ["Canhão Orbital", "epic", "beam", ["#a3e635", "#f7fee7", "#365314"]],
  ["Laser Arco-Íris", "legendary", "beam", ["#f43f5e", "#facc15", "#38bdf8"]],
  ["Chuva de Estrelas", "common", "stars", ["#fde047", "#fef9c3", "#f59e0b"]],
  ["Constelação", "rare", "stars", ["#93c5fd", "#ffffff", "#6366f1"]],
  ["Estrela Cadente", "epic", "stars", ["#f0abfc", "#fde047", "#22d3ee"]],
  ["Corações", "common", "hearts", ["#fb7185", "#fecdd3", "#e11d48"]],
  ["Amor Eterno", "rare", "hearts", ["#f472b6", "#fbcfe8", "#a21caf"]],
  ["Nevasca", "rare", "snow", ["#e0f2fe", "#7dd3fc", "#ffffff"]],
  ["Cristais de Gelo", "epic", "snow", ["#67e8f9", "#ecfeff", "#0e7490"]],
  ["Era Glacial", "legendary", "snow", ["#bfdbfe", "#ffffff", "#6366f1"]],
  ["Pétalas de Sakura", "rare", "petals", ["#f9a8d4", "#fce7f3", "#ec4899"]],
  ["Jardim Encantado", "epic", "petals", ["#a7f3d0", "#fef08a", "#f0abfc"]],
  ["Pixel Party", "common", "pixels", ["#22c55e", "#facc15", "#38bdf8"]],
  ["Glitch Arcade", "rare", "pixels", ["#f43f5e", "#22d3ee", "#ffffff"]],
  ["Matrix", "epic", "pixels", ["#22c55e", "#bbf7d0", "#052e16"]],
  ["Buraco Negro", "legendary", "blackhole", ["#a78bfa", "#ffffff", "#0b0b1a"]],
  ["Singularidade Zero", "mythic", "blackhole", ["#f43f5e", "#fbbf24", "#000000"]],
  ["Chuva de Meteoros", "epic", "meteors", ["#fb923c", "#fde68a", "#7c2d12"]],
  ["Impacto Final", "legendary", "meteors", ["#ef4444", "#fde047", "#1c1917"]],
  ["Apocalipse", "mythic", "meteors", ["#dc2626", "#fb923c", "#fef3c7"]],
  ["Galáxia Espiral", "epic", "galaxy", ["#818cf8", "#f0abfc", "#38bdf8"]],
  ["Nebulosa Real", "legendary", "galaxy", ["#c084fc", "#fb7185", "#fde047"]],
  ["Universo em Expansão", "mythic", "galaxy", ["#22d3ee", "#f472b6", "#fef08a"]],
  ["Bolhas de Sabão", "common", "bubbles", ["#7dd3fc", "#f0abfc", "#ffffff"]],
  ["Oceano Profundo", "rare", "bubbles", ["#0ea5e9", "#67e8f9", "#1e3a8a"]],
  ["Chuva de Moedas", "rare", "coins", ["#fbbf24", "#fde68a", "#b45309"]],
  ["Cofre do Dragão", "epic", "coins", ["#f59e0b", "#ef4444", "#fef08a"]],
  ["Runas Antigas", "epic", "runes", ["#34d399", "#a7f3d0", "#064e3b"]],
  ["Selo Arcano", "legendary", "runes", ["#a78bfa", "#fde047", "#312e81"]],
  ["Estrondo Sônico", "rare", "sonic", ["#e5e7eb", "#38bdf8", "#1e293b"]],
  ["Anéis de Plasma", "epic", "sonic", ["#f472b6", "#22d3ee", "#a3e635"]],
  ["Distorção Temporal", "legendary", "sonic", ["#818cf8", "#fde047", "#0f172a"]],
  ["Aurora Boreal", "epic", "aurora", ["#34d399", "#60a5fa", "#c084fc"]],
  ["Véu Celestial", "legendary", "aurora", ["#f0abfc", "#67e8f9", "#fef08a"]],
  ["Tornado de Neon", "rare", "vortex", ["#22d3ee", "#e879f9", "#ffffff"]],
  ["Vórtice Dimensional", "epic", "vortex", ["#a78bfa", "#38bdf8", "#f43f5e"]],
  ["Portal Cósmico", "mythic", "vortex", ["#f59e0b", "#7c3aed", "#ffffff"]],
  ["Coroação", "exclusive", "fireworks", ["#facc15", "#ffffff", "#22d3ee"], "pass"],
  ["Glória Eterna", "exclusive", "galaxy", ["#fde047", "#fb7185", "#ffffff"], "ach"],
];
for (const [name, r, kind, pal, src] of FXS) add("goalfx", name, r, `${FX_DESC[kind]}`, { fx: { kind, pal } }, src ?? "shop");

// ---------------------------------------------------------------- TRILHAS
type TD = [string, Rarity, TrailKind, [string, string], ("pass" | "ach")?];
const TRAIL_DESC: Record<TrailKind, string> = {
  line: "Uma fita de luz acompanha cada movimento.", dots: "Pontos luminosos marcam o seu caminho.",
  sparks: "Faíscas voam enquanto você acelera.", flame: "Seu rastro pega fogo!", rainbow: "Cores do arco-íris no seu caminho.",
  smoke: "Fumaça densa fica para trás.", stars: "Poeira de estrelas desenha sua trajetória.", bubbles: "Bolhas sobem do seu rastro.",
  electric: "Descargas elétricas estalam atrás de você.", petals: "Pétalas flutuam na sua passagem.",
  pixel: "Blocos de pixel retrô formam o rastro.", ghost: "Ecos fantasmagóricos seguem o disco.",
};
const TRAILS: TD[] = [
  ["Fita Azul", "common", "line", ["#38bdf8", "#1d4ed8"]], ["Fita Vermelha", "common", "line", ["#f87171", "#991b1b"]],
  ["Fita Neon", "rare", "line", ["#22d3ee", "#e879f9"]], ["Pontilhado", "common", "dots", ["#fde047", "#f59e0b"]],
  ["Contas de Luz", "rare", "dots", ["#a78bfa", "#22d3ee"]], ["Faíscas", "rare", "sparks", ["#fde047", "#f97316"]],
  ["Chuva de Fagulhas", "epic", "sparks", ["#fb923c", "#ef4444"]], ["Rastro de Fogo", "rare", "flame", ["#f97316", "#fde047"]],
  ["Cometa Flamejante", "epic", "flame", ["#ef4444", "#fbbf24"]], ["Dragão de Fogo", "legendary", "flame", ["#7c3aed", "#f43f5e"]],
  ["Arco-Íris", "epic", "rainbow", ["#f43f5e", "#38bdf8"]], ["Prisma", "legendary", "rainbow", ["#fde047", "#a78bfa"]],
  ["Fumaça Cinza", "common", "smoke", ["#9ca3af", "#374151"]], ["Névoa Sombria", "rare", "smoke", ["#7c3aed", "#0f172a"]],
  ["Poeira Estelar", "rare", "stars", ["#fde047", "#ffffff"]], ["Via Láctea", "legendary", "stars", ["#c084fc", "#38bdf8"]],
  ["Bolhas", "common", "bubbles", ["#7dd3fc", "#ffffff"]], ["Maré Alta", "rare", "bubbles", ["#0ea5e9", "#a5f3fc"]],
  ["Corrente Elétrica", "rare", "electric", ["#60a5fa", "#ffffff"]], ["Arco Voltaico", "epic", "electric", ["#c084fc", "#fef08a"]],
  ["Pétalas ao Vento", "rare", "petals", ["#f9a8d4", "#fce7f3"]], ["Cerejeira", "epic", "petals", ["#ec4899", "#fdf2f8"]],
  ["Pixels 8-bit", "common", "pixel", ["#22c55e", "#facc15"]], ["Glitch", "epic", "pixel", ["#f43f5e", "#22d3ee"]],
  ["Eco Fantasma", "epic", "ghost", ["#a5b4fc", "#6366f1"]], ["Sombra Eterna", "legendary", "ghost", ["#a855f7", "#000000"]],
  ["Vazio Mítico", "mythic", "ghost", ["#22d3ee", "#f43f5e"]], ["Rastro Imperial", "exclusive", "rainbow", ["#facc15", "#ffffff"], "pass"],
];
for (const [name, r, kind, pal, src] of TRAILS) add("trail", name, r, TRAIL_DESC[kind], { trail: { kind, pal } }, src ?? "shop");

// ---------------------------------------------------------------- EMOTES
type ED = [string, string, Rarity, "pop" | "shake" | "bounce" | "spin", ("starter" | "pass" | "ach")?];
const EMOTES: ED[] = [
  ["Bom Jogo", "GG", "common", "pop", "starter"], ["Joinha", "👍", "common", "bounce", "starter"], ["Descolado", "😎", "common", "pop"],
  ["Pegando Fogo", "🔥", "rare", "shake"], ["Risada", "😂", "common", "shake"], ["Bravo", "😡", "common", "shake"],
  ["Chorão", "😭", "common", "bounce"], ["Palmas", "👏", "rare", "bounce"], ["Força", "💪", "rare", "pop"],
  ["Aperto de Mão", "🤝", "rare", "pop"], ["Congelado", "🥶", "rare", "shake"], ["Travesso", "😈", "epic", "bounce"],
  ["Realeza", "👑", "epic", "spin"], ["Foguete", "🚀", "epic", "bounce"], ["Caveira", "💀", "epic", "shake"],
  ["Relâmpago", "⚡", "epic", "pop"], ["Festa", "🎉", "rare", "spin"], ["Mente Explodida", "🤯", "epic", "pop"],
  ["Por Favor", "🙏", "common", "bounce"], ["Sorte", "🍀", "rare", "spin"], ["Diamante", "💎", "legendary", "spin"],
  ["Troféu", "🏆", "legendary", "bounce"], ["Leão", "🦁", "legendary", "pop"], ["Dragão", "🐉", "legendary", "shake"],
  ["Estrela Fundadora", "🌟", "exclusive", "spin", "pass"],
];
for (const [name, glyph, r, anim, src] of EMOTES) add("emote", name, r, `Mostre ${glyph} sobre o seu disco durante a partida.`, { emote: { glyph, anim } }, src ?? "shop");

// ---------------------------------------------------------------- ACESSÓRIOS
type AD = [string, Rarity, AccKind, string, ("pass" | "ach")?];
const ACC_DESC: Record<AccKind, string> = {
  halo: "Um halo flutuante sobre o disco.", crown: "Coroa digna de campeão.", horns: "Chifres ameaçadores.", antenna: "Antena com esfera luminosa.",
  headphones: "Fones de ouvido estilosos.", shades: "Óculos escuros para o estilo cool.", wings: "Asas que se abrem nas laterais.",
  bow: "Um laço charmoso.", sprout: "Um brotinho de folhas.", mohawk: "Moicano radical.", ears: "Orelhinhas pontudas.",
  tophat: "Cartola elegante.", partyhat: "Chapéu de festa.", visor: "Viseira futurista.", spikes: "Espinhos metálicos ao redor.",
  orbit: "Satélites orbitando o seu disco.", laurel: "Coroa de louros da vitória.", cape: "Capa de herói.",
};
const ACCS: AD[] = [
  ["Halo Dourado", "rare", "halo", "#fde047"], ["Halo Neon", "epic", "halo", "#22d3ee"], ["Coroa Real", "epic", "crown", "#fbbf24"],
  ["Coroa de Rubi", "legendary", "crown", "#f43f5e"], ["Chifres Demoníacos", "rare", "horns", "#ef4444"], ["Chifres de Gelo", "epic", "horns", "#7dd3fc"],
  ["Antena Alienígena", "common", "antenna", "#a3e635"], ["Fones Neon", "rare", "headphones", "#e879f9"], ["Fones Clássicos", "common", "headphones", "#374151"],
  ["Óculos Escuros", "common", "shades", "#111827"], ["Óculos Ciber", "rare", "shades", "#22d3ee"], ["Asas de Anjo", "legendary", "wings", "#ffffff"],
  ["Asas Sombrias", "legendary", "wings", "#7c3aed"], ["Laço Rosa", "common", "bow", "#f472b6"], ["Brotinho", "common", "sprout", "#4ade80"],
  ["Moicano Punk", "rare", "mohawk", "#f43f5e"], ["Orelhas de Gato", "rare", "ears", "#f9a8d4"], ["Cartola Mágica", "epic", "tophat", "#1f2937"],
  ["Chapéu de Festa", "common", "partyhat", "#facc15"], ["Viseira Quântica", "epic", "visor", "#38bdf8"], ["Espinhos de Aço", "rare", "spikes", "#d1d5db"],
  ["Satélites", "legendary", "orbit", "#67e8f9"], ["Louros da Vitória", "epic", "laurel", "#22c55e"], ["Capa de Herói", "rare", "cape", "#dc2626"],
  ["Coroa Platinada", "exclusive", "crown", "#e5e7eb", "pass"], ["Orbitais Cósmicos", "mythic", "orbit", "#f0abfc"],
];
for (const [name, r, kind, color, src] of ACCS) add("accessory", name, r, ACC_DESC[kind], { acc: { kind, color } }, src ?? "shop");

// ---------------------------------------------------------------- ANIMAÇÕES
type CD = [string, Rarity, CeleKind, string];
const CELES: CD[] = [
  ["Giro Vitorioso", "rare", "spin", "O disco gira sem parar após o gol."], ["Salto Triunfal", "rare", "jump", "Saltos altos de comemoração."],
  ["Tremor", "common", "shake", "O disco treme de emoção."], ["Pulsar", "rare", "pulse", "O disco pulsa como um coração."],
  ["Dança do Disco", "epic", "dance", "Balança de um lado para o outro no ritmo."], ["Mortal Duplo", "epic", "flip", "Cambalhotas rápidas em 3D."],
  ["Foguete", "epic", "rocket", "Decola para o alto e volta ao chão."], ["Glitch Celebration", "epic", "glitch", "Distorce e teleporta de forma instável."],
  ["Levitação", "legendary", "float", "Flutua suavemente sobre o gramado."], ["Furacão", "legendary", "spin", "Gira em velocidade extrema."],
  ["Ioiô", "rare", "yoyo", "Sobe e desce, esticando o corpo."], ["Rei do Palco", "legendary", "dance", "Dança com direito a pulos."],
];
for (const [name, r, kind, d] of CELES) add("celebration", name, r, d, { cele: { kind } });

// ---------------------------------------------------------------- ESPECIAIS
type SD = [string, Rarity, NonNullable<Item["special"]>, string];
const SPECIALS: SD[] = [
  ["Moldura Dourada", "rare", { kind: "frame", pal: ["#fde047", "#f59e0b", "#92400e"] }, "Moldura dourada para sua foto de perfil."],
  ["Moldura Neon", "rare", { kind: "frame", pal: ["#22d3ee", "#e879f9", "#4c1d95"] }, "Moldura neon pulsante."],
  ["Moldura Chamas", "epic", { kind: "frame", pal: ["#f97316", "#ef4444", "#7f1d1d"] }, "Moldura em chamas."],
  ["Moldura Gelo", "epic", { kind: "frame", pal: ["#e0f2fe", "#38bdf8", "#1e3a8a"] }, "Moldura de gelo cristalino."],
  ["Moldura Cósmica", "legendary", { kind: "frame", pal: ["#a78bfa", "#38bdf8", "#f0abfc"] }, "Moldura galáctica."],
  ["Moldura Arco-Íris", "legendary", { kind: "frame", pal: ["#f43f5e", "#facc15", "#22d3ee"] }, "Moldura com todas as cores."],
  ["Moldura de Louros", "rare", { kind: "frame", pal: ["#86efac", "#16a34a", "#052e16"] }, "Moldura de louros."],
  ["Moldura Real", "mythic", { kind: "frame", pal: ["#fef08a", "#c084fc", "#fb7185"] }, "Moldura de realeza."],
  ["Título: Artilheiro", "rare", { kind: "title", value: "Artilheiro" }, "Exiba o título Artilheiro no perfil."],
  ["Título: Muralha", "rare", { kind: "title", value: "Muralha" }, "Exiba o título Muralha no perfil."],
  ["Título: Maestro", "epic", { kind: "title", value: "Maestro" }, "Exiba o título Maestro no perfil."],
  ["Título: Relâmpago", "epic", { kind: "title", value: "Relâmpago" }, "Exiba o título Relâmpago no perfil."],
  ["Título: Rei do Drible", "epic", { kind: "title", value: "Rei do Drible" }, "Exiba o título Rei do Drible."],
  ["Título: Campeão", "legendary", { kind: "title", value: "Campeão" }, "Exiba o título Campeão."],
  ["Título: Lenda das Arenas", "legendary", { kind: "title", value: "Lenda das Arenas" }, "Exiba o título Lenda das Arenas."],
  ["Título: Mestre dos Discos", "mythic", { kind: "title", value: "Mestre dos Discos" }, "Exiba o título Mestre dos Discos."],
  ["Boost de Moedas", "rare", { kind: "boost", boost: "coins", charges: 10 }, "+50% de moedas nas próximas 10 partidas com recompensa."],
  ["Boost de XP", "rare", { kind: "boost", boost: "xp", charges: 10 }, "+50% de XP nas próximas 10 partidas com recompensa."],
  ["Super Boost", "epic", { kind: "boost", boost: "coins", charges: 30 }, "+50% de moedas nas próximas 30 partidas com recompensa."],
];
for (const [name, r, special, d] of SPECIALS) {
  add("special", name, r, d, { special });
  if (special.kind === "boost") {
    const it = ITEMS_ARR[ITEMS_ARR.length - 1];
    if (name === "Super Boost") { it.cur = "gems"; it.price = 45; } else { it.cur = "coins"; it.price = 700; }
  }
}

export const ITEMS: Item[] = ITEMS_ARR;
export const ITEM_BY_ID: Record<string, Item> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
export const STARTER_IDS = ITEMS.filter((i) => i.src === "starter").map((i) => i.id);
export const isConsumable = (i: Item) => i.special?.kind === "boost";
export const coinEq = (i: Pick<Item, "cur" | "price">) => (i.cur === "gems" ? i.price * GEM_COIN_RATE : i.price);

export interface Loadout { disc: string; goalfx: string; trail: string; accessory: string; celebration: string; emotes: string[]; frame: string; title: string; colorA?: string; colorB?: string }
export const DEFAULT_LOADOUT: Loadout = {
  disc: iid("disc", "Clássico Azul"), goalfx: iid("goalfx", "Festa de Confete"), trail: "", accessory: "", celebration: "",
  emotes: [iid("emote", "Bom Jogo"), iid("emote", "Joinha"), "", ""], frame: "", title: "",
};
export function sanitizeLoadoutShape(l: Partial<Loadout> | null | undefined): Loadout {
  const x = { ...DEFAULT_LOADOUT, ...(l || {}) };
  const em = Array.isArray(x.emotes) ? x.emotes.slice(0, 4) : [];
  while (em.length < 4) em.push("");
  return { ...x, emotes: em.map((e) => String(e || "")) };
}

// ---------------------------------------------------------------- LOJA: RODÍZIO, OFERTAS, PACOTES
export const isPurchasable = (i: Item) => i.src === "shop" && i.rarity !== "exclusive" && i.price > 0;
export function limitedPool() { return ITEMS.filter((i) => i.limited && isPurchasable(i)); }
export function limitedThisWeek(week = weekIndex()): Item[] {
  const pool = limitedPool();
  const out: Item[] = [];
  for (let i = 0; i < 4; i++) out.push(pool[(week * 4 + i) % pool.length]);
  return out;
}
export function isAvailable(i: Item, week = weekIndex()) {
  if (!isPurchasable(i)) return false;
  if (!i.limited) return true;
  return limitedThisWeek(week).some((x) => x.id === i.id);
}
export interface Offer { itemId: string; discount: number; key: string }
export function dailyOffers(day = dayIndex()): Offer[] {
  const rnd = mulberry32(day * 7919 + 13);
  const pool = ITEMS.filter((i) => isPurchasable(i) && !i.limited && i.special?.kind !== "boost");
  const pick = (r: Rarity, n: number) => shuffle(pool.filter((i) => i.rarity === r), rnd).slice(0, n);
  const chosen = [...pick("common", 1), ...pick("rare", 2), ...pick("epic", 2), ...pick("legendary", 1)];
  const discounts = [25, 30, 40, 50];
  return chosen.map((i) => ({ itemId: i.id, discount: discounts[Math.floor(rnd() * discounts.length)], key: `${day}:${i.id}` }));
}
export function specialOffers(week = weekIndex()): Offer[] {
  return limitedThisWeek(week).map((i) => ({ itemId: i.id, discount: 15, key: `w${week}:${i.id}` }));
}
export const discounted = (price: number, pct: number) => Math.max(1, Math.ceil((price * (100 - pct)) / 100));

export interface Bundle { id: string; name: string; desc: string; color: [string, string]; items: string[] }
const B = (id: string, name: string, desc: string, color: [string, string], items: [Cat, string][]): Bundle => ({
  id, name, desc, color, items: items.map(([c, n]) => iid(c, n)),
});
export const BUNDLES: Bundle[] = [
  B("neon", "Pacote Neon City", "Tudo para brilhar na noite da cidade.", ["#22d3ee", "#e879f9"], [["disc", "Neon Ciano"], ["goalfx", "Raio Azul"], ["trail", "Fita Neon"], ["accessory", "Fones Neon"], ["emote", "Relâmpago"]]),
  B("inferno", "Pacote Inferno", "Fogo, fúria e muita chama.", ["#f97316", "#dc2626"], [["disc", "Dragão Esmeralda"], ["goalfx", "Explosão Vulcânica"], ["trail", "Rastro de Fogo"], ["accessory", "Chifres Demoníacos"], ["celebration", "Foguete"]]),
  B("ice", "Pacote Ártico", "O frio que congela as defesas.", ["#7dd3fc", "#6366f1"], [["disc", "Gelo Fino"], ["goalfx", "Nevasca"], ["trail", "Bolhas"], ["accessory", "Chifres de Gelo"], ["emote", "Congelado"]]),
  B("sakura", "Pacote Sakura", "Delicadeza e precisão.", ["#f9a8d4", "#a78bfa"], [["disc", "Pétala Rosa"], ["goalfx", "Pétalas de Sakura"], ["trail", "Pétalas ao Vento"], ["accessory", "Orelhas de Gato"], ["celebration", "Dança do Disco"]]),
  B("galaxy", "Pacote Galáxia", "Viaje entre estrelas.", ["#818cf8", "#f0abfc"], [["disc", "Galáxia Viva"], ["goalfx", "Galáxia Espiral"], ["trail", "Poeira Estelar"], ["accessory", "Satélites"], ["emote", "Mente Explodida"]]),
  B("cyber", "Pacote Cyber", "Glitch, pixels e tecnologia.", ["#22c55e", "#06b6d4"], [["disc", "Matrix Pixel"], ["goalfx", "Glitch Arcade"], ["trail", "Pixels 8-bit"], ["accessory", "Viseira Quântica"], ["celebration", "Glitch Celebration"]]),
  B("royal", "Pacote Realeza", "Para quem nasceu para vencer.", ["#fbbf24", "#a855f7"], [["disc", "Coroa de Ouro"], ["goalfx", "Chuva Dourada"], ["accessory", "Coroa Real"], ["emote", "Realeza"], ["special", "Moldura Dourada"]]),
  B("ocean", "Pacote Oceano", "Mergulhe na maré da vitória.", ["#0ea5e9", "#14b8a6"], [["disc", "Onda Marinha"], ["goalfx", "Oceano Profundo"], ["trail", "Maré Alta"], ["accessory", "Brotinho"], ["celebration", "Ioiô"]]),
];
export function bundleItems(b: Bundle) { return b.items.map((id) => ITEM_BY_ID[id]).filter(Boolean); }
export function bundlePrice(b: Bundle, owned: Set<string>) {
  const eq = bundleItems(b).filter((i) => !owned.has(i.id)).reduce((s, i) => s + coinEq(i), 0);
  return Math.max(0, Math.ceil((eq * 0.7) / GEM_COIN_RATE));
}

export const PATTERN_LABEL = PAT_LABEL;
export const MATERIAL_LABEL = MAT_LABEL;
export const COLOR_PRESETS = ["#2563eb", "#dc2626", "#16a34a", "#f97316", "#a855f7", "#eab308", "#ec4899", "#14b8a6", "#f8fafc", "#111827"];
