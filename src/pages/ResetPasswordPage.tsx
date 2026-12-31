import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { confirmPasswordReset, updatePassword } from 'firebase/auth';
import { Eye, EyeOff, GraduationCap, KeyRound, CheckCircle2 } from 'lucide-react';
import { auth, isFirebaseConfigured } from '../lib/firebase';
import { useToast } from '../context/ToastContext';

export const ResetPasswordPage: React.FC = () => {
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const oobCode = searchParams.get('oobCode');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      addToast({
        type: 'error',
        title: 'Password Too Short',
        description: 'Please enter at least 6 characters.',
      });
      return;
    }
    if (password !== confirmPassword) {
      addToast({
        type: 'error',
        title: 'Passwords Do Not Match',
        description: 'Please confirm the exact same new password.',
      });
      return;
    }

    if (!isFirebaseConfigured || !auth) {
      navigate('/login');
      return;
    }

    setLoading(true);
    try {
      if (oobCode) {
        await confirmPasswordReset(auth, oobCode, password);
      } else if (auth.currentUser) {
        await updatePassword(auth.currentUser, password);
      } else {
        throw new Error(
          'Missing password reset code. Please open the reset link sent to your email.'
        );
      }

      setDone(true);
      addToast({
        type: 'success',
        title: 'Password Updated Successfully',
        description: 'Redirecting you to login with your new password…',
      });
      window.setTimeout(() => navigate('/login'), 1600);
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Password Reset Failed',
        description: err instanceof Error ? err.message : 'Your reset link may have expired.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <div className="text-center mb-7">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0F766E] text-white shadow-editorial">
            <GraduationCap className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-heading text-2xl font-extrabold text-[#141619]">
            Set New Password
          </h1>
          <p className="mt-1 text-sm text-[#5B616A]">StyleInn Fees Account Recovery</p>
        </div>

        <div className="rounded-2xl border border-[#E7E2DA] bg-white p-6 sm:p-7 shadow-editorial">
          {done ? (
            <div className="text-center py-4">
              <CheckCircle2 className="mx-auto h-12 w-12 text-[#0F766E]" />
              <h2 className="mt-3 font-heading text-lg font-bold text-[#141619]">
                Password Updated
              </h2>
              <p className="mt-1 text-xs text-[#5B616A]">
                Redirecting you to the login screen…
              </p>
            </div>
          ) : (
            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5B616A] mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full h-12 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] pl-3.5 pr-12 text-sm text-[#141619] focus:border-[#0F766E] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((p) => !p)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-[#5B616A] hover:bg-[#FAF8F5]"
                    aria-label="Toggle password visibility"
                  >
                    {showPass ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5B616A] mb-1.5">
                  Confirm New Password
                </label>
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  className="w-full h-12 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-sm text-[#141619] focus:border-[#0F766E] focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] text-sm font-semibold text-white hover:bg-[#0D665F] disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                {loading ? 'Updating Password…' : 'Update Password & Go to Login'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
