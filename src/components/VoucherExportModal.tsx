import React, { useRef, useState } from 'react';
import {
  X,
  Download,
  FileText,
  Printer,
  MessageCircle,
  Smartphone,
  CheckCircle2,
  Clock,
  AlertCircle,
  Share2,
} from 'lucide-react';
import type { FeeVoucher, School, Student } from '../types';
import {
  buildWhatsAppUrl,
  formatPKR,
  formatShortDate,
  getVoucherPending,
} from '../lib/format';
import {
  downloadElementAsPng,
  downloadOfficialVoucherPDF,
  shareElementAsPng,
} from '../lib/exporters';
import { useToast } from '../context/ToastContext';

interface VoucherExportModalProps {
  voucher: FeeVoucher;
  student: Student;
  className: string;
  school: School;
  onClose: () => void;
}

type ExportTab = 'whatsapp' | 'pdf' | 'thermal';

export const VoucherExportModal: React.FC<VoucherExportModalProps> = ({
  voucher,
  student,
  className,
  school,
  onClose,
}) => {
  const { addToast } = useToast();
  const [tab, setTab] = useState<ExportTab>('whatsapp');
  const [dualCopy, setDualCopy] = useState(true);
  const [downloadingPng, setDownloadingPng] = useState(false);
  const [sharingPng, setSharingPng] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const pending = getVoucherPending(voucher);

  const handleDownloadPng = async () => {
    if (!cardRef.current) return;
    setDownloadingPng(true);
    try {
      await downloadElementAsPng(
        cardRef.current,
        `${voucher.voucher_number}-${student.student_name.replace(/\s+/g, '_')}-WhatsAppCard.png`
      );
      addToast({
        type: 'success',
        title: 'HD WhatsApp Fee Card Saved',
        description: 'Attach the downloaded 400px PNG directly in WhatsApp.',
      });
    } catch {
      addToast({ type: 'error', title: 'Could not generate PNG image.' });
    } finally {
      setDownloadingPng(false);
    }
  };

  const handleDirectSharePng = async () => {
    if (!cardRef.current) return;
    setSharingPng(true);
    try {
      const result = await shareElementAsPng({
        element: cardRef.current,
        filename: `${voucher.voucher_number}-${student.student_name.replace(/\s+/g, '_')}-FeeCard.png`,
        title: `${school.name} — Fee Voucher (${voucher.billing_month})`,
        text: parentWhatsAppMessage,
        fallbackWhatsAppUrl: buildWhatsAppUrl(student.parent_whatsapp, parentWhatsAppMessage),
      });

      if (result === 'native_share') {
        addToast({
          type: 'success',
          title: 'PNG Fee Card Shared!',
          description: 'Sent directly via your device share sheet.',
        });
      } else if (result === 'clipboard_and_whatsapp') {
        addToast({
          type: 'success',
          title: 'PNG Copied & WhatsApp Opened!',
          description: 'Just press Ctrl+V in the WhatsApp chat to paste & send the PNG card directly.',
        });
      } else if (result === 'download_and_whatsapp') {
        addToast({
          type: 'info',
          title: 'PNG Downloaded & WhatsApp Opened',
          description: 'Attach the downloaded PNG file in the opened WhatsApp chat.',
        });
      }
    } catch {
      addToast({ type: 'error', title: 'Could not share PNG card.' });
    } finally {
      setSharingPng(false);
    }
  };

  const handleDownloadPdf = () => {
    downloadOfficialVoucherPDF(voucher, student, className, school, dualCopy);
    addToast({
      type: 'success',
      title: 'Official A4 Fee Challan Downloaded',
      description: dualCopy
        ? 'Includes Student Copy + Academy Copy side-by-side.'
        : 'Single-page A4 Challan ready to print.',
    });
  };

  const parentWhatsAppMessage =
    voucher.status === 'paid'
      ? `Assalam-o-Alaikum ${student.father_name}!\n\nFee Receipt for *${student.student_name}* (${student.roll_number} • ${className})\nMonth: *${voucher.billing_month}*\nVoucher #: ${voucher.voucher_number}\nAmount Paid: *${formatPKR(voucher.paid_amount)}* (${voucher.payment_method})\nStatus: *PAID*\n\nThank you!\n— ${school.name}`
      : `Assalam-o-Alaikum ${student.father_name}!\n\nFee Voucher for *${student.student_name}* (${student.roll_number} • ${className})\nMonth: *${voucher.billing_month}*\nVoucher #: ${voucher.voucher_number}\nTotal Payable: ${formatPKR(voucher.total_payable)}\nRemaining Balance: *${formatPKR(pending)}*\nDue Date: ${formatShortDate(voucher.due_date)}\n\n${school.bank_payment_note}\n\n— ${school.name}`;

  const statusMeta = {
    paid: {
      label: 'PAID',
      bg: 'bg-[#0F766E]/10 text-[#0F766E] border-[#0F766E]/30',
      icon: CheckCircle2,
    },
    partial: {
      label: 'PARTIAL',
      bg: 'bg-[#D97706]/10 text-[#D97706] border-[#D97706]/30',
      icon: Clock,
    },
    unpaid: {
      label: 'UNPAID',
      bg: 'bg-[#DC2626]/10 text-[#DC2626] border-[#DC2626]/30',
      icon: AlertCircle,
    },
  }[voucher.status];

  const StatusIcon = statusMeta.icon;

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-[#141619]/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-[#E7E2DA] bg-[#FAF8F5] shadow-2xl my-4 overflow-hidden">
        {/* Top Modal Header */}
        <div className="no-print flex items-center justify-between gap-3 bg-white border-b border-[#E7E2DA] px-5 py-4">
          <div>
            <h2 className="font-heading text-lg font-bold text-[#141619]">
              Dual-Format Fee Voucher & Receipt
            </h2>
            <p className="text-xs text-[#5B616A] font-mono-num">
              {voucher.voucher_number} • {student.student_name} ({student.roll_number})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5B616A] hover:bg-[#FAF8F5]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Format Tabs */}
        <div className="no-print grid grid-cols-3 gap-2 bg-white px-5 py-3 border-b border-[#E7E2DA]">
          <button
            type="button"
            onClick={() => setTab('whatsapp')}
            className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-all ${
              tab === 'whatsapp'
                ? 'bg-[#0F766E] text-white'
                : 'bg-[#FAF8F5] text-[#5B616A] hover:text-[#141619]'
            }`}
          >
            <Smartphone className="h-4 w-4" />
            WhatsApp Card
          </button>
          <button
            type="button"
            onClick={() => setTab('pdf')}
            className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-all ${
              tab === 'pdf'
                ? 'bg-[#0F766E] text-white'
                : 'bg-[#FAF8F5] text-[#5B616A] hover:text-[#141619]'
            }`}
          >
            <FileText className="h-4 w-4" />
            Official A4 PDF
          </button>
          <button
            type="button"
            onClick={() => setTab('thermal')}
            className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-all ${
              tab === 'thermal'
                ? 'bg-[#0F766E] text-white'
                : 'bg-[#FAF8F5] text-[#5B616A] hover:text-[#141619]'
            }`}
          >
            <Printer className="h-4 w-4" />
            80mm Thermal
          </button>
        </div>

        {/* Tab Body */}
        <div className="p-4 sm:p-6 max-h-[72vh] overflow-y-auto">
          {tab === 'whatsapp' && (
            <div className="flex flex-col items-center gap-4">
              {/* Crisp 400px Mobile WhatsApp Fee Card */}
              <div
                ref={cardRef}
                style={{ width: '400px', maxWidth: '100%' }}
                className="rounded-2xl border border-[#E7E2DA] bg-white shadow-editorial overflow-hidden"
              >
                <div className="bg-[#0F766E] px-5 py-4 text-white">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-heading text-lg font-extrabold leading-tight">
                        {school.name}
                      </p>
                      <p className="text-xs text-white/85 mt-0.5">{school.address || school.city}</p>
                      <p className="text-xs font-mono-num text-white/90 mt-0.5">{school.phone}</p>
                    </div>
                    <span className="rounded-lg bg-white/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider">
                      Fee Card
                    </span>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  {/* Top Meta + Status Stamp */}
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5B616A]">
                        Billing Month
                      </p>
                      <p className="font-heading text-base font-extrabold text-[#141619]">
                        {voucher.billing_month}
                      </p>
                    </div>
                    <div
                      className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold tracking-wider ${statusMeta.bg}`}
                    >
                      <StatusIcon className="h-4 w-4" />
                      {statusMeta.label}
                    </div>
                  </div>

                  {/* Student Details */}
                  <div className="rounded-xl bg-[#FAF8F5] border border-[#E7E2DA] p-3.5 space-y-1.5">
                    <div className="flex justify-between text-sm">
                      <span className="text-[#5B616A]">Student</span>
                      <span className="font-bold text-[#141619]">{student.student_name}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-[#5B616A]">Father</span>
                      <span className="font-medium text-[#141619]">{student.father_name}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-[#5B616A]">Roll # / Class</span>
                      <span className="font-mono-num font-semibold text-[#141619]">
                        {student.roll_number} • {className}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs pt-1 border-t border-[#E7E2DA]">
                      <span className="text-[#5B616A]">Voucher #</span>
                      <span className="font-mono-num text-[#141619]">{voucher.voucher_number}</span>
                    </div>
                  </div>

                  {/* Fee Breakdown */}
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[#5B616A]">Monthly Tuition Fee</span>
                      <span className="font-mono-num font-medium">{formatPKR(voucher.tuition_fee)}</span>
                    </div>
                    {voucher.extra_charges > 0 && (
                      <div className="flex justify-between">
                        <span className="text-[#5B616A]">Exam / Paper Charges</span>
                        <span className="font-mono-num font-medium">
                          {formatPKR(voucher.extra_charges)}
                        </span>
                      </div>
                    )}
                    {voucher.previous_arrears > 0 && (
                      <div className="flex justify-between">
                        <span className="text-[#DC2626]">Previous Arrears</span>
                        <span className="font-mono-num font-semibold text-[#DC2626]">
                          {formatPKR(voucher.previous_arrears)}
                        </span>
                      </div>
                    )}
                    {voucher.discount > 0 && (
                      <div className="flex justify-between">
                        <span className="text-[#0F766E]">Concession / Discount</span>
                        <span className="font-mono-num font-medium text-[#0F766E]">
                          - {formatPKR(voucher.discount)}
                        </span>
                      </div>
                    )}
                    <div className="pt-2 border-t border-[#E7E2DA] flex justify-between text-base font-bold text-[#141619]">
                      <span>Total Payable</span>
                      <span className="font-mono-num">{formatPKR(voucher.total_payable)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-[#5B616A]">
                        Paid ({voucher.payment_method})
                      </span>
                      <span className="font-mono-num font-semibold text-[#0F766E]">
                        {formatPKR(voucher.paid_amount)}
                      </span>
                    </div>
                    <div className="flex justify-between text-base font-extrabold pt-1">
                      <span className={pending > 0 ? 'text-[#DC2626]' : 'text-[#0F766E]'}>
                        {pending > 0 ? 'Remaining Balance' : 'Balance Cleared'}
                      </span>
                      <span
                        className={`font-mono-num ${
                          pending > 0 ? 'text-[#DC2626]' : 'text-[#0F766E]'
                        }`}
                      >
                        {formatPKR(pending)}
                      </span>
                    </div>
                  </div>

                  {/* Due Date & Bank/JazzCash Note */}
                  <div className="rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-3 text-xs text-[#5B616A] leading-relaxed">
                    <p className="font-semibold text-[#141619] mb-1">
                      Due Date: {formatShortDate(voucher.due_date)}
                    </p>
                    <p>{school.bank_payment_note}</p>
                  </div>

                  <p className="text-center text-[10px] text-[#9CA3AF]">
                    Official Digital Fee Card • StyleInn Fees (styleinn.co.uk)
                  </p>
                </div>
              </div>

              {/* Actions */}
              <div className="no-print flex flex-wrap items-center justify-center gap-2.5 w-full">
                <button
                  type="button"
                  onClick={() => void handleDirectSharePng()}
                  disabled={sharingPng || downloadingPng}
                  className="min-h-[46px] inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-5 text-sm font-bold text-white hover:bg-[#0D665F] shadow-sm disabled:opacity-60"
                >
                  <Share2 className="h-4 w-4" />
                  {sharingPng ? 'Preparing PNG…' : 'Direct Share PNG on WhatsApp'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadPng()}
                  disabled={downloadingPng || sharingPng}
                  className="min-h-[46px] inline-flex items-center gap-2 rounded-xl bg-[#141619] px-4 text-sm font-semibold text-white hover:bg-[#272B30] disabled:opacity-60"
                >
                  <Download className="h-4 w-4" />
                  {downloadingPng ? 'Saving…' : 'Download PNG'}
                </button>
                <a
                  href={buildWhatsAppUrl(student.parent_whatsapp, parentWhatsAppMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[46px] inline-flex items-center gap-2 rounded-xl border border-[#0F766E]/30 bg-white px-4 text-sm font-semibold text-[#0F766E] hover:bg-[#0F766E]/5"
                >
                  <MessageCircle className="h-4 w-4" />
                  Text Only
                </a>
              </div>
            </div>
          )}

          {tab === 'pdf' && (
            <div className="rounded-2xl border border-[#E7E2DA] bg-white p-5 space-y-5">
              <div>
                <h3 className="font-heading text-base font-bold text-[#141619]">
                  Official Branded A4 Fee Challan
                </h3>
                <p className="text-xs text-[#5B616A] mt-0.5">
                  Clean print-ready PDF with Academy header, itemized PKR fee table, Bank/JazzCash instructions, and signature stamp area.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <label className="flex-1 flex items-center gap-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-3.5 cursor-pointer">
                  <input
                    type="radio"
                    name="pdfCopyMode"
                    checked={dualCopy}
                    onChange={() => setDualCopy(true)}
                    className="h-4 w-4 text-[#0F766E]"
                  />
                  <div>
                    <p className="text-sm font-bold text-[#141619]">
                      Dual-Copy (Student + Academy)
                    </p>
                    <p className="text-xs text-[#5B616A]">
                      Landscape A4 with dashed center tear line
                    </p>
                  </div>
                </label>

                <label className="flex-1 flex items-center gap-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-3.5 cursor-pointer">
                  <input
                    type="radio"
                    name="pdfCopyMode"
                    checked={!dualCopy}
                    onChange={() => setDualCopy(false)}
                    className="h-4 w-4 text-[#0F766E]"
                  />
                  <div>
                    <p className="text-sm font-bold text-[#141619]">Single-Copy Portrait A4</p>
                    <p className="text-xs text-[#5B616A]">Full-width official challan sheet</p>
                  </div>
                </label>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-5 text-sm font-semibold text-white hover:bg-[#0D665F]"
                >
                  <Download className="h-4 w-4" />
                  Download Official A4 PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#E7E2DA] bg-white px-4 text-sm font-semibold text-[#141619] hover:bg-[#FAF8F5]"
                >
                  <Printer className="h-4 w-4" />
                  Print Page
                </button>
              </div>
            </div>
          )}

          {tab === 'thermal' && (
            <div className="flex flex-col items-center gap-4">
              {/* 80mm Thermal Receipt Preview */}
              <div className="thermal-80mm w-[302px] rounded-xl border border-dashed border-[#B5ADA2] bg-white p-4 font-mono-num text-xs text-[#141619] shadow-sm">
                <div className="text-center border-b border-dashed border-[#141619]/40 pb-2.5">
                  <p className="font-bold text-sm uppercase">{school.name}</p>
                  <p className="text-[10px] text-[#5B616A] mt-0.5">{school.address}</p>
                  <p className="text-[10px]">{school.phone}</p>
                  <p className="mt-1.5 font-bold tracking-widest">*** FEE RECEIPT ***</p>
                </div>

                <div className="py-2.5 space-y-1 border-b border-dashed border-[#141619]/40">
                  <div className="flex justify-between">
                    <span>Vch #:</span>
                    <span className="font-bold">{voucher.voucher_number}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Month:</span>
                    <span>{voucher.billing_month}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Roll #:</span>
                    <span className="font-bold">{student.roll_number}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Student:</span>
                    <span className="font-bold">{student.student_name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Class:</span>
                    <span>{className}</span>
                  </div>
                </div>

                <div className="py-2.5 space-y-1 border-b border-dashed border-[#141619]/40">
                  <div className="flex justify-between">
                    <span>Tuition</span>
                    <span>{formatPKR(voucher.tuition_fee)}</span>
                  </div>
                  {voucher.extra_charges > 0 && (
                    <div className="flex justify-between">
                      <span>Extra</span>
                      <span>{formatPKR(voucher.extra_charges)}</span>
                    </div>
                  )}
                  {voucher.previous_arrears > 0 && (
                    <div className="flex justify-between">
                      <span>Arrears</span>
                      <span>{formatPKR(voucher.previous_arrears)}</span>
                    </div>
                  )}
                  {voucher.discount > 0 && (
                    <div className="flex justify-between">
                      <span>Discount</span>
                      <span>-{formatPKR(voucher.discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-sm pt-1">
                    <span>TOTAL</span>
                    <span>{formatPKR(voucher.total_payable)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>PAID ({voucher.payment_method})</span>
                    <span>{formatPKR(voucher.paid_amount)}</span>
                  </div>
                  <div className="flex justify-between font-bold">
                    <span>BALANCE</span>
                    <span>{formatPKR(pending)}</span>
                  </div>
                </div>

                <div className="pt-2.5 text-center text-[10px] text-[#5B616A] space-y-1">
                  <p className="font-bold text-[#141619]">STATUS: {voucher.status.toUpperCase()}</p>
                  <p>Date: {formatShortDate(voucher.paid_date || voucher.due_date)}</p>
                  <p>Thank you! Powered by StyleInn Fees</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => window.print()}
                className="no-print min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#141619] px-5 text-sm font-semibold text-white hover:bg-[#272B30]"
              >
                <Printer className="h-4 w-4" />
                Print 80mm Thermal Receipt
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
