"use client";

import { useState } from "react";
import { FileDown, FileSpreadsheet, FileText } from "lucide-react";
import { useDashboardTranslation } from "@/app/dashboard/DashboardSettingsContext";

function escapeCsvValue(value) {
  const text = value == null ? "" : String(value);
  const safeText = /^[=+\-@]/.test(text.trim()) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function getFileName(value, extension) {
  const normalized = value
    .normalize("NFKC")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[.-]+|[.-]+$/g, "");

  return `${normalized || "dashboard-export"}.${extension}`;
}

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getCellValue(column, row) {
  const value = column.value(row);
  return value == null ? "" : value;
}

export default function DashboardTableExport({
  rows,
  getRows,
  rowCount,
  columns,
  fileName,
  title,
}) {
  const { locale, t } = useDashboardTranslation();
  const [exportError, setExportError] = useState("");
  const [isExporting, setIsExporting] = useState(false);

  const withRows = async (format, callback) => {
    setExportError("");
    setIsExporting(true);
    try {
      const exportRows = getRows ? await getRows() : rows ?? [];
      if (!exportRows.length) return;
      await callback(exportRows);
    } catch (error) {
      console.error(`Dashboard ${format} export failed:`, error);
      setExportError(t("Unable to export {format} file.", { format }));
    } finally {
      setIsExporting(false);
    }
  };

  const exportCsv = async (exportRows) => {
    const records = [
      columns.map((column) => escapeCsvValue(column.header)).join(","),
      ...exportRows.map((row) =>
        columns.map((column) => escapeCsvValue(getCellValue(column, row))).join(",")
      ),
    ];
    downloadBlob(
      new Blob(["\uFEFF", records.join("\r\n")], {
        type: "text/csv;charset=utf-8",
      }),
      getFileName(fileName, "csv")
    );
  };

  const exportExcel = async (exportRows) => {
    const excelModule = await import("exceljs");
    const ExcelJS = excelModule.default || excelModule;
    const workbook = new ExcelJS.Workbook();
    const sheetName =
      title.replace(/[\\/?*:[\]]/g, " ").trim().slice(0, 31) || "Export";
    const worksheet = workbook.addWorksheet(sheetName);
    worksheet.columns = columns.map((column, index) => {
      const values = exportRows
        .slice(0, 50)
        .map((row) => String(getCellValue(column, row) ?? ""));
      const maxLength = Math.max(
        String(column.header).length,
        ...values.map((value) => value.length)
      );
      return {
        key: `column-${index}`,
        width: Math.min(maxLength + 2, 48),
      };
    });
    worksheet.addRow(columns.map((column) => column.header));
    exportRows.forEach((row) => {
      worksheet.addRow(
        columns.map((column) => {
          const value = getCellValue(column, row);
          return typeof value === "string" && /^[=+\-@]/.test(value.trim())
            ? `'${value}`
            : value;
        })
      );
    });
    worksheet.getRow(1).font = { bold: true };
    worksheet.views = [{ state: "frozen", ySplit: 1 }];

    const buffer = await workbook.xlsx.writeBuffer();
    downloadBlob(
      new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      getFileName(fileName, "xlsx")
    );
  };

  const handlePdfClick = () => {
    setExportError("");
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setExportError(t("Allow pop-ups to export {format}.", { format: "PDF" }));
      return;
    }

    void withRows("PDF", (exportRows) => exportPdf(exportRows, printWindow)).finally(() => {
      if (!printWindow.closed && !printWindow.document.body.childElementCount) {
        printWindow.close();
      }
    });
  };

  const exportPdf = (exportRows, printWindow) => {
    const targetWindow = printWindow;
    if (!targetWindow) {
      setExportError(t("Allow pop-ups to export {format}.", { format: "PDF" }));
      return;
    }
    const headingCells = columns
      .map((column) => `<th>${escapeHtml(column.header)}</th>`)
      .join("");
    const bodyRows = exportRows
      .map(
        (row) =>
          `<tr>${columns
            .map((column) => `<td>${escapeHtml(getCellValue(column, row))}</td>`)
            .join("")}</tr>`
      )
      .join("");
    const exportedAt = new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date());

    targetWindow.document.open();
    targetWindow.document.write(`<!doctype html>
      <html lang="${escapeHtml(locale)}">
        <head>
          <meta charset="utf-8">
          <title>${escapeHtml(title)}</title>
          <style>
            @page { size: landscape; margin: 12mm; }
            body { color: #0f172a; font: 12px Arial, sans-serif; }
            h1 { font-size: 20px; margin: 0 0 6px; }
            p { color: #64748b; font-size: 10px; margin: 0 0 16px; }
            table { border-collapse: collapse; width: 100%; }
            th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: start; vertical-align: top; overflow-wrap: anywhere; }
            th { background: #f1f5f9; font-weight: 700; }
            tr { break-inside: avoid; }
            @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
          </style>
        </head>
        <body>
          <h1>${escapeHtml(title)}</h1>
          <p>${escapeHtml(t("Exported"))}: ${escapeHtml(exportedAt)}</p>
          <table><thead><tr>${headingCells}</tr></thead><tbody>${bodyRows}</tbody></table>
        </body>
      </html>`);
    targetWindow.document.close();
    targetWindow.focus();
    window.setTimeout(() => targetWindow.print(), 250);
  };

  const actions = [
    {
      label: "CSV",
      title: "Export as CSV",
      icon: FileText,
      onClick: () => void withRows("CSV", exportCsv),
    },
    {
      label: "Excel",
      title: "Export as Excel",
      icon: FileSpreadsheet,
      onClick: () => void withRows("Excel", exportExcel),
    },
    { label: "PDF", title: "Export as PDF", icon: FileDown, onClick: handlePdfClick },
  ];

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {actions.map(({ label, title: actionTitle, icon: Icon, onClick }) => (
        <button
          key={label}
          type="button"
          onClick={onClick}
          disabled={!(rowCount ?? rows?.length ?? 0) || isExporting}
          aria-label={t(actionTitle)}
          title={t(actionTitle)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-violet-800 dark:hover:bg-violet-950/30 dark:hover:text-violet-300"
        >
          <Icon size={14} aria-hidden="true" />
          {isExporting && label === "Excel" ? t("Preparing...") : label}
        </button>
      ))}
      {exportError && (
        <span
          role="alert"
          className="basis-full text-right text-xs text-rose-600 dark:text-rose-400"
        >
          {exportError}
        </span>
      )}
    </div>
  );
}
