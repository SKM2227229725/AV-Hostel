'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useAuth } from '@clerk/nextjs';
import { useWorkspace } from '../../../hooks/useWorkspace';
import { usePermissions } from '../../../hooks/usePermissions';
import { AppShell } from '../../../components/shell/AppShell';
import { auditApi } from '../../../lib/audit-api';
import {
  SanitizedAuditLog,
  AuditLogQueryOptions,
  AuditLogPaginationInfo,
} from '../../../types/audit';
import { ROLE_KEYS } from '../../../types/auth';
import { Badge } from '../../../design-system/Badge';
import { Button } from '../../../design-system/Button';
import { formatDate } from '../../../lib/format';

function AuditContent() {
  const { getToken } = useAuth();
  const { activeRoleKey } = useWorkspace();
  const { can } = usePermissions();

  const isAuthorized =
    can('audit.log.view') ||
    activeRoleKey === ROLE_KEYS.SUPER_ADMIN ||
    activeRoleKey === ROLE_KEYS.PLATFORM_MANAGER ||
    activeRoleKey === ROLE_KEYS.HOSTEL_OWNER;

  const [logs, setLogs] = useState<SanitizedAuditLog[]>([]);
  const [pagination, setPagination] = useState<AuditLogPaginationInfo>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });

  // Filter inputs
  const [actionQuery, setActionQuery] = useState('');
  const [entityTypeQuery, setEntityTypeQuery] = useState('');
  const [entityIdQuery, setEntityIdQuery] = useState('');
  const [startDateQuery, setStartDateQuery] = useState('');
  const [endDateQuery, setEndDateQuery] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Detail Modal
  const [activeLog, setActiveLog] = useState<SanitizedAuditLog | null>(null);

  const fetchLogs = useCallback(
    async (page = 1) => {
      if (!isAuthorized) {
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        setError(null);
        const token = await getToken();
        if (!token) return;

        const query: AuditLogQueryOptions = {
          page,
          limit: 20,
          action: actionQuery.trim() || undefined,
          entityType: entityTypeQuery.trim() || undefined,
          entityId: entityIdQuery.trim() || undefined,
          startDate: startDateQuery ? new Date(startDateQuery).toISOString() : undefined,
          endDate: endDateQuery ? new Date(endDateQuery).toISOString() : undefined,
        };

        const res = await auditApi.searchAuditLogs(token, query, activeRoleKey || undefined);
        setLogs(res.logs);
        setPagination(res.pagination);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to query audit logs.');
      } finally {
        setIsLoading(false);
      }
    },
    [getToken, activeRoleKey, isAuthorized, actionQuery, entityTypeQuery, entityIdQuery, startDateQuery, endDateQuery]
  );

  useEffect(() => {
    queueMicrotask(() => {
      fetchLogs(1);
    });
  }, [fetchLogs]);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLogs(1);
  };

  const handleResetFilters = () => {
    setActionQuery('');
    setEntityTypeQuery('');
    setEntityIdQuery('');
    setStartDateQuery('');
    setEndDateQuery('');
  };

  if (!isAuthorized) {
    return (
      <div className="bg-white p-12 rounded-2xl border border-[#D8E3EF] text-center space-y-4 max-w-xl mx-auto my-12">
        <div className="h-12 w-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto text-xl font-bold">
          🔒
        </div>
        <h2 className="text-xl font-bold text-[#0B1F3A]">Audit Trail Access Restricted</h2>
        <p className="text-xs text-[#5A7184]">
          System audit logs are strictly reserved for Super Administrators, Platform Managers, and authorized Property Owners. Your current role does not have audit inspection privileges.
        </p>
        <div className="pt-2">
          <Link
            href="/workspace"
            className="text-xs font-semibold px-4 py-2 rounded-xl bg-[#1769AA] text-white hover:bg-[#0B1F3A] transition-colors"
          >
            Return to Workspace
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-[#D8E3EF] shadow-xs">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-[#0B1F3A]">System Audit Logs</h1>
            <Badge variant="neutral">
              Immutable Trail
            </Badge>
          </div>
          <p className="text-sm text-[#5A7184] mt-1">
            Authoritative, append-only security and operational audit records with PII redaction (SRS §13.3, Table 20).
          </p>
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 flex justify-between items-center">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="font-bold text-red-800 hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Filter toolbar */}
      <form onSubmit={handleFilterSubmit} className="bg-white p-4 rounded-xl border border-[#D8E3EF] space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-[#5A7184] mb-1">Action:</label>
            <input
              type="text"
              value={actionQuery}
              onChange={(e) => setActionQuery(e.target.value)}
              placeholder="e.g. property.submit"
              className="w-full p-2 border border-[#D8E3EF] rounded-lg bg-[#FAFDFB]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#5A7184] mb-1">Entity Type:</label>
            <input
              type="text"
              value={entityTypeQuery}
              onChange={(e) => setEntityTypeQuery(e.target.value)}
              placeholder="e.g. Property, Booking"
              className="w-full p-2 border border-[#D8E3EF] rounded-lg bg-[#FAFDFB]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#5A7184] mb-1">Entity ID:</label>
            <input
              type="text"
              value={entityIdQuery}
              onChange={(e) => setEntityIdQuery(e.target.value)}
              placeholder="Record ID or MongoDB ID"
              className="w-full p-2 border border-[#D8E3EF] rounded-lg bg-[#FAFDFB]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#5A7184] mb-1">From Date:</label>
            <input
              type="date"
              value={startDateQuery}
              onChange={(e) => setStartDateQuery(e.target.value)}
              className="w-full p-2 border border-[#D8E3EF] rounded-lg bg-[#FAFDFB]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#5A7184] mb-1">To Date:</label>
            <input
              type="date"
              value={endDateQuery}
              onChange={(e) => setEndDateQuery(e.target.value)}
              className="w-full p-2 border border-[#D8E3EF] rounded-lg bg-[#FAFDFB]"
            />
          </div>
        </div>

        <div className="flex justify-between items-center pt-1 border-t border-[#D8E3EF] text-xs">
          <span className="text-[#5A7184]">
            Total Events: {pagination.total} records logged
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3 py-1.5 rounded-lg border border-[#D8E3EF] hover:bg-gray-50 font-semibold"
            >
              Reset
            </button>
            <Button type="submit" variant="primary" size="sm">
              Search Trail
            </Button>
          </div>
        </div>
      </form>

      {/* Logs Table */}
      {isLoading ? (
        <div className="bg-white p-12 rounded-2xl border border-[#D8E3EF] text-center text-[#5A7184]">
          <div className="animate-spin h-8 w-8 border-4 border-[#1769AA] border-t-transparent rounded-full mx-auto mb-4" />
          Querying audit logs...
        </div>
      ) : logs.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl border border-[#D8E3EF] text-center space-y-3">
          <div className="h-12 w-12 rounded-full bg-[#F4F7F5] flex items-center justify-center mx-auto text-[#1769AA] font-bold text-xl">
            📋
          </div>
          <h3 className="font-bold text-base text-[#0B1F3A]">No audit events found</h3>
          <p className="text-xs text-[#5A7184] max-w-sm mx-auto">
            No events match your current filter parameters within your authorized scope.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#D8E3EF] overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAFDFB] border-b border-[#D8E3EF] text-[#5A7184]">
                  <th className="p-3.5 font-bold">Timestamp</th>
                  <th className="p-3.5 font-bold">Actor & Role</th>
                  <th className="p-3.5 font-bold">Action</th>
                  <th className="p-3.5 font-bold">Entity</th>
                  <th className="p-3.5 font-bold">Scope</th>
                  <th className="p-3.5 font-bold">IP & Network</th>
                  <th className="p-3.5 font-bold text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8E3EF]">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F9FCFA] transition-colors">
                    <td className="p-3.5 whitespace-nowrap text-[#0B1F3A] font-medium">
                      {formatDate(log.occurredAt)}
                    </td>
                    <td className="p-3.5">
                      <div className="font-bold text-[#0B1F3A]">
                        {log.actor?.displayName || log.actorId}
                      </div>
                      <div className="text-[10px] text-[#5A7184] font-mono">
                        {log.activeRole}
                      </div>
                    </td>
                    <td className="p-3.5">
                      <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-[#EAF3FB] text-[#1769AA]">
                        {log.action}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <span className="font-bold text-[#0B1F3A] block">{log.entityType}</span>
                      <span className="font-mono text-[10px] text-[#5A7184]">{log.entityId}</span>
                    </td>
                    <td className="p-3.5 text-[#5A7184]">
                      {log.scope || 'platform_all'}
                    </td>
                    <td className="p-3.5 text-[10px] text-[#5A7184] font-mono">
                      {log.ip || 'internal'}
                    </td>
                    <td className="p-3.5 text-right whitespace-nowrap">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setActiveLog(log)}
                      >
                        Inspect Diff
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex justify-between items-center p-4 border-t border-[#D8E3EF] text-xs text-[#5A7184]">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => fetchLogs(pagination.page - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => fetchLogs(pagination.page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Inspect Event Modal */}
      {activeLog && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 space-y-4 shadow-xl border border-[#D8E3EF] max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex justify-between items-start border-b border-[#D8E3EF] pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#1769AA]">
                    Event #{activeLog.id}
                  </span>
                  <Badge variant="forest">
                    {activeLog.action}
                  </Badge>
                </div>
                <h2 className="text-base font-bold text-[#0B1F3A] mt-1">
                  {activeLog.entityType} ({activeLog.entityId})
                </h2>
              </div>
              <button
                onClick={() => setActiveLog(null)}
                className="text-gray-400 hover:text-gray-600 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            {/* Event Metadata */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 bg-[#FAFDFB] rounded-xl border border-[#D8E3EF] text-[#5A7184]">
              <div>
                <span className="block font-semibold text-[#0B1F3A]">Actor</span>
                {activeLog.actor?.displayName || activeLog.actorId}
              </div>
              <div>
                <span className="block font-semibold text-[#0B1F3A]">Active Role</span>
                <span className="font-mono">{activeLog.activeRole}</span>
              </div>
              <div>
                <span className="block font-semibold text-[#0B1F3A]">Occurred At</span>
                {formatDate(activeLog.occurredAt)}
              </div>
              <div>
                <span className="block font-semibold text-[#0B1F3A]">Scope</span>
                <span className="font-mono">{activeLog.scope || 'platform_all'}</span>
              </div>
              <div>
                <span className="block font-semibold text-[#0B1F3A]">IP Address</span>
                <span className="font-mono">{activeLog.ip || 'N/A'}</span>
              </div>
              <div>
                <span className="block font-semibold text-[#0B1F3A]">Request ID</span>
                <span className="font-mono">{activeLog.requestId || 'N/A'}</span>
              </div>
            </div>

            {activeLog.reason && (
              <div className="p-3 bg-[#EAF3FB] rounded-xl text-[#1769AA]">
                <span className="font-bold block mb-1">Reason / Notes:</span>
                <p>{activeLog.reason}</p>
              </div>
            )}

            {/* State Diffs (Before vs After) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-[#0B1F3A]">State Snapshots (PII Redacted)</h4>
                <span className="text-[10px] text-[#5A7184]">Sensory keys masked as [REDACTED]</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="font-semibold text-[#5A7184] block">Before State:</span>
                  <pre className="p-3 bg-[#0B1F3A] text-[#A3E635] font-mono text-[11px] rounded-xl overflow-x-auto max-h-60">
                    {activeLog.before ? JSON.stringify(activeLog.before, null, 2) : '// No previous state recorded'}
                  </pre>
                </div>

                <div className="space-y-1">
                  <span className="font-semibold text-[#5A7184] block">After State:</span>
                  <pre className="p-3 bg-[#0B1F3A] text-[#A3E635] font-mono text-[11px] rounded-xl overflow-x-auto max-h-60">
                    {activeLog.after ? JSON.stringify(activeLog.after, null, 2) : '// No updated state recorded'}
                  </pre>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-[#D8E3EF]">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setActiveLog(null)}
              >
                Close Inspector
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AuditPage() {
  return (
    <AppShell>
      <AuditContent />
    </AppShell>
  );
}
