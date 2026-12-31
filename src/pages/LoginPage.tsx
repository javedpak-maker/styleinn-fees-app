import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import {
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  LogIn,
  Sparkles,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import { auth, googleProvider, isFirebaseConfigured } from '../lib/firebase';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';

export const LoginPage: React.FC = () => {
  const { enterDemoMode } = useApp();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Inline Forgot Password state
  const [showForgotForm, setShowForgotForm] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFirebaseConfigured || !auth) {
      addToast({
        type: 'warning',
        title: 'StyleInn Database Not Configured',
        description: 'Launching Live Demo Mode so you can explore the full system immediately.',
      });
      enterDemoMode();
      navigate('/');
      return;
    }

    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      addToast({
        type: 'success',
        title: 'Welcome back!',
        description: 'Signed in to your StyleInn Fees workspace.',
      });
      navigate('/');
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Sign in failed',
        description: err instanceof Error ? err.message : 'Please check your email and password.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!isFirebaseConfigured || !auth) return;
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      addToast({ type: 'success', title: 'Signed in with Google' });
      navigate('/');
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Google sign-in failed',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEmail = (resetEmail || email).trim();
    if (!targetEmail) {
      addToast({ type: 'error', title: 'Please enter your email address.' });
      return;
    }

    if (!isFirebaseConfigured || !auth) {
      addToast({
        type: 'info',
        title: 'Demo Environment',
        description: 'Connect StyleInn Firebase database to send password reset emails.',
      });
      return;
    }

    setResetLoading(true);
    try {
      await sendPasswordResetEmail(auth, targetEmail, {
        url: `${window.location.origin}/reset-password`,
        handleCodeInApp: false,
      });
      setResetSent(true);
      addToast({
        type: 'success',
        title: 'Password Reset Email Sent',
        description: `Check ${targetEmail} for the secure reset link.`,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Could not send reset email',
        description: err instanceof Error ? err.message : 'Please try again.',
      });
    } finally {
      setResetLoading(false);
    }
  };

  const handleTryDemo = () => {
    enterDemoMode();
    addToast({
      type: 'success',
      title: 'Live Demo Ready',
      description: 'Exploring Apex Science Academy (Model Town, Lahore). Owner PIN: 1234.',
    });
    navigate('/?demo=true');
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <div className="text-center mb-7">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0F766E] text-white shadow-editorial">
            <GraduationCap className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-heading text-2xl sm:text-3xl font-extrabold text-[#141619]">
            StyleInn Fees
          </h1>
          <p className="mt-1.5 text-sm text-[#5B616A]">
            Multi-Tenant School & Academy Fee Manager •{' '}
            <span className="font-medium text-[#141619]">styleinn.co.uk</span>
          </p>
        </div>

        <div className="rounded-2xl border border-[#E7E2DA] bg-white p-6 sm:p-7 shadow-editorial">
          {!showForgotForm ? (
            <>
              <div className="mb-5">
                <h2 className="font-heading text-lg font-bold text-[#141619]">
                  Academy Portal Login
                </h2>
                <p className="text-xs text-[#5B616A] mt-0.5">
                  Sign in with your StyleInn account credentials.
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5B616A] mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="principal@youracademy.pk"
                    className="w-full h-12 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-sm text-[#141619] placeholder:text-[#9CA3AF] focus:border-[#0F766E] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5B616A] mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full h-12 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] pl-3.5 pr-12 text-sm text-[#141619] placeholder:text-[#9CA3AF] focus:border-[#0F766E] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-[#5B616A] hover:bg-[#FAF8F5] hover:text-[#141619]"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                    </button>
                  </div>

                  <div className="mt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setResetEmail(email);
                        setResetSent(false);
                        setShowForgotForm(true);
                      }}
                      className="text-xs font-semibold text-[#0F766E] hover:underline py-1"
                    >
                      Forgot Password?
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] text-sm font-semibold text-white hover:bg-[#0D665F] disabled:opacity-60 transition-colors"
                >
                  <LogIn className="h-4 w-4" />
                  {loading ? 'Signing In…' : 'Sign In to Dashboard'}
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleGoogleSignIn()}
                  className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl border border-[#E7E2DA] bg-white text-xs font-semibold text-[#141619] hover:bg-[#FAF8F5] disabled:opacity-60"
                >
                  Continue with Google (Admin / Owner)
                </button>
              </form>
            </>
          ) : (
            <div>
              <button
                type="button"
                onClick={() => setShowForgotForm(false)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B616A] hover:text-[#141619] mb-4"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Login
              </button>

              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E]/10 text-[#0F766E]">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-heading text-lg font-bold text-[#141619]">
                    Reset Your Password
                  </h2>
                  <p className="text-xs text-[#5B616A]">
                    We will send a secure password recovery link to your email.
                  </p>
                </div>
              </div>

              {resetSent ? (
                <div className="rounded-xl border border-[#0F766E]/25 bg-[#0F766E]/5 p-4 text-sm">
                  <div className="flex items-center gap-2 font-semibold text-[#0F766E]">
                    <CheckCircle2 className="h-4 w-4" />
                    Reset Link Dispatched
                  </div>
                  <p className="mt-1 text-xs text-[#5B616A] leading-relaxed">
                    Please open the link sent to <strong className="text-[#141619]">{resetEmail}</strong> to choose your new password.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#5B616A] mb-1.5">
                      Registered Account Email
                    </label>
                    <input
                      type="email"
                      required
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="principal@youracademy.pk"
                      className="w-full h-12 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-sm text-[#141619] focus:border-[#0F766E] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="w-full h-12 rounded-xl bg-[#0F766E] text-sm font-semibold text-white hover:bg-[#0D665F] disabled:opacity-60"
                  >
                    {resetLoading ? 'Sending Reset Link…' : 'Send Password Reset Link'}
                  </button>
                </form>
              )}
            </div>
          )}

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#E7E2DA]" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5B616A]">
              Instant Preview
            </span>
            <div className="h-px flex-1 bg-[#E7E2DA]" />
          </div>

          <button
            type="button"
            onClick={handleTryDemo}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#0F766E] bg-[#0F766E]/5 px-4 text-sm font-bold text-[#0F766E] hover:bg-[#0F766E] hover:text-white transition-all"
          >
            <Sparkles className="h-4 w-4" />
            Try Live Demo (No Login Needed)
          </button>
          <p className="mt-2.5 text-center text-[11px] text-[#5B616A]">
            Pre-loaded with <strong>Apex Science Academy (Lahore)</strong> — 8 students, fee vouchers, WhatsApp cards & A4 PDF reports.
          </p>
        </div>

        <p className="mt-6 text-center text-xs text-[#5B616A]">
          © {new Date().getFullYear()} Style Inn • Powered by StyleInn Cloud Database
        </p>
      </div>
    </div>
  );
};
