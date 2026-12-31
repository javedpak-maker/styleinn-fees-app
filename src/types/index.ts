export type StudentStatus = 'active' | 'left';
export type PaymentMethod = 'Cash' | 'Bank Transfer' | 'JazzCash' | 'EasyPaisa' | 'Unpaid';
export type VoucherStatus = 'paid' | 'partial' | 'unpaid';
export type AccessMode = 'owner' | 'clerk';

export interface School {
  id: string;
  owner_user_id: string;
  name: string;
  principal_name: string;
  phone: string;
  address: string;
  city?: string;
  owner_email?: string;
  logo_url?: string;
  bank_payment_note: string;
  owner_pin: string;
  is_active: boolean;
  created_at: string;
}

export interface ClassBatch {
  id: string;
  school_id: string;
  name: string;
  default_monthly_fee: number;
  created_at: string;
}

export interface Student {
  id: string;
  school_id: string;
  class_id: string;
  roll_number: string;
  student_name: string;
  father_name: string;
  parent_whatsapp: string;
  monthly_fee: number;
  discount_pkr: number;
  admission_date: string;
  status: StudentStatus;
  created_at: string;
}

export interface FeeVoucher {
  id: string;
  school_id: string;
  student_id: string;
  voucher_number: string;
  billing_month: string;
  due_date: string;
  tuition_fee: number;
  extra_charges: number;
  discount: number;
  previous_arrears: number;
  total_payable: number;
  paid_amount: number;
  payment_method: PaymentMethod;
  paid_date: string | null;
  status: VoucherStatus;
  created_at: string;
}

export interface SyncQueueItem {
  id?: number;
  table: 'schools' | 'classes' | 'students' | 'fee_vouchers';
  action: 'upsert' | 'delete';
  recordId: string;
  payload?: Record<string, unknown>;
  createdAt: number;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}

export interface BackupSnapshot {
  version: string;
  exported_at: string;
  school: School;
  classes: ClassBatch[];
  students: Student[];
  fee_vouchers: FeeVoucher[];
}
