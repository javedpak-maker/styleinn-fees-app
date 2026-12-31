import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Layers,
  CreditCard,
  MessageCircle,
  FileText,
  Trash2,
  X,
  AlertTriangle,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { FeeVoucher, PaymentMethod, VoucherStatus } from '../types';
import {
  buildWhatsAppUrl,
  formatPKR,
  formatShortDate,
  getMonthOptions,
  getTodayISO,
  getVoucherPending,
  isVoucherOverdue,
} from '../lib/format';
import { VoucherExportModal } from '../components/VoucherExportModal';

const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'JazzCash', 'EasyPaisa', 'Bank Transfer'];

export const VouchersPage: React.FC = () => {
  const {
    school,
    classes,
    students,
    vouchers,
    accessMode,
    requestOwnerUnlock,
    generateBulkVouchers,
    collectFeePayment,
    deleteVoucher,
  } = useApp();
  const { addToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState<'all' | 'defaulters'>('all');
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | VoucherStatus>('all');

  // Bulk Generate Modal
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkMonth, setBulkMonth] = useState('January 2027');
  const [bulkDueDate, setBulkDueDate] = useState('2027-01-10');
  const [bulkClassId, setBulkClassId] = useState('');
  const [bulkExtra, setBulkExtra] = useState('0');
  const [bulkSubmitting, setBulkSubmitting] = useState(false);

  // Collect Fee Modal
  const [collectingVoucher, setCollectingVoucher] = useState<FeeVoucher | null>(null);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectMethod, setCollectMethod] = useState<PaymentMethod>('Cash');
  const [collectDate, setCollectDate] = useState(getTodayISO());

  // Export Modal
  const [exportVoucher, setExportVoucher] = useState<FeeVoucher | null>(null);

  useEffect(() => {
    const action = searchParams.get('action');
    const tab = searchParams.get('tab');
    if (action === 'bulk') {
      setBulkOpen(true);
      setSearchParams({}, { replace: true });
    } else if (tab === 'defaulters') {
      setActiveTab('defaulters');
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const studentMap = useMemo(() => {
    const m = new Map(students.map((s) => [s.id, s]));
    return m;
  }, [students]);

  const classMap = useMemo(() => {
    const m = new Map(classes.map((c) => [c.id, c.name]));
    return m;
  }, [classes]);

  const availableMonths = useMemo(() => {
    const set = new Set(vouchers.map((v) => v.billing_month));
    return Array.from(set);
  }, [vouchers]);

  const filteredVouchers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vouchers.filter((v) => {
      if (monthFilter !== 'all' && v.billing_month !== monthFilter) return false;
      if (statusFilter !== 'all' && v.status !== statusFilter) return false;
      if (!q) return true;
      const st = studentMap.get(v.student_id);
      return (
        v.voucher_number.toLowerCase().includes(q) ||
        v.billing_month.toLowerCase().includes(q) ||
        (st?.student_name.toLowerCase().includes(q) ?? false) ||
        (st?.roll_number.toLowerCase().includes(q) ?? false) ||
        (st?.father_name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [vouchers, monthFilter, statusFilter, search, studentMap]);

  // Defaulters list sorted by highest pending amount
  const defaultersList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vouchers
      .filter((v) => getVoucherPending(v) > 0)
      .filter((v) => {
        if (!q) return true;
        const st = studentMap.get(v.student_id);
        return (
          v.voucher_number.toLowerCase().includes(q) ||
          (st?.student_name.toLowerCase().includes(q) ?? false) ||
          (st?.roll_number.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => getVoucherPending(b) - getVoucherPending(a));
  }, [vouchers, search, studentMap]);

  const totalPendingAll = useMemo(
    () => defaultersList.reduce((s, v) => s + getVoucherPending(v), 0),
    [defaultersList]
  );

  const handleBulkGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBulkSubmitting(true);
    try {
      const res = await generateBulkVouchers({
        billingMonth: bulkMonth,
        dueDate: bulkDueDate,
        classId: bulkClassId || undefined,
        extraCharges: Number(bulkExtra || 0),
      });
      setBulkOpen(false);
      addToast({
        type: res.created > 0 ? 'success' : 'info',
        title: `Generated ${res.created} Monthly Vouchers`,
        description:
          res.skipped > 0
            ? `Skipped ${res.skipped} duplicate(s) already billed for ${bulkMonth}. Unpaid arrears carried forward automatically.`
            : `All active students billed for ${bulkMonth} with previous arrears carried forward.`,
      });
    } finally {
      setBulkSubmitting(false);
    }
  };

  const openCollectModal = (v: FeeVoucher) => {
    const pending = getVoucherPending(v);
    setCollectingVoucher(v);
    setCollectAmount(String(pending));
    setCollectMethod('Cash');
    setCollectDate(getTodayISO());
  };

  const handleCollectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectingVoucher) return;
    const amt = Number(collectAmount || 0);
    if (amt <= 0) {
      addToast({ type: 'error', title: 'Enter a valid amount greater than Rs. 0' });
      return;
    }
    await collectFeePayment({
      voucherId: collectingVoucher.id,
      amountNow: amt,
      paymentMethod: collectMethod,
      paidDate: collectDate,
    });
    const st = studentMap.get(collectingVoucher.student_id);
    setCollectingVoucher(null);
    addToast({
      type: 'success',
      title: 'Fee Collected Successfully',
      description: `${formatPKR(amt)} via ${collectMethod} for ${st?.student_name || collectingVoucher.voucher_number}.`,
    });
  };

  const handleDeleteVoucher = (v: FeeVoucher) => {
    if (accessMode === 'clerk') {
      requestOwnerUnlock();
      return;
    }
    if (!window.confirm(`Delete voucher ${v.voucher_number}?`)) return;
    void deleteVoucher(v.id);
    addToast({ type: 'warning', title: 'Voucher Deleted', description: v.voucher_number });
  };

  const renderStatusBadge = (v: FeeVoucher) => {
    if (v.status === 'paid') {
      return (
        <span className="inline-flex items-center rounded-full bg-[#0F766E]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#0F766E]">
          PAID
        </span>
      );
    }
    if (v.status === 'partial') {
      return (
        <span className="inline-flex items-center rounded-full bg-[#D97706]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#D97706]">
          PARTIAL
        </span>
      );
    }
    const overdue = isVoucherOverdue(v);
    return (
      <span
        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
          overdue ? 'bg-[#DC2626]/10 text-[#DC2626]' : 'bg-[#D97706]/10 text-[#D97706]'
        }`}
      >
        {overdue ? 'OVERDUE' : 'UNPAID'}
      </span>
    );
  };

  const displayList = activeTab === 'all' ? filteredVouchers : defaultersList;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#141619]">
            Fee Vouchers & Collection
          </h1>
          <p className="text-sm text-[#5B616A] mt-0.5">
            1-click bulk monthly billing, fast fee collection, WhatsApp cards & defaulters follow-up.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setBulkOpen(true)}
          className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 text-sm font-semibold text-white hover:bg-[#0D665F] shadow-sm shrink-0"
        >
          <Layers className="h-4 w-4" />
          Generate Monthly Vouchers (Bulk)
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E7E2DA] pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`min-h-[42px] px-4 rounded-xl text-sm font-semibold transition-all ${
            activeTab === 'all'
              ? 'bg-[#141619] text-white'
              : 'bg-white border border-[#E7E2DA] text-[#5B616A] hover:text-[#141619]'
          }`}
        >
          All Vouchers ({vouchers.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('defaulters')}
          className={`min-h-[42px] inline-flex items-center gap-2 px-4 rounded-xl text-sm font-semibold transition-all ${
            activeTab === 'defaulters'
              ? 'bg-[#DC2626] text-white'
              : 'bg-white border border-[#DC2626]/30 text-[#DC2626] hover:bg-[#DC2626]/5'
          }`}
        >
          <AlertTriangle className="h-4 w-4" />
          Pending Dues / Defaulters ({defaultersList.length}) • {formatPKR(totalPendingAll)}
        </button>
      </div>

      {/* Search & Filter Row */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6 relative">
          <Search className="h-4 w-4 text-[#5B616A] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Fast search by Roll # (STD-104), Student Name, or Voucher #…"
            className="w-full h-12 rounded-xl border border-[#E7E2DA] bg-white pl-10 pr-4 text-sm focus:border-[#0F766E] focus:outline-none"
          />
        </div>
        {activeTab === 'all' && (
          <>
            <div className="md:col-span-3">
              <select
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="w-full h-12 rounded-xl border border-[#E7E2DA] bg-white px-3.5 text-sm font-medium focus:border-[#0F766E] focus:outline-none"
              >
                <option value="all">All Billing Months</option>
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | VoucherStatus)}
                className="w-full h-12 rounded-xl border border-[#E7E2DA] bg-white px-3.5 text-sm font-medium focus:border-[#0F766E] focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="paid">Paid</option>
                <option value="partial">Partial</option>
                <option value="unpaid">Unpaid / Overdue</option>
              </select>
            </div>
          </>
        )}
      </div>

      {/* Voucher List */}
      <div className="rounded-2xl border border-[#E7E2DA] bg-white shadow-editorial overflow-hidden">
        {displayList.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5B616A]">
            {activeTab === 'defaulters'
              ? 'No pending fee defaulters found!'
              : 'No vouchers match your search.'}
          </div>
        ) : (
          <div className="divide-y divide-[#E7E2DA]">
            {displayList.map((v) => {
              const st = studentMap.get(v.student_id);
              const clsName = st ? classMap.get(st.class_id) || '—' : '—';
              const pending = getVoucherPending(v);
              const reminderMsg = st
                ? `Assalam-o-Alaikum ${st.father_name}!\n\nFee Reminder from *${school?.name || 'Academy'}*\nStudent: *${st.student_name}* (${st.roll_number} • ${clsName})\nMonth: *${v.billing_month}*\nVoucher #: ${v.voucher_number}\nPending Amount: *${formatPKR(pending)}*\nDue Date: ${formatShortDate(v.due_date)}\n\n${school?.bank_payment_note || ''}`
                : '';

              return (
                <div
                  key={v.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#FAF8F5]/60 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num text-xs font-bold text-[#0F766E] bg-[#0F766E]/10 px-2 py-0.5 rounded-md">
                        {v.voucher_number}
                      </span>
                      <h3 className="font-heading text-base font-bold text-[#141619]">
                        {st?.student_name || 'Unknown Student'}
                      </h3>
                      <span className="font-mono-num text-xs text-[#5B616A]">
                        {st?.roll_number}
                      </span>
                      {renderStatusBadge(v)}
                    </div>

                    <p className="text-xs text-[#5B616A]">
                      {clsName} • <strong className="text-[#141619]">{v.billing_month}</strong> •
                      Due {formatShortDate(v.due_date)}
                      {v.previous_arrears > 0 && (
                        <span className="text-[#DC2626] font-semibold">
                          {' '}
                          • Arrears {formatPKR(v.previous_arrears)}
                        </span>
                      )}
                    </p>

                    <div className="flex flex-wrap items-center gap-4 text-xs pt-0.5">
                      <span>
                        Total:{' '}
                        <strong className="font-mono-num text-[#141619]">
                          {formatPKR(v.total_payable)}
                        </strong>
                      </span>
                      <span>
                        Paid:{' '}
                        <strong className="font-mono-num text-[#0F766E]">
                          {formatPKR(v.paid_amount)}
                        </strong>{' '}
                        {v.payment_method !== 'Unpaid' && `(${v.payment_method})`}
                      </span>
                      {pending > 0 && (
                        <span>
                          Pending:{' '}
                          <strong className="font-mono-num text-[#DC2626]">
                            {formatPKR(pending)}
                          </strong>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {pending > 0 && (
                      <button
                        type="button"
                        onClick={() => openCollectModal(v)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 text-xs font-semibold text-white hover:bg-[#0D665F]"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        Collect Fee
                      </button>
                    )}

                    {pending > 0 && st && (
                      <a
                        href={buildWhatsAppUrl(st.parent_whatsapp, reminderMsg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#0F766E]/30 bg-[#0F766E]/10 px-3 text-xs font-semibold text-[#0F766E] hover:bg-[#0F766E] hover:text-white transition-colors"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp Reminder
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => setExportVoucher(v)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#E7E2DA] bg-white px-3 text-xs font-semibold text-[#141619] hover:bg-[#FAF8F5]"
                    >
                      <FileText className="h-3.5 w-3.5 text-[#5B616A]" />
                      Card / PDF / Print
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteVoucher(v)}
                      className="min-h-[40px] inline-flex items-center justify-center w-10 rounded-xl border border-[#E7E2DA] bg-white text-[#5B616A] hover:border-[#DC2626]/30 hover:text-[#DC2626]"
                      title={accessMode === 'clerk' ? 'Owner PIN required' : 'Delete Voucher'}
                    >
                      {accessMode === 'clerk' ? (
                        <Lock className="h-4 w-4 text-[#D97706]" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bulk Generate Monthly Vouchers Modal */}
      {bulkOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#141619]/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E7E2DA] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7E2DA]">
              <div>
                <h2 className="font-heading text-lg font-bold text-[#141619]">
                  Bulk Generate Monthly Vouchers
                </h2>
                <p className="text-xs text-[#5B616A]">
                  Auto-carries forward unpaid arrears & skips duplicates.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5B616A] hover:bg-[#FAF8F5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleBulkGenerate} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                  Billing Month *
                </label>
                <select
                  value={bulkMonth}
                  onChange={(e) => setBulkMonth(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-sm font-medium focus:border-[#0F766E] focus:bg-white focus:outline-none"
                >
                  {getMonthOptions().map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                  Due Date *
                </label>
                <input
                  type="date"
                  required
                  value={bulkDueDate}
                  onChange={(e) => setBulkDueDate(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                  Class Filter (Optional)
                </label>
                <select
                  value={bulkClassId}
                  onChange={(e) => setBulkClassId(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
                >
                  <option value="">All Active Classes</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                  Extra Charges — Exam / Paper Fund (PKR)
                </label>
                <input
                  type="number"
                  min={0}
                  value={bulkExtra}
                  onChange={(e) => setBulkExtra(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 font-mono-num text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setBulkOpen(false)}
                  className="flex-1 h-11 rounded-xl border border-[#E7E2DA] text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bulkSubmitting}
                  className="flex-1 h-11 rounded-xl bg-[#0F766E] text-sm font-semibold text-white hover:bg-[#0D665F] disabled:opacity-60"
                >
                  {bulkSubmitting ? 'Generating…' : 'Generate Vouchers'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fast Collect Fee Modal */}
      {collectingVoucher && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#141619]/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E7E2DA] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7E2DA]">
              <div>
                <h2 className="font-heading text-lg font-bold text-[#141619]">Collect Fee Payment</h2>
                <p className="text-xs text-[#5B616A]">
                  {studentMap.get(collectingVoucher.student_id)?.student_name} •{' '}
                  <span className="font-mono-num">{collectingVoucher.voucher_number}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCollectingVoucher(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5B616A] hover:bg-[#FAF8F5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 rounded-xl bg-[#FAF8F5] border border-[#E7E2DA] p-3.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#5B616A]">Remaining Balance</span>
              <span className="font-mono-num text-lg font-extrabold text-[#DC2626]">
                {formatPKR(getVoucherPending(collectingVoucher))}
              </span>
            </div>

            <form onSubmit={handleCollectSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                  Amount Receiving Now (PKR — Full or Partial) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={getVoucherPending(collectingVoucher)}
                  value={collectAmount}
                  onChange={(e) => setCollectAmount(e.target.value)}
                  className="w-full h-12 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 font-mono-num text-base font-bold text-[#141619] focus:border-[#0F766E] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5B616A] mb-1.5">
                  Payment Method *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {PAYMENT_METHODS.map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setCollectMethod(method)}
                      className={`min-h-[42px] rounded-xl border text-xs font-semibold transition-all ${
                        collectMethod === method
                          ? 'border-[#0F766E] bg-[#0F766E] text-white'
                          : 'border-[#E7E2DA] bg-white text-[#141619] hover:bg-[#FAF8F5]'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                  Payment Date
                </label>
                <input
                  type="date"
                  value={collectDate}
                  onChange={(e) => setCollectDate(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setCollectingVoucher(null)}
                  className="flex-1 h-12 rounded-xl border border-[#E7E2DA] text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] text-sm font-semibold text-white hover:bg-[#0D665F]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Confirm Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dual-Format Export Modal */}
      {exportVoucher && school && studentMap.get(exportVoucher.student_id) && (
        <VoucherExportModal
          voucher={exportVoucher}
          student={studentMap.get(exportVoucher.student_id)!}
          className={classMap.get(studentMap.get(exportVoucher.student_id)!.class_id) || '—'}
          school={school}
          onClose={() => setExportVoucher(null)}
        />
      )}
    </div>
  );
};
