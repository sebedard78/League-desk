import { useEffect } from "react";
import { useLeagues } from "@/lib/leagueStore";
import { scheduleFolderSave } from "@/lib/folderBackup";

/**
 * Mounted once for every page, so a change made inside a league still reaches
 * the copy in the folder without going back to the list.
 */
export function BackupAutoSave() {
  const leagues = useLeagues();
  const stamp = leagues.map((league) => `${league.id}:${league.updatedAt}`).join("|");

  useEffect(() => {
    scheduleFolderSave();
  }, [stamp]);

  return null;
}
