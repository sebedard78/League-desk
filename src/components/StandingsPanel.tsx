import { FileText, Printer } from "lucide-react";
import { Button } from "@/components/Field";
import { percent, standings, type League } from "@/lib/league";

/** The league table, and the two sheets the director hands in. */
export function StandingsPanel({
  league,
  onPrint,
}: {
  league: League;
  onPrint: (sheet: "standings" | "nhpa") => void;
}) {
  const rows = standings(league);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[12px] text-slate-600">
          {rows.length} member{rows.length === 1 ? "" : "s"} · {league.weeks.length} week
          {league.weeks.length === 1 ? "" : "s"} · sorted by points, then ringer percent
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => onPrint("standings")}>
            <Printer className="size-4" />
            Print standings
          </Button>
          <Button onClick={() => onPrint("nhpa")}>
            <FileText className="size-4" />
            Print NHPA sheet
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto border border-slate-300 bg-white">
        <table className="w-full min-w-[900px] border-collapse text-sm">
          <thead>
            <tr className="bg-slate-100 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-600">
              <th className="w-10 px-2 py-2">Pos</th>
              <th className="px-3 py-2 text-left">Name</th>
              <th className="w-14 px-2 py-2">Div</th>
              <th className="w-20 px-2 py-2">Card #</th>
              <th className="w-14 px-2 py-2 text-right">Wks</th>
              <th className="w-16 px-2 py-2 text-right">Pts</th>
              <th className="w-14 px-2 py-2 text-right">Won</th>
              <th className="w-14 px-2 py-2 text-right">Lost</th>
              <th className="w-20 px-2 py-2 text-right">Shoes</th>
              <th className="w-20 px-2 py-2 text-right">Ringers</th>
              <th className="w-20 px-2 py-2 text-right">Ringer %</th>
              <th className="w-20 px-2 py-2 text-right">Hi game</th>
              <th className="w-20 px-2 py-2 text-right">Hi %</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr
                key={row.member.id}
                className={`border-t border-slate-200 ${row.member.active ? "" : "opacity-45"}`}
              >
                <td className="px-2 py-2 text-center text-slate-500">{index + 1}</td>
                <td className="px-3 py-2 font-medium">{row.member.name}</td>
                <td className="px-2 py-2 text-center">{row.member.division}</td>
                <td className="px-2 py-2 text-center tabular-nums">{row.member.cardNumber}</td>
                <td className="px-2 py-2 text-right tabular-nums">{row.weeks}</td>
                <td className="px-2 py-2 text-right font-semibold tabular-nums">{row.points}</td>
                <td className="px-2 py-2 text-right tabular-nums">{row.won}</td>
                <td className="px-2 py-2 text-right tabular-nums">{row.lost}</td>
                <td className="px-2 py-2 text-right tabular-nums">{row.shoes}</td>
                <td className="px-2 py-2 text-right tabular-nums">{row.ringers}</td>
                <td className="px-2 py-2 text-right tabular-nums">{percent(row.ringerPercent)}</td>
                <td className="px-2 py-2 text-right tabular-nums">{row.highGamePoints}</td>
                <td className="px-2 py-2 text-right tabular-nums">{percent(row.highGamePercent)}</td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td colSpan={13} className="px-3 py-10 text-center text-sm text-slate-500">
                  No member yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] leading-5 text-slate-500">
        Final ringer percent is the season ringers over shoes. A member with no night yet shows
        the entering average.
      </p>
    </div>
  );
}
