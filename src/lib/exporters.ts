import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { FeeVoucher, School, Student } from '../types';
import {
  buildWhatsAppUrl,
  formatPKR,
  formatShortDate,
  getTodayISO,
  getVoucherPending,
} from './format';

export async function renderElementToPngBlob(element: HTMLElement): Promise<Blob> {
  const canvas = await html2canvas(element, {
    scale: 2.5,
    backgroundColor: '#FFFFFF',
    useCORS: true,
    logging: false,
  });
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to generate PNG blob'));
      },
      'image/png',
      1.0
    );
  });
}

export async function downloadElementAsPng(
  element: HTMLElement,
  filename: string
): Promise<void> {
  const blob = await renderElementToPngBlob(element);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function shareElementAsPng(params: {
  element: HTMLElement;
  filename: string;
  title: string;
  text: string;
  fallbackWhatsAppUrl?: string;
}): Promise<'native_share' | 'clipboard_and_whatsapp' | 'download_and_whatsapp' | 'cancelled'> {
  const safeName = params.filename.endsWith('.png') ? params.filename : `${params.filename}.png`;
  const blob = await renderElementToPngBlob(params.element);
  const file = new File([blob], safeName, { type: 'image/png' });

  // 1. Native Web Share API with PNG File (Android, iOS, PWA, modern Windows/macOS)
  const nav = navigator as Navigator & {
    canShare?: (data?: ShareData) => boolean;
    share?: (data?: ShareData) => Promise<void>;
  };

  if (typeof nav.share === 'function' && typeof nav.canShare === 'function') {
    try {
      if (nav.canShare({ files: [file] })) {
        await nav.share({
          files: [file],
          title: params.title,
          text: params.text,
        });
        return 'native_share';
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to clipboard/download fallback
    }
  }

  // 2. Desktop Fallback: Copy PNG to clipboard + download + open parent's WhatsApp chat
  let copiedToClipboard = false;
  try {
    if (
      typeof ClipboardItem !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.write === 'function'
    ) {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      copiedToClipboard = true;
    }
  } catch {
    copiedToClipboard = false;
  }

  // Always save a local copy on fallback so user can attach or paste immediately
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  if (params.fallbackWhatsAppUrl) {
    window.open(params.fallbackWhatsAppUrl, '_blank', 'noopener,noreferrer');
  }

  return copiedToClipboard ? 'clipboard_and_whatsapp' : 'download_and_whatsapp';
}

export function downloadCSV(
  headers: string[],
  rows: (string | number)[][],
  filename: string
): void {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function drawChallanCopy(
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  copyLabel: string,
  voucher: FeeVoucher,
  student: Student,
  className: string,
  school: School
) {
  const pending = getVoucherPending(voucher);

  // Outer Editorial Frame
  doc.setDrawColor(214, 207, 197);
  doc.setLineWidth(0.4);
  doc.roundedRect(x, y, width, 184, 3, 3);

  // Top Header Strip
  doc.setFillColor(15, 118, 110);
  doc.roundedRect(x, y, width, 24, 3, 3, 'F');
  doc.rect(x, y + 18, width, 6, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(school.name, x + 6, y + 9, { maxWidth: width - 38 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(school.address || school.city || 'Pakistan', x + 6, y + 15, {
    maxWidth: width - 38,
  });
  doc.text(`Tel: ${school.phone}`, x + 6, y + 20.5);

  // Copy Tag Badge
  doc.setFillColor(20, 22, 25);
  doc.roundedRect(x + width - 34, y + 5, 29, 7, 1.5, 1.5, 'F');
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.text(copyLabel.toUpperCase(), x + width - 19.5, y + 9.6, { align: 'center' });

  // Voucher Meta Row
  let cy = y + 32;
  doc.setTextColor(20, 22, 25);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Voucher #: ${voucher.voucher_number}`, x + 6, cy);
  doc.text(`Month: ${voucher.billing_month}`, x + width - 6, cy, { align: 'right' });

  cy += 6;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(91, 97, 106);
  doc.text(`Due Date: ${formatShortDate(voucher.due_date)}`, x + 6, cy);

  // Status badge
  const statusColor =
    voucher.status === 'paid'
      ? [15, 118, 110]
      : voucher.status === 'partial'
      ? [217, 119, 6]
      : [220, 38, 38];
  doc.setTextColor(statusColor[0], statusColor[1], statusColor[2]);
  doc.setFont('helvetica', 'bold');
  doc.text(`STATUS: ${voucher.status.toUpperCase()}`, x + width - 6, cy, { align: 'right' });

  // Student Box
  cy += 5;
  doc.setFillColor(250, 248, 245);
  doc.setDrawColor(231, 226, 218);
  doc.roundedRect(x + 5, cy, width - 10, 24, 2, 2, 'FD');

  doc.setTextColor(20, 22, 25);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Student: ${student.student_name}`, x + 8, cy + 6.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Father: ${student.father_name}`, x + 8, cy + 12.5);
  doc.text(`Class: ${className}`, x + 8, cy + 18.5);

  doc.setFont('helvetica', 'bold');
  doc.text(`Roll #: ${student.roll_number}`, x + width - 8, cy + 6.5, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text(`WhatsApp: ${student.parent_whatsapp}`, x + width - 8, cy + 12.5, {
    align: 'right',
  });

  // Fee Breakdown Table
  const rows = [
    ['Monthly Tuition Fee', formatPKR(voucher.tuition_fee)],
    ['Extra / Exam / Paper Charges', formatPKR(voucher.extra_charges)],
    ['Previous Arrears', formatPKR(voucher.previous_arrears)],
    ['Concession / Discount', `- ${formatPKR(voucher.discount)}`],
    ['TOTAL PAYABLE', formatPKR(voucher.total_payable)],
    ['Amount Paid', formatPKR(voucher.paid_amount)],
    ['Remaining Balance', formatPKR(pending)],
  ];

  autoTable(doc, {
    startY: cy + 28,
    margin: { left: x + 5, right: doc.internal.pageSize.getWidth() - (x + width - 5) },
    tableWidth: width - 10,
    head: [['Fee Particulars', 'Amount (PKR)']],
    body: rows,
    theme: 'grid',
    headStyles: {
      fillColor: [20, 22, 25],
      textColor: [255, 255, 255],
      fontSize: 8,
      cellPadding: 2.2,
    },
    styles: {
      fontSize: 8,
      cellPadding: 2.2,
      textColor: [20, 22, 25],
      lineColor: [231, 226, 218],
    },
    columnStyles: {
      1: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell(data) {
      if (data.section === 'body' && data.row.index === 4) {
        data.cell.styles.fillColor = [240, 253, 250];
        data.cell.styles.fontStyle = 'bold';
      }
      if (data.section === 'body' && data.row.index === 6 && pending > 0) {
        data.cell.styles.textColor = [220, 38, 38];
      }
    },
  });

  const afterTableY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable
    ?.finalY || cy + 88;

  // Payment Info
  let footY = afterTableY + 6;
  doc.setFontSize(7.5);
  doc.setTextColor(91, 97, 106);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Method: ${voucher.payment_method}${voucher.paid_date ? ` • Paid On: ${formatShortDate(voucher.paid_date)}` : ''}`,
    x + 6,
    footY
  );

  footY += 5;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(20, 22, 25);
  doc.text('Payment Instructions (Bank / JazzCash / EasyPaisa):', x + 6, footY);
  footY += 4;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(91, 97, 106);
  const noteLines = doc.splitTextToSize(school.bank_payment_note || '', width - 12);
  doc.text(noteLines.slice(0, 4), x + 6, footY);

  // Signature Line
  doc.setDrawColor(180, 175, 168);
  doc.line(x + width - 44, y + 174, x + width - 6, y + 174);
  doc.setFontSize(7);
  doc.text('Authorized Signature / Stamp', x + width - 25, y + 178, { align: 'center' });
  doc.text('Generated by StyleInn Fees (styleinn.co.uk)', x + 6, y + 178);
}

export function downloadOfficialVoucherPDF(
  voucher: FeeVoucher,
  student: Student,
  className: string,
  school: School,
  dualCopy = true
): void {
  const doc = new jsPDF({
    orientation: dualCopy ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  if (dualCopy) {
    drawChallanCopy(doc, 10, 12, 134, 'Student Copy', voucher, student, className, school);
    // Dashed cut line
    doc.setDrawColor(180, 175, 168);
    doc.setLineDashPattern([2, 2], 0);
    doc.line(148.5, 10, 148.5, 198);
    doc.setLineDashPattern([], 0);
    drawChallanCopy(doc, 153, 12, 134, 'Academy Copy', voucher, student, className, school);
  } else {
    drawChallanCopy(doc, 15, 15, 180, 'Official Fee Challan', voucher, student, className, school);
  }

  doc.save(`${voucher.voucher_number}-${student.roll_number}.pdf`);
}

export function downloadA4ReportPDF(params: {
  title: string;
  subtitle: string;
  school: School;
  headers: string[];
  rows: (string | number)[][];
  summaryPairs: { label: string; value: string }[];
  filename: string;
}): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Editorial Bank-Statement Header
  doc.setFillColor(20, 22, 25);
  doc.rect(0, 0, pageWidth, 32, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(params.school.name, 14, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(214, 207, 197);
  doc.text(`${params.school.address || ''} • ${params.school.phone}`, 14, 19.5);
  doc.text(`Principal: ${params.school.principal_name}`, 14, 25);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(params.title, pageWidth - 14, 14, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(214, 207, 197);
  doc.text(params.subtitle, pageWidth - 14, 20.5, { align: 'right' });
  doc.text(`Printed: ${formatShortDate(getTodayISO())}`, pageWidth - 14, 26, { align: 'right' });

  // Summary Strip
  const boxW = (pageWidth - 28 - (params.summaryPairs.length - 1) * 4) / Math.max(1, params.summaryPairs.length);
  params.summaryPairs.forEach((pair, idx) => {
    const bx = 14 + idx * (boxW + 4);
    doc.setFillColor(250, 248, 245);
    doc.setDrawColor(231, 226, 218);
    doc.roundedRect(bx, 38, boxW, 18, 2, 2, 'FD');
    doc.setFontSize(7.5);
    doc.setTextColor(91, 97, 106);
    doc.setFont('helvetica', 'normal');
    doc.text(pair.label.toUpperCase(), bx + 3.5, 44);
    doc.setFontSize(11);
    doc.setTextColor(20, 22, 25);
    doc.setFont('helvetica', 'bold');
    doc.text(pair.value, bx + 3.5, 52);
  });

  autoTable(doc, {
    startY: 62,
    margin: { left: 14, right: 14 },
    head: [params.headers],
    body: params.rows,
    theme: 'striped',
    headStyles: {
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      fontSize: 8.5,
      fontStyle: 'bold',
    },
    styles: {
      fontSize: 8,
      cellPadding: 2.8,
      textColor: [20, 22, 25],
    },
    alternateRowStyles: {
      fillColor: [250, 248, 245],
    },
  });

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(120, 120, 120);
    doc.text(
      `StyleInn Fees — Official Financial Statement • Page ${i} of ${pageCount}`,
      pageWidth / 2,
      290,
      { align: 'center' }
    );
  }

  doc.save(params.filename.endsWith('.pdf') ? params.filename : `${params.filename}.pdf`);
}

export function buildTodaysSummaryWhatsAppUrl(
  school: School,
  vouchers: FeeVoucher[],
  students: Student[]
): string {
  const today = getTodayISO();
  const todaysPaid = vouchers.filter((v) => v.paid_date === today && v.paid_amount > 0);
  const totalToday = todaysPaid.reduce((s, v) => s + Number(v.paid_amount || 0), 0);

  const byMethod = {
    Cash: 0,
    'Bank Transfer': 0,
    JazzCash: 0,
    EasyPaisa: 0,
  };
  todaysPaid.forEach((v) => {
    if (v.payment_method in byMethod) {
      byMethod[v.payment_method as keyof typeof byMethod] += Number(v.paid_amount || 0);
    }
  });

  const totalPending = vouchers.reduce((s, v) => s + getVoucherPending(v), 0);
  const activeCount = students.filter((s) => s.status === 'active').length;

  const msg =
    `*${school.name} — Daily Fee Collection Summary*\n` +
    `Date: ${formatShortDate(today)}\n\n` +
    `*Today's Collection:* ${formatPKR(totalToday)} (${todaysPaid.length} receipts)\n` +
    `• Cash: ${formatPKR(byMethod.Cash)}\n` +
    `• JazzCash: ${formatPKR(byMethod.JazzCash)}\n` +
    `• EasyPaisa: ${formatPKR(byMethod.EasyPaisa)}\n` +
    `• Bank Transfer: ${formatPKR(byMethod['Bank Transfer'])}\n\n` +
    `Active Students: ${activeCount}\n` +
    `Total Pending Dues: ${formatPKR(totalPending)}\n\n` +
    `— Generated via StyleInn Fees (styleinn.co.uk)`;

  return buildWhatsAppUrl(school.phone, msg);
}
