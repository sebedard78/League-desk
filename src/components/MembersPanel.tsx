import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, Field, NumberInput, TextInput } from "@/components/Field";
import { createMember, type League, type LeagueMember } from "@/lib/league";

/** The roster: a card number, a division and the starting numbers. */
export function MembersPanel({
  league,
  change,
}: {
  league: League;
  change: (update: (league: League) => League) => void;
}) {
  const [name, setName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [division, setDivision] = useState("");
  const [startAverage, setStartAverage] = useState(0);

  const update = (id: string, patch: Partial<LeagueMember>) =>
    change((current) => ({
      ...current,
      members: current.members.map((member) =>
        member.id === id ? { ...member, ...patch } : member,
      ),
    }));

  const remove = (member: LeagueMember) => {
    const ok = window.confirm(`Remove ${member.name} and every score for them?`);
    if (!ok) return;
    change((current) => ({
      ...current,
      members: current.members.filter((entry) => entry.id !== member.id),
      weeks: current.weeks.map((week) => {
        const scores = { ...week.scores };
        delete scores[member.id];
        return { ...week, scores };
      }),
    }));
  };

  const add = () => {
    if (!name.trim()) return;
    const member = createMember({ name, cardNumber, division, startAverage });
    change((current) => ({ ...current, members: [...current.members, member] }));
    setName("");
    setCardNumber("");
    setDivision("");
    setStartAverage(0);
  };

  return (
    <div className="space-y-6">
      <div className="overflow-x-auto border border-slate-300 bg-white">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr className="bg-slate-100 text-left text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-600">
              <th className="px-3 py-2">Name</th>
              <th className="w-24 px-2 py-2">Card #</th>
              <th className="w-16 px-2 py-2">Div</th>
              <th className="w-24 px-2 py-2 text-right">Start %</th>
              <th className="w-20 px-2 py-2 text-right">Last night</th>
              <th className="w-24 px-2 py-2 text-right">Hi game pts</th>
              <th className="w-24 px-2 py-2 text-right">Hi game rgrs</th>
              <th className="w-20 px-2 py-2 text-center">Play</th>
              <th className="w-12 px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {league.members.map((member) => (
              <tr key={member.id} className="border-t border-slate-200">
                <td className="px-3 py-1.5">
                  <TextInput
                    value={member.name}
                    onChange={(e) => update(member.id, { name: e.target.value })}
                    className="border-transparent bg-transparent px-1 py-1"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <TextInput
                    value={member.cardNumber}
                    onChange={(e) => update(member.id, { cardNumber: e.target.value })}
                    className="border-transparent bg-transparent px-1 py-1"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <TextInput
                    value={member.division}
                    maxLength={3}
                    onChange={(e) => update(member.id, { division: e.target.value.toUpperCase() })}
                    className="border-transparent bg-transparent px-1 py-1 text-center uppercase"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <NumberInput
                    value={member.startAverage}
                    step="0.01"
                    onChange={(value) => update(member.id, { startAverage: value })}
                    className="border-transparent bg-transparent px-1 py-1"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <NumberInput
                    value={member.highGamePoints}
                    onChange={(value) => update(member.id, { highGamePoints: value })}
                    className="border-transparent bg-transparent px-1 py-1"
                  />
                </td>
                <td className="px-2 py-1.5">
                  <NumberInput
                    value={member.highGameRingers}
                    onChange={(value) => update(member.id, { highGameRingers: value })}
                    className="border-transparent bg-transparent px-1 py-1"
                  />
                </td>
                <td className="px-2 py-1.5 text-center">
                  <input
                    type="checkbox"
                    checked={member.active}
                    onChange={(e) => update(member.id, { active: e.target.checked })}
                    className="size-4 cursor-pointer accent-emerald-700"
                    aria-label={`${member.name} plays`}
                  />
                </td>
                <td className="px-2 py-1.5 text-center">
                  <button
                    onClick={() => remove(member)}
                    className="cursor-pointer p-1 text-slate-400 hover:text-red-700"
                    aria-label={`Remove ${member.name}`}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </td>
              </tr>
            ))}
            {league.members.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-3 py-8 text-center text-sm text-slate-500">
                  No member yet. Add the first one below.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <section className="border border-slate-300 bg-white p-4">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
          Add a member
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Name">
            <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="First Last" />
          </Field>
          <Field label="Card #">
            <TextInput value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} />
          </Field>
          <Field label="Division">
            <TextInput value={division} maxLength={3} onChange={(e) => setDivision(e.target.value.toUpperCase())} />
          </Field>
          <Field label="Start %">
            <NumberInput value={startAverage} step="0.01" onChange={setStartAverage} />
          </Field>
          <div className="flex items-end">
            <Button onClick={add} className="w-full">
              <Plus className="size-4" />
              Add
            </Button>
          </div>
        </div>
        <p className="mt-3 text-[11px] text-slate-500">
          Hi game pts and rgrs are the previous high game. A better night replaces them in the
          totals.
        </p>
      </section>
    </div>
  );
}
