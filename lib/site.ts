/**
 * SINGLE SOURCE OF TRUTH.
 *
 * Anything marked `pending` renders as "––" plus a NULL flag rather than a
 * fabricated figure. A terminal that prints made-up numbers is worse than one
 * that prints none.
 */

export const site = {
  name: "breezesk",
  host: "breezesk@markets",
  url: "https://breezesk.com", // TODO: confirm domain
  role: "trader · lifter · writes it down",
  description:
    "breezesk — forex and crypto, training, writing, and building an audience in public.",
} as const;

/**
 * Watchlist symbols only — deliberately no prices. Printing invented
 * quotes on a trader's site would read as a fabricated track record.
 */
export const watchlist: string[] = [
  "EURUSD", "GBPJPY", "XAUUSD", "USDJPY", "BTCUSD",
  "ETHUSD", "SOLUSD", "DXY", "GBPUSD", "AUDUSD",
];

/** Boot lines printed on load. Keep them short — they type out. */
export const boot: string[] = [
  "initialising session ......... ok",
  "loading risk model ........... ok",
  "mounting /lore ............... ok",
  "indexing 5 entries ........... ok",
  "resolving desks .............. 4",
  "channel status ............... pre-launch",
  "awaiting operator input",
];

/** Session panel. Every row here is true or derived — nothing invented. */
export const session: { k: string; v: string }[] = [
  { k: "HOST", v: "breezesk@markets" },
  { k: "TZ", v: "Asia/Kolkata" },
  { k: "DESKS", v: "4" },
  { k: "LORE", v: "5 entries" },
  { k: "CHANNEL", v: "pre-launch" },
  { k: "SHELL", v: "zsh" },
];

export const commands = [
  { id: "whoami", cmd: "whoami", label: "Identity" },
  { id: "desks", cmd: "cat desks.tsv", label: "Desks" },
  { id: "lore", cmd: "cat ~/lore/*.txt", label: "Lore" },
  { id: "channel", cmd: "tail -f channel.log", label: "Channel" },
  { id: "subscribe", cmd: "./subscribe", label: "Subscribe" },
];

export type Social = {
  label: string;
  handle: string;
  href: string;
  live: boolean;
};

export const socials: Social[] = [
  { label: "X", handle: "@breezesk_", href: "https://x.com/breezesk_", live: true },
  // TODO: set live:true and a real href once these exist
  { label: "INSTAGRAM", handle: "@breezesk", href: "#", live: false },
  { label: "YOUTUBE", handle: "breezesk", href: "#", live: false },
  { label: "TELEGRAM", handle: "breezesk", href: "#", live: false },
  { label: "EMAIL", handle: "hey@breezesk.com", href: "mailto:hey@breezesk.com", live: false },
];

/** The four things, framed as desks on one book. */
export type Desk = {
  sym: string;
  /** Short display title for the opening showcase. */
  title: string;
  desk: string;
  since: string;
  status: "ACTIVE" | "BUILDING";
  note: string;
  pending?: boolean;
};

export const desks: Desk[] = [
  {
    sym: "FX.CRYPTO",
    title: "Trading",
    desk: "Currencies and crypto",
    since: "––",
    status: "ACTIVE",
    note: "Executed on a written plan. Most of the job is refusing to trade.",
    pending: true,
  },
  {
    sym: "IRON",
    title: "Training",
    desk: "Training",
    since: "––",
    status: "ACTIVE",
    note: "The cheapest place to practise doing hard things on a schedule.",
    pending: true,
  },
  {
    sym: "WORDS",
    title: "Writing",
    desk: "Writing",
    since: "––",
    status: "ACTIVE",
    note: "If I can't write it clearly, I don't understand it.",
    pending: true,
  },
  {
    sym: "NOISE",
    title: "Content",
    desk: "Content",
    since: "––",
    status: "BUILDING",
    note: "Memes are distribution. The payload is still serious.",
    pending: true,
  },
];

export type Stat = {
  key: string;
  value: string;
  pending?: boolean;
};

/** TODO: replace every one of these with a figure you'd defend out loud. */
export const stats: Stat[] = [
  { key: "YRS_MARKETS", value: "––", pending: true },
  { key: "PAIRS", value: "––", pending: true },
  { key: "RISK_PER_TRADE", value: "––", pending: true },
  { key: "YRS_TRAINING", value: "––", pending: true },
  { key: "BEST_LIFT", value: "––", pending: true },
  { key: "LOCATION", value: "––", pending: true },
];

export type Essay = {
  title: string;
  excerpt: string;
  date: string;
  size: string;
  href?: string;
};

/**
 * TODO: REPLACE ENTIRELY.
 * These are placeholder titles, not the author's writing. Nothing here should
 * ship in front of an audience.
 */
export const essays: Essay[] = [];

export const channel = {
  status: "PRE-LAUNCH",
  line: "Not highlight reels. The process, the losses, and the boring parts nobody films.",
};

export type Video = {
  title: string;
  kind: string;
  status: string;
};

/** TODO: real uploads once the channel is live. */
export const videos: Video[] = [
  { title: "why most traders blow up in month three", kind: "ESSAY", status: "IN_EDIT" },
  { title: "a full week of trades, wins and losses", kind: "VLOG", status: "FILMING" },
  { title: "the gym habit that fixed my trading", kind: "ESSAY", status: "OUTLINED" },
  { title: "reading the tape without indicators", kind: "TUTORIAL", status: "PLANNED" },
];

/* ------------------------------------------------------------------ */
/* Lore — the author's own posts. Verbatim: do not paraphrase or       */
/* "improve" these lines. They are the only real voice on the site.    */
/* ------------------------------------------------------------------ */

export type Note = {
  id: string;
  /** Verbatim post text. Doubles as the screenshot's alt text. */
  text: string;
  date: string;
  views: string;
  pinned?: boolean;
  /** The actual screenshot, in /public/lore. */
  img: string;
  w: number;
  h: number;
  /** Position on the scatter canvas, in % of the container. */
  x: number;
  y: number;
};

export const notes: Note[] = [
  {
    id: "n1",
    img: "/lore/n1.png",
    w: 474,
    h: 164,
    text: "Sooner or later you will understand the Breeze lore, take notes already",
    date: "2025-01-23",
    views: "1,474",
    pinned: true,
    x: 0,
    y: 1,
  },
  { id: "n2",
    img: "/lore/n2.png",
    w: 478,
    h: 158, text: "Deep rivers run quiet", date: "2026-01-14", views: "122", x: 60, y: 8 },
  { id: "n3",
    img: "/lore/n3.png",
    w: 474,
    h: 159, text: "Losses on me, profits on god", date: "2025-03-17", views: "108", x: 22, y: 34 },
  { id: "n4",
    img: "/lore/n4.png",
    w: 469,
    h: 157, text: "If you are worthy, you will get it", date: "2025-03-05", views: "82", x: 64, y: 56 },
  {
    id: "n5",
    img: "/lore/n5.png",
    w: 480,
    h: 155,
    text: "Stay small enough long enough, you'll be big enough soon enough",
    date: "2026-04-10",
    views: "60",
    x: 2,
    y: 73,
  },
];

/** Which notes wire to which, drawn as elbow connectors. */
export const noteEdges: [string, string][] = [
  ["n1", "n2"],
  ["n1", "n3"],
  ["n3", "n4"],
  ["n2", "n4"],
  ["n3", "n5"],
];
