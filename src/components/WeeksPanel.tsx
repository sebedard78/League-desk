import { Fragment, useRef, useState } from "react";
import { CalendarPlus, FileUp, Plus, Trash2, X } from "lucide-react";
import { Button, NumberInput } from "@/components/Field";
import { importNote, mergeGamesCsv, readGamesCsv } from "@/lib/gamesCsv";
import {
  GAMES_PER_NIGHT,
  blankGame,
  createWeek,
  dayLabel,
  gamesOf,
  regularGames,
  type GameResult,
  type GameScore,
  type League,
  type LeagueMember,
} from "@/lib/league";

const resultOptions: { value: GameResult; label: string }[] = [
  { value: "", label: "–" },
  { value: "W", label: "W" },
  { value: "L", label: "L" },
];

/**
 * The scores of one night. Every game sits on its own row, so the points,
 * ringers and shoes of a game are kept as that game threw them. Nothing is
 * added together until the standings and the stats are read.
 */
export function WeeksPanel({
  league,
  change,
}: {
  league: League;
  change: (update: (league: League) => League) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notice, setNotice] = useState("");
  const csvPicker = useRef<HTMLInputElement>(null);

  // Read the games CSV LPHC-STATS writes for a date range into this league.
  const importGames = async (file: File) => {
    try {
      const read = readGamesCsv(await file.text());
      if (read.games.length === 0) {
        setNotice("No game in that file.");
        return;
      }
      const result = mergeGamesCsv(league, read.games);
      change((current) => ({ ...current, weeks: result.weeks }));
      setNotice(importNote(league, read, result));
      if (result.lastWeek) setSelected(result.lastWeek);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "That file did not read.");
    }
  };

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
    if (!window.confirm(`Delete ${week.label} (${dayLabel(week.date)}) and its games?`)) return;
    change((current) => ({
      ...current,
      weeks: current.weeks.filter((entry) => entry.id !== week.id),
    }));
    setSelected(null);
  };

  const setGames = (memberId: string, games: GameScore[]) => {
    if (!week) return;
    change((current) => ({
      ...current,
      weeks: current.weeks.map((entry) =>
        entry.id === week.id
          ? { ...entry, scores: { ...entry.scores, [memberId]: { games } } }
          : entry,
      ),
    }));
  };

  const setGame = (memberId: string, index: number, patch: Partial<GameScore>) => {
    const games = gamesOf(week?.scores[memberId]).map((game, at) =>
      at === index ? { ...game, ...patch } : game,
    );
    setGames(memberId, games);
  };

  const addGame = (memberId: string) => {
    const games = gamesOf(week?.scores[memberId]);
    if (regularGames(games) >= GAMES_PER_NIGHT) return;
    setGames(memberId, [...games, blankGame(league.shoesPerGame)]);
  };

  const removeGame = (memberId: string, index: number) => {
    setGames(
      memberId,
      gamesOf(week?.scores[memberId]).filter((_game, at) => at !== index),
    );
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

  const memberRows = (member: LeagueMember) => {
    const games = week ? gamesOf(week.scores[member.id]) : [];
    const rows: (GameScore | null)[] = games.length > 0 ? games : [null];
    const span = Math.max(1, games.length);

    return (
      <Fragment key={member.id}>
        {rows.map((game, index) => (
          <tr
            key={`${member.id}-${index}`}
            className={`border-t border-slate-200 align-top ${member.active ? "" : "opacity-45"}`}
          >
            {index === 0 ? (
              <td rowSpan={span} className="px-3 py-1.5">
                <span className="font-medium">{member.name}</span>
                {member.cardNumber ? (
                  <span className="ml-2 text-[11px] text-slate-500">#{member.cardNumber}</span>
                ) : null}
                {regularGames(games) < GAMES_PER_NIGHT ? (
                  <button
                    onClick={() => addGame(member.id)}
                    className="mt-1 flex cursor-pointer items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-emerald-700 hover:text-emerald-900"
                  >
                    <Plus className="size-3" />
                    Game
                  </button>
                ) : null}
              </td>
            ) : null}

            {game ? (
              <>
                <td className="px-1 py-1 text-center text-[11px] tabular-nums text-slate-500">
                  {index + 1}
                  {game.playoff ? (
                    <span
                      className="ml-0.5 font-semibold text-emerald-700"
                      title="Playoff game: extra, so not under the three-game limit"
                    >
                      P
                    </span>
                  ) : null}
                </td>
                <td className="px-1 py-1">
                  <NumberInput
                    value={game.points}
                    onChange={(value) => setGame(member.id, index, { points: value })}
                    className="border-transparent bg-transparent px-1 py-1"
                  />
                </td>
                <td className="px-1 py-1">
                  <NumberInput
                    value={game.ringers}
                    onChange={(value) => setGame(member.id, index, { ringers: value })}
                    className="border-transparent bg-transparent px-1 py-1"
                  />
                </td>
                <td className="px-1 py-1">
                  <NumberInput
                    value={game.shoes}
                    onChange={(value) => setGame(member.id, index, { shoes: value })}
                    className="border-transparent bg-transparent px-1 py-1"
                  />
                </td>
                <td className="px-1 py-1">
                  <select
                    className="ld-input appearance-none border-transparent bg-transparent px-0.5 py-1 text-center"
                    value={game.result}
                    onChange={(e) =>
                      setGame(member.id, index, { result: e.target.value as GameResult })
                    }
                    aria-label={`${member.name} game ${index + 1} result`}
                  >
                    {resultOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-0.5 py-1 text-center">
                  <button
                    onClick={() => removeGame(member.id, index)}
                    className="cursor-pointer p-1 text-slate-400 hover:text-red-700"
                    aria-label={`Remove ${member.name} game ${index + 1}`}
                  >
                    <X className="size-3.5" />
                  </button>
                </td>
              </>
            ) : (
              <td colSpan={6} className="px-2 py-1.5 text-[12px] text-slate-500">
                No game yet. Press Game to add one.
              </td>
            )}
          </tr>
        ))}
      </Fragment>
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
        <input
          ref={csvPicker}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void importGames(file);
          }}
        />
        <Button onClick={addWeek}>
          <CalendarPlus className="size-4" />
          Add night
        </Button>
        <Button variant="outline" onClick={() => csvPicker.current?.click()}>
          <FileUp className="size-4" />
          Import games CSV
        </Button>
        {league.weeks.length > 0 ? (
          <Button variant="danger" onClick={removeWeek}>
            <Trash2 className="size-4" />
            Remove night
          </Button>
        ) : null}
      </div>

      {notice ? (
        <p className="border-l-2 border-emerald-600 bg-white px-4 py-2 text-sm text-slate-700">
          {notice}
        </p>
      ) : null}

      {week ? (
        <>
          <div className="overflow-x-auto border border-slate-300 bg-white">
            <table className="w-full min-w-[620px] border-collapse text-sm">
              <thead>
                <tr className="bg-slate-100 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-600">
                  <th className="px-3 py-2 text-left">Member</th>
                  <th className="w-10 px-1 py-2 text-center">Game</th>
                  <th className="w-16 px-1 py-2 text-right">Points</th>
                  <th className="w-16 px-1 py-2 text-right">Ringers</th>
                  <th className="w-16 px-1 py-2 text-right">Shoes</th>
                  <th className="w-12 px-1 py-2 text-center">W / L</th>
                  <th className="w-8 px-1 py-2" />
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => (
                  <Fragment key={group.key}>
                    {group.title ? (
                      <tr className="border-t border-slate-300 bg-slate-50">
                        <td
                          colSpan={7}
                          className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-700"
                        >
                          {group.title}
                        </td>
                      </tr>
                    ) : null}
                    {group.members.map(memberRows)}
                  </Fragment>
                ))}
                {league.members.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-8 text-center text-sm text-slate-500">
                      Add members before the first night.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          <p className="max-w-2xl text-[11px] leading-5 text-slate-500">
            Each game is one row: its own points, ringers, shoes and win or loss. A night holds
            up to {GAMES_PER_NIGHT} league games. A playoff game is extra, so it sits after them
            and is marked P. A new game starts with {league.shoesPerGame} shoes.
            A no-show is a loss with 0 shoes. Import games CSV reads the games file
            LPHC-STATS writes for a date range: one row is one game, and each date becomes a
            night.
            {league.format === "Doubles"
              ? " In doubles the partners sit under their team name, and a win or a loss counts once for the team."
              : ""}
          </p>
        </>
      ) : (
        <div className="border border-dashed border-slate-300 px-6 py-14 text-center">
          <p className="text-sm text-slate-600">No night yet. Add the first one above.</p>
        </div>
      )}
    </div>
  );
}
