import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Wallet,
  AlertTriangle,
  TrendingUp,
  UserPlus,
  Layers,
  CreditCard,
  MessageCircle,
  ArrowRight,
  Lock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  buildWhatsAppUrl,
  formatPKR,
  formatShortDate,
  getVoucherPending,
} from '../lib/format';
import { buildTodaysSummaryWhatsAppUrl } from '../lib/exporters';

export const DashboardPage: React.FC = () => {
  const {
    school,
    classes,
    students,
    vouchers,
    accessMode,
    requestOwnerUnlock,
  } = useApp();
  const navigate = useNavigate();

  // Determine the latest billing month present in vouchers (e.g., December 2026)
  const latestMonth = useMemo(() => {
    if (vouchers.length === 0) {
      return new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }
    return vouchers[0].billing_month;
  }, [vouchers]);

  const stats = useMemo(() => {
    const activeStudents = students.filter((s) => s.status === 'active');
    const monthVouchers = vouchers.filter((v) => v.billing_month === latestMonth);
    const monthExpected = monthVouchers.reduce((s, v) => s + Number(v.total_payable || 0), 0);
    const monthCollected = monthVouchers.reduce((s, v) => s + Number(v.paid_amount || 0), 0);
    const totalPending = vouchers.reduce((s, v) => s + getVoucherPending(v), 0);
    const defaulterVoucherCount = vouchers.filter((v) => getVoucherPending(v) > 0).length;
    const rate = monthExpected > 0 ? Math.round((monthCollected / monthExpected) * 100) : 0;

    return {
      activeCount: activeStudents.length,
      totalStudents: students.length,
      monthExpected,
      monthCollected,
      totalPending,
      defaulterVoucherCount,
      rate,
    };
  }, [students, vouchers, latestMonth]);

  const topDefaulters = useMemo(() => {
    const map = new Map<string, number>();
    vouchers.forEach((v) => {
      const p = getVoucherPending(v);
      if (p > 0) {
        map.set(v.student_id, (map.get(v.student_id) || 0) + p);
      }
    });
    return Array.from(map.entries())
      .map(([studentId, pending]) => {
        const student = students.find((s) => s.id === studentId);
        const cls = classes.find((c) => c.id === student?.class_id);
        return student ? { student, className: cls?.name || '—', pending } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => b.pending - a.pending)
      .slice(0, 5);
  }, [vouchers, students, classes]);

  const recentPayments = useMemo(() => {
    return vouchers
      .filter((v) => v.paid_amount > 0)
      .sort((a, b) => (b.paid_date || '').localeCompare(a.paid_date || ''))
      .slice(0, 5)
      .map((v) => ({
        voucher: v,
        student: students.find((s) => s.id === v.student_id),
      }));
  }, [vouchers, students]);

  const todaysSummaryUrl = school
    ? buildTodaysSummaryWhatsAppUrl(school, vouchers, students)
    : '#';

  const isClerk = accessMode === 'clerk';

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#0F766E]">
            {latestMonth} Overview
          </p>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#141619] mt-0.5">
            {school?.name || 'Academy Dashboard'}
          </h1>
          <p className="text-sm text-[#5B616A] mt-0.5">
            Principal: <span className="font-medium text-[#141619]">{school?.principal_name || '—'}</span>
          </p>
        </div>

        <a
          href={todaysSummaryUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 text-sm font-semibold text-white hover:bg-[#0D665F] shadow-sm shrink-0"
        >
          <MessageCircle className="h-4 w-4" />
          Send Today's Summary
        </a>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#E7E2DA] bg-white p-5 shadow-editorial">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#5B616A]">
              Total Active Students
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FAF8F5] text-[#141619]">
              <Users className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-3 font-mono-num text-3xl font-bold text-[#141619]">
            {stats.activeCount}
          </p>
          <p className="mt-1 text-xs text-[#5B616A]">
            Across {classes.length} active classes/batches
          </p>
        </div>

        <div className="rounded-2xl border border-[#E7E2DA] bg-white p-5 shadow-editorial">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#5B616A]">
              This Month Collected
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E]/10 text-[#0F766E]">
              <Wallet className="h-4.5 w-4.5" />
            </div>
          </div>
          {isClerk ? (
            <button
              type="button"
              onClick={() => requestOwnerUnlock()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold text-[#5B616A] hover:text-[#141619]"
            >
              <Lock className="h-3.5 w-3.5 text-[#D97706]" />
              Hidden in Clerk Mode
            </button>
          ) : (
            <p className="mt-3 font-mono-num text-2xl sm:text-3xl font-bold text-[#0F766E]">
              {formatPKR(stats.monthCollected)}
            </p>
          )}
          <p className="mt-1 text-xs text-[#5B616A]">
            {isClerk ? 'Unlock Owner PIN to view' : `Of ${formatPKR(stats.monthExpected)} billed`}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E7E2DA] bg-white p-5 shadow-editorial">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#5B616A]">
              Pending Dues / Defaulters
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#DC2626]/10 text-[#DC2626]">
              <AlertTriangle className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-3 font-mono-num text-2xl sm:text-3xl font-bold text-[#DC2626]">
            {formatPKR(stats.totalPending)}
          </p>
          <p className="mt-1 text-xs text-[#5B616A]">
            {stats.defaulterVoucherCount} unpaid or partial vouchers
          </p>
        </div>

        <div className="rounded-2xl border border-[#E7E2DA] bg-white p-5 shadow-editorial">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#5B616A]">
              Collection Rate
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D97706]/10 text-[#D97706]">
              <TrendingUp className="h-4.5 w-4.5" />
            </div>
          </div>
          <p className="mt-3 font-mono-num text-3xl font-bold text-[#141619]">{stats.rate}%</p>
          <div className="mt-2 h-2 w-full rounded-full bg-[#FAF8F5] overflow-hidden border border-[#E7E2DA]">
            <div
              className="h-full rounded-full bg-[#0F766E] transition-all"
              style={{ width: `${Math.min(100, stats.rate)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4 sm:p-5 shadow-editorial">
        <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-[#5B616A] mb-3">
          Quick Reception Actions
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => navigate('/students?action=add')}
            className="min-h-[52px] flex items-center gap-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-4 text-left hover:border-[#0F766E] hover:bg-white transition-all"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F766E] text-white shrink-0">
              <UserPlus className="h-4 w-4" />
            </div>
            <span className="text-xs sm:text-sm font-bold text-[#141619]">+ Add Student</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/vouchers?action=bulk')}
            className="min-h-[52px] flex items-center gap-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-4 text-left hover:border-[#0F766E] hover:bg-white transition-all"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#141619] text-white shrink-0">
              <Layers className="h-4 w-4" />
            </div>
            <span className="text-xs sm:text-sm font-bold text-[#141619]">
              Generate Monthly Vouchers
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/vouchers')}
            className="min-h-[52px] flex items-center gap-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-4 text-left hover:border-[#0F766E] hover:bg-white transition-all"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F766E]/15 text-[#0F766E] shrink-0">
              <CreditCard className="h-4 w-4" />
            </div>
            <span className="text-xs sm:text-sm font-bold text-[#141619]">Collect Fee</span>
          </button>

          <a
            href={todaysSummaryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[52px] flex items-center gap-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-4 text-left hover:border-[#0F766E] hover:bg-white transition-all"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#D97706]/15 text-[#D97706] shrink-0">
              <MessageCircle className="h-4 w-4" />
            </div>
            <span className="text-xs sm:text-sm font-bold text-[#141619]">
              Send Today's Summary
            </span>
          </a>
        </div>
      </div>

      {/* Two-column editorial panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Top Pending Defaulters */}
        <div className="rounded-2xl border border-[#E7E2DA] bg-white shadow-editorial overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E7E2DA]">
            <div>
              <h2 className="font-heading text-base font-bold text-[#141619]">
                Priority Fee Defaulters
              </h2>
              <p className="text-xs text-[#5B616A]">Sorted by highest pending balance</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/vouchers?tab=defaulters')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0F766E] hover:underline"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {topDefaulters.length === 0 ? (
            <div className="p-6 text-center text-sm text-[#5B616A]">
              Alhamdulillah — zero pending dues right now!
            </div>
          ) : (
            <div className="divide-y divide-[#E7E2DA]">
              {topDefaulters.map(({ student, className, pending }) => (
                <div
                  key={student.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#141619] truncate">
                      {student.student_name}
                    </p>
                    <p className="text-xs text-[#5B616A] truncate">
                      <span className="font-mono-num">{student.roll_number}</span> • {className}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-mono-num text-sm font-bold text-[#DC2626]">
                      {formatPKR(pending)}
                    </span>
                    <a
                      href={buildWhatsAppUrl(
                        student.parent_whatsapp,
                        `Assalam-o-Alaikum ${student.father_name}, friendly fee reminder from *${school?.name || 'Academy'}* for *${student.student_name}* (${student.roll_number}). Pending balance is *${formatPKR(pending)}*. Kindly clear dues at your earliest convenience. Thank you!`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E]/10 text-[#0F766E] hover:bg-[#0F766E] hover:text-white transition-colors"
                      title="Send WhatsApp Fee Reminder"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Fee Collections */}
        <div className="rounded-2xl border border-[#E7E2DA] bg-white shadow-editorial overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E7E2DA]">
            <div>
              <h2 className="font-heading text-base font-bold text-[#141619]">
                Recent Fee Receipts
              </h2>
              <p className="text-xs text-[#5B616A]">Latest paid & partial collections</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/vouchers')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0F766E] hover:underline"
            >
              All Vouchers <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentPayments.length === 0 ? (
            <div className="p-6 text-center text-sm text-[#5B616A]">
              No fee payments recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-[#E7E2DA]">
              {recentPayments.map(({ voucher, student }) => (
                <div
                  key={voucher.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#141619] truncate">
                      {student?.student_name || 'Student'}
                    </p>
                    <p className="text-xs text-[#5B616A] truncate">
                      <span className="font-mono-num">{voucher.voucher_number}</span> •{' '}
                      {voucher.payment_method} • {formatShortDate(voucher.paid_date)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono-num text-sm font-bold text-[#0F766E]">
                      {formatPKR(voucher.paid_amount)}
                    </p>
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        voucher.status === 'paid'
                          ? 'bg-[#0F766E]/10 text-[#0F766E]'
                          : 'bg-[#D97706]/10 text-[#D97706]'
                      }`}
                    >
                      {voucher.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
