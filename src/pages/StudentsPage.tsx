import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  BookOpen,
  Edit3,
  Trash2,
  X,
  MessageCircle,
  ReceiptText,
  UserCheck,
  Lock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { ClassBatch, FeeVoucher, Student, StudentStatus } from '../types';
import {
  buildWhatsAppUrl,
  formatPKR,
  formatShortDate,
  getTodayISO,
  getVoucherPending,
} from '../lib/format';
import { VoucherExportModal } from '../components/VoucherExportModal';

export const StudentsPage: React.FC = () => {
  const {
    school,
    classes,
    students,
    vouchers,
    accessMode,
    requestOwnerUnlock,
    upsertClass,
    deleteClass,
    upsertStudent,
    deleteStudent,
  } = useApp();
  const { addToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | StudentStatus>('active');

  // Class Modal
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassBatch | null>(null);
  const [className, setClassName] = useState('');
  const [classFee, setClassFee] = useState('');

  // Student Modal
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [rollNumber, setRollNumber] = useState('');
  const [studentName, setStudentName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [parentWhatsapp, setParentWhatsapp] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [monthlyFee, setMonthlyFee] = useState('');
  const [discountPkr, setDiscountPkr] = useState('0');
  const [admissionDate, setAdmissionDate] = useState(getTodayISO());
  const [studentStatus, setStudentStatus] = useState<StudentStatus>('active');

  // Student Fee History Drawer/Modal
  const [historyStudent, setHistoryStudent] = useState<Student | null>(null);
  const [exportingVoucher, setExportingVoucher] = useState<FeeVoucher | null>(null);

  const openNewStudentModal = () => {
    const defaultCls = classes[0];
    const nextNum = 101 + students.length;
    setEditingStudent(null);
    setRollNumber(`STD-${nextNum}`);
    setStudentName('');
    setFatherName('');
    setParentWhatsapp('+92 3');
    setSelectedClassId(defaultCls?.id || '');
    setMonthlyFee(defaultCls ? String(defaultCls.default_monthly_fee) : '7500');
    setDiscountPkr('0');
    setAdmissionDate(getTodayISO());
    setStudentStatus('active');
    setStudentModalOpen(true);
  };

  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      openNewStudentModal();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  const openEditStudentModal = (st: Student) => {
    setEditingStudent(st);
    setRollNumber(st.roll_number);
    setStudentName(st.student_name);
    setFatherName(st.father_name);
    setParentWhatsapp(st.parent_whatsapp);
    setSelectedClassId(st.class_id);
    setMonthlyFee(String(st.monthly_fee));
    setDiscountPkr(String(st.discount_pkr || 0));
    setAdmissionDate(st.admission_date);
    setStudentStatus(st.status);
    setStudentModalOpen(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim() || !rollNumber.trim()) return;
    await upsertStudent({
      id: editingStudent?.id,
      class_id: selectedClassId,
      roll_number: rollNumber.trim().toUpperCase(),
      student_name: studentName.trim(),
      father_name: fatherName.trim(),
      parent_whatsapp: parentWhatsapp.trim(),
      monthly_fee: Number(monthlyFee || 0),
      discount_pkr: Number(discountPkr || 0),
      admission_date: admissionDate,
      status: studentStatus,
    });
    setStudentModalOpen(false);
    addToast({
      type: 'success',
      title: editingStudent ? 'Student Updated' : 'Student Enrolled',
      description: `${studentName.trim()} (${rollNumber.trim().toUpperCase()}) saved.`,
    });
  };

  const handleDeleteStudent = (st: Student) => {
    if (accessMode === 'clerk') {
      requestOwnerUnlock();
      return;
    }
    if (!window.confirm(`Delete ${st.student_name} (${st.roll_number}) and their fee vouchers?`)) {
      return;
    }
    void deleteStudent(st.id);
    addToast({ type: 'warning', title: 'Student Deleted', description: st.student_name });
  };

  const openClassModal = (cls?: ClassBatch) => {
    if (cls) {
      setEditingClass(cls);
      setClassName(cls.name);
      setClassFee(String(cls.default_monthly_fee));
    } else {
      setEditingClass(null);
      setClassName('');
      setClassFee('7500');
    }
    setClassModalOpen(true);
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!className.trim()) return;
    await upsertClass({
      id: editingClass?.id,
      name: className.trim(),
      default_monthly_fee: Number(classFee || 0),
    });
    setClassModalOpen(false);
    addToast({
      type: 'success',
      title: editingClass ? 'Class Updated' : 'Class Added',
      description: `${className.trim()} — ${formatPKR(Number(classFee || 0))}/month`,
    });
  };

  const handleDeleteClass = (cls: ClassBatch) => {
    if (accessMode === 'clerk') {
      requestOwnerUnlock();
      return;
    }
    if (!window.confirm(`Delete class "${cls.name}"?`)) return;
    void deleteClass(cls.id);
    addToast({ type: 'warning', title: 'Class Removed', description: cls.name });
  };

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (classFilter !== 'all' && s.class_id !== classFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.student_name.toLowerCase().includes(q) ||
        s.roll_number.toLowerCase().includes(q) ||
        s.father_name.toLowerCase().includes(q) ||
        s.parent_whatsapp.toLowerCase().includes(q)
      );
    });
  }, [students, search, classFilter, statusFilter]);

  const getClassName = (classId: string) =>
    classes.find((c) => c.id === classId)?.name || 'Unassigned';

  const getStudentPending = (studentId: string) =>
    vouchers
      .filter((v) => v.student_id === studentId)
      .reduce((sum, v) => sum + getVoucherPending(v), 0);

  const historyVouchers = useMemo(() => {
    if (!historyStudent) return [];
    return vouchers.filter((v) => v.student_id === historyStudent.id);
  }, [historyStudent, vouchers]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#141619]">
            Students & Classes
          </h1>
          <p className="text-sm text-[#5B616A] mt-0.5">
            Manage batches, monthly fee structures, admissions, and individual fee histories.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openClassModal()}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#E7E2DA] bg-white px-4 text-sm font-semibold text-[#141619] hover:bg-[#FAF8F5]"
          >
            <BookOpen className="h-4 w-4 text-[#0F766E]" />
            + Add Class
          </button>
          <button
            type="button"
            onClick={openNewStudentModal}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-4 text-sm font-semibold text-white hover:bg-[#0D665F] shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Add Student
          </button>
        </div>
      </div>

      {/* Classes / Batches Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {classes.map((cls) => {
          const count = students.filter((s) => s.class_id === cls.id && s.status === 'active').length;
          return (
            <div
              key={cls.id}
              className="rounded-2xl border border-[#E7E2DA] bg-white p-4 shadow-editorial flex items-start justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="font-heading text-sm font-bold text-[#141619] truncate">{cls.name}</p>
                <p className="mt-1 font-mono-num text-base font-bold text-[#0F766E]">
                  {formatPKR(cls.default_monthly_fee)}
                  <span className="text-[11px] font-sans font-normal text-[#5B616A]">/mo</span>
                </p>
                <p className="mt-1 text-xs text-[#5B616A]">{count} active students</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openClassModal(cls)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5B616A] hover:bg-[#FAF8F5] hover:text-[#141619]"
                  title="Edit Class"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteClass(cls)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5B616A] hover:bg-[#DC2626]/10 hover:text-[#DC2626]"
                  title={accessMode === 'clerk' ? 'Owner PIN required to delete' : 'Delete Class'}
                >
                  {accessMode === 'clerk' ? (
                    <Lock className="h-3.5 w-3.5 text-[#D97706]" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6 relative">
          <Search className="h-4 w-4 text-[#5B616A] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Roll # (STD-104), Student Name, Father Name, or WhatsApp…"
            className="w-full h-12 rounded-xl border border-[#E7E2DA] bg-white pl-10 pr-4 text-sm focus:border-[#0F766E] focus:outline-none"
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="w-full h-12 rounded-xl border border-[#E7E2DA] bg-white px-3.5 text-sm font-medium focus:border-[#0F766E] focus:outline-none"
          >
            <option value="all">All Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | StudentStatus)}
            className="w-full h-12 rounded-xl border border-[#E7E2DA] bg-white px-3.5 text-sm font-medium focus:border-[#0F766E] focus:outline-none"
          >
            <option value="active">Active Students</option>
            <option value="left">Left / Alumni</option>
            <option value="all">All Statuses</option>
          </select>
        </div>
      </div>

      {/* Students List */}
      <div className="rounded-2xl border border-[#E7E2DA] bg-white shadow-editorial overflow-hidden">
        {filteredStudents.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5B616A]">
            No students match your filter. Click "Add Student" to enroll a student.
          </div>
        ) : (
          <div className="divide-y divide-[#E7E2DA]">
            {filteredStudents.map((st) => {
              const pending = getStudentPending(st.id);
              const netFee = Math.max(0, st.monthly_fee - (st.discount_pkr || 0));
              return (
                <div
                  key={st.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#FAF8F5]/70 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F766E]/10 font-mono-num text-xs font-bold text-[#0F766E] shrink-0">
                      {st.roll_number.replace('STD-', '')}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-heading text-base font-bold text-[#141619]">
                          {st.student_name}
                        </h3>
                        <span className="font-mono-num text-xs font-semibold text-[#5B616A]">
                          {st.roll_number}
                        </span>
                        <span className="rounded-full bg-[#FAF8F5] border border-[#E7E2DA] px-2.5 py-0.5 text-[11px] font-semibold text-[#141619]">
                          {getClassName(st.class_id)}
                        </span>
                        {st.status === 'left' && (
                          <span className="rounded-full bg-[#5B616A]/15 px-2 py-0.5 text-[10px] font-bold text-[#5B616A]">
                            LEFT
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#5B616A] mt-0.5">
                        S/D of {st.father_name} • WhatsApp:{' '}
                        <span className="font-mono-num text-[#141619]">{st.parent_whatsapp}</span>
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs">
                        <span className="text-[#5B616A]">
                          Monthly:{' '}
                          <strong className="font-mono-num text-[#141619]">
                            {formatPKR(netFee)}
                          </strong>
                          {st.discount_pkr > 0 && (
                            <span className="text-[#0F766E] ml-1">
                              (Disc {formatPKR(st.discount_pkr)})
                            </span>
                          )}
                        </span>
                        {pending > 0 ? (
                          <span className="font-mono-num font-bold text-[#DC2626]">
                            Pending: {formatPKR(pending)}
                          </span>
                        ) : (
                          <span className="font-semibold text-[#0F766E]">All Clear</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setHistoryStudent(st)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#141619] px-3.5 text-xs font-semibold text-white hover:bg-[#272B30]"
                    >
                      <ReceiptText className="h-3.5 w-3.5" />
                      Fee History Card
                    </button>

                    <a
                      href={buildWhatsAppUrl(
                        st.parent_whatsapp,
                        `Assalam-o-Alaikum ${st.father_name}, message from ${school?.name || 'Academy'} regarding ${st.student_name} (${st.roll_number}).`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] inline-flex items-center justify-center w-10 rounded-xl border border-[#0F766E]/30 bg-[#0F766E]/10 text-[#0F766E] hover:bg-[#0F766E] hover:text-white transition-colors"
                      title="WhatsApp Parent"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </a>

                    <button
                      type="button"
                      onClick={() => openEditStudentModal(st)}
                      className="min-h-[40px] inline-flex items-center justify-center w-10 rounded-xl border border-[#E7E2DA] bg-white text-[#5B616A] hover:text-[#141619]"
                      title="Edit Student"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteStudent(st)}
                      className="min-h-[40px] inline-flex items-center justify-center w-10 rounded-xl border border-[#E7E2DA] bg-white text-[#5B616A] hover:border-[#DC2626]/30 hover:text-[#DC2626]"
                      title={accessMode === 'clerk' ? 'Owner PIN required' : 'Delete Student'}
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

      {/* Add/Edit Class Modal */}
      {classModalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#141619]/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E7E2DA] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7E2DA]">
              <h2 className="font-heading text-lg font-bold text-[#141619]">
                {editingClass ? 'Edit Class / Batch' : 'Add New Class / Batch'}
              </h2>
              <button
                type="button"
                onClick={() => setClassModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5B616A] hover:bg-[#FAF8F5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveClass} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                  Class / Batch Name *
                </label>
                <input
                  type="text"
                  required
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="e.g., 10th Science, FSc Pre-Engineering"
                  className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                  Default Monthly Fee (PKR) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={classFee}
                  onChange={(e) => setClassFee(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 font-mono-num text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
                />
              </div>
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setClassModalOpen(false)}
                  className="flex-1 h-11 rounded-xl border border-[#E7E2DA] text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 h-11 rounded-xl bg-[#0F766E] text-sm font-semibold text-white hover:bg-[#0D665F]"
                >
                  Save Class
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add/Edit Student Modal */}
      {studentModalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#141619]/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl border border-[#E7E2DA] bg-white p-6 shadow-xl my-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7E2DA]">
              <h2 className="font-heading text-lg font-bold text-[#141619]">
                {editingStudent ? 'Edit Student Record' : 'Enroll New Student'}
              </h2>
              <button
                type="button"
                onClick={() => setStudentModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5B616A] hover:bg-[#FAF8F5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                    Roll Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    placeholder="STD-109"
                    className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 font-mono-num text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                    Class / Batch *
                  </label>
                  <select
                    required
                    value={selectedClassId}
                    onChange={(e) => {
                      setSelectedClassId(e.target.value);
                      const found = classes.find((c) => c.id === e.target.value);
                      if (found && !editingStudent) {
                        setMonthlyFee(String(found.default_monthly_fee));
                      }
                    }}
                    className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
                  >
                    <option value="">Select Class</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({formatPKR(c.default_monthly_fee)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                    Student Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="e.g., Abdullah Nadeem"
                    className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                    Father / Guardian Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fatherName}
                    onChange={(e) => setFatherName(e.target.value)}
                    placeholder="e.g., Nadeem Akhtar"
                    className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                    Parent WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={parentWhatsapp}
                    onChange={(e) => setParentWhatsapp(e.target.value)}
                    placeholder="+92 300 1234567"
                    className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 font-mono-num text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                    Admission Date
                  </label>
                  <input
                    type="date"
                    value={admissionDate}
                    onChange={(e) => setAdmissionDate(e.target.value)}
                    className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                    Monthly Tuition Fee (PKR) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={monthlyFee}
                    onChange={(e) => setMonthlyFee(e.target.value)}
                    className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 font-mono-num text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                    Monthly Discount / Sibling Concession (PKR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={discountPkr}
                    onChange={(e) => setDiscountPkr(e.target.value)}
                    className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 font-mono-num text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#5B616A] mb-1">Status</label>
                  <select
                    value={studentStatus}
                    onChange={(e) => setStudentStatus(e.target.value as StudentStatus)}
                    className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
                  >
                    <option value="active">Active</option>
                    <option value="left">Left Academy</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setStudentModalOpen(false)}
                  className="flex-1 h-12 rounded-xl border border-[#E7E2DA] text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] text-sm font-semibold text-white hover:bg-[#0D665F]"
                >
                  <UserCheck className="h-4 w-4" />
                  {editingStudent ? 'Save Changes' : 'Enroll Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Complete Fee History Card Modal */}
      {historyStudent && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#141619]/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl border border-[#E7E2DA] bg-white shadow-2xl my-6 overflow-hidden">
            <div className="bg-[#141619] text-white px-6 py-5 flex items-start justify-between gap-3">
              <div>
                <p className="font-mono-num text-xs text-[#10B981] font-semibold">
                  {historyStudent.roll_number} • {getClassName(historyStudent.class_id)}
                </p>
                <h2 className="font-heading text-xl font-extrabold mt-0.5">
                  {historyStudent.student_name}
                </h2>
                <p className="text-xs text-[#D6CFC5] mt-0.5">
                  Father: {historyStudent.father_name} • WhatsApp: {historyStudent.parent_whatsapp}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryStudent(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-white/80 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-[#FAF8F5] border border-[#E7E2DA] p-3">
                  <p className="text-[11px] font-semibold text-[#5B616A]">Total Billed</p>
                  <p className="mt-1 font-mono-num text-base font-bold text-[#141619]">
                    {formatPKR(historyVouchers.reduce((s, v) => s + v.total_payable, 0))}
                  </p>
                </div>
                <div className="rounded-xl bg-[#0F766E]/5 border border-[#0F766E]/20 p-3">
                  <p className="text-[11px] font-semibold text-[#0F766E]">Total Paid</p>
                  <p className="mt-1 font-mono-num text-base font-bold text-[#0F766E]">
                    {formatPKR(historyVouchers.reduce((s, v) => s + v.paid_amount, 0))}
                  </p>
                </div>
                <div className="rounded-xl bg-[#DC2626]/5 border border-[#DC2626]/20 p-3">
                  <p className="text-[11px] font-semibold text-[#DC2626]">Total Pending</p>
                  <p className="mt-1 font-mono-num text-base font-bold text-[#DC2626]">
                    {formatPKR(historyVouchers.reduce((s, v) => s + getVoucherPending(v), 0))}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-[#E7E2DA] rounded-xl border border-[#E7E2DA]">
                {historyVouchers.length === 0 ? (
                  <div className="p-6 text-center text-sm text-[#5B616A]">
                    No fee vouchers generated for this student yet.
                  </div>
                ) : (
                  historyVouchers.map((v) => {
                    const pend = getVoucherPending(v);
                    return (
                      <div
                        key={v.id}
                        className="p-3.5 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-heading text-sm font-bold text-[#141619]">
                            {v.billing_month}{' '}
                            <span className="font-mono-num text-xs font-normal text-[#5B616A]">
                              ({v.voucher_number})
                            </span>
                          </p>
                          <p className="text-xs text-[#5B616A]">
                            Due: {formatShortDate(v.due_date)} • Method: {v.payment_method}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <p className="font-mono-num text-sm font-bold text-[#141619]">
                              {formatPKR(v.paid_amount)} / {formatPKR(v.total_payable)}
                            </p>
                            <p
                              className={`text-[11px] font-bold uppercase ${
                                v.status === 'paid'
                                  ? 'text-[#0F766E]'
                                  : v.status === 'partial'
                                  ? 'text-[#D97706]'
                                  : 'text-[#DC2626]'
                              }`}
                            >
                              {v.status} {pend > 0 ? `(${formatPKR(pend)} due)` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setExportingVoucher(v)}
                            className="min-h-[36px] rounded-lg border border-[#E7E2DA] px-3 text-xs font-semibold text-[#141619] hover:bg-[#FAF8F5]"
                          >
                            Card / PDF
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {exportingVoucher && historyStudent && school && (
        <VoucherExportModal
          voucher={exportingVoucher}
          student={historyStudent}
          className={getClassName(historyStudent.class_id)}
          school={school}
          onClose={() => setExportingVoucher(null)}
        />
      )}
    </div>
  );
};
