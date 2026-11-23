'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@clerk/nextjs';
import { AppShell } from '../../../components/shell/AppShell';
import { useWorkspace } from '../../../hooks/useWorkspace';
import { usePermissions } from '../../../hooks/usePermissions';
import { adminApi } from '../../../lib/admin-api';
import { PlatformManagerSummary, AdminUserListItem } from '../../../types/admin';
import { Card } from '../../../design-system/Card';
import { Badge } from '../../../design-system/Badge';
import { Button } from '../../../design-system/Button';
import { formatDate } from '../../../lib/format';

const AVAILABLE_PERMISSIONS = [
  { key: 'property.verification.approve', label: 'Property Listing Verifications & Approvals' },
  { key: 'property.verification.reject', label: 'Property Listing Rejections & Feedback' },
  { key: 'property.verification.view', label: 'View City Property Submissions' },
  { key: 'owner.onboarding.manage', label: 'Owner KYC & Commercial Onboarding Review' },
  { key: 'operations.complaint.manage', label: 'Municipal Complaints & Issue Triage' },
  { key: 'audit.log.view', label: 'City Operational Audit Log Inspection' },
];

export default function PlatformManagersPage() {
  const { getToken } = useAuth();
  const { isSuperAdmin } = usePermissions();

  const [managers, setManagers] = useState<PlatformManagerSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [cityFilter, setCityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'active' | 'suspended' | 'pending' | ''>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Delegation Modal State
  const [showModal, setShowModal] = useState(false);
  const [registeredUsers, setRegisteredUsers] = useState<AdminUserListItem[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [formEmail, setFormEmail] = useState('');
  const [formDisplayName, setFormDisplayName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formClerkId, setFormClerkId] = useState('');
  const [formCities, setFormCities] = useState('Bengaluru');
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([
    'property.verification.approve',
    'property.verification.reject',
    'owner.onboarding.manage',
    'operations.complaint.manage',
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadRegisteredUsers = useCallback(async () => {
    setIsLoadingUsers(true);
    try {
      const token = await getToken();
      if (!token) return;
      const res = await adminApi.listUsers(token, { limit: 100 });
      setRegisteredUsers(res.users);
    } catch {
      // Non-blocking
    } finally {
      setIsLoadingUsers(false);
    }
  }, [getToken]);

  const fetchManagers = useCallback(async () => {
    if (!isSuperAdmin) return;
    setIsLoading(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Authentication session required.');

      const res = await adminApi.listPlatformManagers(token, {
        page: currentPage,
        limit: 15,
        city: cityFilter.trim() || undefined,
        status: statusFilter || undefined,
      });

      setManagers(res.managers);
      setTotal(res.pagination.total);
      setTotalPages(res.pagination.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to retrieve platform managers.');
    } finally {
      setIsLoading(false);
    }
  }, [getToken, isSuperAdmin, currentPage, cityFilter, statusFilter]);

  useEffect(() => {
    void fetchManagers();
    void loadRegisteredUsers();
  }, [fetchManagers, loadRegisteredUsers]);

  const handleSelectUser = (userId: string) => {
    setSelectedUserId(userId);
    if (!userId) {
      setFormEmail('');
      setFormDisplayName('');
      setFormPhone('');
      setFormClerkId('');
      return;
    }
    const found = registeredUsers.find((u) => u.id === userId);
    if (found) {
      setFormEmail(found.email);
      setFormDisplayName(found.displayName);
      setFormPhone(found.phone || '');
      setFormClerkId(found.clerkUserId || '');
    }
  };

  const handleTogglePermission = (key: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]
    );
  };

  const handleCreateManager = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formEmail.trim() || !formDisplayName.trim() || !formCities.trim()) {
      alert('Please fill out all required fields: Email, Name, and Assigned Cities.');
      return;
    }

    const citiesList = formCities
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    if (citiesList.length === 0) {
      alert('At least one assigned city is required.');
      return;
    }

    setIsSubmitting(true);
    setActionSuccess(null);
    setError(null);

    try {
      const token = await getToken();
      if (!token) throw new Error('Authentication session required.');

      const grants = selectedPermissions.map((permKey) => ({
        permissionKey: permKey,
        effect: 'allow' as const,
      }));

      await adminApi.createPlatformManager(token, {
        email: formEmail.trim().toLowerCase(),
        displayName: formDisplayName.trim(),
        phone: formPhone.trim() || undefined,
        clerkUserId: formClerkId.trim() || undefined,
        assignedCities: citiesList,
        permissions: grants,
      });

      setActionSuccess(`Successfully delegated Platform Manager "${formDisplayName}" for ${citiesList.join(', ')}.`);
      setShowModal(false);
      setSelectedUserId('');
      setFormEmail('');
      setFormDisplayName('');
      setFormPhone('');
      setFormClerkId('');
      setFormCities('Bengaluru');
      await fetchManagers();
      await loadRegisteredUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delegate platform manager.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (m: PlatformManagerSummary) => {
    const nextIsActive = !m.assignment.isActive;
    const actionLabel = nextIsActive ? 'activate' : 'deactivate';

    if (!window.confirm(`Are you sure you want to ${actionLabel} delegated access for "${m.displayName}"?`)) {
      return;
    }

    setUpdatingId(m.id);
    setActionSuccess(null);
    setError(null);

    try {
      const token = await getToken();
      if (!token) throw new Error('Authentication session required.');

      await adminApi.updatePlatformManager(token, m.id, {
        isActive: nextIsActive,
      });

      setActionSuccess(`Platform Manager "${m.displayName}" status updated.`);
      await fetchManagers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update manager status.');
    } finally {
      setUpdatingId(null);
    }
  };

  if (!isSuperAdmin) {
    return (
      <AppShell>
        <Card variant="base" padding="lg" rounded="card" className="text-center py-12 space-y-4">
          <span className="text-4xl block">🛡️</span>
          <h2 className="text-xl font-bold text-[#0B1F3A]">Super Admin Restricted Area</h2>
          <p className="text-xs text-[#5A7184] max-w-md mx-auto">
            Delegating platform managers and municipal scope governance requires an active Super Admin role with platform_all scope.
          </p>
          <div className="pt-2">
            <Button href="/workspace" variant="primary" size="sm">
              Return to Workspace
            </Button>
          </div>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 mb-1.5">
              <Badge variant="navy">Governance & Scopes</Badge>
              <span className="text-xs text-[#5A7184] font-mono">Scope: platform_all</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1F3A] tracking-tight">
              Platform Managers & Municipal Scopes
            </h1>
            <p className="text-xs sm:text-sm text-[#20344D]">
              Delegate city-level authority scopes, KYC audit review, and localized property verification permissions.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Button onClick={() => setShowModal(true)} variant="primary" size="md">
              + Delegate Platform Manager
            </Button>
          </div>
        </div>

        {/* Feedback Banners */}
        {actionSuccess && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center justify-between">
            <span>✅ {actionSuccess}</span>
            <button onClick={() => setActionSuccess(null)} className="font-bold text-sm">✕</button>
          </div>
        )}
        {error && (
          <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center justify-between">
            <span>⚠️ {error}</span>
            <button onClick={() => setError(null)} className="font-bold text-sm">✕</button>
          </div>
        )}

        {/* Filters */}
        <Card variant="tint" padding="md" rounded="card">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="filter-city" className="block text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A] mb-1">
                Filter by Assigned City
              </label>
              <input
                id="filter-city"
                type="text"
                value={cityFilter}
                onChange={(e) => {
                  setCityFilter(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="e.g. Bengaluru, Kota, Delhi..."
                className="w-full px-3.5 py-2 text-xs rounded-lg border border-[#D8E3EF] bg-white text-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#1769AA]"
              />
            </div>
            <div>
              <label htmlFor="filter-status" className="block text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A] mb-1">
                Account Status
              </label>
              <select
                id="filter-status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as any);
                  setCurrentPage(1);
                }}
                className="w-full px-3.5 py-2 text-xs rounded-lg border border-[#D8E3EF] bg-white text-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#1769AA]"
              >
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="suspended">Suspended</option>
                <option value="pending">Pending</option>
              </select>
            </div>
          </div>
        </Card>

        {/* Managers Table */}
        <Card variant="base" padding="none" rounded="card" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#20344D]">
              <thead className="bg-[#F5F9FD] border-b border-[#D8E3EF] text-[11px] font-bold text-[#0B1F3A] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Manager Identity</th>
                  <th className="py-3 px-4">Assigned Cities</th>
                  <th className="py-3 px-4">Granted Permissions</th>
                  <th className="py-3 px-4">Assignment Status</th>
                  <th className="py-3 px-4">Created</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8E3EF]">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-[#5A7184]">
                      <div className="w-8 h-8 border-3 border-[#1769AA] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                      Loading Platform Managers...
                    </td>
                  </tr>
                ) : managers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-[#5A7184] space-y-2">
                      <span className="text-3xl block">🏛️</span>
                      <p className="font-semibold text-[#0B1F3A]">No Platform Managers Delegated</p>
                      <p className="text-xs">No Platform Managers have been assigned to municipal city scopes yet.</p>
                      <div className="pt-2">
                        <Button onClick={() => setShowModal(true)} variant="primary" size="sm">
                          + Delegate First Manager
                        </Button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  managers.map((m) => (
                    <tr key={m.id} className="hover:bg-[#F5F9FD]/60 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-[#EAF3FB] text-[#1769AA] font-bold flex items-center justify-center shrink-0 border border-[#D8E3EF]">
                            {m.displayName.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-bold text-[#0B1F3A] block">{m.displayName}</span>
                            <span className="text-[11px] text-[#5A7184] font-mono block">{m.email}</span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          {m.assignment.scopeIds.map((city) => (
                            <span
                              key={city}
                              className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#EAF3FB] text-[#1769AA] border border-[#D8E3EF]"
                            >
                              📍 {city}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="text-[11px] font-semibold text-[#0B1F3A]">
                          {m.permissions?.length || 0} explicit grants
                        </span>
                        <div className="text-[10px] text-[#5A7184] truncate max-w-xs">
                          {m.permissions?.map((p) => p.permissionKey.split('.').pop()).join(', ')}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full capitalize ${
                            m.assignment.isActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {m.assignment.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-[11px] text-[#5A7184]">
                        {formatDate(m.createdAt)}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <Button
                          onClick={() => handleToggleActive(m)}
                          disabled={updatingId === m.id}
                          variant={m.assignment.isActive ? 'outline' : 'primary'}
                          size="sm"
                        >
                          {updatingId === m.id
                            ? 'Saving...'
                            : m.assignment.isActive
                            ? 'Deactivate'
                            : 'Activate'}
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="p-4 border-t border-[#D8E3EF] bg-white flex items-center justify-between text-xs text-[#5A7184]">
              <span>
                Page <strong className="text-[#0B1F3A]">{currentPage}</strong> of{' '}
                <strong className="text-[#0B1F3A]">{totalPages}</strong> ({total} total managers)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage <= 1 || isLoading}
                  variant="outline"
                  size="sm"
                >
                  ← Previous
                </Button>
                <Button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage >= totalPages || isLoading}
                  variant="outline"
                  size="sm"
                >
                  Next →
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Delegate Modal */}
        {showModal && (
          <div className="fixed inset-0 z-50 bg-[#0B1F3A]/40 backdrop-blur-xs flex items-center justify-center p-4">
            <Card variant="base" padding="lg" rounded="card" className="w-full max-w-lg space-y-5">
              <div className="flex items-center justify-between border-b border-[#D8E3EF] pb-3">
                <h3 className="text-base font-bold text-[#0B1F3A]">
                  Delegate New Platform Manager
                </h3>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="text-gray-400 hover:text-gray-600 font-bold"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateManager} className="space-y-4 text-xs">
                {/* Registered User Quick Selector */}
                <div className="bg-[#EAF3FB] p-3.5 rounded-xl border border-[#D8E3EF] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="registered-user-select" className="block text-[11px] font-bold uppercase tracking-wider text-[#1769AA]">
                      Choose from Registered Users
                    </label>
                    {isLoadingUsers && (
                      <span className="text-[10px] text-[#5A7184] animate-pulse">
                        Loading accounts...
                      </span>
                    )}
                  </div>
                  <select
                    id="registered-user-select"
                    value={selectedUserId}
                    onChange={(e) => handleSelectUser(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[#D8E3EF] bg-white text-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#1769AA]"
                  >
                    <option value="">-- Select an existing user (or type manually below) --</option>
                    {registeredUsers.map((u) => {
                      const isAlreadyManager = managers.some(
                        (m) => m.email.toLowerCase() === u.email.toLowerCase() && m.assignment.isActive
                      );
                      return (
                        <option key={u.id} value={u.id} disabled={isAlreadyManager}>
                          {u.displayName} ({u.email}) {isAlreadyManager ? '— [Active Manager]' : ''}
                        </option>
                      );
                    })}
                  </select>
                  <p className="text-[10px] text-[#5A7184]">
                    Selecting a registered user auto-populates their email, name, phone, and Clerk account link.
                  </p>
                </div>

                <div>
                  <label htmlFor="form-email" className="block text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A] mb-1">
                    Email Address *
                  </label>
                  <input
                    id="form-email"
                    type="email"
                    required
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="pm.bengaluru@avhostel.internal"
                    className="w-full px-3.5 py-2 rounded-lg border border-[#D8E3EF] text-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#1769AA]"
                  />
                </div>

                <div>
                  <label htmlFor="form-display-name" className="block text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A] mb-1">
                    Full Name *
                  </label>
                  <input
                    id="form-display-name"
                    type="text"
                    required
                    value={formDisplayName}
                    onChange={(e) => setFormDisplayName(e.target.value)}
                    placeholder="e.g. Ramesh Kumar"
                    className="w-full px-3.5 py-2 rounded-lg border border-[#D8E3EF] text-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#1769AA]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="form-phone" className="block text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A] mb-1">
                      Phone Number
                    </label>
                    <input
                      id="form-phone"
                      type="text"
                      value={formPhone}
                      onChange={(e) => setFormPhone(e.target.value)}
                      placeholder="+919876543210"
                      className="w-full px-3.5 py-2 rounded-lg border border-[#D8E3EF] text-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#1769AA]"
                    />
                  </div>
                  <div>
                    <label htmlFor="form-clerk-id" className="block text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A] mb-1">
                      Clerk User ID (Optional)
                    </label>
                    <input
                      id="form-clerk-id"
                      type="text"
                      value={formClerkId}
                      onChange={(e) => setFormClerkId(e.target.value)}
                      placeholder="user_..."
                      className="w-full px-3.5 py-2 rounded-lg border border-[#D8E3EF] text-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#1769AA]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="form-cities" className="block text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A] mb-1">
                    Assigned Cities (Comma-separated) *
                  </label>
                  <input
                    id="form-cities"
                    type="text"
                    required
                    value={formCities}
                    onChange={(e) => setFormCities(e.target.value)}
                    placeholder="Bengaluru, Pune, Kota"
                    className="w-full px-3.5 py-2 rounded-lg border border-[#D8E3EF] text-[#0B1F3A] focus:outline-none focus:ring-2 focus:ring-[#1769AA]"
                  />
                  <span className="text-[10px] text-[#5A7184] mt-1 block">
                    Manager will be strictly scoped to properties and verification queues in these cities.
                  </span>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A] mb-2">
                    Explicit Permission Grants (SRS §5.3)
                  </label>
                  <div className="space-y-2 border border-[#D8E3EF] rounded-lg p-3 bg-[#F5F9FD]">
                    {AVAILABLE_PERMISSIONS.map((perm) => (
                      <label key={perm.key} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedPermissions.includes(perm.key)}
                          onChange={() => handleTogglePermission(perm.key)}
                          className="rounded text-[#1769AA] focus:ring-[#1769AA]"
                        />
                        <span className="text-xs text-[#0B1F3A] font-medium">{perm.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-3 border-t border-[#D8E3EF]">
                  <Button
                    type="button"
                    onClick={() => setShowModal(false)}
                    variant="outline"
                    size="sm"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    variant="primary"
                    size="sm"
                  >
                    {isSubmitting ? 'Delegating...' : 'Confirm Delegation'}
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
