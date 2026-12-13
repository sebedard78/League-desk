/**
 * The league book.
 *
 * A league is a sanction, a roster and one row of scores per member per week.
 * Nothing here is a player profile: a member carries only the card number,
 * division and averages the league sheet prints, the same fields HSMaster kept
 * in `LeagueMembers` and `LeagueScores`.
 *
 * In doubles a member also carries a team name. The partners of one team share
 * the night: their points add up, and the win or loss counts once for the team.
 */

export type LeagueFormat = "Singles" | "Doubles";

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
  active: boolean;
};

/** One member's night. A night holds up to three games. */
export type WeekScore = {
  points: number;
  ringers: number;
  shoes: number;
  /** Games played that night, up to 3. */
  games: number;
  /** Best game of that night, no handicap. */
  hiPoints: number;
  hiRingers: number;
  won: number;
  lost: number;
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

export function blankScore(): WeekScore {
  return {
    points: 0,
    ringers: 0,
    shoes: 0,
    games: 0,
    hiPoints: 0,
    hiRingers: 0,
    won: 0,
    lost: 0,
  };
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
    })),
    weeks: (league.weeks ?? []).map((week) => ({
      ...week,
      scores: Object.fromEntries(
        Object.entries(week.scores ?? {}).map(([id, score]) => [
          id,
          { ...blankScore(), ...score, games: Number(score?.games ?? 0) },
        ]),
      ),
    })),
    send: { ...blankSend(), ...(league.send ?? {}) },
  };
}

export type Standing = {
  /** Member id in singles, the team key in doubles. */
  key: string;
  /** The name the table and the sheet print. */
  name: string;
  /** Doubles: "Ann Smith / Bob Jones", empty in singles. */
  partners: string;
  division: string;
  /** One card number, or the partners' numbers side by side. */
  cardNumber: string;
  active: boolean;
  /** The member, or the first partner of a doubles team. */
  member: LeagueMember;
  /** Doubles: the team name, empty in singles. */
  team: string;
  /** Nights with shoes thrown. */
  weeks: number;
  /** Games played over the season. */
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
  /** Ringer percent over the season, or the entering average before a night. */
  finalPercent: number;
};

function nightsOf(league: League, memberIds: string[]) {
  return league.weeks.filter((week) =>
    memberIds.some((id) => Number(week.scores[id]?.shoes ?? 0) > 0),
  ).length;
}

/**
 * One row per member: the season totals, the best game and the final ringer
 * percent. This is what the eShoe post sends, because a card number is a player.
 */
export function memberTotals(league: League): Standing[] {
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
      const score = week.scores[member.id];
      if (!score) continue;
      points += Number(score.points ?? 0);
      ringers += Number(score.ringers ?? 0);
      shoes += Number(score.shoes ?? 0);
      games += Number(score.games ?? 0);
      won += Number(score.won ?? 0);
      lost += Number(score.lost ?? 0);
      if (Number(score.hiPoints ?? 0) > highGamePoints) {
        highGamePoints = Number(score.hiPoints ?? 0);
        highGameRingers = Number(score.hiRingers ?? 0);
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
      weeks: nightsOf(league, [member.id]),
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
      finalPercent: shoes > 0 ? ringerPercent : member.startAverage,
    };
  });
}

function teamSlug(name: string) {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * The doubles table is one row per team. A team's points, ringers and shoes add
 * up from both partners; a win or a loss counts once, because both partners
 * carry the same result for the night.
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

  for (const row of members) {
    points += row.points;
    ringers += row.ringers;
    shoes += row.shoes;
    highGamePoints += row.member.highGamePoints || 0;
    highGameRingers += row.member.highGameRingers || 0;
  }

  // A team's best game is the partners' bests of one night added together.
  for (const week of league.weeks) {
    const played = members
      .map((row) => week.scores[row.member.id])
      .filter((score): score is WeekScore => Boolean(score));
    if (played.length === 0) continue;

    games += Math.max(...played.map((score) => Number(score.games ?? 0)));

    const nightHigh = played.reduce((sum, score) => sum + Number(score.hiPoints ?? 0), 0);
    if (nightHigh > highGamePoints) {
      highGamePoints = nightHigh;
      highGameRingers = played.reduce((sum, score) => sum + Number(score.hiRingers ?? 0), 0);
    }

    // The same result sits on both partners' rows: take it once.
    const result = played.find(
      (score) => Number(score.won ?? 0) + Number(score.lost ?? 0) > 0,
    );
    if (result) {
      won += Number(result.won ?? 0);
      lost += Number(result.lost ?? 0);
    }
  }

  const ringerPercent = shoes > 0 ? (ringers / shoes) * 100 : 0;
  const gameShoes = shoesPerGame * Math.max(1, members.length);
  const highGamePercent = highGamePoints > 0 ? (highGameRingers / gameShoes) * 100 : 0;
  const averages = members.map((row) => row.member.startAverage).filter((value) => value > 0);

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
    weeks: nightsOf(
      league,
      members.map((row) => row.member.id),
    ),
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
 */
export function standings(league: League): Standing[] {
  const members = memberTotals(league);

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
      b.finalPercent - a.finalPercent ||
      b.highGamePoints - a.highGamePoints ||
      a.name.localeCompare(b.name),
  );
}

export function leagueTotals(league: League) {
  const rows = standings(league);
  return {
    entries: rows.length,
    members: league.members.filter((member) => member.active).length,
    weeks: league.weeks.length,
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
