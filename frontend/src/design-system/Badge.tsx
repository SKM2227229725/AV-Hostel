import React from 'react';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: 'brand' | 'navy' | 'neutral' | 'outline' | 'lime' | 'forest';
  size?: 'sm' | 'md';
  dot?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'brand',
  size = 'md',
  dot = false,
}) => {
  const sizeClasses = {
    sm: 'text-[11px] px-2.5 py-0.5',
    md: 'text-xs px-3 py-1',
  };

  // Brand tokens (§7.1)
  const variantClasses = {
    brand: 'bg-[#EAF3FB] text-[#1769AA] border border-[#D8E3EF] font-semibold',
    navy: 'bg-[#0B1F3A] text-white font-medium',
    neutral: 'bg-[#F5F9FD] text-[#20344D] border border-[#D8E3EF] font-medium',
    outline: 'border border-[#D8E3EF] text-[#20344D] bg-white font-medium',
    // Backward-compat aliases:
    lime: 'bg-[#EAF3FB] text-[#1769AA] border border-[#D8E3EF] font-semibold',
    forest: 'bg-[#0B1F3A] text-white font-medium',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full uppercase tracking-wider ${sizeClasses[size]} ${variantClasses[variant]}`}
    >
      {dot && (
        <span className="w-1.5 h-1.5 rounded-full bg-[#1769AA] shrink-0" />
      )}
      {children}
    </span>
  );
};
