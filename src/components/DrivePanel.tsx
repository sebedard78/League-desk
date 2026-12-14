import { useState } from "react";
import { CloudUpload, Link2Off, RefreshCw } from "lucide-react";
import { Button, Field, TextInput } from "@/components/Field";
import {
  FILE_NAME,
  FOLDER_NAME,
  backupNow,
  connectDrive,
  disconnectDrive,
  setClientId,
  useDriveState,
} from "@/lib/driveBackup";

/** What happened, in one short line. */
function when(at: number | null): string {
  if (!at) return "Not saved yet";
  const date = new Date(at);
  return `Saved ${date.toLocaleDateString()} at ${date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  })}`;
}

/** The Google Drive copy: connect once, then the book saves itself. */
export function DrivePanel() {
  const drive = useDriveState();
  const [id, setId] = useState("");
  const [busy, setBusy] = useState(false);
  const [showId, setShowId] = useState(false);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch {
      // connectDrive and backupNow keep the reason in the stored state.
    } finally {
      setBusy(false);
    }
  };


  return (
    <section id="drive" className="mt-12 border border-slate-300 bg-white p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
          Google Drive backup
        </h2>
        <span
          className={`ml-auto border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${
            drive.connected && !drive.needsSignIn
              ? "border-emerald-600 text-emerald-800"
              : "border-slate-300 text-slate-500"
          }`}
        >
          {drive.connected && !drive.needsSignIn ? "On" : "Off"}
        </span>
      </div>

      <p className="mt-2 max-w-2xl text-[13px] leading-6 text-slate-600">
        A copy of the whole book goes into a folder called “{FOLDER_NAME}” in your Google Drive,
        as {FILE_NAME}. It saves by itself a few seconds after each change. When it is on, a
        cleared browser or a lost laptop does not take the season with it.
      </p>

      {!drive.clientId || showId ? (
        <div className="mt-4 max-w-xl space-y-3">
          <Field
            label="Google client ID"
            hint="Make one in Google Cloud: turn on the Drive API, then make an OAuth client of the type “Web application”. Add this site to Authorized JavaScript origins. The ID ends with .apps.googleusercontent.com."
          >
            <TextInput
              value={id}
              onChange={(e) => setId(e.target.value)}
              placeholder="1234-abc.apps.googleusercontent.com"
              className="tabular-nums"
            />
          </Field>
          <div className="flex items-center gap-2">
            <Button
              onClick={() => {
                setClientId(id);
                setShowId(false);
              }}
              disabled={!id.trim()}
            >
              Use this ID
            </Button>
            {drive.clientId ? (
              <Button variant="ghost" onClick={() => setShowId(false)}>
                Cancel
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {drive.clientId && !showId ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {!drive.connected || drive.needsSignIn ? (
            <Button onClick={() => void run(connectDrive)} disabled={busy}>
              <CloudUpload className="size-4" />
              {busy ? "Signing in…" : drive.needsSignIn ? "Sign in again" : "Connect Google Drive"}
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => void run(backupNow)} disabled={busy}>
                <RefreshCw className="size-4" />
                {busy ? "Saving…" : "Back up now"}
              </Button>
              <Button variant="ghost" onClick={disconnectDrive}>
                <Link2Off className="size-4" />
                Stop
              </Button>
            </>
          )}
          <button
            onClick={() => {
              setId(drive.clientId);
              setShowId(true);
            }}
            className="cursor-pointer text-[11px] uppercase tracking-[0.12em] text-slate-500 hover:text-slate-800"
          >
            Change ID
          </button>
        </div>
      ) : null}

      {drive.clientId ? (
        <p className="mt-3 text-[12px] text-slate-600">
          {drive.connected && !drive.needsSignIn ? (
            <>
              {when(drive.lastSavedAt)}
              {drive.lastBytes ? ` · ${Math.round(drive.lastBytes / 1024)} KB` : ""} · Drive keeps
              the older versions of the file for 30 days.
            </>
          ) : (
            "Sign in to start saving."
          )}
        </p>
      ) : null}

      {drive.lastError ? (
        <p className="mt-3 border-l-2 border-red-500 bg-red-50 px-3 py-2 text-[12px] text-red-900">
          {drive.lastError}
        </p>
      ) : null}

      <p className="mt-3 text-[11px] leading-5 text-slate-500">
        The desk asks Google only for “drive.file”: it can see and change the files it made, and
        nothing else in your Drive. The copy leaves the sign-in out, so the file is only the
        leagues.
      </p>
    </section>
  );
}
