/**
 * A copy of the book in Google Drive.
 *
 * The browser keeps the working copy. When Google Drive is connected, the whole
 * book goes up as one JSON file a few seconds after each change, so a cleared
 * browser or a lost laptop does not take a season with it.
 *
 * The sign-in is Google's own in the browser (the "token" flow), so no secret
 * sits in this app. The app asks only for `drive.file`: it can see and change
 * the files it made, and nothing else in your Drive.
 */
import { useSyncExternalStore } from "react";
import { saveACopy } from "./leagueStore";

const KEY = "league-desk.drive.v1";
const GIS_SRC = "https://accounts.google.com/gsi/client";
const SCOPE = "https://www.googleapis.com/auth/drive.file";

export const FOLDER_NAME = "League Desk";
export const FILE_NAME = "league-desk-backup.json";

export type DriveState = {
  clientId: string;
  connected: boolean;
  needsSignIn: boolean;
  folderId: string;
  fileId: string;
  lastSavedAt: number | null;
  lastError: string;
  lastBytes: number;
};

const EMPTY: DriveState = {
  clientId: "",
  connected: false,
  needsSignIn: false,
  folderId: "",
  fileId: "",
  lastSavedAt: null,
  lastError: "",
  lastBytes: 0,
};

let cache: DriveState | null = null;
const listeners = new Set<() => void>();

/** The client ID built into the app, if one was set at build time. */
function builtInClientId(): string {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
  return (env?.VITE_GOOGLE_CLIENT_ID ?? "").trim();
}

function read(): DriveState {
  if (cache) return cache;
  let next = { ...EMPTY, clientId: builtInClientId() };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) next = { ...next, ...(JSON.parse(raw) as Partial<DriveState>) };
  } catch {
    // A broken blob must not stop the app; start from empty.
  }
  cache = next;
  return cache;
}

function write(patch: Partial<DriveState>) {
  cache = { ...read(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // No room to store the setting; it holds for this visit only.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useDriveState(): DriveState {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function setClientId(id: string) {
  write({ clientId: id.trim(), lastError: "" });
}

export function disconnectDrive() {
  token = null;
  expiresAt = 0;
  write({ connected: false, needsSignIn: false, folderId: "", fileId: "", lastError: "" });
}

/* ---------------------------------------------------------------- sign-in */

type TokenAnswer = { access_token?: string; expires_in?: number; error?: string; error_description?: string };
type TokenClient = { requestAccessToken: (options?: { prompt?: string }) => void };

let token: string | null = null;
let expiresAt = 0;
let gis: Promise<void> | null = null;

function loadGoogleSignIn(): Promise<void> {
  if (gis) return gis;
  gis = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GIS_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gis = null;
      reject(new Error("The Google sign-in script did not load. Check the connection."));
    };
    document.head.appendChild(script);
  });
  return gis;
}

async function askGoogle(clientId: string, prompt: "" | "consent"): Promise<string> {
  await loadGoogleSignIn();
  const google = (window as unknown as {
    google?: { accounts?: { oauth2?: { initTokenClient: (config: unknown) => TokenClient } } };
  }).google;
  const oauth2 = google?.accounts?.oauth2;
  if (!oauth2) throw new Error("Google sign-in is not ready. Reload the page and try again.");

  return new Promise<string>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      callback: (answer: TokenAnswer) => {
        if (answer?.access_token) {
          token = answer.access_token;
          const seconds = Number(answer.expires_in ?? 3600);
          expiresAt = Date.now() + Math.max(60, seconds - 120) * 1000;
          resolve(answer.access_token);
          return;
        }
        reject(new Error(answer?.error_description ?? answer?.error ?? "Google did not give a token."));
      },
      error_callback: (problem: { message?: string; type?: string }) => {
        reject(new Error(problem?.message ?? problem?.type ?? "The Google window was closed."));
      },
    });
    client.requestAccessToken({ prompt });
  });
}

/** A token that still works. `quiet` asks again without showing a window. */
async function currentToken(clientId: string, quiet: boolean): Promise<string> {
  if (token && Date.now() < expiresAt) return token;
  return askGoogle(clientId, quiet ? "" : "consent");
}

/* ------------------------------------------------------------ Drive calls */

async function drive(tokenText: string, url: string, init: RequestInit): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("authorization", `Bearer ${tokenText}`);
  const answer = await fetch(url, { ...init, headers });
  if (answer.status === 401) throw new Error("Google sign-in ran out. Press Sign in again.");
  if (!answer.ok) {
    const detail = await answer.text().catch(() => "");
    throw new Error(`Google Drive said ${answer.status}. ${detail.slice(0, 200)}`.trim());
  }
  return answer;
}

async function findFolder(tokenText: string): Promise<string> {
  const query = [
    `name = '${FOLDER_NAME}'`,
    "mimeType = 'application/vnd.google-apps.folder'",
    "trashed = false",
  ].join(" and ");
  const answer = await drive(
    tokenText,
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id)&pageSize=1`,
    { method: "GET" },
  );
  const body = (await answer.json()) as { files?: { id: string }[] };
  if (body.files?.[0]?.id) return body.files[0].id;

  const made = await drive(tokenText, "https://www.googleapis.com/drive/v3/files?fields=id", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: FOLDER_NAME, mimeType: "application/vnd.google-apps.folder" }),
  });
  const created = (await made.json()) as { id: string };
  return created.id;
}

async function uploadFile(tokenText: string, folderId: string, text: string): Promise<string> {
  const boundary = `league-desk-${Date.now()}`;
  const body =
    `--${boundary}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify({ name: FILE_NAME, parents: [folderId] })}\r\n` +
    `--${boundary}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n` +
    `${text}\r\n--${boundary}--`;

  const answer = await drive(
    tokenText,
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",
    {
      method: "POST",
      headers: { "content-type": `multipart/related; boundary=${boundary}` },
      body,
    },
  );
  const made = (await answer.json()) as { id: string };
  return made.id;
}

async function replaceFile(tokenText: string, fileId: string, text: string): Promise<void> {
  await drive(
    tokenText,
    `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`,
    { method: "PATCH", headers: { "content-type": "application/json" }, body: text },
  );
}

/** One copy of the whole book, new or replaced. */
export async function backupNow(): Promise<void> {
  const state = read();
  if (!state.clientId) throw new Error("Add the Google client ID first.");

  const text = await saveACopy().text();
  const sizes = (JSON.parse(text) as { leagues?: unknown[] }).leagues ?? [];
  if (sizes.length === 0) throw new Error("The book is empty. Nothing was sent to Drive.");

  const tokenText = await currentToken(state.clientId, false);
  const folderId = state.folderId || (await findFolder(tokenText));
  let fileId = state.fileId;

  if (fileId) {
    try {
      await replaceFile(tokenText, fileId, text);
    } catch (error) {
      if (!(error instanceof Error && /said 404/.test(error.message))) throw error;
      fileId = "";
    }
  }
  if (!fileId) fileId = await uploadFile(tokenText, folderId, text);

  write({
    connected: true,
    needsSignIn: false,
    folderId,
    fileId,
    lastSavedAt: Date.now(),
    lastError: "",
    lastBytes: new Blob([text]).size,
  });
}

/** Sign in, then put the book in Drive at once. */
export async function connectDrive(): Promise<void> {
  const state = read();
  if (!state.clientId) throw new Error("Add the Google client ID first.");
  try {
    await currentToken(state.clientId, false);
    await backupNow();
  } catch (error) {
    write({
      connected: false,
      lastError: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

/* -------------------------------------------------------------- auto save */

let timer: number | null = null;
let running = false;

/** Save a few seconds after the last change, so typing a score sends once. */
export function scheduleBackup() {
  const state = read();
  if (!state.connected || state.needsSignIn || !state.clientId) return;
  if (timer !== null) window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    timer = null;
    void runBackup();
  }, 4000);
}

async function runBackup() {
  if (running) return;
  running = true;
  try {
    const state = read();
    const text = await saveACopy().text();
    const count = (JSON.parse(text) as { leagues?: unknown[] }).leagues?.length ?? 0;
    if (count === 0) return;

    let tokenText: string;
    try {
      tokenText = await currentToken(state.clientId, true);
    } catch {
      write({ needsSignIn: true, lastError: "Google sign-in ran out. Press Sign in again." });
      return;
    }

    const folderId = state.folderId || (await findFolder(tokenText));
    let fileId = state.fileId;
    if (fileId) {
      try {
        await replaceFile(tokenText, fileId, text);
      } catch (error) {
        if (!(error instanceof Error && /said 404/.test(error.message))) throw error;
        fileId = "";
      }
    }
    if (!fileId) fileId = await uploadFile(tokenText, folderId, text);

    write({
      folderId,
      fileId,
      lastSavedAt: Date.now(),
      lastError: "",
      lastBytes: new Blob([text]).size,
    });
  } catch (error) {
    write({ lastError: error instanceof Error ? error.message : String(error) });
  } finally {
    running = false;
  }
}
