'use client';

import Link from 'next/link';
import { useAuth, UserButton } from '@clerk/nextjs';

export default function HomePage() {
  const { isLoaded, isSignedIn } = useAuth();
  const appName = process.env.NEXT_PUBLIC_APP_NAME || 'AV-Hostel';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Navigation Header */}
      <header className="border-b bg-white shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl font-bold tracking-tight text-blue-600">{appName}</span>
            <span className="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full font-medium">
              MVP Baseline
            </span>
          </div>

          <div className="flex items-center gap-3">
            {!isLoaded ? (
              <span className="text-xs text-slate-400">Checking session...</span>
            ) : !isSignedIn ? (
              <>
                <Link
                  href="/sign-in"
                  className="text-sm font-medium text-slate-700 hover:text-slate-900 px-3 py-1.5 rounded-md hover:bg-slate-100 transition"
                >
                  Sign In
                </Link>
                <Link
                  href="/sign-up"
                  className="text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 px-3.5 py-1.5 rounded-md transition shadow-sm"
                >
                  Sign Up
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/protected"
                  className="text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 px-3 py-1.5 rounded-md transition"
                >
                  Protected Area
                </Link>
                <UserButton />
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Hero & Status Section */}
      <main className="flex-1 max-w-5xl mx-auto px-4 py-16 flex flex-col items-center text-center space-y-6">
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900">
          Welcome to <span className="text-blue-600">{appName}</span>
        </h1>
        <p className="max-w-2xl text-slate-600 text-base sm:text-lg">
          Bed-level accommodation marketplace, operational management, and administrative control center.
        </p>

        <div className="pt-4 flex flex-wrap gap-4 justify-center">
          {!isLoaded ? null : !isSignedIn ? (
            <>
              <Link
                href="/sign-in"
                className="px-6 py-3 text-base font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700 shadow transition"
              >
                Sign In with Clerk
              </Link>
              <Link
                href="/sign-up"
                className="px-6 py-3 text-base font-medium rounded-lg text-slate-700 bg-white border hover:bg-slate-50 shadow-sm transition"
              >
                Create Account
              </Link>
            </>
          ) : (
            <Link
              href="/protected"
              className="px-6 py-3 text-base font-medium rounded-lg text-white bg-emerald-600 hover:bg-emerald-700 shadow transition"
            >
              Open Protected Area & Test API
            </Link>
          )}
        </div>

        {/* Integration Status Cards */}
        <section className="w-full pt-12 grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
          <div className="bg-white p-5 rounded-lg border shadow-sm space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Frontend Auth</span>
            <h3 className="font-semibold text-slate-800">Clerk Next.js SDK</h3>
            <p className="text-xs text-slate-600">
              Configured with App Router middleware, session state hooks, sign-in/up routes, and UserButton.
            </p>
          </div>

          <div className="bg-white p-5 rounded-lg border shadow-sm space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">Backend API</span>
            <h3 className="font-semibold text-slate-800">Express Clerk Middleware</h3>
            <p className="text-xs text-slate-600">
              Validates Bearer session JWTs on protected endpoints and attaches verified user identity safely.
            </p>
          </div>

          <div className="bg-white p-5 rounded-lg border shadow-sm space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">Database</span>
            <h3 className="font-semibold text-slate-800">MongoDB & Mongoose</h3>
            <p className="text-xs text-slate-600">
              Authoritative datastore for application roles, property scopes, and operational data.
            </p>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t bg-white py-6 text-center text-xs text-slate-500">
        &copy; 2026 {appName}. Authorized for local development & validation.
      </footer>
    </div>
  );
}
