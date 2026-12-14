import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  ArrowRight,
  CalendarDays,
  Download,
  FileUp,
  MapPin,
  Plus,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { BackupPanel } from "@/components/BackupPanel";
import { Button, Field, TextInput } from "@/components/Field";
import { LeagueMark } from "@/components/LeagueMark";
import { dayLabel } from "@/lib/league";
import { openACopy, saveACopy, importLeagues, useCreateLeague, useDeleteLeague, useLeagues } from "@/lib/leagueStore";
import { readLphcBackup } from "@/lib/lphcImport";

/** The book of leagues, kept in this browser and moved by file. */
export default function Leagues() {
  const leagues = useLeagues();
  const createLeague = useCreateLeague();
  const removeLeague = useDeleteLeague();
  const navigate = useNavigate();
  const filePicker = useRef<HTMLInputElement>(null);
  const lphcPicker = useRef<HTMLInputElement>(null);

  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [sanctionId, setSanctionId] = useState("");
  const [club, setClub] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [director, setDirector] = useState("");
  const [notice, setNotice] = useState("");

  const create = () => {
    if (!name.trim()) {
      setNotice("Give the league a name.");
      return;
    }
    const id = createLeague({ name, sanctionId, club, city, state, director });
    setCreating(false);
    setName("");
    setSanctionId("");
    setCity("");
    setState("");
    setDirector("");
    setNotice("");
    navigate(`/league/${id}`);
  };

  const saveCopy = () => {
    const url = URL.createObjectURL(saveACopy());
    const link = document.createElement("a");
    link.href = url;
    link.download = `leagues-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setNotice("Saved a copy of the book.");
  };

  const openCopy = async (file: File) => {
    try {
      const { added, replaced } = openACopy(await file.text());
      setNotice(`Opened the copy: ${added} new, ${replaced} updated.`);
    } catch {
      setNotice("That file does not hold a league book.");
    }
  };

  const importBackup = async (file: File) => {
    try {
      const leagues = readLphcBackup(await file.text());
      const { added, replaced } = importLeagues(leagues);
      setNotice(
        `LPHC backup read: ${leagues.length} league${leagues.length === 1 ? "" : "s"}, ` +
          `${added} new, ${replaced} updated.`,
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "That file did not read.");
    }
  };

  return (
    <div className="min-h-screen">
      <header className="no-print border-b border-slate-300/70 bg-white/60">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-5 py-4 sm:px-8">
          <Link
            to="/leagues"
            className="flex items-center gap-3 text-[13px] font-semibold uppercase tracking-[0.3em] text-slate-700"
          >
            <LeagueMark className="size-9" />
            League desk
          </Link>
          <span className="hidden text-[11px] uppercase tracking-[0.18em] text-slate-500 md:inline">
            NHPA league book
          </span>
        </div>
      </header>

      <main className="no-print mx-auto w-full max-w-6xl px-5 pt-12 pb-24 sm:px-8 sm:pt-16">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-700">
          NHPA league book
        </p>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-light tracking-tight sm:text-5xl">Run a league.</h1>
            <p className="mt-4 max-w-xl text-[15px] leading-7 text-slate-600">
              A sanction, a roster and one row of scores per night. Standings and the NHPA
              sheet print from the same numbers, and the league results go to eShoe in the
              same shape HSMaster sent them.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={filePicker}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void openCopy(file);
              }}
            />
            <input
              ref={lphcPicker}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void importBackup(file);
              }}
            />
            <Button variant="outline" onClick={() => lphcPicker.current?.click()}>
              <FileUp className="size-4" />
              Import LPHC backup
            </Button>
            <Button variant="outline" onClick={() => filePicker.current?.click()}>
              <Upload className="size-4" />
              Open a copy
            </Button>
            <Button variant="outline" onClick={saveCopy} disabled={leagues.length === 0}>
              <Download className="size-4" />
              Save a copy
            </Button>
            <Button onClick={() => setCreating(true)}>
              <Plus className="size-4" />
              New league
            </Button>
          </div>
        </div>

        {notice ? (
          <p className="mt-6 border-l-2 border-emerald-600 bg-white px-4 py-2 text-sm text-slate-700">
            {notice}
          </p>
        ) : null}

        {creating ? (
          <section className="mt-10 border border-slate-300 bg-white p-5">
            <h2 className="text-lg font-medium tracking-tight">New league</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="League name">
                <TextInput autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Tuesday Night Singles" />
              </Field>
              <Field label="Sanction id">
                <TextInput value={sanctionId} onChange={(e) => setSanctionId(e.target.value)} placeholder="03-16-001" />
              </Field>
              <Field label="Club">
                <TextInput value={club} onChange={(e) => setClub(e.target.value)} placeholder="Loon Pond" />
              </Field>
              <Field label="City">
                <TextInput value={city} onChange={(e) => setCity(e.target.value)} />
              </Field>
              <Field label="State">
                <TextInput value={state} maxLength={2} onChange={(e) => setState(e.target.value)} />
              </Field>
              <Field label="Director">
                <TextInput value={director} onChange={(e) => setDirector(e.target.value)} />
              </Field>
            </div>
            <div className="mt-5 flex items-center gap-2">
              <Button onClick={create}>Create</Button>
              <Button variant="ghost" onClick={() => setCreating(false)}>
                Cancel
              </Button>
            </div>
          </section>
        ) : null}

        {leagues.length === 0 ? (
          <div className="mt-12 border border-dashed border-slate-300 px-6 py-14 text-center">
            <Users className="mx-auto size-6 text-slate-400" />
            <p className="mt-4 text-sm text-slate-600">No league yet.</p>
            <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-slate-500">
              Saved in this browser · Open a copy reads a book from a file
            </p>
          </div>
        ) : (
          <ul className="mt-10 divide-y divide-slate-300/70 border-y border-slate-300/70">
            {leagues.map((league) => (
              <li key={league.id}>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3 py-5">
                  <Link to={`/league/${league.id}`} className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-lg font-medium tracking-tight">{league.name}</h2>
                      {league.sanctionId ? (
                        <span className="border border-slate-300 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-600">
                          {league.sanctionId}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-slate-500">
                      <span className="flex items-center gap-1.5">
                        <CalendarDays className="size-3.5" />
                        {league.startDate ? dayLabel(league.startDate) : "No start date"}
                      </span>
                      {league.club || league.city ? (
                        <span className="flex items-center gap-1.5">
                          <MapPin className="size-3.5" />
                          {[league.club, league.city, league.state].filter(Boolean).join(", ")}
                        </span>
                      ) : null}
                      <span>
                        {league.members.length} member{league.members.length === 1 ? "" : "s"} ·{" "}
                        {league.weeks.length} week{league.weeks.length === 1 ? "" : "s"}
                      </span>
                    </div>
                  </Link>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="danger"
                      aria-label={`Delete ${league.name}`}
                      onClick={() => {
                        const ok = window.confirm(`Delete ${league.name}? Every score in it goes too.`);
                        if (ok) removeLeague(league.id);
                      }}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                    <Button variant="outline" onClick={() => navigate(`/league/${league.id}`)}>
                      Open
                      <ArrowRight className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        <BackupPanel />

        <p className="mt-10 text-[11px] leading-5 text-slate-500">
          Only the card number, division and averages of each member are kept. No player
          profile is stored. An LPHC import reads the roster and the game history: one
          date becomes one week, one history row becomes one game row, and the points are
          the LPHC score, handicap included. Playoff games come in too and are marked P: they
          count in the stats, but not in the standings. Tournament games are left out. The
          games CSV that LPHC writes for a date range reads in from the Scores tab of a
          league.
        </p>
      </main>
    </div>
  );
}
