import React, { useRef, useState } from 'react';
import {
  Building2,
  Save,
  Download,
  Upload,
  FileSpreadsheet,
  Lock,
  RotateCcw,
  Smartphone,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { usePwaInstall } from '../hooks/usePwaInstall';
import type { BackupSnapshot } from '../types';
import { downloadCSV } from '../lib/exporters';
import { getTodayISO, getVoucherPending } from '../lib/format';

export const SettingsPage: React.FC = () => {
  const {
    school,
    classes,
    students,
    vouchers,
    accessMode,
    isDemoMode,
    requestOwnerUnlock,
    updateSchoolProfile,
    exportBackupSnapshot,
    restoreBackupSnapshot,
    resetDemoData,
  } = useApp();
  const { addToast } = useToast();
  const { canInstall, isInstalled, promptInstall } = usePwaInstall();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(school?.name || '');
  const [principalName, setPrincipalName] = useState(school?.principal_name || '');
  const [phone, setPhone] = useState(school?.phone || '');
  const [address, setAddress] = useState(school?.address || '');
  const [bankNote, setBankNote] = useState(school?.bank_payment_note || '');
  const [ownerPin, setOwnerPin] = useState(school?.owner_pin || '1234');
  const [saving, setSaving] = useState(false);

  if (accessMode === 'clerk') {
    return (
      <div className="rounded-2xl border border-[#E7E2DA] bg-white p-8 text-center max-w-lg mx-auto mt-10 shadow-editorial">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D97706]/10 text-[#D97706]">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-heading text-xl font-bold text-[#141619]">
          Settings & Backup Locked (Clerk Mode)
        </h1>
        <p className="mt-2 text-sm text-[#5B616A]">
          Only the Academy Owner can change school branding, payment instructions, Owner PIN, or download/restore backups.
        </p>
        <button
          type="button"
          onClick={() => requestOwnerUnlock()}
          className="mt-5 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 text-sm font-semibold text-white hover:bg-[#0D665F]"
        >
          Unlock with Owner PIN
        </button>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ownerPin.trim().length < 4) {
      addToast({ type: 'error', title: 'Owner PIN must be at least 4 digits.' });
      return;
    }
    setSaving(true);
    try {
      await updateSchoolProfile({
        name: name.trim(),
        principal_name: principalName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        bank_payment_note: bankNote.trim(),
        owner_pin: ownerPin.trim(),
      });
      addToast({
        type: 'success',
        title: 'Academy Settings Saved',
        description: 'Fee voucher headers, Bank/JazzCash note, and Owner PIN updated.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadJsonBackup = () => {
    const snapshot = exportBackupSnapshot();
    if (!snapshot) return;
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `styleinn-fees-backup-${getTodayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    addToast({
      type: 'success',
      title: 'Full JSON Snapshot Downloaded',
      description: 'Store this file safely on Google Drive or WhatsApp for instant recovery.',
    });
  };

  const handleExportCsvBundle = () => {
    const classMap = new Map(classes.map((c) => [c.id, c.name]));
    const studentMap = new Map(students.map((s) => [s.id, s]));

    downloadCSV(
      ['Roll #', 'Student Name', 'Father Name', 'Class', 'Parent WhatsApp', 'Monthly Fee', 'Discount', 'Admission Date', 'Status'],
      students.map((s) => [
        s.roll_number,
        s.student_name,
        s.father_name,
        classMap.get(s.class_id) || '',
        s.parent_whatsapp,
        s.monthly_fee,
        s.discount_pkr,
        s.admission_date,
        s.status,
      ]),
      `Backup-Students-${getTodayISO()}.csv`
    );

    downloadCSV(
      ['Voucher #', 'Month', 'Roll #', 'Student', 'Due Date', 'Tuition', 'Extra', 'Arrears', 'Discount', 'Total Payable', 'Paid', 'Pending', 'Method', 'Paid Date', 'Status'],
      vouchers.map((v) => {
        const st = studentMap.get(v.student_id);
        return [
          v.voucher_number,
          v.billing_month,
          st?.roll_number || '',
          st?.student_name || '',
          v.due_date,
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
      `Backup-Fee-Vouchers-${getTodayISO()}.csv`
    );

    addToast({
      type: 'success',
      title: 'Full CSV/Excel Bundle Exported',
      description: 'Downloaded both Students and Fee Vouchers spreadsheets.',
    });
  };

  const handleRestoreJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupSnapshot;
      if (!window.confirm('Restore this backup? Current classes, students, and vouchers will be replaced.')) {
        return;
      }
      await restoreBackupSnapshot(parsed);
      setName(parsed.school.name);
      setPrincipalName(parsed.school.principal_name);
      setPhone(parsed.school.phone);
      setAddress(parsed.school.address);
      setBankNote(parsed.school.bank_payment_note);
      setOwnerPin(parsed.school.owner_pin || '1234');
      addToast({
        type: 'success',
        title: 'Backup Restored Successfully',
        description: `Loaded ${parsed.students.length} students and ${parsed.fee_vouchers.length} vouchers.`,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Restore Failed',
        description: err instanceof Error ? err.message : 'Invalid JSON backup file.',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#141619]">
          Academy Settings & Data Backup
        </h1>
        <p className="text-sm text-[#5B616A] mt-0.5">
          Configure voucher branding, Bank/JazzCash/EasyPaisa instructions, Owner PIN, and full offline backups.
        </p>
      </div>

      {/* School Branding & PIN Form */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-6 shadow-editorial space-y-5"
      >
        <div className="flex items-center gap-2.5 pb-3 border-b border-[#E7E2DA]">
          <Building2 className="h-5 w-5 text-[#0F766E]" />
          <h2 className="font-heading text-base font-bold text-[#141619]">
            Academy Profile & Fee Challan Instructions
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#5B616A] mb-1">
              School / Academy Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5B616A] mb-1">
              Principal / Owner Name *
            </label>
            <input
              type="text"
              required
              value={principalName}
              onChange={(e) => setPrincipalName(e.target.value)}
              className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5B616A] mb-1">
              Academy WhatsApp / Phone *
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 font-mono-num text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#5B616A] mb-1">
              Owner Security PIN (4–6 digits) *
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              maxLength={6}
              value={ownerPin}
              onChange={(e) => setOwnerPin(e.target.value.replace(/\D/g, ''))}
              className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 font-mono-num text-sm font-bold tracking-widest focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#5B616A] mb-1">
              Campus Address
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#5B616A] mb-1">
              Bank / JazzCash / EasyPaisa Payment Note (Printed on WhatsApp Cards & A4 Challans)
            </label>
            <textarea
              rows={3}
              value={bankNote}
              onChange={(e) => setBankNote(e.target.value)}
              className="w-full rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-3.5 text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-5 text-sm font-semibold text-white hover:bg-[#0D665F] disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving…' : 'Save Academy Settings'}
          </button>
        </div>
      </form>

      {/* 1-Click Full Data Backup (Owner Only) */}
      <div className="rounded-2xl border border-[#E7E2DA] bg-white p-5 sm:p-6 shadow-editorial space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-[#E7E2DA]">
          <ShieldCheck className="h-5 w-5 text-[#0F766E]" />
          <div>
            <h2 className="font-heading text-base font-bold text-[#141619]">
              1-Click Full Data Backup & Recovery (Owner Only)
            </h2>
            <p className="text-xs text-[#5B616A]">
              Export Excel/CSV spreadsheets or download a complete JSON snapshot for disaster recovery.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={handleExportCsvBundle}
            className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-4 text-sm font-semibold text-[#141619] hover:border-[#0F766E] hover:bg-white"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#0F766E]" />
            Export CSV/Excel Bundle
          </button>

          <button
            type="button"
            onClick={handleDownloadJsonBackup}
            className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#141619] px-4 text-sm font-semibold text-white hover:bg-[#272B30]"
          >
            <Download className="h-4 w-4" />
            Download JSON Snapshot
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#0F766E]/30 bg-[#0F766E]/5 px-4 text-sm font-semibold text-[#0F766E] hover:bg-[#0F766E]/10"
          >
            <Upload className="h-4 w-4" />
            Restore JSON Snapshot
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={(e) => void handleRestoreJson(e)}
            className="hidden"
          />
        </div>
      </div>

      {/* App Install & Demo Tools */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-[#E7E2DA] bg-white p-5 shadow-editorial flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Smartphone className="h-5 w-5 text-[#0F766E] shrink-0" />
            <div>
              <p className="font-heading text-sm font-bold text-[#141619]">Installable PWA App</p>
              <p className="text-xs text-[#5B616A]">
                {isInstalled
                  ? 'Installed on this device and ready offline.'
                  : 'Install on Android, iPhone, or Windows Desktop.'}
              </p>
            </div>
          </div>
          {canInstall && (
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="min-h-[40px] rounded-xl bg-[#0F766E] px-3.5 text-xs font-semibold text-white hover:bg-[#0D665F] shrink-0"
            >
              Install App
            </button>
          )}
        </div>

        {isDemoMode && (
          <div className="rounded-2xl border border-[#E7E2DA] bg-white p-5 shadow-editorial flex items-center justify-between gap-3">
            <div>
              <p className="font-heading text-sm font-bold text-[#141619]">Reset Live Demo Data</p>
              <p className="text-xs text-[#5B616A]">
                Restore Apex Science Academy's original 8 students & vouchers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetDemoData();
                addToast({ type: 'info', title: 'Demo Data Reset to Initial State' });
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#E7E2DA] px-3.5 text-xs font-semibold text-[#141619] hover:bg-[#FAF8F5] shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
