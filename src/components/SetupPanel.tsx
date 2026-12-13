import { Field, NumberInput, TextInput } from "@/components/Field";
import type { League, LeagueFormat } from "@/lib/league";

/** The league card: sanction, place, director and the two league settings. */
export function SetupPanel({
  league,
  change,
}: {
  league: League;
  change: (update: (league: League) => League) => void;
}) {
  const set = <K extends keyof League>(key: K, value: League[K]) =>
    change((current) => ({ ...current, [key]: value }));

  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
          League
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="League name">
            <TextInput value={league.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label="Sanction id">
            <TextInput value={league.sanctionId} onChange={(e) => set("sanctionId", e.target.value)} />
          </Field>
          <Field label="Club">
            <TextInput value={league.club} onChange={(e) => set("club", e.target.value)} />
          </Field>
          <Field label="City">
            <TextInput value={league.city} onChange={(e) => set("city", e.target.value)} />
          </Field>
          <Field label="State">
            <TextInput value={league.state} maxLength={2} onChange={(e) => set("state", e.target.value)} />
          </Field>
          <Field label="Director">
            <TextInput value={league.director} onChange={(e) => set("director", e.target.value)} />
          </Field>
          <Field label="League start">
            <TextInput type="date" value={league.startDate} onChange={(e) => set("startDate", e.target.value)} />
          </Field>
          <Field label="League end">
            <TextInput type="date" value={league.endDate} onChange={(e) => set("endDate", e.target.value)} />
          </Field>
          <Field label="Cancellation">
            <TextInput value={league.cancellation} onChange={(e) => set("cancellation", e.target.value)} placeholder="e.g. rained out twice" />
          </Field>
        </div>
      </section>

      <section>
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
          Play
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Format">
            <select
              className="ld-input"
              value={league.format}
              onChange={(e) => set("format", e.target.value as LeagueFormat)}
            >
              <option value="Singles">Singles</option>
              <option value="Doubles">Doubles</option>
            </select>
          </Field>
          <Field label="Shoes per game" hint="50 in singles, 30 in doubles.">
            <NumberInput value={league.shoesPerGame} min={1} onChange={(value) => set("shoesPerGame", value)} />
          </Field>
          <Field label="Handicap %" hint="Recorded on the sheet; the post sends no handicap.">
            <NumberInput value={league.handicapPercent} min={0} onChange={(value) => set("handicapPercent", value)} />
          </Field>
        </div>
      </section>

      <p className="border-l-2 border-emerald-600 bg-white px-4 py-2.5 text-[12px] text-slate-600">
        Every change is saved in this browser as you type. Use Save a copy on the leagues page
        to move the book to another machine.
      </p>
    </div>
  );
}
