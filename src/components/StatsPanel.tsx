import { Printer } from "lucide-react";
import { Button } from "@/components/Field";
import { percent, statsRows, type League } from "@/lib/league";

/**
 * The stats page: one row per player, never a team and never a mix. The games,
 * points, ringers and shoes of a row belong to that player alone.
 */
export function StatsPanel({
  league,
  onPrint,
}: {
  league: League;
  onPrint: (sheet: "standings" | "stats" | "nhpa") => void;
}) {
  const rows = statsRows(league);
  const doubles = league.format === "Doubles";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[12px] text-slate-600">
          {rows.length} player{rows.length === 1 ? "" : "s"} · each row is that player's own games
        </p>
        <Button variant="outline" onClick={() => onPrint("stats")}>
          <Printer className="size-4" />
          Print stats
        </Button>
      </div>

      <div className="overflow-x-auto border border-slate-300 bg-white">
        <table className="w-full min-w-[900px] border-collapse text-sm">
          <thead>
            <tr className="bg-slate-100 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-600">
              <th className="w-12 px-2 py-2">Pos</th>
              <th className="px-3 py-2 text-left">Player</th>
              <th className="w-14 px-2 py-2">Div</th>
              <th className="w-24 px-2 py-2">Card #</th>
              <th className="w-14 px-2 py-2 text-right">Gms</th>
              <th className="w-16 px-2 py-2 text-right">Pts</th>
              <th className="w-20 px-2 py-2 text-right">Ringers</th>
              <th className="w-20 px-2 py-2 text-right">Shoes</th>
              <th className="w-20 px-2 py-2 text-right">Ringer %</th>
              <th className="w-20 px-2 py-2 text-right">Hi game</th>
              <th className="w-20 px-2 py-2 text-right">Hi %</th>
              <th className="w-20 px-2 py-2 text-right">Final %</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr
                key={row.key}
                className={`border-t border-slate-200 ${row.active ? "" : "opacity-45"}`}
              >
                <td className="px-2 py-2 text-center text-slate-500">{index + 1}</td>
                <td className="px-3 py-2">
                  <span className="font-medium">{row.name}</span>
                  {doubles && row.member.team ? (
                    <span className="mt-0.5 block text-[11px] text-slate-500">
                      {row.member.team}
                    </span>
                  ) : null}
                </td>
                <td className="px-2 py-2 text-center">{row.division}</td>
                <td className="whitespace-nowrap px-2 py-2 text-center tabular-nums">
                  {row.cardNumber}
                </td>
                <td className="px-2 py-2 text-right tabular-nums">{row.games}</td>
                <td className="px-2 py-2 text-right font-semibold tabular-nums">{row.points}</td>
                <td className="px-2 py-2 text-right tabular-nums">{row.ringers}</td>
                <td className="px-2 py-2 text-right tabular-nums">{row.shoes}</td>
                <td className="px-2 py-2 text-right tabular-nums">
                  {percent(row.ringerPercent)}
                </td>
                <td className="px-2 py-2 text-right tabular-nums">{row.highGamePoints}</td>
                <td className="px-2 py-2 text-right tabular-nums">
                  {percent(row.highGamePercent)}
                </td>
                <td className="px-2 py-2 text-right tabular-nums">{percent(row.finalPercent)}</td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={12} className="px-3 py-10 text-center text-sm text-slate-500">
                  No player yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] leading-5 text-slate-500">
        Gms is how many games that player threw, playoff games included. Points, ringers and shoes
        are that player's own games, with no partner and no team added in. Final percent is the
        season ringers over the season shoes; a player with no game yet shows the entering
        average.
      </p>
    </div>
  );
}
