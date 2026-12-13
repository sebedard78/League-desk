import { Fragment, useState } from "react";
import { CalendarPlus, Trash2 } from "lucide-react";
import { Button, NumberInput } from "@/components/Field";
import {
  blankScore,
  createWeek,
  dayLabel,
  type League,
  type LeagueMember,
  type WeekScore,
} from "@/lib/league";

/** One row per member per night, grouped by team in doubles. */
export function WeeksPanel({
  league,
  change,
}: {
  league: League;
  change: (update: (league: League) => League) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  const week =
    league.weeks.find((entry) => entry.id === selected) ??
    league.weeks[league.weeks.length - 1] ??
    null;

  const addWeek = () => {
    const fresh = createWeek(league, date);
    change((current) => ({ ...current, weeks: [...current.weeks, fresh] }));
    setSelected(fresh.id);
  };

  const removeWeek = () => {
    if (!week) return;
    if (!window.confirm(`Delete ${week.label} (${dayLabel(week.date)}) and its scores?`)) return;
    change((current) => ({
      ...current,
      weeks: current.weeks.filter((entry) => entry.id !== week.id),
    }));
    setSelected(null);
  };

  const setScore = (memberId: string, patch: Partial<WeekScore>) => {
    if (!week) return;
    change((current) => ({
      ...current,
      weeks: current.weeks.map((entry) =>
        entry.id === week.id
          ? {
              ...entry,
              scores: {
                ...entry.scores,
                [memberId]: { ...blankScore(), ...entry.scores[memberId], ...patch },
              },
            }
          : entry,
      ),
    }));
  };

  /** A night is up to three games, so fill shoes for the games each row played. */
  const fillShoes = () => {
    if (!week) return;
    change((current) => ({
      ...current,
      weeks: current.weeks.map((entry) =>
        entry.id === week.id
          ? {
              ...entry,
              scores: Object.fromEntries(
                current.members.map((member) => {
                  const held = { ...blankScore(), ...entry.scores[member.id] };
                  const games = Number(held.games) > 0 ? Number(held.games) : 1;
                  return [member.id, { ...held, games, shoes: games * current.shoesPerGame }];
                }),
              ),
            }
          : entry,
      ),
    }));
  };

  // In doubles the rows sit under their team, so the night reads like the sheet.
  const groups: { key: string; title: string; members: LeagueMember[] }[] = [];
  if (league.format === "Doubles") {
    const byTeam = new Map<string, LeagueMember[]>();
    for (const member of league.members) {
      const key = member.team.trim().replace(/\s+/g, " ").toLowerCase() || `solo:${member.id}`;
      const held = byTeam.get(key);
      if (held) held.push(member);
      else byTeam.set(key, [member]);
    }
    for (const [key, members] of byTeam) {
      groups.push({ key, title: members[0].team.trim(), members });
    }
  } else {
    groups.push({ key: "all", title: "", members: league.members });
  }

  const nightTotals = (members: LeagueMember[]) => {
    const scores = members.map((member) => ({ ...blankScore(), ...week?.scores[member.id] }));
    return {
      points: scores.reduce((sum, score) => sum + Number(score.points ?? 0), 0),
      ringers: scores.reduce((sum, score) => sum + Number(score.ringers ?? 0), 0),
      shoes: scores.reduce((sum, score) => sum + Number(score.shoes ?? 0), 0),
      games: scores.reduce((max, score) => Math.max(max, Number(score.games ?? 0)), 0),
    };
  };

  const totals = groups.reduce(
    (sum, group) => {
      const night = nightTotals(group.members);
      return {
        points: sum.points + night.points,
        ringers: sum.ringers + night.ringers,
        shoes: sum.shoes + night.shoes,
        games: sum.games + night.games,
      };
    },
    { points: 0, ringers: 0, shoes: 0, games: 0 },
  );

  const row = (member: LeagueMember) => {
    const score = { ...blankScore(), ...week?.scores[member.id] };
    return (
      <tr
        key={member.id}
        className={`border-t border-slate-200 ${member.active ? "" : "opacity-45"}`}
      >
        <td className={`px-3 py-1.5 ${league.format === "Doubles" && groups.length > 1 ? "pl-6" : ""}`}>
          <span className="font-medium">{member.name}</span>
          {member.cardNumber ? (
            <span className="ml-2 text-[11px] text-slate-500">#{member.cardNumber}</span>
          ) : null}
        </td>
        <td className="px-2 py-1.5">
          <NumberInput
            value={score.points}
            onChange={(value) => setScore(member.id, { points: value })}
            className="border-transparent bg-transparent px-1 py-1"
          />
        </td>
        <td className="px-2 py-1.5">
          <NumberInput
            value={score.ringers}
            onChange={(value) => setScore(member.id, { ringers: value })}
            className="border-transparent bg-transparent px-1 py-1"
          />
        </td>
        <td className="px-2 py-1.5">
          <NumberInput
            value={score.shoes}
            onChange={(value) => setScore(member.id, { shoes: value })}
            className="border-transparent bg-transparent px-1 py-1"
          />
        </td>
        <td className="px-2 py-1.5">
          <NumberInput
            value={score.games}
            min={0}
            max={3}
            step={1}
            onChange={(value) => setScore(member.id, { games: Math.min(3, Math.max(0, value)) })}
            className="border-transparent bg-transparent px-1 py-1"
          />
        </td>
        <td className="px-2 py-1.5">
          <NumberInput
            value={score.hiPoints}
            onChange={(value) => setScore(member.id, { hiPoints: value })}
            className="border-transparent bg-transparent px-1 py-1"
          />
        </td>
        <td className="px-2 py-1.5">
          <NumberInput
            value={score.hiRingers}
            onChange={(value) => setScore(member.id, { hiRingers: value })}
            className="border-transparent bg-transparent px-1 py-1"
          />
        </td>
        <td className="px-2 py-1.5">
          <NumberInput
            value={score.won}
            onChange={(value) => setScore(member.id, { won: value })}
            className="border-transparent bg-transparent px-1 py-1"
          />
        </td>
        <td className="px-2 py-1.5">
          <NumberInput
            value={score.lost}
            onChange={(value) => setScore(member.id, { lost: value })}
            className="border-transparent bg-transparent px-1 py-1"
          />
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-40 flex-1">
          <span className="ld-label">Night</span>
          <select
            className="ld-input"
            value={week?.id ?? ""}
            onChange={(e) => setSelected(e.target.value)}
          >
            {league.weeks.length === 0 ? <option value="">No night yet</option> : null}
            {league.weeks.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label} · {dayLabel(entry.date)}
              </option>
            ))}
          </select>
        </div>
        <div className="w-44">
          <span className="ld-label">New night date</span>
          <input
            type="date"
            className="ld-input"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <Button onClick={addWeek}>
          <CalendarPlus className="size-4" />
          Add night
        </Button>
        {league.weeks.length > 0 ? (
          <Button variant="danger" onClick={removeWeek}>
            <Trash2 className="size-4" />
            Remove night
          </Button>
        ) : null}
      </div>

      {week ? (
        <>
          <div className="overflow-x-auto border border-slate-300 bg-white">
            <table className="w-full min-w-[820px] border-collapse text-sm">
              <thead>
                <tr className="bg-slate-100 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-600">
                  <th className="px-3 py-2 text-left">Member</th>
                  <th className="w-20 px-2 py-2 text-right">Points</th>
                  <th className="w-20 px-2 py-2 text-right">Ringers</th>
                  <th className="w-20 px-2 py-2 text-right">Shoes</th>
                  <th className="w-16 px-2 py-2 text-right">Games</th>
                  <th className="w-24 px-2 py-2 text-right">Hi pts</th>
                  <th className="w-24 px-2 py-2 text-right">Hi rgrs</th>
                  <th className="w-16 px-2 py-2 text-right">Won</th>
                  <th className="w-16 px-2 py-2 text-right">Lost</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => {
                  const night = nightTotals(group.members);
                  return (
                    <Fragment key={group.key}>
                      {group.title ? (
                        <tr className="border-t border-slate-300 bg-slate-50">
                          <td className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-700">
                            {group.title}
                          </td>
                          <td className="px-1 py-1.5 text-right text-[12px] font-semibold tabular-nums">
                            {night.points}
                          </td>
                          <td className="px-1 py-1.5 text-right text-[12px] font-semibold tabular-nums">
                            {night.ringers}
                          </td>
                          <td className="px-1 py-1.5 text-right text-[12px] font-semibold tabular-nums">
                            {night.shoes}
                          </td>
                          <td className="px-1 py-1.5 text-right text-[12px] font-semibold tabular-nums">
                            {night.games}
                          </td>
                          <td colSpan={4} className="px-2 py-1.5 text-right text-[10px] uppercase tracking-[0.1em] text-slate-500">
                            Team night
                          </td>
                        </tr>
                      ) : null}
                      {group.members.map(row)}
                    </Fragment>
                  );
                })}
                {league.members.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-3 py-8 text-center text-sm text-slate-500">
                      Add members before the first night.
                    </td>
                  </tr>
                ) : null}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-300 bg-slate-50 text-[12px] font-semibold">
                  <td className="px-3 py-2">Night totals</td>
                  <td className="px-3 py-2 text-right tabular-nums">{totals.points}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{totals.ringers}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{totals.shoes}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{totals.games}</td>
                  <td colSpan={4} />
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" onClick={fillShoes}>
              Fill shoes ({league.shoesPerGame} a game)
            </Button>
            <p className="max-w-2xl text-[11px] leading-5 text-slate-500">
              A night holds up to 3 games: set Games, then Fill shoes puts in games × shoes per
              game. Hi pts and hi rgrs are this night's best game. Only a better game replaces
              the season high.
              {league.format === "Doubles"
                ? " Won and lost count once for a team, so enter them on one partner's row."
                : ""}
            </p>
          </div>
        </>
      ) : (
        <div className="border border-dashed border-slate-300 px-6 py-14 text-center">
          <p className="text-sm text-slate-600">No night yet. Add the first one above.</p>
        </div>
      )}
    </div>
  );
}
