/**
 * Read the games CSV that LPHC-STATS exports for a date range.
 *
 * One row is one game: a date, a player, the points, ringers, shoes and the win
 * or loss. The columns are found by their header name, so their order does not
 * matter and a column the desk does not know is skipped.
 *
 * A game lands on the night of its date. A night already in the book keeps its
 * games; the file is read as the full record of that night, so the rows already
 * held are not added again and only the rest go on.
 *
 * A playoff row comes in as a playoff game, after the league games of its night.
 * It is extra, so it does not count toward the three-game limit. A tournament row
 * is left out.
 */
import {
  GAMES_PER_NIGHT,
  blankScore,
  regularGames,
  type GameResult,
  type League,
  type LeagueMember,
  type LeagueWeek,
} from "./league";

/** One game as the file holds it. */
export type CsvGame = {
  /** `2026-12-08` */
  date: string;
  player: string;
  cardNumber: string;
  points: number;
  ringers: number;
  /** null when the file has no shoes column or a blank cell. */
  shoes: number | null;
  result: GameResult;
  /** `Singles`, `Doubles`, or empty when the file does not say. */
  format: "" | "Singles" | "Doubles";
  /** A playoff game: extra, so not under the three-game limit. */
  playoff: boolean;
};

export type CsvRead = {
  games: CsvGame[];
  /** The header cells the file was read with. */
  headers: string[];
  /** Rows left out before they reached the book. */
  skipped: { tournament: number; noPlayer: number; noDate: number };
};

type Field =
  | "date"
  | "player"
  | "first"
  | "last"
  | "card"
  | "points"
  | "ringers"
  | "shoes"
  | "result"
  | "win"
  | "loss"
  | "format"
  | "playoff"
  | "tournament"
  | "noshow";

const SYNONYMS: Record<Field, string[]> = {
  date: ["date", "gamedate", "playdate", "played", "playingdate", "sessiondate", "nightdate", "when"],
  player: ["player", "playername", "name", "bowler", "member", "fullname"],
  first: ["firstname", "first", "givenname"],
  last: ["lastname", "last", "surname", "familyname"],
  card: ["card", "cardno", "cardnumber", "nhpa", "nhpanumber", "membership", "membershipno"],
  points: ["points", "pts", "score", "gamescore", "totalpoints", "total"],
  ringers: ["ringers", "ringer", "ringersmade", "ringersscored", "ringercount", "ringerscount"],
  shoes: ["shoes", "shoesthrown", "shoespg", "shoespergame", "shoescount"],
  result: ["result", "wl", "winloss", "wonlost", "outcome", "wlor"],
  win: ["win", "won", "wins", "iswin"],
  loss: ["loss", "lost", "losses", "isloss"],
  format: ["format", "mode", "gametype", "leaguetype", "type"],
  playoff: ["playoff", "isplayoff", "playoffs"],
  tournament: ["tournament", "istournament", "tourney"],
  noshow: ["noshow", "absent", "dnp", "didnotplay"],
};

type Columns = Record<Field, number>;

function key(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function mapColumns(header: string[]): Columns {
  const found = Object.fromEntries(
    (Object.keys(SYNONYMS) as Field[]).map((field) => [field, -1]),
  ) as Columns;
  header.forEach((cell, at) => {
    const name = key(cell);
    if (!name) return;
    for (const field of Object.keys(SYNONYMS) as Field[]) {
      if (found[field] < 0 && SYNONYMS[field].includes(name)) found[field] = at;
    }
  });
  return found;
}

/** Split one CSV body, whatever its quote and delimiter style. */
function splitRows(text: string): string[][] {
  const body = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let at = 0; at < body.length; at += 1) {
    const char = body[at];
    if (quoted) {
      if (char === '"') {
        if (body[at + 1] === '"') {
          cell += '"';
          at += 1;
        } else quoted = false;
      } else cell += char;
      continue;
    }
    if (char === '"') {
      quoted = true;
      continue;
    }
    if (char === "," || char === ";" || char === "\t") {
      row.push(cell);
      cell = "";
      continue;
    }
    if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      continue;
    }
    if (char === "\r") continue;
    cell += char;
  }
  row.push(cell);
  rows.push(row);

  return rows.filter((entry) => entry.some((value) => value.trim() !== ""));
}

/** `2026-12-08` from `12/8/2026`, `2026-12-08`, or a dated stamp. */
function readDate(value: string) {
  const text = value.trim();
  if (!text) return "";
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(text);
  if (us) {
    const year = us[3].length === 2 ? `20${us[3]}` : us[3];
    return `${year}-${us[1].padStart(2, "0")}-${us[2].padStart(2, "0")}`;
  }
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(text);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
}

function readNumber(value: string) {
  const text = value.replace(/[^0-9.-]/g, "");
  const number = Number(text);
  return Number.isFinite(number) ? number : 0;
}

function readResult(value: string): GameResult {
  const text = value.trim().toLowerCase();
  if (!text) return "";
  if (text.startsWith("w")) return "W";
  if (text.startsWith("l")) return "L";
  return "";
}

function isYes(value: string) {
  return ["1", "y", "yes", "true", "x"].includes(value.trim().toLowerCase());
}

function readFormat(value: string): CsvGame["format"] {
  const text = value.trim().toLowerCase();
  if (!text) return "";
  if (text.startsWith("d") || text.includes("double")) return "Doubles";
  if (text.startsWith("s") || text.includes("single")) return "Singles";
  return "";
}

function looksLikeMatchRows(header: string[]) {
  const cells = header.map(key);
  return cells.some((cell) => /^(player|points|score|ringers)\d$/.test(cell));
}

/** Read a games CSV into rows. Throws when the file has no game in it. */
export function readGamesCsv(text: string): CsvRead {
  const rows = splitRows(text);
  if (rows.length === 0) throw new Error("That file is empty.");

  let found: Columns | null = null;
  let headerAt = -1;
  for (let at = 0; at < Math.min(rows.length, 10); at += 1) {
    const columns = mapColumns(rows[at]);
    if (columns.date >= 0 && columns.player >= 0 && columns.points >= 0) {
      found = columns;
      headerAt = at;
      break;
    }
  }

  if (!found) {
    const heads = rows[0].map((cell) => cell.trim()).filter(Boolean).join(", ");
    if (looksLikeMatchRows(rows[0])) {
      throw new Error(
        "That file has one row per match, not per game. Send one line of it and I will read that shape.",
      );
    }
    throw new Error(
      `No date, player and points column in that file. Found: ${heads || "nothing"}.`,
    );
  }

  const columns = found;
  const header = rows[headerAt];
  const games: CsvGame[] = [];
  const skipped = { tournament: 0, noPlayer: 0, noDate: 0 };

  const cell = (row: string[], field: Field) => {
    const at = columns[field];
    return at >= 0 ? (row[at] ?? "").trim() : "";
  };

  for (const row of rows.slice(headerAt + 1)) {
    if (isYes(cell(row, "tournament"))) {
      skipped.tournament += 1;
      continue;
    }

    const name =
      cell(row, "player") ||
      [cell(row, "first"), cell(row, "last")].filter(Boolean).join(" ").trim();
    if (!name) {
      skipped.noPlayer += 1;
      continue;
    }

    const date = readDate(cell(row, "date"));
    if (!date) {
      skipped.noDate += 1;
      continue;
    }

    const win = cell(row, "win");
    const loss = cell(row, "loss");
    const result = win || loss
      ? isYes(win)
        ? "W"
        : isYes(loss)
          ? "L"
          : ""
      : readResult(cell(row, "result"));
    const noShow = isYes(cell(row, "noshow"));
    const shoesCell = cell(row, "shoes");

    games.push({
      date,
      player: name,
      cardNumber: cell(row, "card"),
      points: noShow ? 0 : readNumber(cell(row, "points")),
      ringers: noShow ? 0 : readNumber(cell(row, "ringers")),
      shoes: noShow ? 0 : shoesCell ? readNumber(shoesCell) : null,
      result: noShow ? "L" : result,
      format: readFormat(cell(row, "format")),
      playoff: isYes(cell(row, "playoff")),
    });
  }

  return { games, headers: header.map((value) => value.trim()), skipped };
}

function nameKey(value: string) {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

function cardKey(value: string) {
  return value.trim().replace(/^0+/, "");
}

function memberFor(members: LeagueMember[], game: CsvGame) {
  const card = cardKey(game.cardNumber);
  if (card) {
    const byCard = members.find((member) => cardKey(member.cardNumber) === card);
    if (byCard) return byCard;
  }
  const name = nameKey(game.player);
  return members.find((member) => nameKey(member.name) === name) ?? null;
}

export type GamesMerge = {
  weeks: LeagueWeek[];
  /** Games that went into the book. */
  added: number;
  /** Nights the file made. */
  newWeeks: number;
  /** Rows for a name that is not a member. */
  unknown: string[];
  /** Rows left out because the night already held three games. */
  over: number;
  /** Rows of the other format, when the file names a format. */
  otherFormat: number;
  /** The newest night the file touched. */
  lastWeek: string | null;
};

/**
 * Put the games of a CSV into a league.
 *
 * A row lands on the night of its date. A night already in the book is read as
 * a start: the games already held stay, and the rest of that player's rows go on
 * after them, up to three games.
 */
export function mergeGamesCsv(league: League, games: CsvGame[]): GamesMerge {
  const weeks: LeagueWeek[] = league.weeks.map((week) => ({
    ...week,
    scores: Object.fromEntries(
      Object.entries(week.scores).map(([id, score]) => [
        id,
        { games: [...(score?.games ?? [])] },
      ]),
    ),
  }));

  const byDate = new Map<string, CsvGame[]>();
  for (const game of games) {
    const held = byDate.get(game.date);
    if (held) held.push(game);
    else byDate.set(game.date, [game]);
  }

  const unknown = new Set<string>();
  let added = 0;
  let newWeeks = 0;
  let over = 0;
  let otherFormat = 0;
  let lastWeek: string | null = null;

  for (const date of [...byDate.keys()].sort()) {
    const rows = byDate.get(date) ?? [];
    let week = weeks.find((entry) => entry.date === date);
    if (!week) {
      week = { id: `csv-${date}`, date, label: "", scores: {} };
      weeks.push(week);
      newWeeks += 1;
    }
    for (const member of league.members) {
      if (!week.scores[member.id]) week.scores[member.id] = blankScore();
    }
    const at = week;

    // Match each row to a member once, then fill the night member by member.
    const kept: { member: LeagueMember; game: CsvGame }[] = [];
    for (const row of rows) {
      if (row.format && row.format !== league.format) {
        otherFormat += 1;
        continue;
      }
      const member = memberFor(league.members, row);
      if (!member) {
        unknown.add(row.player);
        continue;
      }
      kept.push({ member, game: row });
    }

    let touched = false;
    for (const member of league.members) {
      const incoming = kept
        .filter((entry) => entry.member.id === member.id)
        .map((entry) => entry.game);
      if (incoming.length === 0) continue;

      // The file holds the whole night: the games already in the book stay,
      // and the rest of the player's rows go on after them. A league game and a
      // playoff game are counted apart, as only a league game has a limit.
      const held = at.scores[member.id]?.games ?? [];
      const fresh = [
        ...incoming.filter((game) => !game.playoff).slice(regularGames(held)),
        ...incoming
          .filter((game) => game.playoff)
          .slice(held.length - regularGames(held)),
      ];
      for (const game of fresh) {
        const list = at.scores[member.id]?.games ?? [];
        if (!game.playoff && regularGames(list) >= GAMES_PER_NIGHT) {
          over += 1;
          continue;
        }
        list.push({
          points: game.points,
          ringers: game.ringers,
          shoes: game.shoes ?? league.shoesPerGame,
          result: game.result,
          playoff: game.playoff,
        });
        at.scores[member.id] = { games: list };
        added += 1;
        touched = true;
      }
    }

    if (touched) lastWeek = at.id;
  }

  const ordered = [...weeks].sort((a, b) => a.date.localeCompare(b.date));
  ordered.forEach((week, index) => {
    if (!week.label) week.label = `Week ${index + 1}`;
    if (!week.scores) week.scores = {};
  });

  return { weeks: ordered, added, newWeeks, unknown: [...unknown], over, otherFormat, lastWeek };
}

/** A short line for the screen after an import. */
export function importNote(league: League, read: CsvRead, merge: GamesMerge) {
  const parts = [
    `${merge.added} game${merge.added === 1 ? "" : "s"} added`,
    `${merge.newWeeks} new night${merge.newWeeks === 1 ? "" : "s"}`,
  ];
  if (merge.over > 0) parts.push(`${merge.over} over the ${GAMES_PER_NIGHT} game limit`);
  if (merge.otherFormat > 0) parts.push(`${merge.otherFormat} not ${league.format}`);
  if (read.skipped.tournament > 0) parts.push(`${read.skipped.tournament} tournament`);
  if (read.skipped.noPlayer > 0) parts.push(`${read.skipped.noPlayer} with no player`);
  if (read.skipped.noDate > 0) parts.push(`${read.skipped.noDate} with no date`);
  if (merge.unknown.length > 0) {
    const names = merge.unknown.slice(0, 4).join(", ");
    parts.push(
      `no member for ${names}${merge.unknown.length > 4 ? ` and ${merge.unknown.length - 4} more` : ""}`,
    );
  }
  return `Read ${read.games.length} games: ${parts.join(", ")}.`;
}
