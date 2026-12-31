import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  ReceiptText,
  BarChart3,
  Settings,
  Shield,
  Lock,
  Unlock,
  Wifi,
  WifiOff,
  RefreshCw,
  Download,
  LogOut,
  MessageCircle,
  GraduationCap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { usePwaInstall } from '../hooks/usePwaInstall';
import { buildWhatsAppUrl } from '../lib/format';
import { SALES_WHATSAPP } from '../lib/supabase';
import { PinLockModal } from './PinLockModal';
import { useToast } from '../context/ToastContext';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, ownerOnly: false },
  { to: '/students', label: 'Students', icon: Users, ownerOnly: false },
  { to: '/vouchers', label: 'Vouchers', icon: ReceiptText, ownerOnly: false },
  { to: '/reports', label: 'Reports', icon: BarChart3, ownerOnly: true },
  { to: '/settings', label: 'Settings', icon: Settings, ownerOnly: true },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    school,
    isDemoMode,
    isSuperAdmin,
    accessMode,
    setAccessMode,
    requestOwnerUnlock,
    isOnline,
    pendingSyncCount,
    isSyncing,
    syncNow,
    signOut,
  } = useApp();
  const { canInstall, promptInstall } = usePwaInstall();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const handleModeToggle = () => {
    if (accessMode === 'owner') {
      setAccessMode('clerk');
      addToast({
        type: 'info',
        title: 'Switched to Clerk / Accountant Mode',
        description: 'Revenue reports, settings, backups, and deletions are now PIN-locked.',
      });
    } else {
      requestOwnerUnlock();
    }
  };

  const handleNavClick = (
    e: React.MouseEvent,
    item: (typeof NAV_ITEMS)[number]
  ) => {
    if (item.ownerOnly && accessMode === 'clerk') {
      e.preventDefault();
      requestOwnerUnlock(() => navigate(item.to));
    }
  };

  const handleInstall = async () => {
    const res = await promptInstall();
    if (res === 'accepted') {
      addToast({ type: 'success', title: 'StyleInn Fees Installed!' });
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const salesUrl = buildWhatsAppUrl(
    SALES_WHATSAPP,
    'Assalam-o-Alaikum Style Inn team! I just tried the Live Demo of StyleInn Fees and want to get it for my school/academy (Rs. 12,999).'
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#141619] flex flex-col">
      {/* Slim Live Demo Top Banner */}
      {isDemoMode && (
        <div className="no-print sticky top-0 z-50 bg-[#141619] text-[#FAF8F5] px-3 py-2 text-xs sm:text-sm">
          <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex h-2 w-2 rounded-full bg-[#10B981] shrink-0" />
              <span className="truncate font-medium">
                Live Demo Mode — <strong className="text-white">Apex Science Academy</strong>{' '}
                <span className="text-[#D6CFC5]">(Owner PIN: 1234)</span>
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={salesUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#115E59] transition-colors"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Get This For Your Academy
              </a>
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-lg border border-white/20 px-2.5 py-1.5 text-xs font-medium text-white/90 hover:bg-white/10"
              >
                Login
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex min-h-0">
        {/* Desktop Sleek Left Sidebar */}
        <aside className="no-print hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 md:border-r md:border-[#E7E2DA] bg-white z-30" style={{ top: isDemoMode ? '40px' : '0px' }}>
          <div className="p-5 border-b border-[#E7E2DA]">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E] text-white shadow-sm shrink-0">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="font-heading text-base font-extrabold tracking-tight text-[#141619] truncate">
                  {school?.name || 'StyleInn Fees'}
                </p>
                <p className="text-[11px] font-medium text-[#5B616A] truncate">
                  by Style Inn • styleinn.co.uk
                </p>
              </div>
            </div>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const locked = item.ownerOnly && accessMode === 'clerk';
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={(e) => handleNavClick(e, item)}
                  className={({ isActive }) =>
                    `flex items-center justify-between min-h-[44px] px-3.5 rounded-xl text-sm font-semibold transition-all ${
                      isActive
                        ? 'bg-[#0F766E] text-white shadow-sm'
                        : 'text-[#5B616A] hover:bg-[#FAF8F5] hover:text-[#141619]'
                    }`
                  }
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4.5 w-4.5" />
                    {item.label}
                  </span>
                  {locked && <Lock className="h-3.5 w-3.5 opacity-60" />}
                </NavLink>
              );
            })}

            {isSuperAdmin && (
              <NavLink
                to="/super-admin"
                className={({ isActive }) =>
                  `mt-3 flex items-center gap-3 min-h-[44px] px-3.5 rounded-xl text-sm font-semibold border transition-all ${
                    isActive
                      ? 'bg-[#141619] text-white border-[#141619]'
                      : 'border-[#E7E2DA] text-[#141619] hover:bg-[#FAF8F5]'
                  }`
                }
              >
                <Shield className="h-4 w-4 text-[#0F766E]" />
                Super Admin Panel
              </NavLink>
            )}
          </nav>

          <div className="p-3 border-t border-[#E7E2DA] space-y-2">
            {canInstall && (
              <button
                type="button"
                onClick={handleInstall}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#0F766E]/30 bg-[#0F766E]/5 px-3 text-xs font-semibold text-[#0F766E] hover:bg-[#0F766E]/10"
              >
                <Download className="h-4 w-4" />
                Install App
              </button>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#E7E2DA] bg-white px-3 text-xs font-semibold text-[#5B616A] hover:bg-[#FAF8F5] hover:text-[#141619]"
            >
              <LogOut className="h-4 w-4" />
              {isDemoMode ? 'Exit Demo' : 'Sign Out'}
            </button>
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="flex-1 flex flex-col md:pl-64 min-w-0">
          {/* Top Bar */}
          <header className="no-print sticky z-20 bg-[#FAF8F5]/90 backdrop-blur-md border-b border-[#E7E2DA] px-4 py-3" style={{ top: isDemoMode ? '40px' : '0px' }}>
            <div className="mx-auto max-w-6xl flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0 md:hidden">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E] text-white shrink-0">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-heading text-sm font-extrabold text-[#141619] truncate">
                    {school?.name || 'StyleInn Fees'}
                  </p>
                  <p className="text-[11px] text-[#5B616A] truncate">
                    {school?.principal_name || 'Fee Management'}
                  </p>
                </div>
              </div>

              <div className="hidden md:block">
                <p className="text-xs font-medium text-[#5B616A]">
                  {school?.address || 'Pakistan School & Academy Fee Suite'}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* Online / Offline Sync Pill */}
                <button
                  type="button"
                  onClick={() => void syncNow()}
                  title="Click to sync pending offline changes"
                  className={`inline-flex items-center gap-1.5 min-h-[36px] rounded-full border px-3 text-xs font-semibold transition-colors ${
                    isOnline
                      ? 'border-[#0F766E]/25 bg-[#0F766E]/10 text-[#0F766E]'
                      : 'border-[#D97706]/30 bg-[#D97706]/10 text-[#D97706]'
                  }`}
                >
                  {isSyncing ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  ) : isOnline ? (
                    <Wifi className="h-3.5 w-3.5" />
                  ) : (
                    <WifiOff className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">
                    {isSyncing
                      ? 'Syncing…'
                      : isOnline
                      ? pendingSyncCount > 0
                        ? `Online • ${pendingSyncCount} Pending`
                        : 'Online • Synced'
                      : 'Offline Mode'}
                  </span>
                </button>

                {/* Owner Mode <-> Clerk Mode Toggle */}
                <button
                  type="button"
                  onClick={handleModeToggle}
                  className={`inline-flex items-center gap-1.5 min-h-[36px] rounded-full border px-3 text-xs font-semibold transition-all ${
                    accessMode === 'owner'
                      ? 'border-[#141619] bg-[#141619] text-white'
                      : 'border-[#D97706]/40 bg-[#FFFBEB] text-[#B45309]'
                  }`}
                >
                  {accessMode === 'owner' ? (
                    <Unlock className="h-3.5 w-3.5" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" />
                  )}
                  <span>{accessMode === 'owner' ? 'Owner Mode' : 'Clerk Mode'}</span>
                </button>

                {canInstall && (
                  <button
                    type="button"
                    onClick={handleInstall}
                    className="md:hidden inline-flex items-center justify-center h-9 w-9 rounded-full border border-[#0F766E]/30 bg-white text-[#0F766E]"
                    aria-label="Install App"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </header>

          {/* Main Workspace */}
          <main className="flex-1 px-4 py-5 pb-24 md:pb-10">
            <div className="mx-auto max-w-6xl">{children}</div>
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation (44px+ touch targets) */}
      <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#E7E2DA] bg-white/95 backdrop-blur-md px-1 pb-safe">
        <div className="grid grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const locked = item.ownerOnly && accessMode === 'clerk';
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={(e) => handleNavClick(e, item)}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center min-h-[56px] py-1.5 text-[11px] font-semibold transition-colors ${
                    isActive ? 'text-[#0F766E]' : 'text-[#5B616A]'
                  }`
                }
              >
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {locked && (
                    <Lock className="h-2.5 w-2.5 text-[#D97706] absolute -top-1 -right-2" />
                  )}
                </div>
                <span className="mt-1">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      <PinLockModal />
    </div>
  );
};
