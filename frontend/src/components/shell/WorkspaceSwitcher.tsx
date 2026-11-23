'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useWorkspace } from '../../hooks/useWorkspace';
import { RoleKey } from '../../types/auth';

export const WorkspaceSwitcher: React.FC = () => {
  const {
    activeWorkspace,
    workspaces,
    availableRoles,
    activeRoleKey,
    isSwitching,
    switchWorkspace,
  } = useWorkspace();

  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const totalRoles = availableRoles.length;
  if (totalRoles === 0) return null;

  const currentRoleName = activeWorkspace?.roleName || 'Select Workspace';

  const handleSelect = async (roleKey: RoleKey) => {
    if (roleKey === activeRoleKey) {
      setIsOpen(false);
      return;
    }
    const success = await switchWorkspace(roleKey);
    if (success) {
      setIsOpen(false);
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => totalRoles > 1 && setIsOpen(!isOpen)}
        disabled={totalRoles <= 1 || isSwitching}
        className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold border transition-all min-h-[44px] ${
          totalRoles > 1
            ? 'bg-white hover:bg-[#F5F9FD] text-[#0B1F3A] border-[#D8E3EF] cursor-pointer shadow-2xs'
            : 'bg-[#F5F9FD] text-[#0B1F3A] border-[#D8E3EF] cursor-default'
        }`}
        title={totalRoles > 1 ? 'Click to switch active role workspace' : 'Single workspace role'}
      >
        <span className="w-2 h-2 rounded-full bg-[#1769AA] shrink-0" />
        <span className="truncate max-w-[140px] sm:max-w-[200px]">
          {isSwitching ? 'Switching...' : currentRoleName}
        </span>
        {totalRoles > 1 && (
          <svg
            className={`w-3.5 h-3.5 text-[#5A7184] transition-transform ${
              isOpen ? 'rotate-180' : ''
            }`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        )}
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 mt-1.5 w-64 bg-white rounded-xl shadow-lg border border-[#D8E3EF] py-1.5 z-50 animate-in fade-in slide-in-from-top-1">
          <div className="px-3.5 py-2 border-b border-[#D8E3EF]">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A7184]">
              Authorized Roles ({totalRoles})
            </p>
          </div>
          <div className="py-1">
            {workspaces.map((ws) => {
              const isSelected = ws.roleKey === activeRoleKey;
              return (
                <button
                  key={ws.roleKey}
                  onClick={() => handleSelect(ws.roleKey)}
                  disabled={isSwitching}
                  className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between transition-colors min-h-[44px] ${
                    isSelected
                      ? 'bg-[#EAF3FB] text-[#1769AA] font-bold'
                      : 'text-[#20344D] hover:bg-[#F5F9FD] hover:text-[#0B1F3A]'
                  }`}
                >
                  <div className="flex flex-col">
                    <span>{ws.roleName}</span>
                    <span className="text-[10px] text-[#5A7184] font-normal capitalize">
                      Scope: {ws.scopeType.replace('_', ' ')}
                    </span>
                  </div>
                  {isSelected && (
                    <svg className="w-4 h-4 text-[#1769AA]" fill="currentColor" viewBox="0 0 20 20">
                      <path
                        fillRule="evenodd"
                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
