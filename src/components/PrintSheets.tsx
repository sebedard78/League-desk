import { dayLabel, percent, standings, statsRows, type League } from "@/lib/league";

const cell = "border border-black px-1.5 py-1";

/** The league table on one sheet of paper, black on white. Teams in doubles. */
export function StandingsSheet({ league }: { league: League }) {
  const rows = standings(league);
  const doubles = league.format === "Doubles";

  return (
    <div className="print-sheet hidden print:block">
      <h1 style={{ fontSize: "16pt", fontWeight: 900, margin: 0, textTransform: "uppercase" }}>
        {league.club || "League"} — {league.name}
      </h1>
      <p style={{ fontSize: "9pt", fontWeight: 700, margin: "4px 0 10px", textTransform: "uppercase" }}>
        {[
          doubles ? "Team standings" : "Standings",
          league.sanctionId ? `Sanction ${league.sanctionId}` : "",
          [league.city, league.state].filter(Boolean).join(", "),
          league.director ? `Director ${league.director}` : "",
          league.startDate || league.endDate
            ? `${league.startDate ? dayLabel(league.startDate) : ""} to ${league.endDate ? dayLabel(league.endDate) : ""}`
            : "",
        ]
          .filter(Boolean)
          .join("  ·  ")}
      </p>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "9pt" }}>
        <thead>
          <tr style={{ background: "#eee", fontWeight: 900 }}>
            <th className={cell}>Pos</th>
            <th className={cell} style={{ textAlign: "left" }}>{doubles ? "Team" : "Name"}</th>
            <th className={cell}>Div</th>
            <th className={cell}>Card #</th>
            <th className={cell}>Wks</th>
            <th className={cell}>Pts</th>
            <th className={cell}>Won</th>
            <th className={cell}>Lost</th>
            <th className={cell}>Ringer %</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.key}>
              <td className={cell} style={{ textAlign: "center" }}>{index + 1}</td>
              <td className={cell}>
                {row.name}
                {row.partners ? (
                  <span style={{ display: "block", fontSize: "7pt" }}>{row.partners}</span>
                ) : null}
              </td>
              <td className={cell} style={{ textAlign: "center" }}>{row.division}</td>
              <td className={cell} style={{ textAlign: "center" }}>{row.cardNumber}</td>
              <td className={cell} style={{ textAlign: "right" }}>{row.weeks}</td>
              <td className={cell} style={{ textAlign: "right", fontWeight: 700 }}>{row.points}</td>
              <td className={cell} style={{ textAlign: "right" }}>{row.won}</td>
              <td className={cell} style={{ textAlign: "right" }}>{row.lost}</td>
              <td className={cell} style={{ textAlign: "right" }}>{percent(row.ringerPercent)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ fontSize: "7.5pt", marginTop: "10px" }}>
        {league.name} · {league.weeks.length} week{league.weeks.length === 1 ? "" : "s"} · printed{" "}
        {dayLabel(new Date().toISOString().slice(0, 10))}
      </p>
    </div>
  );
}

/** The stats sheet: one row per player, that player's own games only. */
export function StatsSheet({ league }: { league: League }) {
  const rows = statsRows(league);
  const doubles = league.format === "Doubles";

  return (
    <div className="print-sheet hidden print:block">
      <h1 style={{ fontSize: "16pt", fontWeight: 900, margin: 0, textTransform: "uppercase" }}>
        {league.club || "League"} — {league.name}
      </h1>
      <p style={{ fontSize: "9pt", fontWeight: 700, margin: "4px 0 10px", textTransform: "uppercase" }}>
        {[
          "Player stats",
          league.sanctionId ? `Sanction ${league.sanctionId}` : "",
          [league.city, league.state].filter(Boolean).join(", "),
          `${league.shoesPerGame} shoes a game`,
        ]
          .filter(Boolean)
          .join("  ·  ")}
      </p>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "8pt" }}>
        <thead>
          <tr style={{ background: "#eee", fontWeight: 900 }}>
            <th className={cell}>Pos</th>
            <th className={cell} style={{ textAlign: "left" }}>Player</th>
            <th className={cell}>Div</th>
            <th className={cell}>Card #</th>
            <th className={cell}>Gms</th>
            <th className={cell}>Pts</th>
            <th className={cell}>Ringers</th>
            <th className={cell}>Shoes</th>
            <th className={cell}>Ringer %</th>
            <th className={cell}>Hi game</th>
            <th className={cell}>Hi %</th>
            <th className={cell}>Final %</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.key}>
              <td className={cell} style={{ textAlign: "center" }}>{index + 1}</td>
              <td className={cell}>
                {row.name}
                {doubles && row.member.team ? (
                  <span style={{ display: "block", fontSize: "7pt" }}>{row.member.team}</span>
                ) : null}
              </td>
              <td className={cell} style={{ textAlign: "center" }}>{row.division}</td>
              <td className={cell} style={{ textAlign: "center" }}>{row.cardNumber}</td>
              <td className={cell} style={{ textAlign: "right" }}>{row.games}</td>
              <td className={cell} style={{ textAlign: "right", fontWeight: 700 }}>{row.points}</td>
              <td className={cell} style={{ textAlign: "right" }}>{row.ringers}</td>
              <td className={cell} style={{ textAlign: "right" }}>{row.shoes}</td>
              <td className={cell} style={{ textAlign: "right" }}>{percent(row.ringerPercent)}</td>
              <td className={cell} style={{ textAlign: "right" }}>{row.highGamePoints}</td>
              <td className={cell} style={{ textAlign: "right" }}>{percent(row.highGamePercent)}</td>
              <td className={cell} style={{ textAlign: "right" }}>{percent(row.finalPercent)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ fontSize: "7.5pt", marginTop: "10px" }}>
        Each row is one player. No partner and no team is added in. Printed{" "}
        {dayLabel(new Date().toISOString().slice(0, 10))}
      </p>
    </div>
  );
}

/**
 * The NHPA league sheet: the seven columns the association asks for, one row per
 * player with the card number that player sends to eShoe. A doubles player shows
 * the team under the name.
 */
export function NhpaSheet({ league }: { league: League }) {
  const rows = statsRows(league);
  const doubles = league.format === "Doubles";

  return (
    <div className="print-sheet hidden print:block">
      <p style={{ fontSize: "9pt", fontWeight: 700, textAlign: "center", margin: 0, textTransform: "uppercase" }}>
        {league.club || "League"}
      </p>
      <h1 style={{ fontSize: "15pt", fontWeight: 900, textAlign: "center", margin: "2px 0 2px", textTransform: "uppercase" }}>
        {league.name} — League Results
      </h1>
      <p style={{ fontSize: "8pt", textAlign: "center", fontWeight: 700, margin: "0 0 10px", textTransform: "uppercase" }}>
        {league.format} · {league.shoesPerGame} shoes per game · handicap {league.handicapPercent}%
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", fontSize: "8.5pt", marginBottom: "4px" }}>
        <div><b>Sanction #:</b> {league.sanctionId}</div>
        <div><b>Director:</b> {league.director}</div>
        <div><b>Date Submitted:</b> {dayLabel(new Date().toISOString().slice(0, 10))}</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr", fontSize: "8.5pt", marginBottom: "8px" }}>
        <div><b>City:</b> {league.city}</div>
        <div><b>State:</b> {league.state}</div>
        <div>
          <b>Dates:</b> {league.startDate ? dayLabel(league.startDate) : ""}
          {league.endDate ? ` – ${dayLabel(league.endDate)}` : ""}
        </div>
      </div>
      <div style={{ fontSize: "8.5pt", marginBottom: "8px" }}>
        <b>Cancellation:</b> {league.cancellation}
      </div>

      <table style={{ width: "100%", borderCollapse: "collapse", border: "2px solid black" }}>
        <thead>
          <tr style={{ fontSize: "6.5pt", background: "#eee" }}>
            <th className={cell} colSpan={2}>Player Name</th>
            <th className={cell} rowSpan={2} style={{ width: "28px" }}>Div.</th>
            <th className={cell} rowSpan={2} style={{ width: "62px" }}>NHPA<br />Card No.</th>
            <th className={cell}>1</th>
            <th className={cell}>2</th>
            <th className={cell}>3</th>
            <th className={cell}>4</th>
            <th className={cell}>5</th>
            <th className={cell}>6</th>
            <th className={cell}>7</th>
            <th className={cell} rowSpan={2} style={{ width: "30px" }}>Elig</th>
          </tr>
          <tr style={{ fontSize: "5pt", background: "#eee" }}>
            <th className={cell} style={{ width: "70px" }}>Last</th>
            <th className={cell} style={{ width: "60px" }}>First</th>
            <th className={cell} colSpan={7}>NHPA COLUMNS</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const parts = row.name.split(/\s+/);
            const first = parts.length > 1 ? parts.slice(0, -1).join(" ") : "";
            const last = parts.length > 1 ? parts[parts.length - 1] : row.name;
            return (
              <tr key={row.key} style={{ fontSize: "8pt" }}>
                <td className={cell}>
                  {last}
                  {doubles && row.member.team ? (
                    <span style={{ display: "block", fontSize: "6pt" }}>{row.member.team}</span>
                  ) : null}
                </td>
                <td className={cell}>{first}</td>
                <td className={cell} style={{ textAlign: "center" }}>{row.division}</td>
                <td className={cell} style={{ textAlign: "center" }}>{row.cardNumber}</td>
                <td className={cell} style={{ textAlign: "right" }}>{row.points}</td>
                <td className={cell} style={{ textAlign: "right" }}>{row.highGamePoints}</td>
                <td className={cell} style={{ textAlign: "right" }}>{row.shoes}</td>
                <td className={cell} style={{ textAlign: "right" }}>{row.ringers}</td>
                <td className={cell} style={{ textAlign: "right" }}>{percent(row.prevHighPercent)}</td>
                <td className={cell} style={{ textAlign: "right" }}>{percent(row.highGamePercent)}</td>
                <td className={cell} style={{ textAlign: "right" }}>{percent(row.finalPercent)}</td>
                <td className={cell} style={{ textAlign: "center" }}>{row.elig ? "Y" : ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div style={{ fontSize: "6.5pt", fontWeight: 700, marginTop: "6px", display: "flex", flexWrap: "wrap", gap: "4px 18px" }}>
        <span>1. Total League Pts, No Handicap</span>
        <span>2. High Game Points, No Handicap</span>
        <span>3. Total League Shoes</span>
        <span>4. Total League Ringers</span>
        <span>5. Previous High Game %</span>
        <span>6. Current Season High Game %</span>
        <span>7. Final Ringer %</span>
        <span>Elig: if higher patch earned, mark Y</span>
      </div>

      <div style={{ marginTop: "18px", fontSize: "8pt", fontWeight: 700, display: "flex", justifyContent: "space-between" }}>
        <div style={{ width: "60%" }}>
          Signed <span style={{ borderBottom: "2px solid black", display: "inline-block", width: "78%" }} />
        </div>
        <div style={{ textAlign: "center", fontSize: "6pt", width: "30%" }}>Club Officer / League Director</div>
      </div>
    </div>
  );
}
