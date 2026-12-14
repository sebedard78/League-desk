/**
 * Read an LPHC-STATS backup.
 *
 * LPHC keeps one book for both formats: `roster.SINGLES` and `roster.DOUBLES`
 * hold the players, and one flat `history` list holds every game. A league here
 * needs a roster and one row of scores per night, so a roster entry becomes a
 * member and the history rows of one session become a week.
 *
 * Playoff games come in too, as extra games of their night, so a night can hold
 * more than three: the three-game limit covers the league games only. Tournament
 * games are left out. A no-show stays in as a loss with no shoes thrown, and no
 * game row of its own, so it is not counted as a game.
 *
 * One history row is one game: it becomes one game row on the member's night, as
 * a night holds up to three games. LPHC gives every team or every game its own
 * session id, so a week is grouped by the date of the games, not by the session.
 */
import {
  GAMES_PER_NIGHT,
  blankScore,
  dayLabel,
  regularGames,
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
      const member: LeagueMember = {
        id: `lphc-${mode.toLowerCase()}-${slug(key)}`,
        name,
        cardNumber: String(raw.cardNo ?? raw.cardNumber ?? "").trim(),
        division: String(raw.category ?? "").trim(),
        team,
        startAverage: Number(raw.startAvg ?? raw.startAverage ?? 0) || 0,
        highGamePoints: 0,
        highGameRingers: 0,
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

        const playoff = Boolean(row.isPlayoff);
        if (playoff || regularGames(score.games) < GAMES_PER_NIGHT) {
          score.games.push({
            points: row.isNoShow ? 0 : Number(row.score ?? 0) || 0,
            ringers: row.isNoShow ? 0 : Number(row.ringers ?? 0) || 0,
            shoes: row.isNoShow ? 0 : thrown,
            result: result === "W" ? "W" : result === "L" ? "L" : "",
            playoff,
          });
        }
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

    const cfg = parsed.nhpa?.[mode] ?? {};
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
      shoesPerGame: Number(cfg.shoesPerGame) || shoes,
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
