import { BedStatus } from '../../../database/models/inventory/Bed';

export interface SanitizedBuilding {
  id: string;
  propertyId: string;
  name: string;
  code?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SanitizedFloor {
  id: string;
  propertyId: string;
  buildingId: string;
  name: string;
  level: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface SanitizedRoom {
  id: string;
  propertyId: string;
  buildingId: string;
  floorId: string;
  roomNumber: string;
  sharingType: string;
  capacity: number;
  amenities: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface SanitizedBed {
  id: string;
  propertyId: string;
  roomId: string;
  bedCode: string;
  status: BedStatus;
  rentAmountMinor: number;
  depositAmountMinor: number;
  createdAt: Date;
  updatedAt: Date;
}
