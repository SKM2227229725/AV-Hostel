/**
 * AV-Hostel Inventory Hierarchy API Service
 * Aligned with backend /api/v1/properties/:propertyId/(buildings|floors|rooms|beds) (SRS §4.4, §7.4, §9).
 */

import { apiFetch } from './api-client';
import {
  Building,
  CreateBuildingPayload,
  UpdateBuildingPayload,
  Floor,
  CreateFloorPayload,
  UpdateFloorPayload,
  Room,
  CreateRoomPayload,
  UpdateRoomPayload,
  Bed,
  CreateBedPayload,
  UpdateBedPayload,
} from '../types/property';
import { ROLE_KEYS } from '../types/auth';

export const inventoryApi = {
  // ==========================================
  // BUILDINGS
  // ==========================================

  async listBuildings(
    token: string,
    propertyId: string,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<Building[]> {
    return apiFetch<Building[]>(`/api/v1/properties/${propertyId}/buildings`, {
      method: 'GET',
      token,
      activeRole,
    });
  },

  async getBuilding(
    token: string,
    propertyId: string,
    buildingId: string,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<Building> {
    return apiFetch<Building>(`/api/v1/properties/${propertyId}/buildings/${buildingId}`, {
      method: 'GET',
      token,
      activeRole,
    });
  },

  async createBuilding(
    token: string,
    propertyId: string,
    payload: CreateBuildingPayload,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string; building: Building }> {
    return apiFetch<{ message: string; building: Building }>(
      `/api/v1/properties/${propertyId}/buildings`,
      {
        method: 'POST',
        token,
        activeRole,
        body: JSON.stringify(payload),
      }
    );
  },

  async updateBuilding(
    token: string,
    propertyId: string,
    buildingId: string,
    payload: UpdateBuildingPayload,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string; building: Building }> {
    return apiFetch<{ message: string; building: Building }>(
      `/api/v1/properties/${propertyId}/buildings/${buildingId}`,
      {
        method: 'PATCH',
        token,
        activeRole,
        body: JSON.stringify(payload),
      }
    );
  },

  async deleteBuilding(
    token: string,
    propertyId: string,
    buildingId: string,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string }> {
    return apiFetch<{ message: string }>(
      `/api/v1/properties/${propertyId}/buildings/${buildingId}`,
      {
        method: 'DELETE',
        token,
        activeRole,
      }
    );
  },

  // ==========================================
  // FLOORS
  // ==========================================

  async listFloors(
    token: string,
    propertyId: string,
    buildingId?: string,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<Floor[]> {
    const params = new URLSearchParams();
    if (buildingId) params.set('buildingId', buildingId);
    const qs = params.toString();

    return apiFetch<Floor[]>(
      `/api/v1/properties/${propertyId}/floors${qs ? `?${qs}` : ''}`,
      {
        method: 'GET',
        token,
        activeRole,
      }
    );
  },

  async getFloor(
    token: string,
    propertyId: string,
    floorId: string,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<Floor> {
    return apiFetch<Floor>(`/api/v1/properties/${propertyId}/floors/${floorId}`, {
      method: 'GET',
      token,
      activeRole,
    });
  },

  async createFloor(
    token: string,
    propertyId: string,
    payload: CreateFloorPayload,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string; floor: Floor }> {
    return apiFetch<{ message: string; floor: Floor }>(
      `/api/v1/properties/${propertyId}/floors`,
      {
        method: 'POST',
        token,
        activeRole,
        body: JSON.stringify(payload),
      }
    );
  },

  async updateFloor(
    token: string,
    propertyId: string,
    floorId: string,
    payload: UpdateFloorPayload,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string; floor: Floor }> {
    return apiFetch<{ message: string; floor: Floor }>(
      `/api/v1/properties/${propertyId}/floors/${floorId}`,
      {
        method: 'PATCH',
        token,
        activeRole,
        body: JSON.stringify(payload),
      }
    );
  },

  async deleteFloor(
    token: string,
    propertyId: string,
    floorId: string,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string }> {
    return apiFetch<{ message: string }>(
      `/api/v1/properties/${propertyId}/floors/${floorId}`,
      {
        method: 'DELETE',
        token,
        activeRole,
      }
    );
  },

  // ==========================================
  // ROOMS
  // ==========================================

  async listRooms(
    token: string,
    propertyId: string,
    filters?: { floorId?: string; buildingId?: string },
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<Room[]> {
    const params = new URLSearchParams();
    if (filters?.floorId) params.set('floorId', filters.floorId);
    if (filters?.buildingId) params.set('buildingId', filters.buildingId);
    const qs = params.toString();

    return apiFetch<Room[]>(
      `/api/v1/properties/${propertyId}/rooms${qs ? `?${qs}` : ''}`,
      {
        method: 'GET',
        token,
        activeRole,
      }
    );
  },

  async getRoom(
    token: string,
    propertyId: string,
    roomId: string,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<Room> {
    return apiFetch<Room>(`/api/v1/properties/${propertyId}/rooms/${roomId}`, {
      method: 'GET',
      token,
      activeRole,
    });
  },

  async createRoom(
    token: string,
    propertyId: string,
    payload: CreateRoomPayload,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string; room: Room }> {
    return apiFetch<{ message: string; room: Room }>(
      `/api/v1/properties/${propertyId}/rooms`,
      {
        method: 'POST',
        token,
        activeRole,
        body: JSON.stringify(payload),
      }
    );
  },

  async updateRoom(
    token: string,
    propertyId: string,
    roomId: string,
    payload: UpdateRoomPayload,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string; room: Room }> {
    return apiFetch<{ message: string; room: Room }>(
      `/api/v1/properties/${propertyId}/rooms/${roomId}`,
      {
        method: 'PATCH',
        token,
        activeRole,
        body: JSON.stringify(payload),
      }
    );
  },

  async deleteRoom(
    token: string,
    propertyId: string,
    roomId: string,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string }> {
    return apiFetch<{ message: string }>(
      `/api/v1/properties/${propertyId}/rooms/${roomId}`,
      {
        method: 'DELETE',
        token,
        activeRole,
      }
    );
  },

  // ==========================================
  // BEDS
  // ==========================================

  async listBeds(
    token: string,
    propertyId: string,
    filters?: { roomId?: string; status?: string },
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<Bed[]> {
    const params = new URLSearchParams();
    if (filters?.roomId) params.set('roomId', filters.roomId);
    if (filters?.status) params.set('status', filters.status);
    const qs = params.toString();

    return apiFetch<Bed[]>(
      `/api/v1/properties/${propertyId}/beds${qs ? `?${qs}` : ''}`,
      {
        method: 'GET',
        token,
        activeRole,
      }
    );
  },

  async getBed(
    token: string,
    propertyId: string,
    bedId: string,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<Bed> {
    return apiFetch<Bed>(`/api/v1/properties/${propertyId}/beds/${bedId}`, {
      method: 'GET',
      token,
      activeRole,
    });
  },

  async createBed(
    token: string,
    propertyId: string,
    payload: CreateBedPayload,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string; bed: Bed }> {
    return apiFetch<{ message: string; bed: Bed }>(
      `/api/v1/properties/${propertyId}/beds`,
      {
        method: 'POST',
        token,
        activeRole,
        body: JSON.stringify(payload),
      }
    );
  },

  async updateBed(
    token: string,
    propertyId: string,
    bedId: string,
    payload: UpdateBedPayload,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string; bed: Bed }> {
    return apiFetch<{ message: string; bed: Bed }>(
      `/api/v1/properties/${propertyId}/beds/${bedId}`,
      {
        method: 'PATCH',
        token,
        activeRole,
        body: JSON.stringify(payload),
      }
    );
  },

  async deleteBed(
    token: string,
    propertyId: string,
    bedId: string,
    activeRole: string = ROLE_KEYS.HOSTEL_OWNER
  ): Promise<{ message: string }> {
    return apiFetch<{ message: string }>(
      `/api/v1/properties/${propertyId}/beds/${bedId}`,
      {
        method: 'DELETE',
        token,
        activeRole,
      }
    );
  },
};
