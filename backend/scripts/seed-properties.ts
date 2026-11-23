import mongoose, { Types } from 'mongoose';
import { connectDatabase } from '../src/database';
import { RoleModel } from '../src/database/models/access-control/Role';
import { UserModel } from '../src/database/models/users/User';
import { UserRoleAssignmentModel } from '../src/database/models/access-control/UserRoleAssignment';
import { OwnerProfileModel } from '../src/database/models/owners/OwnerProfile';
import { PropertyModel, IPropertyMedia } from '../src/database/models/properties/Property';
import { BuildingModel } from '../src/database/models/inventory/Building';
import { FloorModel } from '../src/database/models/inventory/Floor';
import { RoomModel } from '../src/database/models/inventory/Room';
import { BedModel } from '../src/database/models/inventory/Bed';
import { ROLE_KEYS, SYSTEM_ROLES } from '../src/authorization/types';

interface PropertySeedData {
  name: string;
  slug: string;
  address: string;
  locality: string;
  city: string;
  coordinates: [number, number]; // [lng, lat]
  propertyType: 'hostel' | 'pg' | 'apartment' | 'co_living';
  genderCategory: 'boys' | 'girls' | 'coed';
  description: string;
  rules: string[];
  amenities: string[];
  images: Array<{
    assetId: string;
    caption: string;
    isCover: boolean;
  }>;
  buildings: Array<{
    name: string;
    code: string;
    floors: Array<{
      name: string;
      level: number;
      rooms: Array<{
        roomNumber: string;
        sharingType: 'single' | 'double' | 'triple';
        capacity: number;
        amenities: string[];
        beds: Array<{
          bedCode: string;
          status: 'available' | 'occupied';
          rentAmountMinor: number;
          depositAmountMinor: number;
        }>;
      }>;
    }>;
  }>;
}

const SEED_PROPERTIES: PropertySeedData[] = [
  {
    name: 'Greenview Luxury Student Living',
    slug: 'greenview-luxury-student-living-koramangala',
    address: '42, 80 Feet Road, 4th Block, Koramangala',
    locality: 'Koramangala',
    city: 'Bengaluru',
    coordinates: [77.6245, 12.9352],
    propertyType: 'co_living',
    genderCategory: 'coed',
    description:
      'Premier student co-living space located in the heart of Koramangala. Features ergonomically furnished rooms, dedicated silent study zones, chef-curated nutritious meals, high-speed fiber internet, and 24/7 biometric security.',
    rules: [
      'Gates close strictly at 11:00 PM on weekdays, 12:00 AM on weekends.',
      'Visitors are permitted in common recreation and study areas only up to 8:00 PM.',
      'Quiet study hours in corridors and rooms from 11:00 PM to 6:00 AM.',
      'Consumption or possession of alcohol, cigarettes, or prohibited substances is strictly forbidden.',
      'Prior written permission via warden portal required for overnight leave.',
    ],
    amenities: [
      'High-Speed Wi-Fi',
      'Air Conditioning',
      'Power Backup 24/7',
      'Nutritious 3-Time Meals',
      'Biometric Access Control',
      'CCTV Surveillance',
      'Daily Housekeeping',
      'Launderette & Drying Area',
      'Silent Study Lounge',
      'Attached Geyser Bathrooms',
      'Gym & Recreation Zone',
    ],
    images: [
      {
        assetId: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=1200&q=80',
        caption: 'Modern exterior and entrance lounge',
        isCover: true,
      },
      {
        assetId: 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=1200&q=80',
        caption: 'Premium air-conditioned student suite',
        isCover: false,
      },
      {
        assetId: 'https://images.unsplash.com/photo-1517502884422-41eaead166d4?auto=format&fit=crop&w=1200&q=80',
        caption: 'Co-working study hall and library space',
        isCover: false,
      },
    ],
    buildings: [
      {
        name: 'Tower Alpha',
        code: 'TA',
        floors: [
          {
            name: 'Ground Floor',
            level: 0,
            rooms: [
              {
                roomNumber: 'G-01',
                sharingType: 'single',
                capacity: 1,
                amenities: ['Attached Bathroom', 'Balcony', 'AC', 'Study Table', 'Smart Wardrobe'],
                beds: [
                  {
                    bedCode: 'G01-A',
                    status: 'available',
                    rentAmountMinor: 1600000, // ₹16,000/month
                    depositAmountMinor: 3200000, // ₹32,000
                  },
                ],
              },
              {
                roomNumber: 'G-02',
                sharingType: 'double',
                capacity: 2,
                amenities: ['Attached Bathroom', 'Geyser', 'Study Tables', 'Dual Wardrobes'],
                beds: [
                  {
                    bedCode: 'G02-A',
                    status: 'occupied',
                    rentAmountMinor: 1100000, // ₹11,000/month
                    depositAmountMinor: 2200000,
                  },
                  {
                    bedCode: 'G02-B',
                    status: 'available',
                    rentAmountMinor: 1100000,
                    depositAmountMinor: 2200000,
                  },
                ],
              },
            ],
          },
          {
            name: 'First Floor',
            level: 1,
            rooms: [
              {
                roomNumber: '101',
                sharingType: 'double',
                capacity: 2,
                amenities: ['Attached Bathroom', 'AC', 'Balcony', 'Geyser'],
                beds: [
                  {
                    bedCode: '101-A',
                    status: 'available',
                    rentAmountMinor: 1250000,
                    depositAmountMinor: 2500000,
                  },
                  {
                    bedCode: '101-B',
                    status: 'available',
                    rentAmountMinor: 1250000,
                    depositAmountMinor: 2500000,
                  },
                ],
              },
              {
                roomNumber: '102',
                sharingType: 'triple',
                capacity: 3,
                amenities: ['Attached Bathroom', 'Geyser', 'Three Study Desks'],
                beds: [
                  {
                    bedCode: '102-A',
                    status: 'occupied',
                    rentAmountMinor: 850000,
                    depositAmountMinor: 1700000,
                  },
                  {
                    bedCode: '102-B',
                    status: 'available',
                    rentAmountMinor: 850000,
                    depositAmountMinor: 1700000,
                  },
                  {
                    bedCode: '102-C',
                    status: 'available',
                    rentAmountMinor: 850000,
                    depositAmountMinor: 1700000,
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    name: 'St. Mary Elite Girls Residency',
    slug: 'st-mary-elite-girls-residency-indiranagar',
    address: '15, 12th Main Road, HAL 2nd Stage, Indiranagar',
    locality: 'Indiranagar',
    city: 'Bengaluru',
    coordinates: [77.6412, 12.9719],
    propertyType: 'hostel',
    genderCategory: 'girls',
    description:
      'Safe, modern, and vibrant girls residency situated close to Indiranagar metro station. Equipped with female security personnel around the clock, CCTV monitoring, biometric attendance, organic home-cooked meals, and on-call medical assistance.',
    rules: [
      'Night curfew: 10:00 PM strictly for tenant safety.',
      'Male visitors are restricted to the visitor lobby on the ground floor only.',
      'Roll-call attendance taken daily at 10:15 PM by the resident warden.',
      'No loud music or gatherings after 10:30 PM.',
      'Keep personal valuables locked in provided wardrobes.',
    ],
    amenities: [
      '24/7 Security & CCTV',
      'Biometric Roll Call',
      'High-Speed Wi-Fi',
      'Doctor on Call',
      'Home-Style Veg & Non-Veg Meals',
      'Washing Machines & Laundry',
      'RO Drinking Water',
      'Power Backup',
      'Terrace Garden & Yoga Space',
    ],
    images: [
      {
        assetId: 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=1200&q=80',
        caption: 'Spacious well-lit bedroom with study desk',
        isCover: true,
      },
      {
        assetId: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=1200&q=80',
        caption: 'Common dining hall and lounge',
        isCover: false,
      },
    ],
    buildings: [
      {
        name: 'Main Block',
        code: 'MB',
        floors: [
          {
            name: 'First Floor',
            level: 1,
            rooms: [
              {
                roomNumber: 'F1-01',
                sharingType: 'single',
                capacity: 1,
                amenities: ['Attached Washroom', 'AC', 'Balcony', 'Geyser', 'Study Desk'],
                beds: [
                  {
                    bedCode: 'F101-A',
                    status: 'available',
                    rentAmountMinor: 1500000, // ₹15,000
                    depositAmountMinor: 3000000,
                  },
                ],
              },
              {
                roomNumber: 'F1-02',
                sharingType: 'double',
                capacity: 2,
                amenities: ['Attached Washroom', 'Geyser', 'Individual Desks'],
                beds: [
                  {
                    bedCode: 'F102-A',
                    status: 'available',
                    rentAmountMinor: 1050000, // ₹10,500
                    depositAmountMinor: 2100000,
                  },
                  {
                    bedCode: 'F102-B',
                    status: 'occupied',
                    rentAmountMinor: 1050000,
                    depositAmountMinor: 2100000,
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    name: 'Allenite Scholars Residency',
    slug: 'allenite-scholars-residency-vigyan-nagar-kota',
    address: 'Plot 18, Road No. 2, Vigyan Nagar',
    locality: 'Vigyan Nagar',
    city: 'Kota',
    coordinates: [75.8458, 25.1388],
    propertyType: 'hostel',
    genderCategory: 'boys',
    description:
      'Dedicated academic environment designed for students preparing for JEE & NEET in Kota. Located within 5 minutes walking distance of major coaching institutes. Features soundproof study cabins, pure vegetarian satvik mess, laundry service, and 24/7 power backup.',
    rules: [
      'Strict academic silence maintained in corridors 24/7.',
      'Night roll call at 10:00 PM; late entry requires coaching batch schedule card verification.',
      'No non-vegetarian food, tobacco, or alcohol allowed inside premises.',
      'Visitor entry prohibited in rooms; meet guests in the administrative reception area.',
      'Compulsory room cleaning during daily morning housekeeping hours.',
    ],
    amenities: [
      'Pure Vegetarian Satvik Mess',
      'Soundproof Study Cabins',
      'Power Backup 24/7',
      'In-House Doubt Clearing Space',
      'Daily Laundry Service',
      'CCTV on all corridors',
      'Doctor on Call',
      'High-Speed Wi-Fi for Online Classes',
    ],
    images: [
      {
        assetId: 'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=1200&q=80',
        caption: 'Organized student bedroom with academic desk and shelves',
        isCover: true,
      },
      {
        assetId: 'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=1200&q=80',
        caption: 'Quiet individual study room',
        isCover: false,
      },
    ],
    buildings: [
      {
        name: 'Block A',
        code: 'BA',
        floors: [
          {
            name: 'Ground Floor',
            level: 0,
            rooms: [
              {
                roomNumber: 'A-101',
                sharingType: 'single',
                capacity: 1,
                amenities: ['Split AC', 'Ergonomic Chair', 'Study Desk', 'Attached Bath'],
                beds: [
                  {
                    bedCode: 'A101-1',
                    status: 'available',
                    rentAmountMinor: 1400000, // ₹14,000/month
                    depositAmountMinor: 1400000,
                  },
                ],
              },
              {
                roomNumber: 'A-102',
                sharingType: 'double',
                capacity: 2,
                amenities: ['Desert Cooler', 'Twin Desks', 'Attached Washroom'],
                beds: [
                  {
                    bedCode: 'A102-1',
                    status: 'available',
                    rentAmountMinor: 900000, // ₹9,000/month
                    depositAmountMinor: 900000,
                  },
                  {
                    bedCode: 'A102-2',
                    status: 'available',
                    rentAmountMinor: 900000,
                    depositAmountMinor: 900000,
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    name: 'North Campus Heritage Girls PG',
    slug: 'north-campus-heritage-girls-pg-delhi',
    address: '88, Bungalow Road, Kamla Nagar, Near North Campus DU',
    locality: 'Kamla Nagar',
    city: 'Delhi',
    coordinates: [77.2084, 28.6811],
    propertyType: 'pg',
    genderCategory: 'girls',
    description:
      'Premier PG accommodation for Delhi University students, located 500 meters from Hansraj and Kirori Mal College. Offers hygienic North & South Indian meals, air conditioning, automatic lift, high-speed Wi-Fi, and 3-tier security.',
    rules: [
      'Gate timing: 9:30 PM. Exceptions only with prior warden notification.',
      'Visitors allowed in lounge between 10:00 AM and 7:00 PM.',
      'Keep common dining and pantry areas clean after use.',
      'No smoking or substance consumption permitted anywhere on the property.',
    ],
    amenities: [
      'Air Conditioning',
      'Wi-Fi with Backup ISP',
      '3 Nutritious Meals Daily',
      'Elevator / Lift',
      'RO Water Dispensers',
      'Electronic Biometric Lock',
      'Launderette Services',
      'Attached Bathrooms with Geysers',
    ],
    images: [
      {
        assetId: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80',
        caption: 'Boutique residential student living room',
        isCover: true,
      },
      {
        assetId: 'https://images.unsplash.com/photo-1540518614846-7ede433c4ef4?auto=format&fit=crop&w=1200&q=80',
        caption: 'Bright bedroom with storage and workstation',
        isCover: false,
      },
    ],
    buildings: [
      {
        name: 'Heritage Wing',
        code: 'HW',
        floors: [
          {
            name: 'Second Floor',
            level: 2,
            rooms: [
              {
                roomNumber: '201',
                sharingType: 'double',
                capacity: 2,
                amenities: ['AC', 'Attached Bath', 'Geyser', 'Balcony DU View'],
                beds: [
                  {
                    bedCode: '201-L',
                    status: 'available',
                    rentAmountMinor: 1350000, // ₹13,500
                    depositAmountMinor: 2700000,
                  },
                  {
                    bedCode: '201-R',
                    status: 'available',
                    rentAmountMinor: 1350000,
                    depositAmountMinor: 2700000,
                  },
                ],
              },
              {
                roomNumber: '202',
                sharingType: 'triple',
                capacity: 3,
                amenities: ['AC', 'Attached Bath', 'Geyser', '3 Storage Wardrobes'],
                beds: [
                  {
                    bedCode: '202-A',
                    status: 'available',
                    rentAmountMinor: 950000, // ₹9,500
                    depositAmountMinor: 1900000,
                  },
                  {
                    bedCode: '202-B',
                    status: 'occupied',
                    rentAmountMinor: 950000,
                    depositAmountMinor: 1900000,
                  },
                  {
                    bedCode: '202-C',
                    status: 'available',
                    rentAmountMinor: 950000,
                    depositAmountMinor: 1900000,
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    name: 'Cyber City Executive Co-Living',
    slug: 'cyber-city-executive-co-living-gurugram',
    address: 'Phase 3, Sector 24, Near Moulsari Avenue Metro',
    locality: 'DLF Phase 3',
    city: 'Gurugram',
    coordinates: [77.1025, 28.4986],
    propertyType: 'co_living',
    genderCategory: 'coed',
    description:
      'Modern, upscale co-living hub designed for young working professionals, interns, and postgraduate scholars. Walking distance from Cyber City IT hubs and Rapid Metro. Features gaming zones, high-speed fiber internet, housekeeping, and social community events.',
    rules: [
      '24/7 entry with RFID smart card access.',
      'Visitors must register with identity proof at reception before entering suites.',
      'Smoking strictly permitted only in designated open terrace smoking area.',
      'Maintain decorum and respect other residents in work-from-home zones.',
    ],
    amenities: [
      'High-Speed 300 Mbps Wi-Fi',
      'Coworking Stations & Phone Booths',
      'Smart TV & Gaming Lounge (PS5)',
      'Buffet Breakfast & Dinner',
      'In-House Cafeteria',
      'Daily Housekeeping',
      'Covered Parking',
      'Power Backup 100%',
      'Keyless Digital Door Locks',
    ],
    images: [
      {
        assetId: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80',
        caption: 'Luxury studio bedroom suite',
        isCover: true,
      },
      {
        assetId: 'https://images.unsplash.com/photo-1527192491265-7e15c55b1ed2?auto=format&fit=crop&w=1200&q=80',
        caption: 'Community coworking space and lounge',
        isCover: false,
      },
    ],
    buildings: [
      {
        name: 'Nexus Tower',
        code: 'NT',
        floors: [
          {
            name: 'Third Floor',
            level: 3,
            rooms: [
              {
                roomNumber: '301',
                sharingType: 'single',
                capacity: 1,
                amenities: ['Work Desk', 'King Single Bed', 'Smart TV', 'AC', 'Private Bath'],
                beds: [
                  {
                    bedCode: '301-A',
                    status: 'available',
                    rentAmountMinor: 1800000, // ₹18,000/month
                    depositAmountMinor: 3600000,
                  },
                ],
              },
              {
                roomNumber: '302',
                sharingType: 'double',
                capacity: 2,
                amenities: ['AC', 'Dual Desks', 'Attached Bath', 'Geyser'],
                beds: [
                  {
                    bedCode: '302-A',
                    status: 'available',
                    rentAmountMinor: 1200000, // ₹12,000/month
                    depositAmountMinor: 2400000,
                  },
                  {
                    bedCode: '302-B',
                    status: 'available',
                    rentAmountMinor: 1200000,
                    depositAmountMinor: 2400000,
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    name: 'Symbiosis Haven Student Living',
    slug: 'symbiosis-haven-student-living-viman-nagar-pune',
    address: 'Near Dutta Mandir Chowk, Viman Nagar',
    locality: 'Viman Nagar',
    city: 'Pune',
    coordinates: [73.9143, 18.5679],
    propertyType: 'hostel',
    genderCategory: 'coed',
    description:
      'Vibrant student hostel in Viman Nagar, Pune, located minutes away from Symbiosis International University campuses. Offers modern double and triple sharing rooms, nutritious multi-cuisine meals, campus shuttle service, gym, and high-speed Wi-Fi.',
    rules: [
      'Gates close at 10:30 PM. Entry after curfew requires prior digital warden approval.',
      'Zero tolerance policy for ragging, bullying, or discrimination.',
      'Visitors allowed in ground floor cafeteria between 9:00 AM and 8:00 PM.',
      'Alcohol, drugs, and smoking strictly prohibited on all floors.',
    ],
    amenities: [
      'Campus Shuttle Service',
      'High-Speed Wi-Fi',
      '4 Meals Daily (Breakfast, Lunch, Snacks, Dinner)',
      'Fitness Gym & Table Tennis',
      'Attached Bathrooms with Solar Geyser',
      'CCTV & 24/7 Wardens',
      'Housekeeping & Laundry Service',
      'Study Hall with Printing Facility',
    ],
    images: [
      {
        assetId: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80',
        caption: 'Contemporary student room with natural lighting',
        isCover: true,
      },
      {
        assetId: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=1200&q=80',
        caption: 'Collaborative student study and recreation hall',
        isCover: false,
      },
    ],
    buildings: [
      {
        name: 'Block Sunrise',
        code: 'BS',
        floors: [
          {
            name: 'First Floor',
            level: 1,
            rooms: [
              {
                roomNumber: 'S-101',
                sharingType: 'double',
                capacity: 2,
                amenities: ['Solar Hot Water', 'AC', 'Individual Wardrobes', 'Study Desks'],
                beds: [
                  {
                    bedCode: 'S101-1',
                    status: 'available',
                    rentAmountMinor: 1150000, // ₹11,500/month
                    depositAmountMinor: 2300000,
                  },
                  {
                    bedCode: 'S101-2',
                    status: 'occupied',
                    rentAmountMinor: 1150000,
                    depositAmountMinor: 2300000,
                  },
                ],
              },
              {
                roomNumber: 'S-102',
                sharingType: 'triple',
                capacity: 3,
                amenities: ['Solar Hot Water', 'Attached Washroom', 'Study Desks'],
                beds: [
                  {
                    bedCode: 'S102-1',
                    status: 'available',
                    rentAmountMinor: 800000, // ₹8,000/month
                    depositAmountMinor: 1600000,
                  },
                  {
                    bedCode: 'S102-2',
                    status: 'available',
                    rentAmountMinor: 800000,
                    depositAmountMinor: 1600000,
                  },
                  {
                    bedCode: 'S102-3',
                    status: 'available',
                    rentAmountMinor: 800000,
                    depositAmountMinor: 1600000,
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];

async function seed() {
  console.log('🚀 Starting AV-Hostel Property & Inventory Database Seeding...');
  await connectDatabase();
  console.log(`Connected to MongoDB database: "${mongoose.connection.name}"`);

  // 1. Ensure System Roles exist
  console.log('\n--- 1. Ensuring System Roles ---');
  const roleEntries = Object.values(SYSTEM_ROLES);
  for (const r of roleEntries) {
    const existing = await RoleModel.findOne({ key: r.key });
    if (!existing) {
      await RoleModel.create({
        key: r.key,
        name: r.name,
        description: r.description,
        isSystemRole: true,
      });
      console.log(`Created system role: ${r.key} (${r.name})`);
    } else {
      console.log(`System role already exists: ${r.key}`);
    }
  }

  const ownerRole = await RoleModel.findOne({ key: ROLE_KEYS.HOSTEL_OWNER });
  if (!ownerRole) {
    throw new Error('Hostel Owner role could not be resolved or created.');
  }

  // 2. Ensure Seed Owner User & Profile
  console.log('\n--- 2. Ensuring Seed Owner Profile ---');
  let ownerUser = await UserModel.findOne({ email: 'owner.demo@avhostel.com' });
  if (!ownerUser) {
    ownerUser = await UserModel.create({
      clerkUserId: 'user_seed_owner_av_demo_01',
      email: 'owner.demo@avhostel.com',
      phone: '+919876543210',
      displayName: 'Rajesh Sharma',
      status: 'active',
      lastSeenAt: new Date(),
    });
    console.log(`Created demo owner user: ${ownerUser.displayName} (${ownerUser._id})`);
  } else {
    console.log(`Found existing demo owner user: ${ownerUser.displayName} (${ownerUser._id})`);
  }

  // Ensure role assignment
  const existingRoleAssignment = await UserRoleAssignmentModel.findOne({
    userId: ownerUser._id,
    roleId: ownerRole._id,
  });
  if (!existingRoleAssignment) {
    await UserRoleAssignmentModel.create({
      userId: ownerUser._id,
      roleId: ownerRole._id,
      scopeType: 'owned_property',
      scopeIds: [],
      isActive: true,
    });
    console.log('Assigned hostel_owner role to demo owner user.');
  }

  // Ensure OwnerProfile
  let ownerProfile = await OwnerProfileModel.findOne({ userId: ownerUser._id });
  if (!ownerProfile) {
    ownerProfile = await OwnerProfileModel.create({
      userId: ownerUser._id,
      businessName: 'Sharma Hospitality & Student Residences',
      contact: {
        phone: '+919876543210',
        alternatePhone: '+919876543211',
        email: 'owner.demo@avhostel.com',
        address: '100 Feet Ring Road, BTM 2nd Stage',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560076',
      },
      verificationStatus: 'verified',
      documentRefs: [],
    });
    console.log(`Created OwnerProfile: ${ownerProfile.businessName}`);
  } else {
    console.log(`Found existing OwnerProfile: ${ownerProfile.businessName}`);
  }

  // 3. Seed Properties & Inventory
  console.log('\n--- 3. Seeding Properties, Buildings, Floors, Rooms & Beds ---');
  let totalPropertiesSeeded = 0;
  let totalBedsSeeded = 0;

  for (const pData of SEED_PROPERTIES) {
    // Check if property with slug already exists
    let property = await PropertyModel.findOne({ slug: pData.slug });

    if (property) {
      console.log(`Property already exists: "${pData.name}" (${pData.slug}) — Updating status to active/verified.`);
      property.status = 'active';
      property.verificationStatus = 'verified';
      property.publishedAt = property.publishedAt || new Date();
      await property.save();
    } else {
      property = await PropertyModel.create({
        ownerId: ownerUser._id,
        name: pData.name,
        slug: pData.slug,
        address: pData.address,
        locality: pData.locality,
        city: pData.city,
        geo: {
          type: 'Point',
          coordinates: pData.coordinates,
        },
        propertyType: pData.propertyType,
        genderCategory: pData.genderCategory,
        description: pData.description,
        rules: pData.rules,
        amenities: pData.amenities,
        media: pData.images.map((img) => ({
          assetId: img.assetId,
          category: 'image',
          caption: img.caption,
          isCover: img.isCover,
          uploadedAt: new Date(),
        })),
        status: 'active',
        verificationStatus: 'verified',
        submittedAt: new Date(),
        publishedAt: new Date(),
        isDeleted: false,
      });
      totalPropertiesSeeded++;
      console.log(`✅ Created property: "${property.name}" in ${property.city} (ID: ${property._id})`);
    }

    // Now seed Building -> Floor -> Room -> Bed hierarchy
    for (const bData of pData.buildings) {
      let building = await BuildingModel.findOne({
        propertyId: property._id,
        name: bData.name,
      });

      if (!building) {
        building = await BuildingModel.create({
          propertyId: property._id,
          name: bData.name,
          code: bData.code,
          isDeleted: false,
        });
        console.log(`  🏢 Created building: ${building.name} (${building.code})`);
      }

      for (const fData of bData.floors) {
        let floor = await FloorModel.findOne({
          propertyId: property._id,
          buildingId: building._id,
          level: fData.level,
        });

        if (!floor) {
          floor = await FloorModel.create({
            propertyId: property._id,
            buildingId: building._id,
            name: fData.name,
            level: fData.level,
            isDeleted: false,
          });
          console.log(`    🪜 Created floor: ${floor.name} (Level ${floor.level})`);
        }

        for (const rData of fData.rooms) {
          let room = await RoomModel.findOne({
            propertyId: property._id,
            floorId: floor._id,
            roomNumber: rData.roomNumber,
          });

          if (!room) {
            room = await RoomModel.create({
              propertyId: property._id,
              buildingId: building._id,
              floorId: floor._id,
              roomNumber: rData.roomNumber,
              sharingType: rData.sharingType,
              capacity: rData.capacity,
              amenities: rData.amenities,
              isDeleted: false,
            });
            console.log(`      🚪 Created room: ${room.roomNumber} (${room.sharingType}, cap: ${room.capacity})`);
          }

          for (const bedData of rData.beds) {
            let bed = await BedModel.findOne({
              propertyId: property._id,
              roomId: room._id,
              bedCode: bedData.bedCode,
            });

            if (!bed) {
              bed = await BedModel.create({
                propertyId: property._id,
                roomId: room._id,
                bedCode: bedData.bedCode,
                status: bedData.status,
                rentAmountMinor: bedData.rentAmountMinor,
                depositAmountMinor: bedData.depositAmountMinor,
                isDeleted: false,
              });
              totalBedsSeeded++;
            }
          }
        }
      }
    }
  }

  // 4. Verification Summary
  const countProps = await PropertyModel.countDocuments({ isDeleted: false });
  const countBuildings = await BuildingModel.countDocuments({ isDeleted: false });
  const countFloors = await FloorModel.countDocuments({ isDeleted: false });
  const countRooms = await RoomModel.countDocuments({ isDeleted: false });
  const countBeds = await BedModel.countDocuments({ isDeleted: false });
  const countAvailableBeds = await BedModel.countDocuments({ status: 'available', isDeleted: false });

  console.log('\n======================================================');
  console.log('🎉 SEEDING COMPLETED SUCCESSFULLY!');
  console.log(`Total Properties in Database: ${countProps}`);
  console.log(`Total Buildings: ${countBuildings}`);
  console.log(`Total Floors: ${countFloors}`);
  console.log(`Total Rooms: ${countRooms}`);
  console.log(`Total Beds: ${countBeds} (${countAvailableBeds} available for booking)`);
  console.log('======================================================\n');

  process.exit(0);
}

seed().catch((err) => {
  console.error('❌ Error during property seeding:', err);
  process.exit(1);
});
