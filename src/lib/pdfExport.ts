import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export function formatMovementType(type: string): string {
  if (type === "OUTWARD_TO_VENDOR") return "OTV PROCESS";
  if (type === "INWARD_FROM_VENDOR") return "IFV PROCESS";
  return type;
}

export interface LedgerPdfSection {
  title?: string;
  headers: string[];
  rows: (string | number)[][];
  rightAlignCols?: number[];
}

export interface LedgerPdfOptions {
  title: string;
  subtitle?: string;
  filters?: string[];
  printedBy?: string;
  headers?: string[];
  rows?: (string | number)[][];
  sections?: LedgerPdfSection[];
  filename: string;
  rightAlignCols?: number[];
}

export function downloadLedgerPdf({
  title,
  subtitle,
  filters = [],
  printedBy,
  headers = [],
  rows = [],
  sections,
  filename,
  rightAlignCols = [],
}: LedgerPdfOptions) {
  const activeSections: LedgerPdfSection[] =
    sections && sections.length > 0
      ? sections
      : [{ headers, rows, rightAlignCols }];
  const maxCols = Math.max(...activeSections.map((s) => s.headers.length), 0);

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 36;

  // Clean Light Header
  doc.setTextColor(24, 24, 27); // zinc-900
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("Factory-Management v1", margin, 32);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(82, 82, 91); // zinc-600
  doc.text(title, margin, 48);

  if (subtitle) {
    doc.setFontSize(9);
    doc.text(subtitle, pageWidth - margin, 48, { align: "right" });
  }

  doc.setDrawColor(228, 228, 231); // zinc-200
  doc.setLineWidth(0.75);
  doc.line(margin, 58, pageWidth - margin, 58);

  let startY = 74;
  if (filters.length > 0) {
    doc.setTextColor(82, 82, 91); // zinc-600
    doc.setFontSize(8.5);
    doc.text(filters.join("   |   "), margin, startY);
    startY += 14;
  }

  for (let sIdx = 0; sIdx < activeSections.length; sIdx++) {
    const sec = activeSections[sIdx];
    if (sIdx > 0) {
      const lastY = (doc as any).lastAutoTable?.finalY || startY;
      startY = lastY + 22;
      if (startY > pageHeight - 80) {
        doc.addPage();
        startY = 40;
      }
    }
    if (sec.title) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(24, 24, 27);
      doc.text(sec.title, margin, startY);
      startY += 10;
    }

    const columnStyles: Record<number, { halign: "right" | "left" }> = {};
    for (const colIdx of sec.rightAlignCols || []) {
      columnStyles[colIdx] = { halign: "right" };
    }

    autoTable(doc, {
      startY,
      head: [sec.headers],
      body: sec.rows,
      margin: { left: margin, right: margin, bottom: 36 },
      styles: {
        fontSize: 8,
        cellPadding: 5,
        textColor: [24, 24, 27],
        lineColor: [228, 228, 231],
        lineWidth: 0.5,
        overflow: "linebreak",
      },
      headStyles: {
        fillColor: [244, 244, 245], // zinc-100
        textColor: [39, 39, 42], // zinc-800
        fontStyle: "bold",
        lineColor: [212, 212, 216],
        lineWidth: 0.75,
      },
      alternateRowStyles: {
        fillColor: [250, 250, 250],
      },
      columnStyles,
      willDrawCell: (data) => {
        if (
          data.section === "body" &&
          Array.isArray(data.cell.text) &&
          data.cell.text.length === 2 &&
          data.cell.text[1].includes("yd)")
        ) {
          (data.cell as any)._twoToneLines = [...data.cell.text];
          data.cell.text = [];
        }
      },
      didDrawCell: (data) => {
        const lines: string[] | undefined = (data.cell as any)._twoToneLines;
        if (data.section === "body" && lines && lines.length === 2) {
          const x = data.cell.x + data.cell.width - data.cell.padding("right");
          const y1 = data.cell.y + data.cell.padding("top") + 7;
          const y2 = y1 + 9.5;
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(24, 24, 27);
          doc.text(lines[0], x, y1, { align: "right" });
          doc.setFontSize(7);
          doc.setTextColor(113, 113, 122);
          doc.text(lines[1], x, y2, { align: "right" });
        }
      },
      didDrawPage: () => {
        const pageCount = doc.getNumberOfPages();
        const currentPage = doc.getCurrentPageInfo().pageNumber;
        const nowStr = `${new Date().toLocaleDateString("en-GB")} ${new Date().toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
        })}`;
        doc.setFontSize(8);
        doc.setTextColor(113, 113, 122);
        doc.text(
          `${printedBy ? `Printed by: ${printedBy}  |  ` : ""}Printed: ${nowStr}`,
          margin,
          pageHeight - 18
        );
        doc.text(
          `Page ${currentPage} of ${pageCount}`,
          pageWidth - margin,
          pageHeight - 18,
          { align: "right" }
        );
      },
    });
  }

  doc.save(filename);
}
