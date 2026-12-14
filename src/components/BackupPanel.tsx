import { useState } from "react";
import { CloudUpload, FolderOpen, Link2Off, RefreshCw } from "lucide-react";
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
import {
  FOLDER_FILE,
  chooseFolder,
  folderPickerWorks,
  saveToFolderNow,
  stopFolderCopy,
  useFolderState,
} from "@/lib/folderBackup";

function when(at: number | null): string {
  if (!at) return "Not saved yet";
  const date = new Date(at);
  return `Saved ${date.toLocaleDateString()} at ${date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  })}`;
}

function size(bytes: number): string {
  return bytes ? ` · ${Math.max(1, Math.round(bytes / 1024))} KB` : "";
}

/** Two ways to keep a copy: a folder on this computer, or Google Drive. */
export function BackupPanel() {
  const folder = useFolderState();
  const drive = useDriveState();
  const [id, setId] = useState("");
  const [showId, setShowId] = useState(false);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");

  const pickerWorks = folderPickerWorks();

  const run = async (label: string, work: () => Promise<void>) => {
    setBusy(label);
    try {
      await work();
      setNote("");
    } catch (error) {
      setNote(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy("");
    }
  };

  return (
    <section id="backup" className="mt-12 border border-slate-300 bg-white p-5">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
        Keep a copy
      </h2>
      <p className="mt-2 max-w-2xl text-[13px] leading-6 text-slate-600">
        The book lives in this browser. A copy in a folder, or in Google Drive, saves itself a few
        seconds after each change, so a cleared browser or a lost laptop does not take the season
        with it. One of the two is enough.
      </p>

      {folder.needsPermission ? (
        <p className="mt-4 border-l-2 border-amber-500 bg-amber-50 px-3 py-2 text-[12px] text-amber-900">
          The browser needs your OK for the folder again after a restart. Press “Allow the folder”.
        </p>
      ) : null}

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="border border-slate-200 p-4">
          <div className="flex items-center gap-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-600">
              Folder on this computer
            </h3>
            <span className="ml-auto border border-slate-300 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              Easiest
            </span>
          </div>
          <p className="mt-2 text-[12px] leading-5 text-slate-600">
            Pick a folder once. The desk writes {FOLDER_FILE} into it. Choose the Google Drive
            folder that the Drive app keeps on this computer, and the copy also reaches Drive. No
            sign-in and no client ID. Chrome and Edge only.
          </p>

          {!pickerWorks ? (
            <p className="mt-3 text-[12px] text-slate-500">
              This browser cannot pick a folder. Open the desk in Chrome or Edge, or use the
              Google Drive way.
            </p>
          ) : (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                onClick={() => void run("folder", chooseFolder)}
                disabled={busy === "folder"}
              >
                <FolderOpen className="size-4" />
                {busy === "folder" ? "Opening…" : folder.folderName ? "Change folder" : "Choose a folder"}
              </Button>
              {folder.folderName ? (
                <>
                  <Button
                    variant="outline"
                    onClick={() => void run("save", saveToFolderNow)}
                    disabled={busy === "save"}
                  >
                    <RefreshCw className="size-4" />
                    {busy === "save" ? "Saving…" : "Save now"}
                  </Button>
                  <Button variant="ghost" onClick={() => void stopFolderCopy()}>
                    <Link2Off className="size-4" />
                    Stop
                  </Button>
                </>
              ) : null}
            </div>
          )}

          {folder.folderName ? (
            <p className="mt-3 text-[12px] text-slate-600">
              Folder “{folder.folderName}” · {when(folder.lastSavedAt)}
              {size(folder.lastBytes)}
            </p>
          ) : null}
          {folder.lastError ? (
            <p className="mt-3 border-l-2 border-red-500 bg-red-50 px-3 py-2 text-[12px] text-red-900">
              {folder.lastError}
            </p>
          ) : null}
        </div>

        <div className="border border-slate-200 p-4">
          <div className="flex items-center gap-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-600">
              Google Drive sign-in
            </h3>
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
          <p className="mt-2 text-[12px] leading-5 text-slate-600">
            Signs in with your Google account and writes {FILE_NAME} into a folder called “
            {FOLDER_NAME}” in your Drive. It works on any computer, but you must make a client ID in
            Google Cloud first.
          </p>

          {!drive.clientId || showId ? (
            <div className="mt-3 space-y-2">
              <Field
                label="Google client ID"
                hint="Turn on the Drive API, then make an OAuth client of the type “Web application”. Add this site to Authorized JavaScript origins. The ID ends with .apps.googleusercontent.com."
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
                  variant="outline"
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
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {!drive.connected || drive.needsSignIn ? (
                <Button onClick={() => void run("drive", connectDrive)} disabled={busy === "drive"}>
                  <CloudUpload className="size-4" />
                  {busy === "drive"
                    ? "Signing in…"
                    : drive.needsSignIn
                      ? "Sign in again"
                      : "Connect Google Drive"}
                </Button>
              ) : (
                <>
                  <Button
                    variant="outline"
                    onClick={() => void run("driveSave", backupNow)}
                    disabled={busy === "driveSave"}
                  >
                    <RefreshCw className="size-4" />
                    {busy === "driveSave" ? "Saving…" : "Back up now"}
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
              {drive.connected && !drive.needsSignIn
                ? `${when(drive.lastSavedAt)}${size(drive.lastBytes)}`
                : "Sign in to start saving."}
            </p>
          ) : null}
          {drive.lastError ? (
            <p className="mt-3 border-l-2 border-red-500 bg-red-50 px-3 py-2 text-[12px] text-red-900">
              {drive.lastError}
            </p>
          ) : null}
          <p className="mt-3 text-[11px] leading-5 text-slate-500">
            The sign-in asks only for “drive.file”: it can see and change the files it made, and
            nothing else in your Drive.
          </p>
        </div>
      </div>

      {note ? (
        <p className="mt-4 border-l-2 border-slate-400 bg-slate-50 px-3 py-2 text-[12px] text-slate-700">
          {note}
        </p>
      ) : null}
    </section>
  );
}
