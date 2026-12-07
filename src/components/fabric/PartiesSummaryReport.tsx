"use client";

import { useMemo, useState } from "react";
import { Building2 } from "lucide-react";
import { metersToYards } from "@/lib/units";
import { downloadLedgerPdf } from "@/lib/pdfExport";

interface PartyOption {
  id: string;
  name: string;
  code: string;
}

export default function PartiesSummaryReport({
  parties = [],
  entries = [],
}: {
  parties?: PartyOption[];
  entries?: any[];
}) {
  const [unitFilter, setUnitFilter] = useState<"CONTINUOUS" | "PIECES">("CONTINUOUS");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const summaryRows = useMemo(() => {
    return parties.map((p) => {
      const partyEntries = entries.filter(
        (e) => e.partyId === p.id && (e.itemCategory || "CONTINUOUS") === unitFilter
      );
      let opening = 0;
      let totalIn = 0;
      let totalOut = 0;
      let totalShortage = 0;

      for (const e of partyEntries) {
        const d = new Date(e.timestamp).toISOString().slice(0, 10);
        const inV = unitFilter === "PIECES" ? Number(e.creditPieces || 0) : Number(e.creditMeters || 0);
        const outV = unitFilter === "PIECES" ? Number(e.debitPieces || 0) : Number(e.debitMeters || 0);
        const shV = unitFilter === "PIECES" ? Number(e.shortagePieces || 0) : Number(e.shrinkageMeters || 0);

        if (dateFrom && d < dateFrom) {
          opening += inV - outV - shV;
          continue;
        }
        if (dateTo && d > dateTo) continue;

        totalIn += inV;
        totalOut += outV;
        totalShortage += shV;
      }

      const balance = Number((opening + totalIn - totalOut - totalShortage).toFixed(2));
      return {
        id: p.id,
        name: p.name,
        code: p.code,
        opening: Number(opening.toFixed(2)),
        totalIn: Number(totalIn.toFixed(2)),
        totalOut: Number(totalOut.toFixed(2)),
        totalShortage: Number(totalShortage.toFixed(2)),
        balance,
      };
    });
  }, [parties, entries, unitFilter, dateFrom, dateTo]);

  return (
    <div className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-col gap-3 pb-3 border-b border-zinc-100">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-zinc-900 text-white flex items-center justify-center shadow-xs">
            <Building2 className="w-5 h-5" />
          </div>
          <h2 className="text-base font-bold text-zinc-950">Parties Summary (Company Custody)</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 bg-zinc-100 rounded-lg text-xs font-semibold border border-zinc-200">
            <button
              type="button"
              onClick={() => setUnitFilter("CONTINUOUS")}
              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                unitFilter === "CONTINUOUS" ? "bg-white text-zinc-950 shadow-xs" : "text-zinc-600"
              }`}
            >
              Meters / Yards
            </button>
            <button
              type="button"
              onClick={() => setUnitFilter("PIECES")}
              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                unitFilter === "PIECES" ? "bg-white text-zinc-950 shadow-xs" : "text-zinc-600"
              }`}
            >
              Pieces (pcs)
            </button>
          </div>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            title="From Date"
            className="h-8 px-2 text-xs bg-white border border-zinc-300 rounded-lg text-zinc-900"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            title="To Date"
            className="h-8 px-2 text-xs bg-white border border-zinc-300 rounded-lg text-zinc-900"
          />

          <button
            type="button"
            onClick={() => {
              const fmt = (v: number, sign = "") => {
                const prefix = v > 0 ? sign : "";
                if (unitFilter === "PIECES") return `${prefix}${v} pcs`;
                return `${prefix}${v.toFixed(2)} m\n(${metersToYards(v).toFixed(1)} yd)`;
              };
              downloadLedgerPdf({
                title: "Parties Summary Report (Company Custody)",
                subtitle: `${unitFilter === "PIECES" ? "Pieces (pcs)" : "Meters / Yards"} • ${summaryRows.length} parties`,
                filters:
                  dateFrom || dateTo
                    ? [`Date: ${dateFrom || "Start"} to ${dateTo || "Today"}`]
                    : ["All Dates"],
                headers: ["Party", "Opening", "In (+)", "Out (-)", "Shortage", "Balance"],
                rows: summaryRows.map((r) => [
                  `${r.name} (${r.code})`,
                  fmt(r.opening),
                  fmt(r.totalIn, "+"),
                  fmt(r.totalOut, "-"),
                  fmt(r.totalShortage, "-"),
                  fmt(r.balance),
                ]),
                rightAlignCols: [1, 2, 3, 4, 5],
                filename: `parties-summary-${new Date().toISOString().slice(0, 10)}.pdf`,
              });
            }}
            className="h-8 px-2.5 text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-300 rounded-lg cursor-pointer"
          >
            Download PDF
          </button>

          <button
            type="button"
            onClick={() => {
              const headers = ["Party", "Code", "Opening", "In", "Out", "Shortage", "Balance"];
              const csv = [
                headers.join(","),
                ...summaryRows.map((r) =>
                  [
                    `"${r.name.replace(/"/g, '""')}"`,
                    r.code,
                    r.opening,
                    r.totalIn,
                    r.totalOut,
                    r.totalShortage,
                    r.balance,
                  ].join(",")
                ),
              ].join("\n");
              const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `parties-summary-${new Date().toISOString().slice(0, 10)}.csv`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="h-8 px-2.5 text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg cursor-pointer"
          >
            Export CSV
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-200 text-[11px] font-mono uppercase text-zinc-500 bg-zinc-50">
              <th className="py-2.5 px-3">Party</th>
              <th className="py-2.5 px-3 text-right">Opening</th>
              <th className="py-2.5 px-3 text-right text-emerald-700">In (+)</th>
              <th className="py-2.5 px-3 text-right text-rose-700">Out (−)</th>
              <th className="py-2.5 px-3 text-right text-amber-700">Shortage</th>
              <th className="py-2.5 px-3 text-right">Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 font-mono">
            {summaryRows.map((r) => {
              const renderVal = (v: number, sign = "") => {
                const prefix = v > 0 ? sign : "";
                if (unitFilter === "PIECES") {
                  return <span>{prefix}{v} pcs</span>;
                }
                return (
                  <div>
                    <div>{prefix}{v.toFixed(2)} m</div>
                    <div className="text-[10px] text-zinc-400">≈ {metersToYards(v).toFixed(1)} yd</div>
                  </div>
                );
              };
              return (
                <tr key={r.id} className="hover:bg-zinc-50/70">
                  <td className="py-2.5 px-3 font-sans font-semibold text-zinc-900">
                    {r.name} <span className="text-[11px] font-mono text-zinc-500">({r.code})</span>
                  </td>
                  <td className="py-2.5 px-3 text-right text-zinc-700">{renderVal(r.opening)}</td>
                  <td className="py-2.5 px-3 text-right text-emerald-700">{renderVal(r.totalIn, "+")}</td>
                  <td className="py-2.5 px-3 text-right text-rose-700">{renderVal(r.totalOut, "-")}</td>
                  <td className="py-2.5 px-3 text-right text-amber-700">{renderVal(r.totalShortage, "-")}</td>
                  <td className="py-2.5 px-3 text-right font-bold text-zinc-950">{renderVal(r.balance)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
