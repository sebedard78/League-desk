import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { LeagueMark } from "@/components/LeagueMark";
import { MembersPanel } from "@/components/MembersPanel";
import { NhpaSheet, StandingsSheet, StatsSheet } from "@/components/PrintSheets";
import { SendPanel } from "@/components/SendPanel";
import { SetupPanel } from "@/components/SetupPanel";
import { StandingsPanel } from "@/components/StandingsPanel";
import { StatsPanel } from "@/components/StatsPanel";
import { WeeksPanel } from "@/components/WeeksPanel";
import { dayLabel, standings } from "@/lib/league";
import { useChangeLeague, useLeague } from "@/lib/leagueStore";

type Tab = "setup" | "members" | "weeks" | "standings" | "stats" | "send";
type Sheet = "standings" | "stats" | "nhpa";

/** One league: setup, roster, each night, the standings, the stats and the eShoe post. */
export default function LeaguePage() {
  const { id } = useParams();
  const league = useLeague(id);
  const change = useChangeLeague(id);
  const [tab, setTab] = useState<Tab>("setup");
  const [sheet, setSheet] = useState<Sheet | null>(null);

  // Print one sheet at a time: show only the chosen sheet, print, then clear it.
  useEffect(() => {
    if (!sheet) return;
    const done = () => setSheet(null);
    window.addEventListener("afterprint", done);
    const timer = window.setTimeout(() => window.print(), 80);
    return () => {
      window.removeEventListener("afterprint", done);
      window.clearTimeout(timer);
    };
  }, [sheet]);

  if (!league) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24">
        <h1 className="text-2xl font-light tracking-tight">That league is not in this book.</h1>
        <p className="mt-3 text-sm text-slate-600">
          It may have been deleted, or the book in this browser is a different one.
        </p>
        <Link to="/leagues" className="mt-6 inline-flex text-sm font-semibold text-emerald-700">
          Back to the leagues
        </Link>
      </div>
    );
  }

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "setup", label: "Setup" },
    { id: "members", label: "Members", count: league.members.length },
    { id: "weeks", label: "Scores", count: league.weeks.length },
    { id: "standings", label: "Standings" },
    { id: "stats", label: "Stats" },
    { id: "send", label: "Send to eShoe" },
  ];

  return (
    <div className="min-h-screen">
      <header className="no-print border-b border-slate-300/70 bg-white/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-5 py-3.5 sm:px-8">
          <Link
            to="/leagues"
            className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="size-3.5" />
            Leagues
          </Link>
          <span className="ml-auto text-[11px] uppercase tracking-[0.16em] text-slate-500">
            {league.send.lastSentAt
              ? `Last sent ${dayLabel(new Date(league.send.lastSentAt).toISOString().slice(0, 10))}`
              : "Not sent to eShoe yet"}
          </span>
        </div>
      </header>

      <div className="no-print mx-auto w-full max-w-6xl px-5 pt-8 pb-20 sm:px-8">
        <div className="flex flex-wrap items-center gap-3">
          <LeagueMark className="size-8" />
          <h1 className="text-2xl font-light tracking-tight sm:text-3xl">{league.name}</h1>
          {league.sanctionId ? (
            <span className="border border-slate-300 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-600">
              {league.sanctionId}
            </span>
          ) : null}
        </div>
        <p className="mt-2 text-[13px] text-slate-600">
          {[
            league.club,
            [league.city, league.state].filter(Boolean).join(", "),
            `${league.format} · ${league.shoesPerGame} shoes`,
            league.format === "Doubles"
              ? `${standings(league).length} team${standings(league).length === 1 ? "" : "s"} · ${league.members.length} players`
              : `${league.members.length} member${league.members.length === 1 ? "" : "s"}`,
            `${league.weeks.length} week${league.weeks.length === 1 ? "" : "s"}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>

        <nav className="mt-8 flex flex-wrap gap-1 border-b border-slate-300/70">
          {tabs.map((entry) => {
            const active = tab === entry.id;
            return (
              <button
                key={entry.id}
                onClick={() => setTab(entry.id)}
                className={`-mb-px cursor-pointer border-b-2 px-3.5 py-2.5 text-[12px] font-semibold uppercase tracking-[0.1em] transition-colors ${
                  active
                    ? "border-emerald-700 text-emerald-800"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {entry.label}
                {typeof entry.count === "number" ? (
                  <span className="ml-1.5 text-[11px] font-normal text-slate-400">{entry.count}</span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="py-8">
          {tab === "setup" ? <SetupPanel league={league} change={change} /> : null}
          {tab === "members" ? <MembersPanel league={league} change={change} /> : null}
          {tab === "weeks" ? <WeeksPanel league={league} change={change} /> : null}
          {tab === "standings" ? <StandingsPanel league={league} onPrint={setSheet} /> : null}
          {tab === "stats" ? <StatsPanel league={league} onPrint={setSheet} /> : null}
          {tab === "send" ? <SendPanel league={league} change={change} /> : null}
        </div>
      </div>

      {/* Print sheets sit outside the screen layout, so printing shows one sheet. */}
      {sheet === "standings" ? <StandingsSheet league={league} /> : null}
      {sheet === "stats" ? <StatsSheet league={league} /> : null}
      {sheet === "nhpa" ? <NhpaSheet league={league} /> : null}
    </div>
  );
}
