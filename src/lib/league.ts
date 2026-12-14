/**
 * The league book.
 *
 * A league is a sanction, a roster and one row of scores per member per game.
 * Nothing here is a player profile: a member carries only the card number,
 * division and averages the league sheet prints, the same fields HSMaster kept
 * in `LeagueMembers` and `LeagueScores`.
 *
 * A night holds as many games as were thrown. Every game is kept on its own: its
 * points, its ringers, its shoes and its win or loss. Nothing is added together as
 * it is entered, so the book always holds the games as they were thrown. A playoff
 * game counts in the stats, but not in the standings.
 *
 * In doubles a member also carries a team name. The table stands the teams up,
 * but the stats stay one row per player.
 */

export type LeagueFormat = "Singles" | "Doubles";

/** A win, a loss, or nothing yet. */
export type GameResult = "" | "W" | "L";

/** One game: the points, ringers, shoes and result of that game alone. */
export type GameScore = {
  points: number;
  ringers: number;
  shoes: number;
  result: GameResult;
  /**
   * A playoff game. It counts in the stats, but not in the standings. It sits
   * after the league games of its night and is marked P on the scores tab.
   */
  playoff: boolean;
};

/** One member's night: every game on its own row. */
export type WeekScore = {
  games: GameScore[];
};

export type LeagueMember = {
  id: string;
  name: string;
  /** NHPA card number, printed as the eShoe player id. */
  cardNumber: string;
  /** A, B, C… */
  division: string;
  /** Doubles only: the team this member plays on. Empty in singles. */
  team: string;
  /** Entering average, as a ringer percent. */
  startAverage: number;
  /** Previous high game: points and ringers, no handicap. */
  highGamePoints: number;
  highGameRingers: number;
  /**
   * Previous high game ringer percent, as the NHPA sheet keeps it. It is sent to
   * eShoe as `PrevGamePercent` and printed in column 5 of the sheet. A better
   * night this season does not change it.
   */
  prevHighGamePercent: number;
  active: boolean;
};

export type LeagueWeek = {
  id: string;
  date: string;
  label: string;
  scores: Record<string, WeekScore>;
};

export type LeagueSend = {
  /** 7 digits, from the regional director. */
  eventId: string;
  /** 6 digits, from the regional director. */
  token: string;
  lastSentAt: number | null;
  lastResult: string;
};

export type League = {
  id: string;
  name: string;
  sanctionId: string;
  club: string;
  city: string;
  state: string;
  director: string;
  handicapPercent: number;
  shoesPerGame: number;
  format: LeagueFormat;
  cancellation: string;
  startDate: string;
  endDate: string;
  members: LeagueMember[];
  weeks: LeagueWeek[];
  send: LeagueSend;
  createdAt: number;
  updatedAt: number;
};

function newId(prefix: string) {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${random}`;
}

/** One blank game. Shoes can start at the league's shoes a game. */
export function blankGame(shoes = 0, playoff = false): GameScore {
  return { points: 0, ringers: 0, shoes, result: "", playoff };
}

export function blankScore(): WeekScore {
  return { games: [] };
}

export function gamesOf(score: WeekScore | undefined): GameScore[] {
  return Array.isArray(score?.games) ? score.games : [];
}

function resultOf(value: unknown): GameResult {
  const text = String(value ?? "").toUpperCase();
  return text === "W" || text === "L" ? text : "";
}

/** A game with a score in it. A no-show row stays empty, so it is not a game. */
export function isPlayed(game: GameScore) {
  return (
    Number(game.points ?? 0) !== 0 ||
    Number(game.ringers ?? 0) !== 0 ||
    Number(game.shoes ?? 0) !== 0
  );
}

export type NightTotals = {
  /** Games with a score in them. */
  games: number;
  points: number;
  ringers: number;
  shoes: number;
  won: number;
  lost: number;
  /** The best of this night's games, no handicap. */
  bestPoints: number;
  bestRingers: number;
};

/**
 * Add up one member's games for one night. Used for the totals, never stored.
 * The standings leave the playoff games out; the stats keep them.
 */
export function nightTotals(score: WeekScore | undefined, includePlayoffs = true): NightTotals {
  const totals: NightTotals = {
    games: 0,
    points: 0,
    ringers: 0,
    shoes: 0,
    won: 0,
    lost: 0,
    bestPoints: 0,
    bestRingers: 0,
  };

  const games = includePlayoffs ? gamesOf(score) : gamesOf(score).filter((game) => !game.playoff);
  for (const game of games) {
    const points = Number(game.points ?? 0) || 0;
    const ringers = Number(game.ringers ?? 0) || 0;
    const shoes = Number(game.shoes ?? 0) || 0;
    totals.points += points;
    totals.ringers += ringers;
    totals.shoes += shoes;
    if (isPlayed(game)) totals.games += 1;
    if (game.result === "W") totals.won += 1;
    if (game.result === "L") totals.lost += 1;
    if (points > totals.bestPoints) {
      totals.bestPoints = points;
      totals.bestRingers = ringers;
    }
  }

  return totals;
}

export function blankSend(): LeagueSend {
  return { eventId: "", token: "", lastSentAt: null, lastResult: "" };
}

export function createLeague(input: {
  name: string;
  sanctionId?: string;
  club?: string;
  city?: string;
  state?: string;
  director?: string;
  format?: LeagueFormat;
}): League {
  const now = Date.now();
  return {
    id: newId("league"),
    name: input.name.trim(),
    sanctionId: (input.sanctionId ?? "").trim(),
    club: (input.club ?? "").trim(),
    city: (input.city ?? "").trim(),
    state: (input.state ?? "").trim(),
    director: (input.director ?? "").trim(),
    handicapPercent: 0,
    shoesPerGame: input.format === "Doubles" ? 30 : 50,
    format: input.format ?? "Singles",
    cancellation: "",
    startDate: "",
    endDate: "",
    members: [],
    weeks: [],
    send: blankSend(),
    createdAt: now,
    updatedAt: now,
  };
}

export function createMember(input: {
  name: string;
  cardNumber?: string;
  division?: string;
  team?: string;
  startAverage?: number;
  highGamePoints?: number;
  highGameRingers?: number;
  prevHighGamePercent?: number;
}): LeagueMember {
  return {
    id: newId("player"),
    name: input.name.trim(),
    cardNumber: (input.cardNumber ?? "").trim(),
    division: (input.division ?? "").trim().toUpperCase(),
    team: (input.team ?? "").trim(),
    startAverage: Number(input.startAverage ?? 0),
    highGamePoints: Number(input.highGamePoints ?? 0),
    highGameRingers: Number(input.highGameRingers ?? 0),
    prevHighGamePercent: Number(input.prevHighGamePercent ?? 0),
    active: true,
  };
}

export function createWeek(league: League, date: string, label?: string): LeagueWeek {
  const scores: Record<string, WeekScore> = {};
  for (const member of league.members) scores[member.id] = blankScore();
  return {
    id: newId("week"),
    date,
    label: label?.trim() || `Week ${league.weeks.length + 1}`,
    scores,
  };
}

/**
 * Read one stored night's score into game rows.
 *
 * Older copies kept one summed row per night instead of game rows. That row
 * becomes one game, so no number in an old book is lost.
 */
function gamesFromStored(score: unknown): GameScore[] {
  const held = (score ?? {}) as Partial<WeekScore> & Record<string, unknown>;

  if (Array.isArray(held.games)) {
    return held.games.map((game) => ({
      points: Number((game as GameScore)?.points ?? 0) || 0,
      ringers: Number((game as GameScore)?.ringers ?? 0) || 0,
      shoes: Number((game as GameScore)?.shoes ?? 0) || 0,
      result: resultOf((game as GameScore)?.result),
      playoff: Boolean((game as GameScore)?.playoff),
    }));
  }

  const points = Number(held.points ?? 0) || 0;
  const ringers = Number(held.ringers ?? 0) || 0;
  const shoes = Number(held.shoes ?? 0) || 0;
  const won = Number(held.won ?? 0) || 0;
  const lost = Number(held.lost ?? 0) || 0;
  if (points === 0 && ringers === 0 && shoes === 0 && won === 0 && lost === 0) return [];

  return [
    { points, ringers, shoes, result: won > 0 ? "W" : lost > 0 ? "L" : "", playoff: false },
  ];
}

/** Fill in anything an older saved copy does not have. */
export function withDefaults(league: League): League {
  return {
    ...league,
    members: (league.members ?? []).map((member) => ({
      ...member,
      team: (member.team ?? "").trim(),
      active: member.active !== false,
      highGamePoints: Number(member.highGamePoints ?? 0),
      highGameRingers: Number(member.highGameRingers ?? 0),
      prevHighGamePercent: Number(member.prevHighGamePercent ?? 0),
    })),
    weeks: (league.weeks ?? []).map((week) => ({
      ...week,
      scores: Object.fromEntries(
        Object.entries(week.scores ?? {}).map(([id, score]) => [
          id,
          { games: gamesFromStored(score) },
        ]),
      ),
    })),
    send: { ...blankSend(), ...(league.send ?? {}) },
  };
}

export type Standing = {
  /** Member id in singles and in the stats, the team key in the standings. */
  key: string;
  /** The name the table and the sheet print. */
  name: string;
  /** Doubles team rows: "Ann Smith / Bob Jones", empty elsewhere. */
  partners: string;
  division: string;
  /** One card number, or the partners' numbers side by side. */
  cardNumber: string;
  active: boolean;
  /** The member, or the first partner of a doubles team. */
  member: LeagueMember;
  /** Doubles: the team name, empty in singles. */
  team: string;
  /** Nights with a game in them. */
  weeks: number;
  /** Games with a score in them. */
  games: number;
  points: number;
  ringers: number;
  shoes: number;
  ringerPercent: number;
  won: number;
  lost: number;
  /** Best game of the season, no handicap. */
  highGamePoints: number;
  highGameRingers: number;
  highGamePercent: number;
  /** The previous high game ringer percent from the NHPA sheet. */
  prevHighPercent: number;
  /** The NHPA sheet's Elig mark: column 6 reached the next ten above column 5. */
  elig: boolean;
  /** Ringer percent over the season, or the entering average before a night. */
  finalPercent: number;
};

/**
 * The Elig mark: the current season high game reached the next ten above the
 * previous high game. A previous high of 32 earns the mark at 40, not at 35.
 */
export function earnedElig(prevPercent: number, seasonPercent: number) {
  if (!(seasonPercent > 0)) return false;
  return seasonPercent >= (Math.floor(prevPercent / 10) + 1) * 10;
}

function nightsWithGames(league: League, memberIds: string[], includePlayoffs = true) {
  return league.weeks.filter((week) =>
    memberIds.some((id) => {
      const night = nightTotals(week.scores[id], includePlayoffs);
      return night.games > 0 || night.won > 0 || night.lost > 0;
    }),
  ).length;
}

/**
 * One row per member: that player's own games, the best game and the final
 * ringer percent. Nothing here is added across players. This is what the stats
 * page shows and what the eShoe post sends, because a card number is a player.
 */
export function memberTotals(league: League, includePlayoffs = true): Standing[] {
  return league.members.map((member) => {
    let points = 0;
    let ringers = 0;
    let shoes = 0;
    let games = 0;
    let won = 0;
    let lost = 0;
    let highGamePoints = member.highGamePoints || 0;
    let highGameRingers = member.highGameRingers || 0;

    for (const week of league.weeks) {
      const night = nightTotals(week.scores[member.id], includePlayoffs);
      points += night.points;
      ringers += night.ringers;
      shoes += night.shoes;
      games += night.games;
      won += night.won;
      lost += night.lost;
      if (night.bestPoints > highGamePoints) {
        highGamePoints = night.bestPoints;
        highGameRingers = night.bestRingers;
      }
    }

    const ringerPercent = shoes > 0 ? (ringers / shoes) * 100 : 0;
    const highGamePercent =
      highGamePoints > 0 && league.shoesPerGame > 0
        ? (highGameRingers / league.shoesPerGame) * 100
        : 0;

    return {
      key: member.id,
      name: member.name,
      partners: "",
      division: member.division,
      cardNumber: member.cardNumber,
      active: member.active,
      member,
      team: "",
      weeks: nightsWithGames(league, [member.id], includePlayoffs),
      games,
      points,
      ringers,
      shoes,
      ringerPercent,
      won,
      lost,
      highGamePoints,
      highGameRingers,
      highGamePercent,
      prevHighPercent: member.prevHighGamePercent || 0,
      elig: earnedElig(member.prevHighGamePercent || 0, highGamePercent),
      finalPercent: shoes > 0 ? ringerPercent : member.startAverage,
    };
  });
}

function teamSlug(name: string) {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * One doubles team on the standings table.
 *
 * The team's points, ringers and shoes are its two players' games added up, one
 * game at a time. A win or a loss belongs to the team and counts once a game, even
 * though both partners carry the result. The team's best game is the partners'
 * best games of one night added together.
 */
function teamTotals(league: League, members: Standing[]): Standing {
  const lead = members[0];
  const teamName = lead.member.team.trim() || lead.member.name;
  const shoesPerGame = league.shoesPerGame || 30;

  let points = 0;
  let ringers = 0;
  let shoes = 0;
  let games = 0;
  let won = 0;
  let lost = 0;
  let highGamePoints = 0;
  let highGameRingers = 0;
  let weeks = 0;

  for (const row of members) {
    points += row.points;
    ringers += row.ringers;
    shoes += row.shoes;
    highGamePoints += row.member.highGamePoints || 0;
    highGameRingers += row.member.highGameRingers || 0;
  }

  for (const week of league.weeks) {
    // A playoff game belongs to the stats, not to the team table.
    const rows = members.map((row) =>
      gamesOf(week.scores[row.member.id]).filter((game) => !game.playoff),
    );
    if (rows.every((list) => list.length === 0)) continue;
    if (rows.some((list) => list.some(isPlayed))) weeks += 1;

    const slots = Math.max(...rows.map((list) => list.length));
    for (let index = 0; index < slots; index += 1) {
      const at = rows
        .map((list) => list[index])
        .filter((game): game is GameScore => Boolean(game));
      if (at.length === 0) continue;

      const gamePoints = at.reduce((sum, game) => sum + (Number(game.points) || 0), 0);
      const gameRingers = at.reduce((sum, game) => sum + (Number(game.ringers) || 0), 0);
      if (gamePoints > highGamePoints) {
        highGamePoints = gamePoints;
        highGameRingers = gameRingers;
      }

      if (at.some(isPlayed)) games += 1;

      // The same result sits on both partners' rows: take it once a game.
      const result = at.find((game) => game.result === "W" || game.result === "L");
      if (result?.result === "W") won += 1;
      else if (result?.result === "L") lost += 1;
    }
  }

  const ringerPercent = shoes > 0 ? (ringers / shoes) * 100 : 0;
  const gameShoes = shoesPerGame * Math.max(1, members.length);
  const highGamePercent = highGamePoints > 0 ? (highGameRingers / gameShoes) * 100 : 0;
  const averages = members.map((row) => row.member.startAverage).filter((value) => value > 0);
  const previous = members.map((row) => row.member.prevHighGamePercent).filter((value) => value > 0);
  const prevHighPercent =
    previous.length > 0
      ? previous.reduce((sum, value) => sum + value, 0) / previous.length
      : 0;

  return {
    key: `team:${teamSlug(teamName)}`,
    name: teamName,
    partners: members.map((row) => row.member.name).join(" / "),
    division: members.find((row) => row.division)?.division ?? "",
    cardNumber: members
      .map((row) => row.cardNumber)
      .filter(Boolean)
      .join(" / "),
    active: members.some((row) => row.active),
    member: lead.member,
    team: teamName,
    weeks,
    games,
    points,
    ringers,
    shoes,
    ringerPercent,
    won,
    lost,
    highGamePoints,
    highGameRingers,
    highGamePercent,
    prevHighPercent,
    elig: earnedElig(prevHighPercent, highGamePercent),
    finalPercent:
      shoes > 0
        ? ringerPercent
        : averages.length > 0
          ? averages.reduce((sum, value) => sum + value, 0) / averages.length
          : 0,
  };
}

/**
 * The league table: one row per member in singles, one row per team in doubles.
 * It holds no individual column and no game count, so the stats stay apart.
 */
export function standings(league: League): Standing[] {
  const members = memberTotals(league, false);

  let rows: Standing[] = members;
  if (league.format === "Doubles") {
    const groups = new Map<string, Standing[]>();
    for (const row of members) {
      const team = teamSlug(row.member.team);
      const key = team ? `team:${team}` : `member:${row.member.id}`;
      const held = groups.get(key);
      if (held) held.push(row);
      else groups.set(key, [row]);
    }
    rows = [...groups.values()].map((group) =>
      group.length > 1 || group[0].member.team.trim()
        ? teamTotals(league, group)
        : group[0],
    );
  }

  return rows.sort(
    (a, b) =>
      b.points - a.points ||
      b.won - a.won ||
      b.finalPercent - a.finalPercent ||
      a.name.localeCompare(b.name),
  );
}

/** The stats page: one row per player, best points first. Playoff games count here. */
export function statsRows(league: League): Standing[] {
  return memberTotals(league).sort(
    (a, b) =>
      b.points - a.points ||
      b.finalPercent - a.finalPercent ||
      a.name.localeCompare(b.name),
  );
}

export function leagueTotals(league: League) {
  const rows = standings(league);
  const players = memberTotals(league);
  return {
    entries: rows.length,
    members: league.members.filter((member) => member.active).length,
    weeks: league.weeks.length,
    games: players.reduce((sum, row) => sum + row.games, 0),
    points: rows.reduce((sum, row) => sum + row.points, 0),
    ringers: rows.reduce((sum, row) => sum + row.ringers, 0),
    shoes: rows.reduce((sum, row) => sum + row.shoes, 0),
  };
}

export function dayLabel(date: string) {
  if (!date) return "No date";
  const parsed = new Date(`${date}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function percent(value: number) {
  return `${value.toFixed(2)}%`;
}
