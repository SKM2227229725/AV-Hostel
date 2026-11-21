import { Suspense } from 'react';
import { SignIn } from '@clerk/nextjs';

export default function SignInPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4 bg-slate-50">
      <div className="w-full max-w-md">
        <Suspense fallback={<div className="text-center text-sm text-slate-500 py-12">Loading sign in...</div>}>
          <SignIn
            path="/sign-in"
            routing="path"
            signUpUrl="/sign-up"
            fallbackRedirectUrl="/protected"
          />
        </Suspense>
      </div>
    </main>
  );
}
