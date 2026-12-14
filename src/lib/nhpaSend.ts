/**
 * The league results post, built the way HSMaster built it.
 *
 * HSMaster posts to `/api/eventresults` with a 7 digit Event ID, a 6 digit Token
 * and one row per player. Every value goes as a JSON string, even numbers; the
 * class, rank, wins and losses are null for a league. A league's totals are summed
 * from the weekly scores.
 *
 * `PrevGamePercent` is the previous high game ringer percent: the value the NHPA
 * sheet keeps in column 5, which LPHC-STATS holds and the backup brings in.
 */
import { memberTotals, type League } from "./league";

export type SendPlayer = {
  PlayerID: string;
  PlayerName: string;
  Shoes: string;
  Ringers: string;
  Points: string;
  EventClass: null;
  ClassRank: null;
  Wins: null;
  Losses: null;
  HiGamePercent: string;
  HiGamePoints: string;
  PrevGamePercent: string;
};

export type SendPayload = {
  EventID: string;
  Token: string;
  Players: SendPlayer[];
};

export type SendResult = {
  ok: boolean;
  status: number;
  message: string;
  body: string;
};

/** The 7 digit Event ID and 6 digit Token the regional director gives out. */
export function checkCodes(eventId: string, token: string): string | null {
  if (!/^\d{7}$/.test(eventId.trim())) return "The Event ID is 7 digits.";
  if (!/^[A-Za-z0-9]{6}$/.test(token.trim())) return "The Token is 6 letters or digits.";
  return null;
}

/**
 * One row per active member with at least one night, in standings order.
 *
 * A doubles league stands its teams up on the table, but eShoe takes a card
 * number per player, so the post stays one row per member.
 *
 * HSMaster sums `LeagueScores` for shoes, ringers and points and sends the high
 * game from `PlayerScores`. Here the season totals and the best game come from
 * the same weekly rows, so the post always matches the printed sheet.
 */
export function buildPayload(league: League, eventId: string, token: string): SendPayload {
  const rows = memberTotals(league)
    .filter((row) => row.member.active && (row.weeks > 0 || row.member.highGamePoints > 0))
    .sort((a, b) => b.points - a.points || a.member.name.localeCompare(b.member.name));

  return {
    EventID: eventId.trim(),
    Token: token.trim(),
    Players: rows.map((row) => ({
      PlayerID: row.member.cardNumber,
      PlayerName: row.member.name,
      Shoes: String(row.shoes),
      Ringers: String(row.ringers),
      Points: String(row.points),
      EventClass: null,
      ClassRank: null,
      Wins: null,
      Losses: null,
      HiGamePercent: row.highGamePercent.toFixed(2),
      HiGamePoints: String(row.highGamePoints),
      PrevGamePercent: row.prevHighPercent.toFixed(2),
    })),
  };
}

/**
 * Post the payload through this site's own path.
 *
 * eShoe sends no CORS header, so the browser cannot call it directly. `/eshoe-api`
 * is forwarded by the dev server and by `worker/index.ts` in the deployed app.
 */
export async function postLeagueResults(payload: SendPayload): Promise<SendResult> {
  const code = checkCodes(payload.EventID, payload.Token);
  if (code) return { ok: false, status: 0, message: code, body: "" };
  if (payload.Players.length === 0) {
    return { ok: false, status: 0, message: "No player has a score yet.", body: "" };
  }

  let response: Response;
  try {
    response = await fetch("/eshoe-api/eventresults", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    return {
      ok: false,
      status: 0,
      message: "Could not reach eShoe. Check the connection and try again.",
      body: error instanceof Error ? error.message : String(error),
    };
  }

  const body = await response.text();
  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      message: `eShoe answered ${response.status}. The results were not sent.`,
      body,
    };
  }

  return {
    ok: true,
    status: response.status,
    message: `eShoe accepted ${payload.Players.length} player${payload.Players.length === 1 ? "" : "s"}.`,
    body,
  };
}
