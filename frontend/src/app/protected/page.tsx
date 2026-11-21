'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAuth, useUser, UserButton, SignOutButton } from '@clerk/nextjs';

interface ApiResponseData {
  success: boolean;
  data?: {
    message: string;
    userId: string;
    sessionId: string;
    authenticatedAt: string;
  };
  error?: {
    code: string;
    message: string;
  };
  meta?: {
    requestId: string;
  };
}

export default function ProtectedPage() {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { user } = useUser();
  const [apiResponse, setApiResponse] = useState<ApiResponseData | null>(null);
  const [httpStatus, setHttpStatus] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);

  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000';
  const appName = process.env.NEXT_PUBLIC_APP_NAME || 'AV-Hostel';

  async function handleVerifyApi() {
    setLoading(true);
    setClientError(null);
    setApiResponse(null);
    setHttpStatus(null);

    try {
      // Retrieve the current Clerk session token via SDK (no manual localStorage storage)
      const token = await getToken();

      if (!token) {
        throw new Error('No active Clerk session token found. Please sign in again.');
      }

      const res = await fetch(`${apiBaseUrl}/api/v1/auth/protected`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      setHttpStatus(res.status);
      const data = (await res.json()) as ApiResponseData;
      setApiResponse(data);
    } catch (err) {
      setClientError(err instanceof Error ? err.message : 'Unknown network or API error');
    } finally {
      setLoading(false);
    }
  }

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="text-slate-600 font-medium animate-pulse">Loading authentication state...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b bg-white shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-xl font-bold text-blue-600 hover:text-blue-700">
              {appName}
            </Link>
            <span className="text-xs bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-semibold">
              Authenticated Area
            </span>
          </div>
          <div className="flex items-center gap-4">
            <UserButton />
            <SignOutButton>
              <button className="text-sm font-medium text-slate-600 hover:text-slate-900 border px-3 py-1.5 rounded-md hover:bg-slate-100 transition">
                Sign Out
              </button>
            </SignOutButton>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">
        {/* User Identity Summary */}
        <section className="bg-white rounded-lg border p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-semibold text-slate-800">Verified Clerk Identity</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="p-3 bg-slate-50 rounded border">
              <span className="block text-xs font-semibold uppercase text-slate-500">Clerk User ID</span>
              <code className="text-xs text-blue-700 break-all">{user?.id || 'N/A'}</code>
            </div>
            <div className="p-3 bg-slate-50 rounded border">
              <span className="block text-xs font-semibold uppercase text-slate-500">Primary Email</span>
              <span className="text-slate-800">{user?.primaryEmailAddress?.emailAddress || 'N/A'}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded border">
              <span className="block text-xs font-semibold uppercase text-slate-500">Signed In Status</span>
              <span className="text-emerald-700 font-medium">{isSignedIn ? 'Active Session' : 'Signed Out'}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded border">
              <span className="block text-xs font-semibold uppercase text-slate-500">API Base Target</span>
              <code className="text-xs text-slate-700">{apiBaseUrl}</code>
            </div>
          </div>
        </section>

        {/* Backend API Verification Card */}
        <section className="bg-white rounded-lg border p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-800">Protected Backend Endpoint Verification</h2>
              <p className="text-sm text-slate-600">
                Tests authenticated communication with Express endpoint <code className="text-xs bg-slate-100 px-1 py-0.5 rounded">GET /api/v1/auth/protected</code> using Clerk Bearer token.
              </p>
            </div>
            <button
              onClick={handleVerifyApi}
              disabled={loading}
              className="inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 transition"
            >
              {loading ? 'Verifying...' : 'Test Protected API'}
            </button>
          </div>

          {/* Client Error Display */}
          {clientError && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-md text-sm text-red-800">
              <strong>Error:</strong> {clientError}
            </div>
          )}

          {/* Response Payload Viewer */}
          {apiResponse && (
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Response Status: <strong className={httpStatus === 200 ? 'text-emerald-700' : 'text-red-700'}>{httpStatus}</strong></span>
                {apiResponse.meta?.requestId && (
                  <span>Request ID: <code className="text-slate-700">{apiResponse.meta.requestId}</code></span>
                )}
              </div>
              <pre className="p-4 bg-slate-900 text-slate-100 rounded-md text-xs font-mono overflow-x-auto">
                {JSON.stringify(apiResponse, null, 2)}
              </pre>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
