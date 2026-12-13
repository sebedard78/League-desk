/**
 * The league book.
 *
 * A league is a sanction, a roster and one row of scores per week. Nothing here
 * is a player profile: a member carries only the card number, division and
 * averages the league sheet prints, the same fields HSMaster kept in
 * `LeagueMembers` and `LeagueScores`.
 */

export type LeagueFormat = "Singles" | "Doubles";

export type LeagueMember = {
  id: string;
  name: string;
  /** NHPA card number, printed as the eShoe player id. */
  cardNumber: string;
  /** A, B, C… */
  division: string;
  /** Entering average, as a ringer percent. */
  startAverage: number;
  /** Previous high game: points and ringers, no handicap. */
  highGamePoints: number;
  highGameRingers: number;
  active: boolean;
};

/** One member's night. */
export type WeekScore = {
  points: number;
  ringers: number;
  shoes: number;
  /** High game of that night, no handicap. */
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
  return { points: 0, ringers: 0, shoes: 0, hiPoints: 0, hiRingers: 0, won: 0, lost: 0 };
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
  startAverage?: number;
  highGamePoints?: number;
  highGameRingers?: number;
}): LeagueMember {
  return {
    id: newId("player"),
    name: input.name.trim(),
    cardNumber: (input.cardNumber ?? "").trim(),
    division: (input.division ?? "").trim().toUpperCase(),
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
      active: member.active !== false,
      highGamePoints: Number(member.highGamePoints ?? 0),
      highGameRingers: Number(member.highGameRingers ?? 0),
    })),
    weeks: (league.weeks ?? []).map((week) => ({ ...week, scores: week.scores ?? {} })),
    send: { ...blankSend(), ...(league.send ?? {}) },
  };
}

export type Standing = {
  member: LeagueMember;
  weeks: number;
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

/**
 * The league sheet: totals over every week, best game of the season, and the
 * final ringer percent. A member with no night yet falls back to the entering
 * average, which is what the paper sheet does.
 */
export function standings(league: League): Standing[] {
  const rows: Standing[] = league.members.map((member) => {
    let points = 0;
    let ringers = 0;
    let shoes = 0;
    let won = 0;
    let lost = 0;
    let games = 0;
    let highGamePoints = member.highGamePoints || 0;
    let highGameRingers = member.highGameRingers || 0;

    for (const week of league.weeks) {
      const score = week.scores[member.id];
      if (!score) continue;
      points += Number(score.points ?? 0);
      ringers += Number(score.ringers ?? 0);
      shoes += Number(score.shoes ?? 0);
      won += Number(score.won ?? 0);
      lost += Number(score.lost ?? 0);
      // Count the night, not every night after the first one with shoes.
      if (Number(score.shoes ?? 0) > 0) games += 1;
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
      member,
      weeks: games,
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

  return rows.sort(
    (a, b) =>
      b.points - a.points ||
      b.finalPercent - a.finalPercent ||
      b.highGamePoints - a.highGamePoints ||
      a.member.name.localeCompare(b.member.name),
  );
}

export function leagueTotals(league: League) {
  const rows = standings(league);
  return {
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
