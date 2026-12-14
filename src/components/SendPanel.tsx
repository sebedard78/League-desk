import { useMemo, useState } from "react";
import { Send } from "lucide-react";
import { Button, Field, TextInput } from "@/components/Field";
import { dayLabel, type League } from "@/lib/league";
import {
  buildPayload,
  checkCodes,
  postLeagueResults,
  type SendResult,
} from "@/lib/nhpaSend";

/**
 * The league results post: the two codes from the regional director, a look at
 * exactly what goes, and the answer from eShoe.
 */
export function SendPanel({
  league,
  change,
}: {
  league: League;
  change: (update: (league: League) => League) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SendResult | null>(null);

  const payload = useMemo(
    () => buildPayload(league, league.send.eventId, league.send.token),
    [league],
  );
  const codeError = checkCodes(league.send.eventId, league.send.token);

  const setCode = (key: "eventId" | "token", value: string) =>
    change((current) => ({
      ...current,
      send: { ...current.send, [key]: value.trim() },
    }));

  const send = async () => {
    setBusy(true);
    setResult(null);
    const answer = await postLeagueResults(payload);
    setResult(answer);
    setBusy(false);
    if (answer.ok) {
      change((current) => ({
        ...current,
        send: {
          ...current.send,
          lastSentAt: Date.now(),
          lastResult: answer.message,
        },
      }));
    }
  };

  return (
    <div className="space-y-6">
      <section className="border border-slate-300 bg-white p-5">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
          eShoe event
        </h2>
        <p className="mt-2 max-w-2xl text-[13px] leading-6 text-slate-600">
          Get the 7 digit Event ID and the 6 digit Token from your Regional Director. They stay
          with this league, so the next send has them ready.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Event ID (7 digits)">
            <TextInput
              value={league.send.eventId}
              onChange={(e) => setCode("eventId", e.target.value)}
              maxLength={7}
              inputMode="numeric"
              placeholder="0000000"
              className="tracking-[0.2em] tabular-nums"
            />
          </Field>
          <Field label="Token (6 digits)">
            <TextInput
              value={league.send.token}
              onChange={(e) => setCode("token", e.target.value)}
              maxLength={6}
              placeholder="000000"
              className="tracking-[0.2em] tabular-nums"
            />
          </Field>
        </div>
        {league.send.eventId || league.send.token ? (
          <p className="mt-3 text-[11px] text-slate-500">{codeError ?? "The codes look right."}</p>
        ) : null}
      </section>

      <section className="border border-slate-300 bg-white p-5">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
          What goes
        </h2>
        <p className="mt-2 text-[13px] leading-6 text-slate-600">
          {payload.Players.length} player{payload.Players.length === 1 ? "" : "s"} with a night
          in the book. Class, rank, wins and losses are sent as null, the way HSMaster sent a
          league. Previous % is the previous high game ringer percent from the NHPA sheet.
          Every other value goes as a string.
        </p>

        <div className="mt-4 overflow-x-auto border border-slate-200">
          <table className="w-full min-w-[680px] border-collapse text-[12px]">
            <thead>
              <tr className="bg-slate-50 text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-500">
                <th className="px-2 py-1.5 text-left">Player</th>
                <th className="px-2 py-1.5 text-left">Card #</th>
                <th className="px-2 py-1.5 text-right">Pts</th>
                <th className="px-2 py-1.5 text-right">Shoes</th>
                <th className="px-2 py-1.5 text-right">Ringers</th>
                <th className="px-2 py-1.5 text-right">Hi game</th>
                <th className="px-2 py-1.5 text-right">Hi %</th>
                <th className="px-2 py-1.5 text-right">Prev %</th>
              </tr>
            </thead>
            <tbody>
              {payload.Players.map((player) => (
                <tr key={player.PlayerID + player.PlayerName} className="border-t border-slate-200">
                  <td className="px-2 py-1.5">{player.PlayerName}</td>
                  <td className="px-2 py-1.5 tabular-nums">{player.PlayerID}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{player.Points}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{player.Shoes}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{player.Ringers}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{player.HiGamePoints}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{player.HiGamePercent}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{player.PrevGamePercent}</td>
                </tr>
              ))}
              {payload.Players.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-2 py-6 text-center text-slate-500">
                    No scores yet. Add a night before sending.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <details className="mt-3">
          <summary className="cursor-pointer text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
            The exact body
          </summary>
          <pre className="mt-2 max-h-64 overflow-auto border border-slate-200 bg-slate-50 p-3 text-[11px] leading-5">
            {JSON.stringify(payload, null, 2)}
          </pre>
        </details>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button
            onClick={() => void send()}
            disabled={busy || Boolean(codeError) || payload.Players.length === 0}
          >
            <Send className="size-4" />
            {busy ? "Sending…" : "Send league results"}
          </Button>
          {league.send.lastSentAt ? (
            <p className="text-[11px] text-slate-500">
              Last sent {dayLabel(new Date(league.send.lastSentAt).toISOString().slice(0, 10))} ·{" "}
              {league.send.lastResult}
            </p>
          ) : null}
        </div>

        {result ? (
          <div
            className={`mt-4 border-l-2 px-4 py-2.5 text-[13px] ${
              result.ok
                ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                : "border-red-500 bg-red-50 text-red-900"
            }`}
          >
            <p className="font-medium">{result.message}</p>
            {result.body ? (
              <pre className="mt-2 max-h-40 overflow-auto text-[11px] leading-5 whitespace-pre-wrap">
                {result.body}
              </pre>
            ) : null}
          </div>
        ) : null}
      </section>

      <p className="text-[11px] leading-5 text-slate-500">
        The post goes through this site, because eShoe does not allow a page to call it from the
        browser. Pressing send again sends the same totals; post after the last night of the
        league.
      </p>
    </div>
  );
}
