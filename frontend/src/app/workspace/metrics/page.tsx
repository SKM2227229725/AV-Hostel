'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@clerk/nextjs';
import { AppShell } from '@/components/shell/AppShell';
import { useWorkspace } from '@/hooks/useWorkspace';
import { Card } from '@/design-system/Card';
import { Button } from '@/design-system/Button';
import { operationsApi } from '@/lib/operations-api';
import { ROLE_KEYS } from '@/types/auth';

export default function MarketplaceMetricsPage() {
  const { getToken } = useAuth();
  const { activeRoleKey } = useWorkspace();
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMetrics = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const token = (await getToken()) || '';
      const dashboardData = await operationsApi.dashboard.getDashboard(
        token,
        undefined,
        activeRoleKey || undefined
      );
      setData(dashboardData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load marketplace operations metrics.');
    } finally {
      setLoading(false);
    }
  }, [getToken, activeRoleKey]);

  useEffect(() => {
    fetchMetrics();
  }, [fetchMetrics]);

  const metrics = data?.metrics || {
    totalBeds: 0,
    occupiedBeds: 0,
    vacantBeds: 0,
    occupancyRatePercentage: 0,
    activeTenants: 0,
    openComplaints: 0,
    pendingMaintenanceTasks: 0,
    todayArrivals: 0,
    todayDepartures: 0,
  };

  const scopeSummary = data?.scopeSummary || {
    propertyCount: 0,
    propertyIds: [],
  };

  return (
    <AppShell>
      <div className="space-y-8 max-w-7xl mx-auto px-4 sm:px-6 py-6 font-sans">
        {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[#D8E3EF] pb-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider bg-[#0B1F3A] text-white">
              Telemetry & Analytics
            </span>
            <span className="text-xs text-[#5A7184] font-mono">Scope: Municipal Marketplace Operations</span>
          </div>
          <h1 className="text-3xl font-black text-[#0B1F3A] tracking-tight">
            Marketplace Metrics & City Telemetry
          </h1>
          <p className="text-sm text-[#5A7184] mt-1">
            Real-time occupancy rates, student housing inventory, resident inflows, and operational task volume.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={fetchMetrics}
            disabled={loading}
          >
            🔄 Refresh Metrics
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between">
          <span>⚠️ {error}</span>
          <button onClick={() => setError(null)} className="text-rose-600 font-bold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card variant="base" padding="md" rounded="card" className="border border-[#D8E3EF]">
          <span className="text-xs font-bold text-[#1769AA] uppercase tracking-wider">
            Properties in Scope
          </span>
          <div className="text-3xl font-black text-[#0B1F3A] mt-2">
            {loading ? '...' : scopeSummary.propertyCount}
          </div>
          <p className="text-xs text-[#5A7184] mt-1">
            Hostel facilities registered in municipal authority
          </p>
        </Card>

        <Card variant="base" padding="md" rounded="card" className="border border-[#D8E3EF]">
          <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider">
            Bed Inventory & Occupancy
          </span>
          <div className="text-3xl font-black text-[#0B1F3A] mt-2">
            {loading ? '...' : `${metrics.occupancyRatePercentage}%`}
          </div>
          <p className="text-xs text-[#5A7184] mt-1">
            {metrics.occupiedBeds} occupied / {metrics.totalBeds} total beds ({metrics.vacantBeds} vacant)
          </p>
        </Card>

        <Card variant="base" padding="md" rounded="card" className="border border-[#D8E3EF]">
          <span className="text-xs font-bold text-sky-600 uppercase tracking-wider">
            Active Residents
          </span>
          <div className="text-3xl font-black text-[#0B1F3A] mt-2">
            {loading ? '...' : metrics.activeTenants}
          </div>
          <p className="text-xs text-[#5A7184] mt-1">
            Verified students residing across hostels
          </p>
        </Card>

        <Card variant="base" padding="md" rounded="card" className="border border-[#D8E3EF]">
          <span className="text-xs font-bold text-amber-600 uppercase tracking-wider">
            Operational Workload
          </span>
          <div className="text-3xl font-black text-[#0B1F3A] mt-2">
            {loading ? '...' : metrics.openComplaints + metrics.pendingMaintenanceTasks}
          </div>
          <p className="text-xs text-[#5A7184] mt-1">
            {metrics.openComplaints} open complaints • {metrics.pendingMaintenanceTasks} maintenance tasks
          </p>
        </Card>
      </div>

      {/* Daily Movements & Occupancy Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card variant="base" padding="lg" rounded="card" className="border border-[#D8E3EF] space-y-4">
          <div className="flex items-center justify-between border-b border-[#D8E3EF] pb-3">
            <h3 className="font-bold text-base text-[#0B1F3A]">Today&apos;s Resident Movements</h3>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-[#5A7184]">
              Daily Roll Call
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-100">
              <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
                Arrivals / Move-Ins Today
              </span>
              <div className="text-2xl font-black text-emerald-950 mt-1">
                {loading ? '...' : metrics.todayArrivals}
              </div>
              <p className="text-[11px] text-emerald-700 mt-1">Confirmed student check-ins scheduled</p>
            </div>

            <div className="p-4 rounded-lg bg-rose-50 border border-rose-100">
              <span className="text-xs font-bold text-rose-800 uppercase tracking-wider">
                Departures / Move-Outs Today
              </span>
              <div className="text-2xl font-black text-rose-950 mt-1">
                {loading ? '...' : metrics.todayDepartures}
              </div>
              <p className="text-[11px] text-rose-700 mt-1">Scheduled room inspection & check-outs</p>
            </div>
          </div>
        </Card>

        <Card variant="base" padding="lg" rounded="card" className="border border-[#D8E3EF] space-y-4">
          <div className="flex items-center justify-between border-b border-[#D8E3EF] pb-3">
            <h3 className="font-bold text-base text-[#0B1F3A]">Occupancy Ratio</h3>
            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-sky-50 text-[#1769AA]">
              Capacity Meter
            </span>
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex justify-between text-xs font-semibold text-[#0B1F3A]">
              <span>Occupied ({metrics.occupiedBeds} beds)</span>
              <span>Vacant ({metrics.vacantBeds} beds)</span>
            </div>

            <div className="w-full bg-slate-100 rounded-full h-4 overflow-hidden flex border border-[#D8E3EF]">
              <div
                className="bg-[#1769AA] h-full transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, metrics.occupancyRatePercentage))}%` }}
              />
              <div
                className="bg-emerald-400 h-full transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(0, 100 - metrics.occupancyRatePercentage))}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs text-[#5A7184] pt-1">
              <span>Overall Utilization: {metrics.occupancyRatePercentage}%</span>
              <span>Total Available Capacity: {metrics.totalBeds} Beds</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Quick Navigation Hub */}
      <Card variant="base" padding="lg" rounded="card" className="border border-[#D8E3EF] space-y-4">
        <h3 className="font-bold text-base text-[#0B1F3A] border-b border-[#D8E3EF] pb-3">
          Municipal Governance & Operational Hubs
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <Button href="/workspace/verifications" variant="secondary" size="md" className="justify-center">
            🏢 Property Verifications Queue
          </Button>
          <Button href="/workspace/owner-kyc" variant="secondary" size="md" className="justify-center">
            🛡️ Owner KYC Compliance Audits
          </Button>
          <Button href="/workspace/support" variant="secondary" size="md" className="justify-center">
            🎫 Municipal Support Desk
          </Button>
          <Button href="/workspace/audit" variant="secondary" size="md" className="justify-center">
            📜 Immutable Audit Log Stream
          </Button>
        </div>
      </Card>
      </div>
    </AppShell>
  );
}
