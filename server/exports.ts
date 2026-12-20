import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';

export interface ReportColumn {
  key: string;
  label: string;
  width?: number;
}

export interface ReportData {
  title: string;
  subtitle: string;
  columns: ReportColumn[];
  rows: Record<string, unknown>[];
  summary?: { label: string; value: string }[];
}

function cellText(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : value.toFixed(2);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

export async function buildPdfReport(report: ReportData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40, info: { Title: report.title, Author: 'Roast & Ritual' } });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.font('Helvetica-Bold').fontSize(20).fillColor('#2B1E16').text(report.title);
    doc.font('Helvetica').fontSize(10).fillColor('#6F5B4B').text(report.subtitle);
    doc.moveDown(0.5);
    doc.fontSize(9).fillColor('#8A7A6A').text(`Generated ${new Date().toLocaleString()}`);
    doc.moveDown(0.8);

    if (report.summary?.length) {
      const perRow = 3;
      for (let i = 0; i < report.summary.length; i += perRow) {
        const group = report.summary.slice(i, i + perRow);
        const y = doc.y;
        group.forEach((item, index) => {
          const x = 40 + index * 175;
          doc.roundedRect(x, y, 165, 44, 5).fillAndStroke('#F5EFE7', '#E0D3C3');
          doc.fillColor('#6F5B4B').fontSize(8).text(item.label.toUpperCase(), x + 10, y + 9, { width: 145 });
          doc.fillColor('#2B1E16').font('Helvetica-Bold').fontSize(13).text(cellText(item.value), x + 10, y + 22, { width: 145 });
        });
        doc.moveDown(3.2);
      }
      doc.moveDown(0.5);
    }

    const columns = report.columns;
    const tableWidth = 515;
    const widths = columns.map((column) => column.width ?? Math.floor(tableWidth / columns.length));
    const totalWidth = widths.reduce((sum, width) => sum + width, 0);
    const scale = tableWidth / totalWidth;
    const scaledWidths = widths.map((width) => width * scale);

    const drawHeader = () => {
      if (doc.y > 720) doc.addPage();
      const y = doc.y;
      doc.rect(40, y, tableWidth, 24).fill('#2B1E16');
      let x = 40;
      columns.forEach((column, index) => {
        doc.fillColor('#FAF6F0').font('Helvetica-Bold').fontSize(8).text(column.label.toUpperCase(), x + 5, y + 8, { width: scaledWidths[index] - 10 });
        x += scaledWidths[index];
      });
      doc.y = y + 24;
    };

    drawHeader();
    let rowIndex = 0;
    for (const row of report.rows) {
      if (doc.y > 745) {
        doc.addPage();
        drawHeader();
      }
      const y = doc.y;
      if (rowIndex % 2 === 1) doc.rect(40, y, tableWidth, 22).fill('#F9F5EF');
      let x = 40;
      columns.forEach((column, index) => {
        doc.fillColor('#2B1E16').font('Helvetica').fontSize(8).text(cellText(row[column.key]), x + 5, y + 7, { width: scaledWidths[index] - 10, ellipsis: true });
        x += scaledWidths[index];
      });
      doc.y = y + 22;
      rowIndex += 1;
    }
    if (report.rows.length === 0) {
      doc.moveDown().font('Helvetica-Oblique').fillColor('#8A7A6A').text('No records for the selected period.');
    }

    const pageCount = doc.bufferedPageRange().count;
    for (let page = 0; page < pageCount; page += 1) {
      doc.switchToPage(page);
      doc.fontSize(8).fillColor('#8A7A6A').text(`Roast & Ritual · Page ${page + 1} of ${pageCount}`, 40, 800, { align: 'center', width: 515 });
    }
    doc.end();
  });
}

export async function buildExcelReport(report: ReportData): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Roast & Ritual';
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(report.title.slice(0, 28) || 'Report');

  sheet.mergeCells('A1', `${String.fromCharCode(64 + Math.max(1, report.columns.length))}1`);
  const titleCell = sheet.getCell('A1');
  titleCell.value = report.title;
  titleCell.font = { size: 16, bold: true, color: { argb: 'FF2B1E16' } };
  sheet.getRow(1).height = 28;

  sheet.mergeCells('A2', `${String.fromCharCode(64 + Math.max(1, report.columns.length))}2`);
  sheet.getCell('A2').value = report.subtitle;
  sheet.getCell('A2').font = { size: 10, color: { argb: 'FF6F5B4B' } };

  let rowNumber = 4;
  if (report.summary?.length) {
    for (const item of report.summary) {
      sheet.getCell(`A${rowNumber}`).value = item.label;
      sheet.getCell(`A${rowNumber}`).font = { bold: true, color: { argb: 'FF6F5B4B' } };
      sheet.getCell(`B${rowNumber}`).value = item.value;
      rowNumber += 1;
    }
    rowNumber += 1;
  }

  const headerRow = sheet.getRow(rowNumber);
  report.columns.forEach((column, index) => {
    headerRow.getCell(index + 1).value = column.label;
    headerRow.getCell(index + 1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.getCell(index + 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2B1E16' } };
  });
  headerRow.height = 22;
  rowNumber += 1;

  for (const row of report.rows) {
    report.columns.forEach((column, index) => {
      const raw = row[column.key];
      sheet.getCell(rowNumber, index + 1).value = typeof raw === 'number' ? raw : cellText(raw);
    });
    rowNumber += 1;
  }

  report.columns.forEach((column, index) => {
    sheet.getColumn(index + 1).width = column.width ?? 18;
  });
  if (report.rows.length > 0) sheet.autoFilter = {
    from: { row: rowNumber - report.rows.length - 1, column: 1 },
    to: { row: rowNumber - 1, column: report.columns.length },
  };
  sheet.views = [{ state: 'frozen', ySplit: rowNumber - report.rows.length - 1 }];

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
