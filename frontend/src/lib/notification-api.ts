/**
 * AV-Hostel Notifications API Service
 * Aligned with backend /api/v1/notifications endpoints (SRS §13.2, Table 12, Table 19).
 */

import { apiFetch, ApiError } from './api-client';
import {
  SanitizedNotification,
  NotificationQueryOptions,
  NotificationListResponse,
  UnreadCountResponse,
} from '../types/notification';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';

export const notificationApi = {
  /**
   * GET /api/v1/notifications
   * List current user's notifications with pagination and unread counts.
   */
  async listNotifications(
    token: string,
    options: NotificationQueryOptions = {},
    activeRole?: string
  ): Promise<NotificationListResponse> {
    const params = new URLSearchParams();
    if (options.read !== undefined) params.append('read', String(options.read));
    if (options.type) params.append('type', options.type);
    if (options.page) params.append('page', options.page.toString());
    if (options.limit) params.append('limit', options.limit.toString());

    const qs = params.toString() ? `?${params.toString()}` : '';
    const endpoint = `/api/v1/notifications${qs}`;
    const url = endpoint.startsWith('http')
      ? endpoint
      : `${API_BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (activeRole) headers['X-Active-Role'] = activeRole;

    let res: Response;
    try {
      res = await fetch(url, { method: 'GET', headers });
    } catch (netErr) {
      throw new ApiError(
        netErr instanceof Error ? netErr.message : 'Network error connecting to notifications service.',
        'NETWORK_ERROR',
        0
      );
    }

    let json: {
      success?: boolean;
      data?: SanitizedNotification[];
      meta?: { pagination?: NotificationListResponse['pagination']; unreadCount?: number };
      error?: { code?: string; message?: string };
    };
    try {
      json = await res.json();
    } catch {
      throw new ApiError('Failed to parse response from notifications endpoint', 'INVALID_RESPONSE', res.status);
    }

    if (!res.ok || !json.success) {
      throw new ApiError(
        json.error?.message || 'Failed to fetch notifications',
        json.error?.code || 'FETCH_ERROR',
        res.status
      );
    }

    const notifications = (json.data || []) as SanitizedNotification[];
    const unreadCount = json.meta?.unreadCount !== undefined
      ? json.meta.unreadCount
      : notifications.filter((n) => !n.isRead).length;

    const pagination = json.meta?.pagination || {
      page: options.page || 1,
      limit: options.limit || 20,
      total: notifications.length,
      totalPages: 1,
    };

    return { notifications, unreadCount, pagination };
  },

  /**
   * GET /api/v1/notifications/unread-count
   * Fetches unread count for badge indicators.
   */
  async getUnreadCount(
    token: string,
    activeRole?: string
  ): Promise<UnreadCountResponse> {
    return apiFetch<UnreadCountResponse>('/api/v1/notifications/unread-count', {
      method: 'GET',
      token,
      activeRole,
    });
  },

  /**
   * PATCH /api/v1/notifications/:id/read
   * Marks a single notification as read.
   */
  async markAsRead(
    token: string,
    id: string,
    activeRole?: string
  ): Promise<{ notification: SanitizedNotification }> {
    return apiFetch<{ notification: SanitizedNotification }>(
      `/api/v1/notifications/${id}/read`,
      {
        method: 'PATCH',
        token,
        activeRole,
      }
    );
  },

  /**
   * PATCH /api/v1/notifications/read-all
   * Marks all notifications as read for current user.
   */
  async markAllAsRead(
    token: string,
    activeRole?: string
  ): Promise<{ message: string; count: number }> {
    return apiFetch<{ message: string; count: number }>(
      '/api/v1/notifications/read-all',
      {
        method: 'PATCH',
        token,
        activeRole,
      }
    );
  },
};
