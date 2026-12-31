import { useCallback, useEffect, useState } from 'react';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { offlineDb } from '../lib/offlineDb';
import { db, isFirebaseConfigured } from '../lib/firebase';

export function useOfflineSync(isDemoMode: boolean) {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const refreshQueueCount = useCallback(async () => {
    try {
      const count = await offlineDb.sync_queue.count();
      setPendingCount(count);
    } catch {
      setPendingCount(0);
    }
  }, []);

  const syncNow = useCallback(async () => {
    if (!navigator.onLine || isDemoMode || !isFirebaseConfigured || !db) {
      await refreshQueueCount();
      return;
    }

    setIsSyncing(true);
    try {
      const items = await offlineDb.sync_queue.orderBy('createdAt').toArray();
      for (const item of items) {
        try {
          if (item.action === 'upsert' && item.payload) {
            await setDoc(doc(db, item.table, item.recordId), item.payload, { merge: true });
            if (item.id !== undefined) {
              await offlineDb.sync_queue.delete(item.id);
            }
          } else if (item.action === 'delete') {
            await deleteDoc(doc(db, item.table, item.recordId));
            if (item.id !== undefined) {
              await offlineDb.sync_queue.delete(item.id);
            }
          }
        } catch {
          // Keep in queue for next retry
        }
      }
    } finally {
      setIsSyncing(false);
      await refreshQueueCount();
    }
  }, [isDemoMode, refreshQueueCount]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void syncNow();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    void refreshQueueCount();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refreshQueueCount, syncNow]);

  return {
    isOnline,
    pendingCount,
    isSyncing,
    syncNow,
    refreshQueueCount,
  };
}
