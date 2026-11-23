'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Button } from '../../design-system/Button';
import { APP_NAME } from '../../config/site';
import { Badge } from '../../design-system/Badge';

export const HeroSection: React.FC = () => {
  return (
    <section className="bg-white pt-10 sm:pt-14 pb-14 sm:pb-20 border-b border-[#D8E3EF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          
          {/* Left Editorial Copy (7 cols on desktop) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2">
              <Badge variant="brand" dot>
                Verified Student Accommodations
              </Badge>
            </div>

            <h1 className="font-heading leading-[1.12]">
              Deliberately Designed Student Living Spaces.
            </h1>

            <p className="font-description max-w-xl text-[#20344D]">
              Discover verified hostels, PG residences, and student co-living spaces with real-time bed inventory, transparent rent pricing, and verified warden oversight across prime educational hubs.
            </p>

            {/* CTA Group with >= 44px touch targets */}
            <div className="pt-2 flex flex-wrap items-center gap-3 sm:gap-4">
              <Button href="/marketplace" variant="primary" size="lg" arrowIcon>
                Browse Available Beds
              </Button>
              <Button href="#properties" variant="secondary" size="lg">
                View Featured Hostels
              </Button>
            </div>

            {/* Restrained Value Pillars (§7.4) */}
            <div className="pt-6 border-t border-[#D8E3EF] grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-3.5 rounded-lg bg-[#F5F9FD] border border-[#D8E3EF]">
                <div className="text-xs font-bold text-[#0B1F3A] uppercase tracking-wider">
                  Bed-Level Clarity
                </div>
                <div className="text-xs text-[#20344D] mt-1">
                  Pick specific rooms & bed codes with confirmed dimensions.
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#F5F9FD] border border-[#D8E3EF]">
                <div className="text-xs font-bold text-[#0B1F3A] uppercase tracking-wider">
                  Warden Oversight
                </div>
                <div className="text-xs text-[#20344D] mt-1">
                  On-site night roll calls, visitor gate-passes & security.
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#F5F9FD] border border-[#D8E3EF]">
                <div className="text-xs font-bold text-[#0B1F3A] uppercase tracking-wider">
                  Verified Offline Rent
                </div>
                <div className="text-xs text-[#20344D] mt-1">
                  Direct UPI and bank transfer logs verified with zero fees.
                </div>
              </div>
            </div>
          </div>

          {/* Right Real Photography Container (5 cols on desktop) */}
          <div className="lg:col-span-5">
            <div className="relative w-full aspect-[4/3] sm:aspect-[16/11] lg:aspect-[4/3] rounded-xl overflow-hidden border border-[#D8E3EF] shadow-sm bg-[#F5F9FD]">
              <Image
                src="/images/hero-study-lounge.jpg"
                alt={`${APP_NAME} modern student accommodation study lounge`}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 40vw"
                className="object-cover object-center"
              />
              <div className="absolute bottom-3 left-3 right-3 bg-white/95 backdrop-blur-xs p-3 rounded-lg border border-[#D8E3EF] text-xs flex items-center justify-between">
                <div>
                  <span className="font-semibold text-[#0B1F3A] block">
                    Greenview Luxury Student Living
                  </span>
                  <span className="text-[11px] text-[#5A7184]">
                    Koramangala, Bengaluru
                  </span>
                </div>
                <Link
                  href="/marketplace/greenview-luxury-student-living-koramangala"
                  className="text-xs font-bold text-[#1769AA] hover:text-[#13568C] px-2.5 py-1 rounded bg-[#EAF3FB] border border-[#D8E3EF]"
                >
                  View Space →
                </Link>
              </div>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
};
