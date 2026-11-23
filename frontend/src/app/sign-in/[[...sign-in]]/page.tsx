import { Suspense } from 'react';
import Link from 'next/link';
import { SignIn } from '@clerk/nextjs';
import { Logo } from '../../../design-system/Logo';

export default function SignInPage() {
  return (
    <main className="min-h-screen bg-[#F5F9FD] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md flex flex-col items-center">
        {/* Top Brand Link */}
        <div className="mb-6">
          <Logo variant="dark" size="lg" />
        </div>

        {/* Themed Clerk SignIn Container */}
        <div className="w-full">
          <Suspense
            fallback={
              <div className="bg-white rounded-xl p-10 text-center text-sm font-semibold text-[#0B1F3A] shadow-xs border border-[#D8E3EF]">
                Loading secure sign-in...
              </div>
            }
          >
            <SignIn
              path="/sign-in"
              routing="path"
              signUpUrl="/sign-up"
              fallbackRedirectUrl="/workspace"
            />
          </Suspense>
        </div>

        {/* Back Link */}
        <Link
          href="/"
          className="mt-6 text-xs font-semibold text-[#1769AA] hover:text-[#13568C] transition-colors flex items-center gap-1.5"
        >
          ← Return to Public Marketplace
        </Link>
      </div>
    </main>
  );
}
