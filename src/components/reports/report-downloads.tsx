"use client";

import { useState } from "react";
import { Eye, FileSpreadsheet, FileText } from "lucide-react";

export type ReportOption = {
  id: string;
  label: string;
  detail?: string;
  viewHref?: string;
  pdfHref?: string;
  xlsxHref?: string;
};

/**
 * One compact picker for every report a role may access. Scattered download
 * buttons are replaced by a single dropdown plus three clearly labelled
 * actions: view in the app, download PDF, download Excel.
 */
export function ReportDownloads({
  options,
  label = "Pilih laporan",
}: {
  options: ReportOption[];
  label?: string;
}) {
  const [selectedId, setSelectedId] = useState(options[0]?.id ?? "");
  const selected = options.find((option) => option.id === selectedId) ?? options[0];

  if (!selected) {
    return (
      <p className="py-4 text-center text-xs text-muted">
        Belum ada laporan yang dapat diunduh.
      </p>
    );
  }

  const disabledClass = "pointer-events-none opacity-45";

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="min-w-0">
          <label htmlFor="report-option" className="label">
            {label}
          </label>
          <select
            id="report-option"
            className="field py-2 text-xs"
            value={selected.id}
            onChange={(event) => setSelectedId(event.target.value)}
          >
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {selected.viewHref ? (
            <a href={selected.viewHref} className="btn btn-sm btn-outline">
              <Eye size={13} /> Lihat
            </a>
          ) : (
            <span className={`btn btn-sm btn-outline ${disabledClass}`} aria-disabled>
              <Eye size={13} /> Lihat
            </span>
          )}
          {selected.pdfHref ? (
            <a href={selected.pdfHref} className="btn btn-sm btn-outline">
              <FileText size={13} /> PDF
            </a>
          ) : (
            <span className={`btn btn-sm btn-outline ${disabledClass}`} aria-disabled>
              <FileText size={13} /> PDF
            </span>
          )}
          {selected.xlsxHref ? (
            <a href={selected.xlsxHref} className="btn btn-sm btn-primary">
              <FileSpreadsheet size={13} /> Excel
            </a>
          ) : (
            <span className={`btn btn-sm btn-primary ${disabledClass}`} aria-disabled>
              <FileSpreadsheet size={13} /> Excel
            </span>
          )}
        </div>
      </div>
      {selected.detail ? (
        <p className="text-[0.7rem] leading-relaxed text-muted">{selected.detail}</p>
      ) : null}
    </div>
  );
}
