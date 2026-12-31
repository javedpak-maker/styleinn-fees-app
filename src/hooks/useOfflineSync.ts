import { useCallback, useEffect, useState } from 'react';
import { offlineDb } from '../lib/offlineDb';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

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
    if (!navigator.onLine || isDemoMode || !isSupabaseConfigured || !supabase) {
      await refreshQueueCount();
      return;
    }

    setIsSyncing(true);
    try {
      const items = await offlineDb.sync_queue.orderBy('createdAt').toArray();
      for (const item of items) {
        if (item.action === 'upsert' && item.payload) {
          const { error } = await supabase
            .from(item.table)
            .upsert(item.payload, { onConflict: 'id' });
          if (!error && item.id !== undefined) {
            await offlineDb.sync_queue.delete(item.id);
          }
        } else if (item.action === 'delete') {
          const { error } = await supabase
            .from(item.table)
            .delete()
            .eq('id', item.recordId);
          if (!error && item.id !== undefined) {
            await offlineDb.sync_queue.delete(item.id);
          }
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
