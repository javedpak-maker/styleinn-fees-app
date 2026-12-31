import React, { useEffect, useState } from 'react';
import {
  Building2,
  Plus,
  Shield,
  Wand2,
  Copy,
  Check,
  MessageCircle,
  KeyRound,
  Power,
  X,
  Search,
} from 'lucide-react';
import {
  APP_PUBLIC_URL,
  createTempProvisioningClient,
  isSupabaseConfigured,
  SUPER_ADMIN_EMAIL,
  supabase,
} from '../lib/supabase';
import type { School } from '../types';
import { DEMO_SUPER_ADMIN_SCHOOLS } from '../lib/demoData';
import { buildWhatsAppUrl, generateStrongPassword, generateUUID } from '../lib/format';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';

interface ProvisionedCard {
  schoolName: string;
  principalName: string;
  phone: string;
  email: string;
  password: string;
  appUrl: string;
}

export const SuperAdminPage: React.FC = () => {
  const { user, isSuperAdmin, isDemoMode } = useApp();
  const { addToast } = useToast();

  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState('');
  const [principalName, setPrincipalName] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [clientEmail, setClientEmail] = useState('');
  const [clientPassword, setClientPassword] = useState('');

  // Success WhatsApp Credentials Card
  const [provisioned, setProvisioned] = useState<ProvisionedCard | null>(null);
  const [copied, setCopied] = useState(false);

  const canAccess = isSuperAdmin || isDemoMode;

  useEffect(() => {
    const loadSchools = async () => {
      if (isDemoMode || !isSupabaseConfigured || !supabase) {
        setSchools(DEMO_SUPER_ADMIN_SCHOOLS);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('schools')
          .select('*')
          .order('created_at', { ascending: false });
        if (error) throw error;
        setSchools((data || []) as School[]);
      } catch (err) {
        addToast({
          type: 'error',
          title: 'Failed to load schools',
          description: err instanceof Error ? err.message : 'Check RLS or admin email.',
        });
      } finally {
        setLoading(false);
      }
    };
    if (canAccess) {
      void loadSchools();
    } else {
      setLoading(false);
    }
  }, [canAccess, isDemoMode, addToast]);

  if (!canAccess) {
    return (
      <div className="rounded-2xl border border-[#E7E2DA] bg-white p-8 text-center max-w-lg mx-auto mt-8 shadow-editorial">
        <Shield className="mx-auto h-10 w-10 text-[#DC2626]" />
        <h1 className="mt-3 font-heading text-xl font-bold text-[#141619]">
          Super Admin Access Restricted
        </h1>
        <p className="mt-2 text-sm text-[#5B616A]">
          This panel is restricted to <span className="font-mono-num text-[#141619]">{SUPER_ADMIN_EMAIL}</span>.
          Current account: <span className="font-mono-num">{user?.email || 'Not signed in'}</span>.
        </p>
      </div>
    );
  }

  const resetForm = () => {
    setName('');
    setPrincipalName('');
    setCity('');
    setPhone('');
    setIsActive(true);
    setClientEmail('');
    setClientPassword(generateStrongPassword(12));
  };

  const openAddModal = () => {
    resetForm();
    setProvisioned(null);
    setModalOpen(true);
  };

  const handleProvisionSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !principalName.trim() || !clientEmail.trim() || !clientPassword.trim()) {
      addToast({ type: 'error', title: 'Please fill in all required fields.' });
      return;
    }

    setSubmitting(true);
    try {
      let createdSchool: School;

      if (isDemoMode || !isSupabaseConfigured || !supabase) {
        createdSchool = {
          id: generateUUID(),
          owner_user_id: generateUUID(),
          name: name.trim(),
          principal_name: principalName.trim(),
          phone: phone.trim(),
          address: city.trim(),
          city: city.trim(),
          owner_email: clientEmail.trim(),
          bank_payment_note:
            'Pay via Cash at Reception, JazzCash/EasyPaisa, or Bank Transfer. Share receipt screenshot on WhatsApp.',
          owner_pin: '1234',
          is_active: isActive,
          created_at: new Date().toISOString(),
        };
      } else {
        // ZERO-LOGOUT PROVISIONING: secondary temporary Supabase client with persistSession: false
        const tempClient = createTempProvisioningClient();
        const { data: signUpData, error: signUpErr } = await tempClient.auth.signUp({
          email: clientEmail.trim(),
          password: clientPassword,
          options: {
            data: {
              school_name: name.trim(),
              principal_name: principalName.trim(),
            },
          },
        });

        if (signUpErr) throw signUpErr;
        const newUserId = signUpData.user?.id;
        if (!newUserId) {
          throw new Error('Auth user created but user ID was not returned.');
        }

        const newRow = {
          owner_user_id: newUserId,
          name: name.trim(),
          principal_name: principalName.trim(),
          phone: phone.trim(),
          address: city.trim(),
          city: city.trim(),
          bank_payment_note:
            'Pay via Cash at Reception, JazzCash/EasyPaisa, or Bank Transfer. Share receipt screenshot on WhatsApp.',
          owner_pin: '1234',
          is_active: isActive,
        };

        const { data: inserted, error: insertErr } = await supabase
          .from('schools')
          .insert(newRow)
          .select('*')
          .single();

        if (insertErr) throw insertErr;
        createdSchool = { ...(inserted as School), owner_email: clientEmail.trim() };
      }

      setSchools((prev) => [createdSchool, ...prev]);
      setProvisioned({
        schoolName: createdSchool.name,
        principalName: createdSchool.principal_name,
        phone: createdSchool.phone,
        email: clientEmail.trim(),
        password: clientPassword,
        appUrl: APP_PUBLIC_URL.replace(/^https?:\/\//, ''),
      });
      setModalOpen(false);
      addToast({
        type: 'success',
        title: 'School Client Provisioned!',
        description: `${createdSchool.name} is ready. You remained logged in as Super Admin.`,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Provisioning Failed',
        description: err instanceof Error ? err.message : 'Unable to create client account.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (target: School) => {
    const nextState = !target.is_active;
    setSchools((prev) =>
      prev.map((s) => (s.id === target.id ? { ...s, is_active: nextState } : s))
    );
    if (!isDemoMode && isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('schools')
        .update({ is_active: nextState })
        .eq('id', target.id);
      if (error) {
        addToast({ type: 'error', title: 'Update Failed', description: error.message });
        return;
      }
    }
    addToast({
      type: nextState ? 'success' : 'warning',
      title: nextState ? 'Academy Activated' : 'Academy Suspended',
      description: `${target.name} is now ${nextState ? 'Active' : 'Suspended'}.`,
    });
  };

  const handleResetClientPassword = async (target: School) => {
    const targetEmail =
      target.owner_email ||
      window.prompt(`Enter the registered login email for ${target.name} to send a reset link:`) ||
      '';
    if (!targetEmail.trim()) return;

    if (isDemoMode || !isSupabaseConfigured || !supabase) {
      addToast({
        type: 'info',
        title: 'Password Reset Triggered (Demo)',
        description: `Would send reset link to ${targetEmail} pointing to ${window.location.origin}/reset-password.`,
      });
      return;
    }

    const { error } = await supabase.auth.resetPasswordForEmail(targetEmail.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      addToast({ type: 'error', title: 'Reset Trigger Failed', description: error.message });
    } else {
      addToast({
        type: 'success',
        title: 'Password Reset Email Sent',
        description: `Sent to ${targetEmail.trim()}.`,
      });
    }
  };

  const getWhatsAppCredentialText = (card: ProvisionedCard) =>
    `Assalam-o-Alaikum ${card.principalName}!\n\nYour *${card.schoolName}* Fee Management Portal by Style Inn is ready.\n\n*Portal URL:* https://${card.appUrl}\n*Login Email:* ${card.email}\n*Password:* ${card.password}\n*Default Owner PIN:* 1234\n\nPlease sign in and change your Owner PIN in Settings. For support, reply here anytime!`;

  const handleCopyCredentials = async () => {
    if (!provisioned) return;
    await navigator.clipboard.writeText(getWhatsAppCredentialText(provisioned));
    setCopied(true);
    addToast({ type: 'success', title: 'Login details copied for WhatsApp!' });
    window.setTimeout(() => setCopied(false), 2500);
  };

  const filtered = schools.filter((s) => {
    const q = search.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.principal_name.toLowerCase().includes(q) ||
      (s.city || s.address || '').toLowerCase().includes(q) ||
      s.phone.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#141619] px-3 py-1 text-[11px] font-semibold text-white mb-2">
            <Shield className="h-3 w-3 text-[#10B981]" />
            Style Inn Super Admin
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#141619]">
            Client Academies & Provisioning
          </h1>
          <p className="text-sm text-[#5B616A] mt-0.5">
            Provision new school portals without logging out and manage active subscriptions.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 text-sm font-semibold text-white hover:bg-[#0D665F] shadow-sm shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add New School / Academy
        </button>
      </div>

      {/* Client Ready — Copy Login Details for WhatsApp Card */}
      {provisioned && (
        <div className="rounded-2xl border-2 border-[#0F766E] bg-white p-5 sm:p-6 shadow-editorial">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F766E]/10 px-2.5 py-1 text-xs font-bold text-[#0F766E]">
                <Check className="h-3.5 w-3.5" />
                Client Ready — Copy Login Details for WhatsApp
              </span>
              <h2 className="mt-2 font-heading text-lg font-bold text-[#141619]">
                {provisioned.schoolName} ({provisioned.principalName})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setProvisioned(null)}
              className="p-2 rounded-lg text-[#5B616A] hover:bg-[#FAF8F5]"
              aria-label="Close credentials card"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5B616A]">
                App URL
              </p>
              <p className="mt-1 font-mono-num text-sm font-semibold text-[#141619] break-all">
                {provisioned.appUrl}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5B616A]">
                Client Login Email
              </p>
              <p className="mt-1 font-mono-num text-sm font-semibold text-[#141619] break-all">
                {provisioned.email}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5B616A]">
                Assigned Password
              </p>
              <p className="mt-1 font-mono-num text-sm font-bold text-[#0F766E] break-all">
                {provisioned.password}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleCopyCredentials}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#141619] px-4 text-sm font-semibold text-white hover:bg-[#272B30]"
            >
              {copied ? <Check className="h-4 w-4 text-[#10B981]" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied to Clipboard!' : 'Copy Details for WhatsApp'}
            </button>
            <a
              href={buildWhatsAppUrl(provisioned.phone, getWhatsAppCredentialText(provisioned))}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-4 text-sm font-semibold text-white hover:bg-[#0D665F]"
            >
              <MessageCircle className="h-4 w-4" />
              Send Straight to Client on WhatsApp
            </a>
          </div>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search className="h-4 w-4 text-[#5B616A] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search schools by name, principal, city, or phone…"
          className="w-full h-12 rounded-xl border border-[#E7E2DA] bg-white pl-10 pr-4 text-sm text-[#141619] focus:border-[#0F766E] focus:outline-none"
        />
      </div>

      {/* Schools List */}
      <div className="rounded-2xl border border-[#E7E2DA] bg-white shadow-editorial overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#5B616A]">Loading client academies…</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5B616A]">
            No schools found. Click "Add New School / Academy" to provision your first client.
          </div>
        ) : (
          <div className="divide-y divide-[#E7E2DA]">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#FAF8F5]/60 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FAF8F5] border border-[#E7E2DA] text-[#0F766E] shrink-0">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-heading text-base font-bold text-[#141619] truncate">
                        {item.name}
                      </h3>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          item.is_active
                            ? 'bg-[#0F766E]/10 text-[#0F766E]'
                            : 'bg-[#DC2626]/10 text-[#DC2626]'
                        }`}
                      >
                        {item.is_active ? 'Active' : 'Suspended'}
                      </span>
                    </div>
                    <p className="text-xs text-[#5B616A] mt-0.5">
                      {item.principal_name} • {item.city || item.address || 'Pakistan'} •{' '}
                      <span className="font-mono-num text-[#141619]">{item.phone}</span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleToggleActive(item)}
                    className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                      item.is_active
                        ? 'border-[#DC2626]/30 bg-white text-[#DC2626] hover:bg-[#DC2626]/5'
                        : 'border-[#0F766E]/30 bg-[#0F766E]/10 text-[#0F766E] hover:bg-[#0F766E]/15'
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    {item.is_active ? 'Suspend' : 'Activate'}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleResetClientPassword(item)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#E7E2DA] bg-white px-3 text-xs font-semibold text-[#141619] hover:bg-[#FAF8F5]"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-[#5B616A]" />
                    Reset Password
                  </button>

                  <a
                    href={buildWhatsAppUrl(
                      item.phone,
                      `Assalam-o-Alaikum ${item.principal_name}, reaching out from Style Inn regarding ${item.name}'s StyleInn Fees portal.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 text-xs font-semibold text-white hover:bg-[#0D665F]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp Client
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add New School / Academy Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#141619]/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl border border-[#E7E2DA] bg-white p-6 shadow-xl my-8">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E7E2DA]">
              <div>
                <h2 className="font-heading text-lg font-bold text-[#141619]">
                  Add New School / Academy
                </h2>
                <p className="text-xs text-[#5B616A]">
                  Zero-logout provisioning — creates client auth & tenant record simultaneously.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5B616A] hover:bg-[#FAF8F5]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleProvisionSchool} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                    School / Academy Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Bright Future Science Academy"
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
                    placeholder="Prof. Imran Ahmed"
                    className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                    City *
                  </label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Lahore / Karachi / Rawalpindi"
                    className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-sm focus:border-[#0F766E] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                    WhatsApp Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+92 300 1234567"
                    className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3.5 text-sm font-mono-num focus:border-[#0F766E] focus:bg-white focus:outline-none"
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="h-5 w-5 rounded border-[#E7E2DA] text-[#0F766E] focus:ring-[#0F766E]"
                    />
                    <span className="text-sm font-semibold text-[#141619]">Active Subscription</span>
                  </label>
                </div>
              </div>

              {/* Client Login Credentials Section */}
              <div className="rounded-xl border border-[#0F766E]/25 bg-[#0F766E]/5 p-4 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">
                  Client Login Credentials
                </p>
                <div>
                  <label className="block text-xs font-semibold text-[#5B616A] mb-1">
                    Client Login Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="owner@academyname.pk"
                    className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-white px-3.5 text-sm focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-[#5B616A]">
                      Assign Password *
                    </label>
                    <button
                      type="button"
                      onClick={() => setClientPassword(generateStrongPassword(12))}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#0F766E] hover:underline"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      Auto-Generate Strong Password
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    minLength={6}
                    value={clientPassword}
                    onChange={(e) => setClientPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full h-11 rounded-xl border border-[#E7E2DA] bg-white px-3.5 font-mono-num text-sm focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 h-12 rounded-xl border border-[#E7E2DA] bg-white text-sm font-semibold text-[#141619] hover:bg-[#FAF8F5]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 h-12 rounded-xl bg-[#0F766E] text-sm font-semibold text-white hover:bg-[#0D665F] disabled:opacity-60"
                >
                  {submitting ? 'Provisioning…' : 'Create School & Credentials'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
