'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Card } from '../../design-system/Card';
import { Badge } from '../../design-system/Badge';
import { Button } from '../../design-system/Button';

export const PropertiesSection: React.FC = () => {
  const featuredProperties = [
    {
      title: 'Greenview Luxury Student Living',
      slug: 'greenview-luxury-student-living-koramangala',
      type: 'Co-Living',
      location: 'Koramangala, Bengaluru',
      rentDisplay: '₹8,500 – ₹16,000/mo',
      imageUrl: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80',
      amenities: ['High-Speed Wi-Fi', 'AC & Power Backup', '3-Time Meals', 'Biometric Access'],
      availableBeds: 6,
      totalBeds: 8,
      genderPolicy: 'Coed',
    },
    {
      title: 'St. Mary Elite Girls Residency',
      slug: 'st-mary-elite-girls-residency-indiranagar',
      type: 'Hostel',
      location: 'Indiranagar, Bengaluru',
      rentDisplay: '₹10,500 – ₹15,000/mo',
      imageUrl: 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800&q=80',
      amenities: ['24/7 Security & CCTV', 'Biometric Roll Call', 'Home-Style Meals', 'Doctor on Call'],
      availableBeds: 2,
      totalBeds: 3,
      genderPolicy: 'Girls',
    },
    {
      title: 'Allenite Scholars Residency',
      slug: 'allenite-scholars-residency-vigyan-nagar-kota',
      type: 'Hostel',
      location: 'Vigyan Nagar, Kota',
      rentDisplay: '₹9,000 – ₹14,000/mo',
      imageUrl: 'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=800&q=80',
      amenities: ['Satvik Veg Mess', 'Soundproof Study Cabins', 'Power Backup', 'Daily Laundry'],
      availableBeds: 3,
      totalBeds: 3,
      genderPolicy: 'Boys',
    },
  ];

  return (
    <section id="properties" className="bg-[#F5F9FD] py-14 sm:py-20 border-b border-[#D8E3EF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 sm:mb-12">
          <div>
            <Badge variant="brand" dot>
              Curated Accommodations
            </Badge>
            <h2 className="font-heading mt-2">
              Featured Living Spaces
            </h2>
            <p className="font-description text-[#20344D] mt-2 max-w-xl">
              Inspect confirmed room layouts, bed availability, and authentic photos across leading student educational centers.
            </p>
          </div>

          <Button href="/marketplace" variant="outline" size="md" arrowIcon>
            View All Verified Spaces
          </Button>
        </div>

        {/* 3 columns on wide desktop, 2 on tablet, 1 on mobile (§7.3) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {featuredProperties.map((prop) => (
            <Card
              key={prop.slug}
              variant="base"
              padding="none"
              rounded="card"
              className="overflow-hidden flex flex-col justify-between hover:border-[#1769AA]/40 transition-all duration-200"
            >
              <div>
                {/* Image Aspect Ratio Container */}
                <div className="relative w-full aspect-[16/10] bg-[#EAF3FB] overflow-hidden border-b border-[#D8E3EF]">
                  <Image
                    src={prop.imageUrl}
                    alt={prop.title}
                    fill
                    unoptimized
                    sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover transition-transform duration-300 hover:scale-103"
                  />
                  <div className="absolute top-3 left-3 flex gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-[#0B1F3A]/90 text-white backdrop-blur-xs">
                      {prop.type}
                    </span>
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-1 rounded-md bg-[#EAF3FB] text-[#1769AA] border border-[#D8E3EF]">
                      {prop.genderPolicy}
                    </span>
                  </div>
                  <div className="absolute bottom-3 right-3">
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-white/95 text-[#0B1F3A] border border-[#D8E3EF] shadow-2xs">
                      {prop.availableBeds}/{prop.totalBeds} Beds Free
                    </span>
                  </div>
                </div>

                {/* Card Content */}
                <div className="p-5 sm:p-6 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1769AA] flex items-center gap-1">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      {prop.location}
                    </span>
                    <span className="text-xs text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-medium">
                      Verified
                    </span>
                  </div>

                  <h3 className="font-subheading hover:text-[#1769AA] transition-colors line-clamp-1">
                    <Link href={`/marketplace/${prop.slug}`}>
                      {prop.title}
                    </Link>
                  </h3>

                  {/* Amenities Chips */}
                  <div className="pt-1 flex flex-wrap gap-1.5">
                    {prop.amenities.slice(0, 3).map((amenity) => (
                      <span
                        key={amenity}
                        className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#F5F9FD] text-[#20344D] border border-[#D8E3EF]"
                      >
                        {amenity}
                      </span>
                    ))}
                    {prop.amenities.length > 3 && (
                      <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-[#EAF3FB] text-[#1769AA]">
                        +{prop.amenities.length - 3}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Card Footer with Price and Action */}
              <div className="p-5 sm:p-6 pt-0 border-t border-[#D8E3EF] mt-2 flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-[#5A7184] block font-medium">
                    Starting from
                  </span>
                  <span className="text-base font-bold text-[#1769AA]">
                    {prop.rentDisplay}
                  </span>
                </div>

                <Link
                  href={`/marketplace/${prop.slug}`}
                  className="inline-flex items-center justify-center text-xs font-semibold px-4 py-2 rounded-lg bg-[#EAF3FB] hover:bg-[#1769AA] text-[#1769AA] hover:text-white transition-colors duration-150 min-h-[44px]"
                >
                  View Details →
                </Link>
              </div>
            </Card>
          ))}
        </div>

      </div>
    </section>
  );
};
