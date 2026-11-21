import { Suspense } from 'react';
import { SignUp } from '@clerk/nextjs';

export default function SignUpPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4 bg-slate-50">
      <div className="w-full max-w-md">
        <Suspense fallback={<div className="text-center text-sm text-slate-500 py-12">Loading sign up...</div>}>
          <SignUp
            path="/sign-up"
            routing="path"
            signInUrl="/sign-in"
            fallbackRedirectUrl="/protected"
          />
        </Suspense>
      </div>
    </main>
  );
}
