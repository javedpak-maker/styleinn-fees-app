import Dexie, { type Table } from 'dexie';
import type { ClassBatch, FeeVoucher, School, Student, SyncQueueItem } from '../types';

class StyleInnOfflineDB extends Dexie {
  schools!: Table<School, string>;
  classes!: Table<ClassBatch, string>;
  students!: Table<Student, string>;
  fee_vouchers!: Table<FeeVoucher, string>;
  sync_queue!: Table<SyncQueueItem, number>;

  constructor() {
    super('StyleInnFeesOfflineDB');
    this.version(1).stores({
      schools: 'id, owner_user_id, is_active',
      classes: 'id, school_id, name',
      students: 'id, school_id, class_id, roll_number, status',
      fee_vouchers: 'id, school_id, student_id, voucher_number, billing_month, status',
      sync_queue: '++id, table, action, recordId, createdAt',
    });
  }
}

export const offlineDb = new StyleInnOfflineDB();

export async function queueOfflineMutation(
  item: Omit<SyncQueueItem, 'id' | 'createdAt'>
): Promise<void> {
  await offlineDb.sync_queue.add({
    ...item,
    createdAt: Date.now(),
  });
}

export async function cacheTenantData(payload: {
  school: School;
  classes: ClassBatch[];
  students: Student[];
  vouchers: FeeVoucher[];
}): Promise<void> {
  await offlineDb.transaction(
    'rw',
    offlineDb.schools,
    offlineDb.classes,
    offlineDb.students,
    offlineDb.fee_vouchers,
    async () => {
      await offlineDb.schools.put(payload.school);
      await offlineDb.classes.where('school_id').equals(payload.school.id).delete();
      await offlineDb.classes.bulkPut(payload.classes);
      await offlineDb.students.where('school_id').equals(payload.school.id).delete();
      await offlineDb.students.bulkPut(payload.students);
      await offlineDb.fee_vouchers.where('school_id').equals(payload.school.id).delete();
      await offlineDb.fee_vouchers.bulkPut(payload.vouchers);
    }
  );
}

export async function loadCachedTenantData(schoolId: string): Promise<{
  school?: School;
  classes: ClassBatch[];
  students: Student[];
  vouchers: FeeVoucher[];
}> {
  const [school, classes, students, vouchers] = await Promise.all([
    offlineDb.schools.get(schoolId),
    offlineDb.classes.where('school_id').equals(schoolId).toArray(),
    offlineDb.students.where('school_id').equals(schoolId).toArray(),
    offlineDb.fee_vouchers.where('school_id').equals(schoolId).toArray(),
  ]);
  return { school, classes, students, vouchers };
}
