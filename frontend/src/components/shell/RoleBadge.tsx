import React from 'react';
import { RoleKey, ROLE_KEYS } from '../../types/auth';

interface RoleBadgeProps {
  roleKey: RoleKey | null | undefined;
  size?: 'sm' | 'md';
}

export const RoleBadge: React.FC<RoleBadgeProps> = ({ roleKey, size = 'md' }) => {
  if (!roleKey) return null;

  const sizeClasses = {
    sm: 'text-[10px] px-2.5 py-0.5',
    md: 'text-xs px-3 py-1',
  };

  switch (roleKey) {
    case ROLE_KEYS.SUPER_ADMIN:
      return (
        <span
          className={`inline-flex items-center gap-1.5 font-bold rounded-full bg-[#0B1F3A] text-white border border-[#D8E3EF] uppercase tracking-wider ${sizeClasses[size]}`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#87BCE6]" />
          Super Admin
        </span>
      );

    case ROLE_KEYS.PLATFORM_MANAGER:
      return (
        <span
          className={`inline-flex items-center gap-1.5 font-bold rounded-full bg-[#1769AA] text-white border border-[#D8E3EF] uppercase tracking-wider ${sizeClasses[size]}`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#EAF3FB]" />
          Platform Manager
        </span>
      );

    case ROLE_KEYS.HOSTEL_OWNER:
      return (
        <span
          className={`inline-flex items-center gap-1.5 font-bold rounded-full bg-[#EAF3FB] text-[#0B1F3A] border border-[#D8E3EF] uppercase tracking-wider ${sizeClasses[size]}`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#1769AA]" />
          Hostel Owner
        </span>
      );

    case ROLE_KEYS.PROPERTY_MANAGER_WARDEN:
      return (
        <span
          className={`inline-flex items-center gap-1.5 font-bold rounded-full bg-[#F5F9FD] text-[#0B1F3A] border border-[#D8E3EF] uppercase tracking-wider ${sizeClasses[size]}`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#2F80C3]" />
          Warden / Manager
        </span>
      );

    case ROLE_KEYS.STUDENT_TENANT:
    default:
      return (
        <span
          className={`inline-flex items-center gap-1.5 font-bold rounded-full bg-[#EAF3FB] text-[#1769AA] border border-[#D8E3EF] uppercase tracking-wider ${sizeClasses[size]}`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#1769AA]" />
          Resident / Tenant
        </span>
      );
  }
};
