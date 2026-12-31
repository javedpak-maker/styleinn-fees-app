import React, { useMemo, useState } from 'react';
import {
  FileText,
  FileSpreadsheet,
  MessageCircle,
  Lock,
  Wallet,
  Building,
  AlertTriangle,
  Banknote,
  Printer,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { formatPKR, formatShortDate, getTodayISO, getVoucherPending } from '../lib/format';
import {
  buildTodaysSummaryWhatsAppUrl,
  downloadA4ReportPDF,
  downloadCSV,
} from '../lib/exporters';

export const ReportsPage: React.FC = () => {
  const { school, classes, students, vouchers, accessMode, requestOwnerUnlock } = useApp();
  const { addToast } = useToast();

  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');

  const availableMonths = useMemo(() => {
    return Array.from(new Set(vouchers.map((v) => v.billing_month)));
  }, [vouchers]);

  const filteredVouchers = useMemo(() => {
    return vouchers.filter((v) => {
      if (monthFilter !== 'all' && v.billing_month !== monthFilter) return false;
      const refDate = v.paid_date || v.due_date;
      if (fromDate && refDate < fromDate) return false;
      if (toDate && refDate > toDate) return false;
      return true;
    });
  }, [vouchers, monthFilter, fromDate, toDate]);

  // 1. Monthly Fee Collection Summary
  const monthlySummary = useMemo(() => {
    const map = new Map<
      string,
      { month: string; count: number; expected: number; collected: number; pending: number }
    >();
    filteredVouchers.forEach((v) => {
      const curr = map.get(v.billing_month) || {
        month: v.billing_month,
        count: 0,
        expected: 0,
        collected: 0,
        pending: 0,
      };
      curr.count += 1;
      curr.expected += Number(v.total_payable || 0);
      curr.collected += Number(v.paid_amount || 0);
      curr.pending += getVoucherPending(v);
      map.set(v.billing_month, curr);
    });
    return Array.from(map.values());
  }, [filteredVouchers]);

  // 2. Class-Wise Collection Breakdown
  const classBreakdown = useMemo(() => {
    return classes.map((cls) => {
      const classStudentIds = new Set(
        students.filter((s) => s.class_id === cls.id).map((s) => s.id)
      );
      const clsVouchers = filteredVouchers.filter((v) => classStudentIds.has(v.student_id));
      const expected = clsVouchers.reduce((s, v) => s + Number(v.total_payable || 0), 0);
      const collected = clsVouchers.reduce((s, v) => s + Number(v.paid_amount || 0), 0);
      const pending = clsVouchers.reduce((s, v) => s + getVoucherPending(v), 0);
      return {
        className: cls.name,
        studentsCount: classStudentIds.size,
        expected,
        collected,
        pending,
        rate: expected > 0 ? Math.round((collected / expected) * 100) : 0,
      };
    });
  }, [classes, students, filteredVouchers]);

  // 3. Payment Method Breakdown (Cash Drawer / Galla Report)
  const gallaReport = useMemo(() => {
    const methods = ['Cash', 'JazzCash', 'EasyPaisa', 'Bank Transfer'] as const;
    return methods.map((method) => {
      const matching = filteredVouchers.filter(
        (v) => v.payment_method === method && v.paid_amount > 0
      );
      const total = matching.reduce((s, v) => s + Number(v.paid_amount || 0), 0);
      return { method, receipts: matching.length, total };
    });
  }, [filteredVouchers]);

  // 4. All Fee Defaulters List
  const defaulters = useMemo(() => {
    return filteredVouchers
      .filter((v) => getVoucherPending(v) > 0)
      .map((v) => {
        const st = students.find((s) => s.id === v.student_id);
        const cls = classes.find((c) => c.id === st?.class_id);
        return {
          voucher: v,
          studentName: st?.student_name || '—',
          rollNumber: st?.roll_number || '—',
          fatherName: st?.father_name || '—',
          phone: st?.parent_whatsapp || '—',
          className: cls?.name || '—',
          pending: getVoucherPending(v),
        };
      })
      .sort((a, b) => b.pending - a.pending);
  }, [filteredVouchers, students, classes]);

  const totals = useMemo(() => {
    const expected = filteredVouchers.reduce((s, v) => s + Number(v.total_payable || 0), 0);
    const collected = filteredVouchers.reduce((s, v) => s + Number(v.paid_amount || 0), 0);
    const pending = filteredVouchers.reduce((s, v) => s + getVoucherPending(v), 0);
    return { expected, collected, pending };
  }, [filteredVouchers]);

  // Owner PIN Gate for Clerk Mode
  if (accessMode === 'clerk') {
    return (
      <div className="rounded-2xl border border-[#E7E2DA] bg-white p-8 text-center max-w-lg mx-auto mt-10 shadow-editorial">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D97706]/10 text-[#D97706]">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-heading text-xl font-bold text-[#141619]">
          Financial Reports Locked (Clerk Mode)
        </h1>
        <p className="mt-2 text-sm text-[#5B616A]">
          Total revenue, Cash Drawer (Galla) totals, and financial exports require the 4-digit Owner PIN.
        </p>
        <button
          type="button"
          onClick={() => requestOwnerUnlock()}
          className="mt-5 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 text-sm font-semibold text-white hover:bg-[#0D665F]"
        >
          Unlock Owner Mode
        </button>
      </div>
    );
  }

  const periodLabel = monthFilter === 'all' ? 'All Billing Months' : monthFilter;

  const exportMonthlyPDF = () => {
    if (!school) return;
    downloadA4ReportPDF({
      title: 'Monthly Fee Collection Summary',
      subtitle: periodLabel,
      school,
      headers: ['Billing Month', 'Vouchers', 'Total Expected', 'Collected', 'Pending Dues'],
      rows: monthlySummary.map((r) => [
        r.month,
        r.count,
        formatPKR(r.expected),
        formatPKR(r.collected),
        formatPKR(r.pending),
      ]),
      summaryPairs: [
        { label: 'Total Expected', value: formatPKR(totals.expected) },
        { label: 'Total Collected', value: formatPKR(totals.collected) },
        { label: 'Total Pending', value: formatPKR(totals.pending) },
      ],
      filename: `Monthly-Collection-Summary-${getTodayISO()}.pdf`,
    });
    addToast({ type: 'success', title: 'A4 Monthly Summary PDF Downloaded' });
  };

  const exportClassPDF = () => {
    if (!school) return;
    downloadA4ReportPDF({
      title: 'Class-Wise Collection Breakdown',
      subtitle: periodLabel,
      school,
      headers: ['Class / Batch', 'Students', 'Expected', 'Collected', 'Pending', 'Rate'],
      rows: classBreakdown.map((c) => [
        c.className,
        c.studentsCount,
        formatPKR(c.expected),
        formatPKR(c.collected),
        formatPKR(c.pending),
        `${c.rate}%`,
      ]),
      summaryPairs: [
        { label: 'Classes', value: String(classBreakdown.length) },
        { label: 'Collected', value: formatPKR(totals.collected) },
        { label: 'Pending', value: formatPKR(totals.pending) },
      ],
      filename: `Class-Wise-Collection-${getTodayISO()}.pdf`,
    });
    addToast({ type: 'success', title: 'A4 Class Breakdown PDF Downloaded' });
  };

  const exportDefaultersPDF = () => {
    if (!school) return;
    downloadA4ReportPDF({
      title: 'Fee Defaulters Statement',
      subtitle: `${periodLabel} • Sorted by Highest Pending`,
      school,
      headers: ['Roll #', 'Student', 'Father', 'Class', 'Month', 'WhatsApp', 'Pending'],
      rows: defaulters.map((d) => [
        d.rollNumber,
        d.studentName,
        d.fatherName,
        d.className,
        d.voucher.billing_month,
        d.phone,
        formatPKR(d.pending),
      ]),
      summaryPairs: [
        { label: 'Defaulter Vouchers', value: String(defaulters.length) },
        {
          label: 'Total Recoverable',
          value: formatPKR(defaulters.reduce((s, d) => s + d.pending, 0)),
        },
      ],
      filename: `Fee-Defaulters-List-${getTodayISO()}.pdf`,
    });
    addToast({ type: 'success', title: 'Fee Defaulters A4 PDF Downloaded' });
  };

  const exportDefaultersCSV = () => {
    downloadCSV(
      ['Roll #', 'Student Name', 'Father Name', 'Class', 'Month', 'Parent WhatsApp', 'Total Payable', 'Paid', 'Pending PKR', 'Due Date'],
      defaulters.map((d) => [
        d.rollNumber,
        d.studentName,
        d.fatherName,
        d.className,
        d.voucher.billing_month,
        d.phone,
        d.voucher.total_payable,
        d.voucher.paid_amount,
        d.pending,
        d.voucher.due_date,
      ]),
      `Fee-Defaulters-${getTodayISO()}.csv`
    );
    addToast({ type: 'success', title: 'Fee Defaulters Excel/CSV Downloaded' });
  };

  const exportFullLedgerCSV = () => {
    downloadCSV(
      ['Voucher #', 'Month', 'Roll #', 'Student', 'Class', 'Tuition', 'Extra', 'Arrears', 'Discount', 'Total Payable', 'Paid', 'Pending', 'Method', 'Paid Date', 'Status'],
      filteredVouchers.map((v) => {
        const st = students.find((s) => s.id === v.student_id);
        const cls = classes.find((c) => c.id === st?.class_id);
        return [
          v.voucher_number,
          v.billing_month,
          st?.roll_number || '',
          st?.student_name || '',
          cls?.name || '',
          v.tuition_fee,
          v.extra_charges,
          v.previous_arrears,
          v.discount,
          v.total_payable,
          v.paid_amount,
          getVoucherPending(v),
          v.payment_method,
          v.paid_date || '',
          v.status,
        ];
      }),
      `StyleInn-Fee-Ledger-${getTodayISO()}.csv`
    );
    addToast({ type: 'success', title: 'Full Fee Ledger Excel/CSV Downloaded' });
  };

  const todaysSummaryUrl = school
    ? buildTodaysSummaryWhatsAppUrl(school, vouchers, students)
    : '#';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#141619]">
            Pro Financial Reports Suite
          </h1>
          <p className="text-sm text-[#5B616A] mt-0.5">
            Bank-statement-style A4 PDFs, Excel/CSV ledgers, Cash Drawer (Galla) breakdown & WhatsApp owner briefings.
          </p>
        </div>

        <div className="no-print flex flex-wrap gap-2">
          <a
            href={todaysSummaryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-4 text-sm font-semibold text-white hover:bg-[#0D665F]"
          >
            <MessageCircle className="h-4 w-4" />
            Send Today's Collection Summary
          </a>
          <button
            type="button"
            onClick={exportFullLedgerCSV}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#E7E2DA] bg-white px-4 text-sm font-semibold text-[#141619] hover:bg-[#FAF8F5]"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#0F766E]" />
            Export Excel/CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#E7E2DA] bg-white px-3.5 text-sm font-semibold text-[#141619] hover:bg-[#FAF8F5]"
          >
            <Printer className="h-4 w-4" />
            Print
          </button>
        </div>
      </div>

      {/* Date / Month Filters */}
      <div className="no-print rounded-2xl border border-[#E7E2DA] bg-white p-4 shadow-editorial grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5B616A] mb-1">
            Billing Month
          </label>
          <select
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3 text-sm font-medium focus:border-[#0F766E] focus:bg-white focus:outline-none"
          >
            <option value="all">All Months</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5B616A] mb-1">
            From Date
          </label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3 text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5B616A] mb-1">
            To Date
          </label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3 text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* 1. Monthly Fee Collection Summary */}
      <section className="rounded-2xl border border-[#E7E2DA] bg-white shadow-editorial overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E7E2DA] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Wallet className="h-5 w-5 text-[#0F766E]" />
            <div>
              <h2 className="font-heading text-base font-bold text-[#141619]">
                1. Monthly Fee Collection Summary
              </h2>
              <p className="text-xs text-[#5B616A]">Total Expected vs. Collected vs. Pending</p>
            </div>
          </div>
          <button
            type="button"
            onClick={exportMonthlyPDF}
            className="no-print min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-xs font-semibold text-[#141619] hover:bg-white"
          >
            <FileText className="h-3.5 w-3.5 text-[#0F766E]" />
            A4 PDF
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF8F5] text-[11px] uppercase tracking-wider text-[#5B616A] border-b border-[#E7E2DA]">
              <tr>
                <th className="px-5 py-3">Billing Month</th>
                <th className="px-5 py-3 text-right">Vouchers</th>
                <th className="px-5 py-3 text-right">Expected</th>
                <th className="px-5 py-3 text-right">Collected</th>
                <th className="px-5 py-3 text-right">Pending</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E2DA]">
              {monthlySummary.map((row) => (
                <tr key={row.month}>
                  <td className="px-5 py-3.5 font-semibold text-[#141619]">{row.month}</td>
                  <td className="px-5 py-3.5 text-right font-mono-num">{row.count}</td>
                  <td className="px-5 py-3.5 text-right font-mono-num font-medium">
                    {formatPKR(row.expected)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono-num font-bold text-[#0F766E]">
                    {formatPKR(row.collected)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono-num font-bold text-[#DC2626]">
                    {formatPKR(row.pending)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Class-Wise & 3. Cash Drawer (Galla) Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 rounded-2xl border border-[#E7E2DA] bg-white shadow-editorial overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E7E2DA] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Building className="h-5 w-5 text-[#0F766E]" />
              <div>
                <h2 className="font-heading text-base font-bold text-[#141619]">
                  2. Class-Wise Collection Breakdown
                </h2>
                <p className="text-xs text-[#5B616A]">Expected, Collected & Pending per batch</p>
              </div>
            </div>
            <button
              type="button"
              onClick={exportClassPDF}
              className="no-print min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3 text-xs font-semibold text-[#141619] hover:bg-white"
            >
              <FileText className="h-3.5 w-3.5 text-[#0F766E]" />
              A4 PDF
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#FAF8F5] text-[11px] uppercase tracking-wider text-[#5B616A] border-b border-[#E7E2DA]">
                <tr>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3 text-right">Expected</th>
                  <th className="px-4 py-3 text-right">Collected</th>
                  <th className="px-4 py-3 text-right">Pending</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E2DA]">
                {classBreakdown.map((c) => (
                  <tr key={c.className}>
                    <td className="px-4 py-3 font-semibold text-[#141619]">
                      {c.className}
                      <span className="ml-1.5 text-xs font-normal text-[#5B616A]">
                        ({c.rate}%)
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num">{formatPKR(c.expected)}</td>
                    <td className="px-4 py-3 text-right font-mono-num font-bold text-[#0F766E]">
                      {formatPKR(c.collected)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num font-bold text-[#DC2626]">
                      {formatPKR(c.pending)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-[#E7E2DA] bg-white shadow-editorial overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E7E2DA] flex items-center gap-2.5">
            <Banknote className="h-5 w-5 text-[#0F766E]" />
            <div>
              <h2 className="font-heading text-base font-bold text-[#141619]">
                3. Cash Drawer / Galla Report
              </h2>
              <p className="text-xs text-[#5B616A]">Collection by payment channel</p>
            </div>
          </div>
          <div className="p-4 space-y-2.5">
            {gallaReport.map((item) => (
              <div
                key={item.method}
                className="flex items-center justify-between rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-4 py-3"
              >
                <div>
                  <p className="text-sm font-bold text-[#141619]">{item.method}</p>
                  <p className="text-xs text-[#5B616A]">{item.receipts} receipt(s)</p>
                </div>
                <p className="font-mono-num text-base font-bold text-[#0F766E]">
                  {formatPKR(item.total)}
                </p>
              </div>
            ))}
            <div className="flex items-center justify-between rounded-xl bg-[#141619] text-white px-4 py-3.5 mt-2">
              <span className="text-xs font-semibold uppercase tracking-wider">
                Total Collected
              </span>
              <span className="font-mono-num text-lg font-extrabold">
                {formatPKR(totals.collected)}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* 4. All Fee Defaulters List (PDF + Excel) */}
      <section className="rounded-2xl border border-[#E7E2DA] bg-white shadow-editorial overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E7E2DA] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 text-[#DC2626]" />
            <div>
              <h2 className="font-heading text-base font-bold text-[#141619]">
                4. All Fee Defaulters List ({defaulters.length})
              </h2>
              <p className="text-xs text-[#5B616A]">Sorted by highest pending amount</p>
            </div>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <button
              type="button"
              onClick={exportDefaultersPDF}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#141619] px-3.5 text-xs font-semibold text-white hover:bg-[#272B30]"
            >
              <FileText className="h-3.5 w-3.5" />
              Defaulters PDF
            </button>
            <button
              type="button"
              onClick={exportDefaultersCSV}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-[#E7E2DA] bg-white px-3.5 text-xs font-semibold text-[#141619] hover:bg-[#FAF8F5]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#0F766E]" />
              Defaulters Excel/CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF8F5] text-[11px] uppercase tracking-wider text-[#5B616A] border-b border-[#E7E2DA]">
              <tr>
                <th className="px-4 py-3">Roll #</th>
                <th className="px-4 py-3">Student & Father</th>
                <th className="px-4 py-3">Class</th>
                <th className="px-4 py-3">Month / Due</th>
                <th className="px-4 py-3">Parent WhatsApp</th>
                <th className="px-4 py-3 text-right">Pending PKR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E2DA]">
              {defaulters.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-[#5B616A]">
                    No pending defaulters for the selected filter.
                  </td>
                </tr>
              ) : (
                defaulters.map((d) => (
                  <tr key={d.voucher.id}>
                    <td className="px-4 py-3 font-mono-num text-xs font-bold text-[#141619]">
                      {d.rollNumber}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#141619]">{d.studentName}</p>
                      <p className="text-xs text-[#5B616A]">{d.fatherName}</p>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium">{d.className}</td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-semibold text-[#141619]">{d.voucher.billing_month}</p>
                      <p className="text-[#5B616A]">Due {formatShortDate(d.voucher.due_date)}</p>
                    </td>
                    <td className="px-4 py-3 font-mono-num text-xs">{d.phone}</td>
                    <td className="px-4 py-3 text-right font-mono-num font-bold text-[#DC2626]">
                      {formatPKR(d.pending)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
