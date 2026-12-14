import { useEffect } from "react";
import { useLeagues } from "@/lib/leagueStore";
import { scheduleBackup } from "@/lib/driveBackup";
import { scheduleFolderSave } from "@/lib/folderBackup";

/**
 * Mounted once for every page, so a change made inside a league still reaches
 * Google Drive without going back to the list.
 */
export function DriveAutoSave() {
  const leagues = useLeagues();
  const stamp = leagues.map((league) => `${league.id}:${league.updatedAt}`).join("|");

  useEffect(() => {
    scheduleBackup();
    scheduleFolderSave();
  }, [stamp]);

  return null;
}
