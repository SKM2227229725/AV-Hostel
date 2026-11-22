export interface OperationsDashboardData {
  scopeSummary: {
    propertyCount: number;
    propertyIds: string[];
  };
  metrics: {
    totalBeds: number;
    occupiedBeds: number;
    vacantBeds: number;
    occupancyRatePercentage: number;
    activeTenants: number;
    openComplaints: number;
    pendingMaintenanceTasks: number;
    todayArrivals: number;
    todayDepartures: number;
  };
  recentComplaints: Array<{
    id: string;
    complaintNumber: string;
    title: string;
    category: string;
    priority: string;
    status: string;
    propertyId: string;
    propertyName?: string;
    createdAt: Date;
  }>;
  recentMaintenanceTasks: Array<{
    id: string;
    title: string;
    priority: string;
    status: string;
    propertyId: string;
    propertyName?: string;
    costMinor?: number;
    createdAt: Date;
  }>;
}
