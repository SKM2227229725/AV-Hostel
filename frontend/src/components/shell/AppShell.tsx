'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth, UserButton, SignOutButton } from '@clerk/nextjs';
import { useWorkspace } from '../../hooks/useWorkspace';
import { Logo } from '../../design-system/Logo';
import { WorkspaceSwitcher } from './WorkspaceSwitcher';
import { RoleBadge } from './RoleBadge';
import { RoleSelectorModal } from './RoleSelectorModal';
import { ROLE_KEYS, RoleKey } from '../../types/auth';
import { notificationApi } from '../../lib/notification-api';

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const pathname = usePathname();
  const { getToken, isSignedIn } = useAuth();
  const { activeRoleKey, isLoading, error, clearError } = useWorkspace();
  const [unreadCount, setUnreadCount] = useState<number>(0);

  useEffect(() => {
    let isMounted = true;
    async function loadUnreadCount() {
      if (!isSignedIn) return;
      try {
        const token = await getToken();
        if (!token) return;
        const res = await notificationApi.getUnreadCount(token, activeRoleKey || undefined);
        if (isMounted && res && typeof res.unreadCount === 'number') {
          setUnreadCount(res.unreadCount);
        }
      } catch {
        // Silently catch background badge polling errors
      }
    }

    loadUnreadCount();
    return () => {
      isMounted = false;
    };
  }, [getToken, isSignedIn, activeRoleKey, pathname]);

  // Navigation items dynamically populated based on active role context
  const getNavItems = (role: RoleKey | null) => {
    switch (role) {
      case ROLE_KEYS.HOSTEL_OWNER:
        return [
          { label: 'Overview', href: '/workspace' },
          { label: 'Properties & Inventory', href: '/workspace/properties' },
          { label: 'Owner KYC & Profile', href: '/workspace/owner/profile' },
          { label: 'Bookings', href: '/workspace/bookings' },
          { label: 'Enquiries', href: '/workspace/enquiries' },
          { label: 'Visits', href: '/workspace/visits' },
          { label: 'Tenants & KYC', href: '/workspace/tenants' },
          { label: 'Bed Allocations', href: '/workspace/allocations' },
          { label: 'Rental Agreements', href: '/workspace/agreements' },
          { label: 'Finances & Invoices', href: '/workspace/finance' },
          { label: 'Operations & Maintenance', href: '/workspace/operations' },
          { label: 'Notice Board', href: '/workspace/notices' },
          { label: 'Visitor Passes', href: '/workspace/visitors' },
          { label: 'Roll Call Attendance', href: '/workspace/attendance' },
          { label: 'Move-Out Requests', href: '/workspace/move-out' },
          { label: 'Audit Logs', href: '/workspace/audit' },
          { label: 'Help & Support', href: '/workspace/support' },
        ];
      case ROLE_KEYS.PROPERTY_MANAGER_WARDEN:
        return [
          { label: 'Warden Dashboard', href: '/workspace' },
          { label: 'Tenants & KYC', href: '/workspace/tenants' },
          { label: 'Bed Allocations', href: '/workspace/allocations' },
          { label: 'Rental Agreements', href: '/workspace/agreements' },
          { label: 'Finances & Dues', href: '/workspace/finance' },
          { label: 'Operations & Complaints', href: '/workspace/operations' },
          { label: 'Notice Board', href: '/workspace/notices' },
          { label: 'Daily Roll Call', href: '/workspace/attendance' },
          { label: 'Visitor Passes', href: '/workspace/visitors' },
          { label: 'Move-Out Inspections', href: '/workspace/move-out' },
          { label: 'Help & Support', href: '/workspace/support' },
        ];
      case ROLE_KEYS.PLATFORM_MANAGER:
        return [
          { label: 'City Operations', href: '/workspace' },
          { label: 'Property Verifications', href: '/workspace/verifications' },
          { label: 'Owner KYC Review', href: '/workspace/owner-kyc' },
          { label: 'Marketplace Metrics', href: '/workspace/metrics' },
          { label: 'Support Tickets', href: '/workspace/support' },
          { label: 'System Audit Logs', href: '/workspace/audit' },
        ];
      case ROLE_KEYS.SUPER_ADMIN:
        return [
          { label: 'Super Admin Overview', href: '/workspace' },
          { label: 'User Directory', href: '/workspace/users' },
          { label: 'Platform Managers', href: '/workspace/platform-managers' },
          { label: 'Property Verifications', href: '/workspace/verifications' },
          { label: 'Owner KYC Review', href: '/workspace/owner-kyc' },
          { label: 'Marketplace Metrics', href: '/workspace/metrics' },
          { label: 'System Audit Logs', href: '/workspace/audit' },
          { label: 'Support Tickets', href: '/workspace/support' },
          { label: 'Platform Settings', href: '/workspace/settings' },
        ];
      case ROLE_KEYS.STUDENT_TENANT:
      default:
        return [
          { label: 'My Resident Hub', href: '/workspace' },
          { label: 'Explore Hostels', href: '/marketplace' },
          { label: 'Saved Favorites', href: '/workspace/saved' },
          { label: 'My Bookings', href: '/workspace/bookings' },
          { label: 'My Enquiries', href: '/workspace/enquiries' },
          { label: 'My Visits', href: '/workspace/visits' },
          { label: 'My Stay & Bed', href: '/workspace/allocations' },
          { label: 'Rental Agreement', href: '/workspace/agreements' },
          { label: 'Resident Documents', href: '/workspace/documents' },
          { label: 'Rent & Invoices', href: '/workspace/finance' },
          { label: 'Complaints & Requests', href: '/workspace/operations' },
          { label: 'Notice Board', href: '/workspace/notices' },
          { label: 'Visitor Passes', href: '/workspace/visitors' },
          { label: 'My Attendance', href: '/workspace/attendance' },
          { label: 'Move-Out Request', href: '/workspace/move-out' },
          { label: 'Help & Support', href: '/workspace/support' },
        ];
    }
  };

  const navItems = getNavItems(activeRoleKey);

  return (
    <div className="min-h-screen bg-[#F5F9FD] flex flex-col text-[#20344D]">
      {/* Role Selection Modal for multi-role users on first load */}
      <RoleSelectorModal />

      {/* Top Application Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-[#D8E3EF] shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Left: Brand + Role Badge */}
          <div className="flex items-center gap-3 sm:gap-4">
            <Logo size="sm" showBadge={false} />
            <div className="hidden sm:block h-5 w-px bg-[#D8E3EF]" />
            <RoleBadge roleKey={activeRoleKey} size="sm" />
          </div>

          {/* Right: Notification Bell + Workspace Switcher + Profile + UserButton */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Notification Bell */}
            <Link
              href="/workspace/notifications"
              className={`relative p-2 rounded-lg transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center ${
                pathname === '/workspace/notifications'
                  ? 'bg-[#1769AA] text-white'
                  : 'text-[#20344D] hover:text-[#1769AA] hover:bg-[#EAF3FB]'
              }`}
              title="Notifications"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                />
              </svg>
              {unreadCount > 0 && (
                <span className="absolute 1 top-1 right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-[#1769AA] text-[9px] font-bold text-white ring-2 ring-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>

            <WorkspaceSwitcher />

            <Link
              href="/workspace/profile"
              className={`text-xs font-semibold px-3 py-2 rounded-lg transition-colors min-h-[44px] flex items-center ${
                pathname === '/workspace/profile'
                  ? 'bg-[#1769AA] text-white'
                  : 'bg-[#EAF3FB] text-[#0B1F3A] hover:bg-[#D8E3EF]'
              }`}
            >
              Profile
            </Link>

            <Link
              href="/"
              className="hidden md:inline-flex items-center text-xs font-medium text-[#5A7184] hover:text-[#1769AA] px-2.5 py-2 transition-colors min-h-[44px]"
            >
              Public Site ↗
            </Link>

            <div className="h-5 w-px bg-[#D8E3EF] hidden sm:block" />

            <div className="flex items-center gap-2">
              <UserButton />
              <SignOutButton>
                <button
                  className="hidden sm:inline-flex items-center text-xs font-semibold text-[#5A7184] hover:text-[#0B1F3A] border border-[#D8E3EF] px-3 py-1.5 rounded-lg hover:bg-[#F5F9FD] transition min-h-[36px]"
                  title="Sign out of current session"
                >
                  Sign Out
                </button>
              </SignOutButton>
            </div>
          </div>
        </div>

        {/* Sub-navigation Bar for Active Role Context */}
        <nav className="bg-[#FFFFFF] border-t border-[#D8E3EF] overflow-x-auto scrollbar-none">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-1 sm:gap-2 h-12">
            {navItems.map((item) => {
              const isActive =
                item.href === pathname || (item.href === '/workspace' && pathname === '/workspace');
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`text-xs whitespace-nowrap px-3.5 py-1.5 rounded-lg font-medium transition-all ${
                    isActive
                      ? 'bg-[#1769AA] text-white font-semibold shadow-xs'
                      : 'text-[#20344D] hover:text-[#0B1F3A] hover:bg-[#EAF3FB]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Global Error Banner */}
      {error && (
        <div className="bg-red-50 border-b border-red-200 text-red-800 px-4 py-2.5 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2 max-w-5xl mx-auto w-full">
            <svg className="w-4 h-4 shrink-0 text-red-600" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                clipRule="evenodd"
              />
            </svg>
            <span>{error}</span>
          </div>
          <button
            onClick={clearError}
            className="text-red-700 hover:text-red-900 font-bold px-2 py-0.5 text-sm"
          >
            ×
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {isLoading ? (
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-3 border-[#1769AA]/20 border-t-[#1769AA] rounded-full animate-spin" />
              <span className="text-xs font-semibold text-[#0B1F3A] tracking-wide">
                Syncing workspace identity...
              </span>
            </div>
          </div>
        ) : (
          children
        )}
      </main>
    </div>
  );
};
