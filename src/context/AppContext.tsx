import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type {
  AccessMode,
  BackupSnapshot,
  ClassBatch,
  FeeVoucher,
  PaymentMethod,
  School,
  Student,
} from '../types';
import {
  DEMO_CLASSES,
  DEMO_SCHOOL,
  DEMO_STUDENTS,
  DEMO_VOUCHERS,
} from '../lib/demoData';
import { isSupabaseConfigured, SUPER_ADMIN_EMAIL, supabase } from '../lib/supabase';
import { cacheTenantData, loadCachedTenantData, queueOfflineMutation } from '../lib/offlineDb';
import { generateUUID, getTodayISO, getVoucherPending } from '../lib/format';
import { useOfflineSync } from '../hooks/useOfflineSync';

const DEMO_STORAGE_KEY = 'styleinn_fees_demo_state_v1';
const DEMO_FLAG_KEY = 'styleinn_fees_demo_active';

interface DemoState {
  school: School;
  classes: ClassBatch[];
  students: Student[];
  vouchers: FeeVoucher[];
}

interface AppContextValue {
  user: User | null;
  authLoading: boolean;
  dataLoading: boolean;
  isDemoMode: boolean;
  isSuperAdmin: boolean;
  accessMode: AccessMode;
  setAccessMode: (mode: AccessMode) => void;
  verifyOwnerPin: (pin: string) => boolean;
  pinModalOpen: boolean;
  requestOwnerUnlock: (onSuccess?: () => void) => void;
  closePinModal: () => void;
  completePinUnlock: (pin: string) => boolean;
  enterDemoMode: () => void;
  exitDemoMode: () => void;
  resetDemoData: () => void;
  signOut: () => Promise<void>;
  school: School | null;
  classes: ClassBatch[];
  students: Student[];
  vouchers: FeeVoucher[];
  isOnline: boolean;
  pendingSyncCount: number;
  isSyncing: boolean;
  syncNow: () => Promise<void>;
  updateSchoolProfile: (patch: Partial<School>) => Promise<void>;
  upsertClass: (cls: Omit<ClassBatch, 'id' | 'school_id' | 'created_at'> & { id?: string }) => Promise<void>;
  deleteClass: (id: string) => Promise<void>;
  upsertStudent: (
    student: Omit<Student, 'id' | 'school_id' | 'created_at'> & { id?: string }
  ) => Promise<Student>;
  deleteStudent: (id: string) => Promise<void>;
  createSingleVoucher: (
    voucher: Omit<FeeVoucher, 'id' | 'school_id' | 'created_at'>
  ) => Promise<FeeVoucher>;
  generateBulkVouchers: (params: {
    billingMonth: string;
    dueDate: string;
    classId?: string;
    extraCharges?: number;
  }) => Promise<{ created: number; skipped: number }>;
  collectFeePayment: (params: {
    voucherId: string;
    amountNow: number;
    paymentMethod: PaymentMethod;
    paidDate?: string;
  }) => Promise<void>;
  deleteVoucher: (id: string) => Promise<void>;
  exportBackupSnapshot: () => BackupSnapshot | null;
  restoreBackupSnapshot: (snapshot: BackupSnapshot) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadDemoState(): DemoState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoState;
      if (parsed.school && Array.isArray(parsed.classes) && Array.isArray(parsed.students)) {
        return parsed;
      }
    }
  } catch {
    // fallback to seed
  }
  return {
    school: DEMO_SCHOOL,
    classes: DEMO_CLASSES,
    students: DEMO_STUDENTS,
    vouchers: DEMO_VOUCHERS,
  };
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [dataLoading, setDataLoading] = useState<boolean>(false);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('demo') === 'true') {
      localStorage.setItem(DEMO_FLAG_KEY, 'true');
      return true;
    }
    return localStorage.getItem(DEMO_FLAG_KEY) === 'true' || !isSupabaseConfigured;
  });

  const [accessMode, setAccessMode] = useState<AccessMode>('owner');
  const [pinModalOpen, setPinModalOpen] = useState<boolean>(false);
  const [pendingUnlockCallback, setPendingUnlockCallback] = useState<(() => void) | null>(null);

  const [school, setSchool] = useState<School | null>(null);
  const [classes, setClasses] = useState<ClassBatch[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [vouchers, setVouchers] = useState<FeeVoucher[]>([]);

  const { isOnline, pendingCount, isSyncing, syncNow, refreshQueueCount } = useOfflineSync(isDemoMode);

  const isSuperAdmin = Boolean(
    !isDemoMode &&
      user?.email &&
      user.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()
  );

  // Persist demo state whenever changed
  useEffect(() => {
    if (isDemoMode && school) {
      const state: DemoState = { school, classes, students, vouchers };
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
    }
  }, [isDemoMode, school, classes, students, vouchers]);

  // Listen to URL ?demo=true
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('demo') === 'true' && !isDemoMode) {
      localStorage.setItem(DEMO_FLAG_KEY, 'true');
      setIsDemoMode(true);
    }
  }, [isDemoMode]);

  // Initialize Supabase Auth session
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setUser(data.session?.user ?? null);
      if (data.session?.user) {
        const params = new URLSearchParams(window.location.search);
        if (params.get('demo') !== 'true') {
          setIsDemoMode(false);
          localStorage.removeItem(DEMO_FLAG_KEY);
        }
      }
      setAuthLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      setUser(session?.user ?? null);
      if (session?.user) {
        setIsDemoMode(false);
        localStorage.removeItem(DEMO_FLAG_KEY);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Load Tenant Data (Demo or Supabase + Offline Dexie fallback)
  const loadTenantData = useCallback(async () => {
    if (isDemoMode) {
      const demo = loadDemoState();
      setSchool(demo.school);
      setClasses(demo.classes);
      setStudents(demo.students);
      setVouchers(demo.vouchers);
      return;
    }

    if (!user || !supabase) {
      setSchool(null);
      setClasses([]);
      setStudents([]);
      setVouchers([]);
      return;
    }

    setDataLoading(true);
    try {
      const { data: schoolRow, error: schoolErr } = await supabase
        .from('schools')
        .select('*')
        .eq('owner_user_id', user.id)
        .maybeSingle();

      if (schoolErr) throw schoolErr;

      if (!schoolRow) {
        setSchool(null);
        setClasses([]);
        setStudents([]);
        setVouchers([]);
        return;
      }

      const [clsRes, stdRes, vchRes] = await Promise.all([
        supabase.from('classes').select('*').eq('school_id', schoolRow.id).order('name'),
        supabase.from('students').select('*').eq('school_id', schoolRow.id).order('roll_number'),
        supabase
          .from('fee_vouchers')
          .select('*')
          .eq('school_id', schoolRow.id)
          .order('created_at', { ascending: false }),
      ]);

      const loadedSchool = schoolRow as School;
      const loadedClasses = (clsRes.data || []) as ClassBatch[];
      const loadedStudents = (stdRes.data || []) as Student[];
      const loadedVouchers = (vchRes.data || []) as FeeVoucher[];

      setSchool(loadedSchool);
      setClasses(loadedClasses);
      setStudents(loadedStudents);
      setVouchers(loadedVouchers);

      await cacheTenantData({
        school: loadedSchool,
        classes: loadedClasses,
        students: loadedStudents,
        vouchers: loadedVouchers,
      });
    } catch {
      // Offline fallback from Dexie
      if (school?.id) {
        const cached = await loadCachedTenantData(school.id);
        if (cached.school) setSchool(cached.school);
        setClasses(cached.classes);
        setStudents(cached.students);
        setVouchers(cached.vouchers);
      }
    } finally {
      setDataLoading(false);
    }
  }, [isDemoMode, user, school?.id]);

  useEffect(() => {
    void loadTenantData();
  }, [isDemoMode, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const enterDemoMode = useCallback(() => {
    localStorage.setItem(DEMO_FLAG_KEY, 'true');
    setIsDemoMode(true);
    setAccessMode('owner');
  }, []);

  const exitDemoMode = useCallback(() => {
    localStorage.removeItem(DEMO_FLAG_KEY);
    setIsDemoMode(false);
  }, []);

  const resetDemoData = useCallback(() => {
    localStorage.removeItem(DEMO_STORAGE_KEY);
    setSchool(DEMO_SCHOOL);
    setClasses(DEMO_CLASSES);
    setStudents(DEMO_STUDENTS);
    setVouchers(DEMO_VOUCHERS);
  }, []);

  const signOut = useCallback(async () => {
    if (isDemoMode) {
      exitDemoMode();
      return;
    }
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setSchool(null);
    setClasses([]);
    setStudents([]);
    setVouchers([]);
  }, [isDemoMode, exitDemoMode]);

  const verifyOwnerPin = useCallback(
    (pin: string) => {
      const expected = school?.owner_pin || '1234';
      return pin.trim() === expected.trim();
    },
    [school?.owner_pin]
  );

  const requestOwnerUnlock = useCallback((onSuccess?: () => void) => {
    setPendingUnlockCallback(() => onSuccess || null);
    setPinModalOpen(true);
  }, []);

  const closePinModal = useCallback(() => {
    setPinModalOpen(false);
    setPendingUnlockCallback(null);
  }, []);

  const completePinUnlock = useCallback(
    (pin: string) => {
      if (verifyOwnerPin(pin)) {
        setAccessMode('owner');
        setPinModalOpen(false);
        const cb = pendingUnlockCallback;
        setPendingUnlockCallback(null);
        if (cb) cb();
        return true;
      }
      return false;
    },
    [verifyOwnerPin, pendingUnlockCallback]
  );

  // Sync helper
  const persistChange = useCallback(
    async (
      table: 'schools' | 'classes' | 'students' | 'fee_vouchers',
      action: 'upsert' | 'delete',
      recordId: string,
      payload?: Record<string, unknown>
    ) => {
      if (isDemoMode || !supabase) return;
      if (!navigator.onLine) {
        await queueOfflineMutation({ table, action, recordId, payload });
        await refreshQueueCount();
        return;
      }
      if (action === 'upsert' && payload) {
        const { error } = await supabase.from(table).upsert(payload, { onConflict: 'id' });
        if (error) {
          await queueOfflineMutation({ table, action, recordId, payload });
          await refreshQueueCount();
        }
      } else if (action === 'delete') {
        const { error } = await supabase.from(table).delete().eq('id', recordId);
        if (error) {
          await queueOfflineMutation({ table, action, recordId });
          await refreshQueueCount();
        }
      }
    },
    [isDemoMode, refreshQueueCount]
  );

  const updateSchoolProfile = useCallback(
    async (patch: Partial<School>) => {
      if (!school) return;
      const updated: School = { ...school, ...patch };
      setSchool(updated);
      await persistChange('schools', 'upsert', updated.id, updated as unknown as Record<string, unknown>);
    },
    [school, persistChange]
  );

  const upsertClass = useCallback(
    async (cls: Omit<ClassBatch, 'id' | 'school_id' | 'created_at'> & { id?: string }) => {
      if (!school) return;
      const existing = cls.id ? classes.find((c) => c.id === cls.id) : undefined;
      const record: ClassBatch = existing
        ? { ...existing, name: cls.name, default_monthly_fee: Number(cls.default_monthly_fee) }
        : {
            id: generateUUID(),
            school_id: school.id,
            name: cls.name,
            default_monthly_fee: Number(cls.default_monthly_fee),
            created_at: new Date().toISOString(),
          };
      setClasses((prev) =>
        existing ? prev.map((c) => (c.id === record.id ? record : c)) : [...prev, record]
      );
      await persistChange('classes', 'upsert', record.id, record as unknown as Record<string, unknown>);
    },
    [school, classes, persistChange]
  );

  const deleteClass = useCallback(
    async (id: string) => {
      setClasses((prev) => prev.filter((c) => c.id !== id));
      await persistChange('classes', 'delete', id);
    },
    [persistChange]
  );

  const upsertStudent = useCallback(
    async (
      student: Omit<Student, 'id' | 'school_id' | 'created_at'> & { id?: string }
    ): Promise<Student> => {
      if (!school) throw new Error('No active school');
      const existing = student.id ? students.find((s) => s.id === student.id) : undefined;
      const record: Student = existing
        ? {
            ...existing,
            ...student,
            monthly_fee: Number(student.monthly_fee),
            discount_pkr: Number(student.discount_pkr || 0),
          }
        : {
            id: generateUUID(),
            school_id: school.id,
            ...student,
            monthly_fee: Number(student.monthly_fee),
            discount_pkr: Number(student.discount_pkr || 0),
            created_at: new Date().toISOString(),
          };

      setStudents((prev) =>
        existing ? prev.map((s) => (s.id === record.id ? record : s)) : [record, ...prev]
      );
      await persistChange('students', 'upsert', record.id, record as unknown as Record<string, unknown>);
      return record;
    },
    [school, students, persistChange]
  );

  const deleteStudent = useCallback(
    async (id: string) => {
      setStudents((prev) => prev.filter((s) => s.id !== id));
      setVouchers((prev) => prev.filter((v) => v.student_id !== id));
      await persistChange('students', 'delete', id);
    },
    [persistChange]
  );

  const createSingleVoucher = useCallback(
    async (voucher: Omit<FeeVoucher, 'id' | 'school_id' | 'created_at'>): Promise<FeeVoucher> => {
      if (!school) throw new Error('No active school');
      const record: FeeVoucher = {
        ...voucher,
        id: generateUUID(),
        school_id: school.id,
        created_at: new Date().toISOString(),
      };
      setVouchers((prev) => [record, ...prev]);
      await persistChange(
        'fee_vouchers',
        'upsert',
        record.id,
        record as unknown as Record<string, unknown>
      );
      return record;
    },
    [school, persistChange]
  );

  const generateBulkVouchers = useCallback(
    async (params: {
      billingMonth: string;
      dueDate: string;
      classId?: string;
      extraCharges?: number;
    }): Promise<{ created: number; skipped: number }> => {
      if (!school) return { created: 0, skipped: 0 };
      const activeStudents = students.filter(
        (s) => s.status === 'active' && (!params.classId || s.class_id === params.classId)
      );

      let created = 0;
      let skipped = 0;
      const newlyCreated: FeeVoucher[] = [];
      const extra = Number(params.extraCharges || 0);
      const yearPart = params.billingMonth.split(' ')[1] || new Date().getFullYear().toString();
      const baseSeq = vouchers.length + 1;

      for (const st of activeStudents) {
        const duplicate = vouchers.some(
          (v) =>
            v.student_id === st.id &&
            v.billing_month.toLowerCase() === params.billingMonth.toLowerCase()
        );
        if (duplicate) {
          skipped += 1;
          continue;
        }

        // Calculate unpaid previous arrears across prior vouchers for this student
        const studentPriorVouchers = vouchers.filter((v) => v.student_id === st.id);
        const previousArrears = studentPriorVouchers.reduce(
          (sum, v) => sum + getVoucherPending(v),
          0
        );

        const tuition = Number(st.monthly_fee || 0);
        const discount = Number(st.discount_pkr || 0);
        const totalPayable = Math.max(0, tuition + extra - discount + previousArrears);
        const seqNum = String(baseSeq + created).padStart(4, '0');

        const newVoucher: FeeVoucher = {
          id: generateUUID(),
          school_id: school.id,
          student_id: st.id,
          voucher_number: `VCH-${yearPart}-${seqNum}`,
          billing_month: params.billingMonth,
          due_date: params.dueDate,
          tuition_fee: tuition,
          extra_charges: extra,
          discount,
          previous_arrears: previousArrears,
          total_payable: totalPayable,
          paid_amount: 0,
          payment_method: 'Unpaid',
          paid_date: null,
          status: 'unpaid',
          created_at: new Date().toISOString(),
        };

        newlyCreated.push(newVoucher);
        created += 1;
      }

      if (newlyCreated.length > 0) {
        setVouchers((prev) => [...newlyCreated, ...prev]);
        for (const v of newlyCreated) {
          await persistChange(
            'fee_vouchers',
            'upsert',
            v.id,
            v as unknown as Record<string, unknown>
          );
        }
      }

      return { created, skipped };
    },
    [school, students, vouchers, persistChange]
  );

  const collectFeePayment = useCallback(
    async (params: {
      voucherId: string;
      amountNow: number;
      paymentMethod: PaymentMethod;
      paidDate?: string;
    }) => {
      const target = vouchers.find((v) => v.id === params.voucherId);
      if (!target) return;

      const newPaid = Math.min(
        target.total_payable,
        Math.max(0, Number(target.paid_amount || 0) + Number(params.amountNow || 0))
      );
      const status =
        newPaid >= target.total_payable ? 'paid' : newPaid > 0 ? 'partial' : 'unpaid';

      const updated: FeeVoucher = {
        ...target,
        paid_amount: newPaid,
        payment_method: newPaid > 0 ? params.paymentMethod : 'Unpaid',
        paid_date: newPaid > 0 ? params.paidDate || getTodayISO() : null,
        status,
      };

      setVouchers((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
      await persistChange(
        'fee_vouchers',
        'upsert',
        updated.id,
        updated as unknown as Record<string, unknown>
      );
    },
    [vouchers, persistChange]
  );

  const deleteVoucher = useCallback(
    async (id: string) => {
      setVouchers((prev) => prev.filter((v) => v.id !== id));
      await persistChange('fee_vouchers', 'delete', id);
    },
    [persistChange]
  );

  const exportBackupSnapshot = useCallback((): BackupSnapshot | null => {
    if (!school) return null;
    return {
      version: '1.0.0',
      exported_at: new Date().toISOString(),
      school,
      classes,
      students,
      fee_vouchers: vouchers,
    };
  }, [school, classes, students, vouchers]);

  const restoreBackupSnapshot = useCallback(
    async (snapshot: BackupSnapshot) => {
      if (!snapshot.school || !Array.isArray(snapshot.classes) || !Array.isArray(snapshot.students)) {
        throw new Error('Invalid backup file format.');
      }
      const targetSchoolId = school?.id || snapshot.school.id;
      const restoredSchool: School = {
        ...snapshot.school,
        id: targetSchoolId,
        owner_user_id: school?.owner_user_id || snapshot.school.owner_user_id,
      };
      const restoredClasses = snapshot.classes.map((c) => ({ ...c, school_id: targetSchoolId }));
      const restoredStudents = snapshot.students.map((s) => ({ ...s, school_id: targetSchoolId }));
      const restoredVouchers = (snapshot.fee_vouchers || []).map((v) => ({
        ...v,
        school_id: targetSchoolId,
      }));

      setSchool(restoredSchool);
      setClasses(restoredClasses);
      setStudents(restoredStudents);
      setVouchers(restoredVouchers);

      if (!isDemoMode && supabase) {
        await persistChange(
          'schools',
          'upsert',
          restoredSchool.id,
          restoredSchool as unknown as Record<string, unknown>
        );
        for (const c of restoredClasses) {
          await persistChange('classes', 'upsert', c.id, c as unknown as Record<string, unknown>);
        }
        for (const s of restoredStudents) {
          await persistChange('students', 'upsert', s.id, s as unknown as Record<string, unknown>);
        }
        for (const v of restoredVouchers) {
          await persistChange(
            'fee_vouchers',
            'upsert',
            v.id,
            v as unknown as Record<string, unknown>
          );
        }
      }
    },
    [school, isDemoMode, persistChange]
  );

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        dataLoading,
        isDemoMode,
        isSuperAdmin,
        accessMode,
        setAccessMode,
        verifyOwnerPin,
        pinModalOpen,
        requestOwnerUnlock,
        closePinModal,
        completePinUnlock,
        enterDemoMode,
        exitDemoMode,
        resetDemoData,
        signOut,
        school,
        classes,
        students,
        vouchers,
        isOnline,
        pendingSyncCount: pendingCount,
        isSyncing,
        syncNow,
        updateSchoolProfile,
        upsertClass,
        deleteClass,
        upsertStudent,
        deleteStudent,
        createSingleVoucher,
        generateBulkVouchers,
        collectFeePayment,
        deleteVoucher,
        exportBackupSnapshot,
        restoreBackupSnapshot,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
