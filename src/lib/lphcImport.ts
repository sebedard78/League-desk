/**
 * Read an LPHC-STATS backup.
 *
 * LPHC keeps one book for both formats: `roster.SINGLES` and `roster.DOUBLES`
 * hold the players, and one flat `history` list holds every game. A league here
 * needs a roster and one row of scores per night, so a roster entry becomes a
 * member and the history rows of one session become a week.
 *
 * Playoff games come in too, as extra games of their night. They count in the
 * stats, but not in the standings. Tournament games are left out. A no-show stays
 * in as a loss with no shoes thrown, and no game row of its own, so it is not
 * counted as a game.
 *
 * One history row is one game: it becomes one game row on the member's night, and
 * a night holds every game it finds. LPHC gives every team or every game its own
 * session id, so a week is grouped by the date of the games, not by the session.
 *
 * The previous high game comes in too, because LPHC keeps it on the NHPA sheet.
 * The ringers are enough to work out the percent the sheet prints in column 5.
 */
import {
  blankScore,
  dayLabel,
  type League,
  type LeagueMember,
  type LeagueWeek,
  type WeekScore,
} from "./league";

type LphcPlayer = {
  name?: string;
  startAvg?: number;
  startAverage?: number;
  category?: string;
  cardNo?: string;
  cardNumber?: string;
  teamName?: string;
  members?: (LphcPlayer | string)[];
};

type LphcGame = {
  player?: string;
  score?: number;
  ringers?: number;
  result?: string;
  sessionId?: string | number | null;
  gameNum?: number;
  mode?: string;
  date?: string;
  shoes?: number;
  isPlayoff?: boolean;
  isTournament?: boolean;
  isNoShow?: boolean;
  timestamp?: number;
};

type LphcBackup = {
  roster?: Record<string, LphcPlayer[] | undefined>;
  history?: LphcGame[];
  nhpa?: Record<string, Record<string, string> | undefined>;
};

const MODES = [
  { mode: "SINGLES", format: "Singles", shoes: 50 },
  { mode: "DOUBLES", format: "Doubles", shoes: 30 },
] as const;

/** Names LPHC writes into a slot with no player in it. */
const JUNK = new Set(["bye", "dummy"]);

/** Keys compare without case or punctuation, so `prevHighGamePct` matches too. */
function flatKey(key: string) {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** The names LPHC may keep the previous high game under. */
const PREV_PERCENT_KEYS = [
  "prevHighGamePercent",
  "previousHighGamePercent",
  "prevHighGamePct",
  "previousHighGamePct",
  "prevHighPercent",
  "previousHighPercent",
  "prevHighRingersPercent",
  "previousHighGameRingersPercent",
  "prevHighGameRingerPercent",
  "previousHighGameRingerPercent",
  "prevHighGameRingersPct",
  "previousHighGameRingerPct",
  "prevRingerPercent",
  "previousHighRingerPercent",
  "previousRingerPercent",
  "prevGamePercent",
  "previousGamePercent",
  // LPHC-STATS keeps the percent under this name on its roster, in a value
  // above 1 (70, 66.67). A count is spelled "Ringers", so this one is a percent.
  "prevHighRinger",
  "previousHighRinger",
];
const PREV_RINGER_KEYS = [
  "prevHighGameRingers",
  "previousHighGameRingers",
  "prevHighRingers",
  "previousHighRingers",
  "prevRingers",
  "previousRingers",
  "highGameRingers",
];
const PREV_POINT_KEYS = [
  "prevHighGamePoints",
  "previousHighGamePoints",
  "prevHighPoints",
  "previousHighPoints",
  "prevGamePoints",
  "highGamePoints",
];

/**
 * The names a key may go by, beyond the exact ones: a key the sheet spells out,
 * like "Previous High Game Ringer %", counts too.
 */
function sheetKey(kind: "percent" | "ringers" | "points") {
  return (flat: string) => {
    if (!/^(prev|previous)/.test(flat)) return false;
    const high = /high|game/.test(flat);
    if (kind === "percent") {
      if (/percent|pct/.test(flat)) return true;
      // "…High Game Ringer %" keeps no word for percent once the sign is gone,
      // and a count is spelled "Ringers", so a lone "Ringer" is the percent.
      return high && /ringer/.test(flat) && !/ringers/.test(flat);
    }
    if (kind === "ringers") return high && /ringers/.test(flat);
    return high && /points?/.test(flat);
  };
}

/** The first positive number kept under one of these names, or 0. */
function numberFor(
  source: Record<string, unknown>,
  names: string[],
  also?: (flat: string) => boolean,
) {
  const wanted = new Set(names.map(flatKey));
  for (const [key, value] of Object.entries(source)) {
    if (!wanted.has(flatKey(key)) && !also?.(flatKey(key))) continue;
    const number = Number(value);
    if (Number.isFinite(number) && number > 0) return number;
  }
  return 0;
}

/** A percent as LPHC keeps it: 52.3, or 0.523 for the same value. */
function asPercent(value: number) {
  return value > 0 && value <= 1 ? value * 100 : value;
}

/** A player entry and the plain objects under it, two levels deep. */
function objectsIn(value: Record<string, unknown>, depth = 2): Record<string, unknown>[] {
  const found = [value];
  if (depth <= 0) return found;
  for (const child of Object.values(value)) {
    if (child && typeof child === "object" && !Array.isArray(child)) {
      found.push(...objectsIn(child as Record<string, unknown>, depth - 1));
    }
  }
  return found;
}

/**
 * The previous high game the NHPA sheet keeps for a player: its points, its
 * ringers and the ringer percent the sheet prints. LPHC may keep only the
 * percent, or only the ringers and the shoes a game, so the percent is worked
 * out from the ringers when it is missing.
 */
function previousHigh(raw: LphcPlayer, shoesPerGame: number) {
  const sources = objectsIn(raw as Record<string, unknown>);
  const pick = (names: string[], kind: "percent" | "ringers" | "points") =>
    sources.reduce((found, source) => found || numberFor(source, names, sheetKey(kind)), 0);

  const stated = pick(PREV_PERCENT_KEYS, "percent");
  const ringers = pick(PREV_RINGER_KEYS, "ringers");
  const points = pick(PREV_POINT_KEYS, "points");
  const percent =
    stated > 0
      ? asPercent(stated)
      : ringers > 0 && shoesPerGame > 0
        ? (ringers / shoesPerGame) * 100
        : 0;

  return { points, ringers, percent };
}

function nameKey(name: string) {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

function slug(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** `2026-12-08` from `12/8/2026` or an ISO date, or "" when there is none. */
function dateText(raw: string | undefined) {
  const text = (raw ?? "").trim();
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  if (us) {
    const [, month, day, year] = us;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : "";
}

/** The day of a game: its date, or the day of its timestamp, or "". */
function gameDate(game: LphcGame) {
  const stated = dateText(game.date);
  if (stated) return stated;
  const at = Number(game.timestamp);
  if (Number.isFinite(at) && at > 0) return new Date(at).toISOString().slice(0, 10);
  return "";
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

/** A date LPHC kept as an ISO string, or "" when it has none. */
function isoField(value: string | undefined) {
  const text = (value ?? "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : "";
}

export function looksLikeLphcBackup(value: unknown): value is LphcBackup {
  if (!value || typeof value !== "object") return false;
  const candidate = value as LphcBackup;
  return (
    Array.isArray(candidate.history) ||
    Array.isArray(candidate.roster?.SINGLES) ||
    Array.isArray(candidate.roster?.DOUBLES)
  );
}

/**
 * Turn one LPHC backup into up to two leagues: the singles book and the doubles
 * book. The ids are fixed, so reading the same backup again replaces the two
 * leagues it made last time instead of doubling them.
 */
export function readLphcBackup(text: string): League[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("That file is not JSON.");
  }
  if (!looksLikeLphcBackup(parsed)) {
    throw new Error("That file is not an LPHC-STATS backup.");
  }

  const games = Array.isArray(parsed.history) ? parsed.history : [];
  const leagues: League[] = [];

  for (const { mode, format, shoes } of MODES) {
    const roster = parsed.roster?.[mode];
    const modeGames = games.filter((game) => {
      if (!game || typeof game.player !== "string") return false;
      if (JUNK.has(nameKey(game.player))) return false;
      if (game.isTournament) return false;
      return typeof game.mode === "string" ? game.mode === mode : true;
    });
    if (!Array.isArray(roster) && modeGames.length === 0) continue;

    // The sheet settings and the previous high game both need the shoes a game.
    const cfg = parsed.nhpa?.[mode] ?? {};
    const shoesPerGame = Number(cfg.shoesPerGame) || shoes;

    const members: LeagueMember[] = [];
    const memberFor = (raw: LphcPlayer, team = "") => {
      const name = (raw.name ?? "").trim();
      const key = nameKey(name);
      if (!name || JUNK.has(key)) return null;
      const held = members.find((member) => nameKey(member.name) === key);
      if (held) {
        if (team && !held.team) held.team = team;
        return held;
      }
      const previous = previousHigh(raw, shoesPerGame);
      const member: LeagueMember = {
        id: `lphc-${mode.toLowerCase()}-${slug(key)}`,
        name,
        cardNumber: String(raw.cardNo ?? raw.cardNumber ?? "").trim(),
        division: String(raw.category ?? "").trim(),
        team,
        startAverage: Number(raw.startAvg ?? raw.startAverage ?? 0) || 0,
        highGamePoints: previous.points,
        highGameRingers: previous.ringers,
        prevHighGamePercent: previous.percent,
        active: true,
      };
      members.push(member);
      return member;
    };

    for (const entry of Array.isArray(roster) ? roster : []) {
      if (!entry) continue;
      if (Array.isArray(entry.members)) {
        // A doubles team: the team is not a member, its two players are. The
        // team name stays on each player, so the table shows one row a team.
        const team = String(entry.teamName ?? entry.name ?? "").trim();
        for (const player of entry.members) {
          memberFor(typeof player === "string" ? { name: player } : player, team);
        }
      } else {
        memberFor(entry);
      }
    }

    // One date is one night on the sheets. LPHC writes a session id for every
    // team or every game, so the session id alone would make a week per team.
    // A row with no date falls back to its session id.
    const groups = new Map<string, { date: string; rows: LphcGame[] }>();
    for (const game of modeGames) {
      const date = gameDate(game);
      const key = date
        ? `date:${date}`
        : `session:${game.sessionId ?? game.timestamp ?? 0}`;
      const held = groups.get(key);
      if (held) held.rows.push(game);
      else groups.set(key, { date, rows: [game] });
    }

    const weeks: LeagueWeek[] = [];
    for (const [key, group] of groups) {
      // The league games of a night go first, in their own order. The playoff
      // games follow, so the night reads as it was played.
      const rows = [...group.rows].sort((a, b) => {
        const playoff = Number(Boolean(a.isPlayoff)) - Number(Boolean(b.isPlayoff));
        if (playoff !== 0) return playoff;
        return (Number(a.gameNum) || 0) - (Number(b.gameNum) || 0);
      });
      const scores: Record<string, WeekScore> = {};
      for (const member of members) scores[member.id] = blankScore();

      for (const row of rows) {
        const member = memberFor({ name: row.player });
        if (!member) continue;
        const score = scores[member.id] ?? blankScore();
        const declared = Number(row.shoes);
        const thrown = Number.isFinite(declared) && declared > 0 ? declared : shoes;
        const result = String(row.result ?? "").toUpperCase();

        score.games.push({
          points: row.isNoShow ? 0 : Number(row.score ?? 0) || 0,
          ringers: row.isNoShow ? 0 : Number(row.ringers ?? 0) || 0,
          shoes: row.isNoShow ? 0 : thrown,
          result: result === "W" ? "W" : result === "L" ? "L" : "",
          playoff: Boolean(row.isPlayoff),
        });
        scores[member.id] = score;
      }

      const date = group.date || today();
      weeks.push({
        id: `lphc-${mode.toLowerCase()}-w-${slug(group.date || key) || "night"}`,
        date,
        label: dayLabel(date),
        scores,
      });
    }
    weeks.sort((a, b) => a.date.localeCompare(b.date));
    // The nights read "Week 1", "Week 2"… once they are in date order.
    weeks.forEach((week, index) => {
      week.label = `Week ${index + 1}`;
    });

    if (members.length === 0) continue;

    const club = String(cfg.clubName ?? "").trim();
    const now = Date.now();
    leagues.push({
      id: `lphc-${mode.toLowerCase()}`,
      name: club ? `${club} ${format}` : `LPHC ${format} league`,
      sanctionId: String(cfg.sanctionNum ?? "").trim(),
      club,
      city: String(cfg.city ?? "").trim(),
      state: String(cfg.state ?? "").trim(),
      director: String(cfg.director ?? "").trim(),
      handicapPercent: 0,
      shoesPerGame,
      format,
      cancellation: String(cfg.cancellation ?? "").trim(),
      startDate: isoField(cfg.startDate),
      endDate: isoField(cfg.endDate),
      members,
      weeks,
      send: { eventId: "", token: "", lastSentAt: null, lastResult: "" },
      createdAt: now,
      updatedAt: now,
    });
  }

  if (leagues.length === 0) throw new Error("No player or game in that file.");
  return leagues;
}
