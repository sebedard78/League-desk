/**
 * League storage, on this device.
 *
 * The book lives in `localStorage`: no account and no server. "Save a copy"
 * writes every league to one JSON file and "Open a copy" reads one back, so a
 * book moves between the club laptop and the kitchen table.
 */
import { useCallback, useSyncExternalStore } from "react";
import { createLeague, withDefaults, type League } from "./league";

const KEY = "league-desk.leagues.v1";
const EMPTY: League[] = [];

let cache: League[] | null = null;
const listeners = new Set<() => void>();

function read(): League[] {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    cache = Array.isArray(parsed)
      ? (parsed as League[]).map((league) => withDefaults(league))
      : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(next: League[]) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // A full quota must not blank the screen; "Save a copy" still gets the book
    // out of the browser.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useLeagues(): League[] {
  const list = useSyncExternalStore(subscribe, read, () => EMPTY);
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function useLeague(id: string | undefined): League | null {
  const list = useLeagues();
  if (!id) return null;
  return list.find((league) => league.id === id) ?? null;
}

/**
 * Change one league and keep it. The change reads the newest stored copy, so two
 * edits in one tick cannot erase each other.
 */
export function useChangeLeague(id: string | undefined) {
  return useCallback(
    (update: (league: League) => League) => {
      if (!id) return;
      const next = read().map((league) =>
        league.id === id ? { ...update(league), updatedAt: Date.now() } : league,
      );
      write(next);
    },
    [id],
  );
}

export function useCreateLeague() {
  return useCallback(
    (input: { name: string; sanctionId?: string; club?: string; city?: string; state?: string; director?: string }) => {
      const league = createLeague(input);
      write([league, ...read()]);
      return league.id;
    },
    [],
  );
}

export function useDeleteLeague() {
  return useCallback((id: string) => {
    write(read().filter((league) => league.id !== id));
  }, []);
}

export function saveACopy(): Blob {
  return new Blob([JSON.stringify({ version: 1, leagues: [...read()] }, null, 2)], {
    type: "application/json",
  });
}

/**
 * Read leagues made from another program in. A league with the same id is
 * replaced, so importing the same LPHC backup twice does not double it.
 */
export function importLeagues(incoming: League[]): { added: number; replaced: number } {
  const byId = new Map(read().map((league) => [league.id, league]));
  let added = 0;
  let replaced = 0;

  for (const raw of incoming) {
    const league = withDefaults(raw);
    if (byId.has(league.id)) replaced += 1;
    else added += 1;
    byId.set(league.id, league);
  }

  write([...byId.values()]);
  return { added, replaced };
}

/**
 * Read a copy back in. A league in the file replaces the one held here only when
 * it is newer, so opening an old copy cannot undo work done since.
 */
export function openACopy(text: string): { added: number; replaced: number } {
  const parsed = JSON.parse(text) as { leagues?: unknown };
  const incoming = Array.isArray(parsed?.leagues) ? parsed.leagues : [];

  const looksRight = (entry: unknown): entry is League => {
    const candidate = entry as League | null;
    return (
      typeof candidate === "object" &&
      candidate !== null &&
      typeof candidate.id === "string" &&
      typeof candidate.name === "string" &&
      typeof candidate.updatedAt === "number" &&
      Array.isArray(candidate.members)
    );
  };

  const valid = incoming.filter(looksRight);
  if (valid.length === 0) throw new Error("No league in that file");

  const byId = new Map(read().map((league) => [league.id, league]));
  let added = 0;
  let replaced = 0;

  for (const raw of valid) {
    const league = withDefaults(raw);
    const held = byId.get(league.id);
    if (!held) {
      added += 1;
      byId.set(league.id, league);
    } else if (league.updatedAt > held.updatedAt) {
      replaced += 1;
      byId.set(league.id, league);
    }
  }

  write([...byId.values()]);
  return { added, replaced };
}
