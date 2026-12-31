import React, { useState } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';

export const PinLockModal: React.FC = () => {
  const { pinModalOpen, closePinModal, completePinUnlock, isDemoMode } = useApp();
  const { addToast } = useToast();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  if (!pinModalOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = completePinUnlock(pin);
    if (ok) {
      setPin('');
      setError('');
      addToast({
        type: 'success',
        title: 'Owner Mode Unlocked',
        description: 'Full access to revenue reports, settings, backups, and deletions is enabled.',
      });
    } else {
      setError('Incorrect 4-digit Owner PIN. Please try again.');
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#141619]/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-sm rounded-2xl border border-[#E7E2DA] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F766E]/10 text-[#0F766E]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#141619]">Owner PIN Required</h2>
              <p className="text-xs text-[#5B616A]">
                Enter 4-digit PIN to switch to Owner Mode
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPin('');
              setError('');
              closePinModal();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5B616A] hover:bg-[#FAF8F5]"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#5B616A] mb-1.5">
              4-Digit Owner PIN
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              autoFocus
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, ''));
                setError('');
              }}
              placeholder="••••"
              className="w-full h-12 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-4 text-center font-mono-num text-xl tracking-[0.5em] text-[#141619] focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
            {isDemoMode && (
              <p className="mt-1.5 text-xs text-[#5B616A] text-center">
                Demo Owner PIN: <span className="font-mono-num font-semibold text-[#141619]">1234</span>
              </p>
            )}
            {error && <p className="mt-2 text-xs font-medium text-[#DC2626]">{error}</p>}
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => {
                setPin('');
                setError('');
                closePinModal();
              }}
              className="flex-1 h-11 rounded-xl border border-[#E7E2DA] bg-white text-sm font-semibold text-[#141619] hover:bg-[#FAF8F5]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] text-sm font-semibold text-white hover:bg-[#0D665F]"
            >
              <ShieldCheck className="h-4 w-4" />
              Unlock
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
