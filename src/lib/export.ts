import "server-only";

import ExcelJS from "exceljs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export type TableColumn = { header: string; key: string; width?: number };

export async function buildTableWorkbook({
  title,
  subtitle,
  sheetName,
  columns,
  rows,
}: {
  title: string;
  subtitle?: string;
  sheetName: string;
  columns: TableColumn[];
  rows: Array<Record<string, string | number>>;
}): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Ruang Kuliah Digital";
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(sheetName);

  sheet.mergeCells(1, 1, 1, columns.length);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = { size: 16, bold: true, color: { argb: "FF332B40" } };
  titleCell.alignment = { vertical: "middle" };
  sheet.getRow(1).height = 26;

  if (subtitle) {
    sheet.mergeCells(2, 1, 2, columns.length);
    const subtitleCell = sheet.getCell(2, 1);
    subtitleCell.value = subtitle;
    subtitleCell.font = { size: 10, color: { argb: "FF7B7189" } };
    sheet.getRow(2).height = 18;
  }

  const headerRowIndex = subtitle ? 4 : 3;
  const headerRow = sheet.getRow(headerRowIndex);
  columns.forEach((column, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = column.header;
    cell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF8A6DB0" },
    };
    cell.alignment = { vertical: "middle", horizontal: "left" };
    cell.border = {
      bottom: { style: "thin", color: { argb: "FF6E5590" } },
    };
  });
  headerRow.height = 22;
  columns.forEach((column, index) => {
    sheet.getColumn(index + 1).width = column.width ?? 18;
  });

  rows.forEach((row, rowIndex) => {
    const dataRow = sheet.getRow(headerRowIndex + 1 + rowIndex);
    columns.forEach((column, colIndex) => {
      const cell = dataRow.getCell(colIndex + 1);
      cell.value = row[column.key] ?? "";
      cell.font = { size: 10 };
      cell.alignment = { vertical: "middle" };
      cell.border = {
        bottom: { style: "hair", color: { argb: "FFE8E0F0" } },
      };
      if (rowIndex % 2 === 1) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF6F3FA" },
        };
      }
    });
    dataRow.height = 18;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer as ArrayBuffer);
}

function wrapText(
  text: string,
  font: { widthOfTextAtSize: (t: string, s: number) => number },
  size: number,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const attempt = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(attempt, size) > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = attempt;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

export async function buildTablePdf({
  title,
  subtitle,
  columns,
  rows,
  footer,
}: {
  title: string;
  subtitle?: string;
  columns: TableColumn[];
  rows: Array<Record<string, string | number>>;
  footer?: string;
}): Promise<Buffer> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const pageSize: [number, number] = [842, 595]; // A4 landscape
  const margin = 40;
  const contentWidth = pageSize[0] - margin * 2;

  let page = document.addPage(pageSize);
  let y = pageSize[1] - margin;

  const drawHeader = (isFirst: boolean) => {
    if (isFirst) {
      page.drawText(title, {
        x: margin,
        y: y - 18,
        size: 16,
        font: bold,
        color: rgb(0.2, 0.17, 0.25),
      });
      y -= 24;
      if (subtitle) {
        page.drawText(subtitle, {
          x: margin,
          y: y - 10,
          size: 9,
          font,
          color: rgb(0.48, 0.44, 0.54),
        });
        y -= 20;
      }
      y -= 6;
      page.drawLine({
        start: { x: margin, y },
        end: { x: pageSize[0] - margin, y },
        thickness: 0.8,
        color: rgb(0.91, 0.88, 0.94),
      });
      y -= 16;
    }
  };

  const totalWeight = columns.reduce((sum, column) => sum + (column.width ?? 18), 0);
  const widths = columns.map(
    (column) => ((column.width ?? 18) / totalWeight) * contentWidth,
  );

  const drawTableHeader = () => {
    let x = margin;
    page.drawRectangle({
      x: margin,
      y: y - 16,
      width: contentWidth,
      height: 18,
      color: rgb(0.54, 0.43, 0.69),
    });
    columns.forEach((column, index) => {
      page.drawText(column.header, {
        x: x + 4,
        y: y - 11,
        size: 8.4,
        font: bold,
        color: rgb(1, 1, 1),
      });
      x += widths[index];
    });
    y -= 22;
  };

  drawHeader(true);
  drawTableHeader();

  const rowHeight = 15;
  const lineSize = 7.8;

  for (const row of rows) {
    if (y < margin + 30) {
      page = document.addPage(pageSize);
      y = pageSize[1] - margin;
      drawTableHeader();
    }
    let x = margin;
    let maxLines = 1;
    const cellLines = columns.map((column, index) => {
      const text = String(row[column.key] ?? "");
      const lines = wrapText(text, font, lineSize, widths[index] - 8);
      maxLines = Math.max(maxLines, Math.min(lines.length, 2));
      return lines;
    });
    const height = rowHeight * maxLines;
    columns.forEach((_, index) => {
      const lines = cellLines[index].slice(0, 2);
      lines.forEach((line, lineIndex) => {
        page.drawText(line, {
          x: x + 4,
          y: y - 10 - lineIndex * rowHeight,
          size: lineSize,
          font,
          color: rgb(0.24, 0.21, 0.29),
        });
      });
      x += widths[index];
    });
    y -= height + 4;
    page.drawLine({
      start: { x: margin, y: y - 2 },
      end: { x: pageSize[0] - margin, y: y - 2 },
      thickness: 0.4,
      color: rgb(0.91, 0.88, 0.94),
    });
    y -= 4;
  }

  const pageCount = document.getPageCount();
  document.getPages().forEach((current, index) => {
    const label = footer ?? "Ruang Kuliah Digital";
    current.drawText(`${label} · Halaman ${index + 1}/${pageCount}`, {
      x: margin,
      y: 22,
      size: 7.5,
      font,
      color: rgb(0.55, 0.52, 0.6),
    });
  });

  const bytes = await document.save();
  return Buffer.from(bytes);
}

export function exportResponse(
  buffer: Buffer,
  filename: string,
  format: "xlsx" | "pdf",
): Response {
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        format === "xlsx"
          ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          : "application/pdf",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "no-store",
    },
  });
}
