/**
 * Application site configuration
 * Driven strictly by environment variables (.env) per project branding specifications.
 */
export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || 'AV Hostel';
export const APP_TAGLINE = process.env.NEXT_PUBLIC_APP_TAGLINE || 'Student Living & Hostels';
export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5001').replace(/\/+$/, '');
