import type { Metadata } from 'next';
import { ClerkProvider } from '@clerk/nextjs';
import { WorkspaceProvider } from '../context/WorkspaceContext';
import { APP_NAME } from '../config/site';
import './globals.css';

export const metadata: Metadata = {
  title: `${APP_NAME} — Verified Student Living & Properties`,
  description: `${APP_NAME} — Curated accommodations, bed-level reservations, verified payments, and unified operations.`,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider
      publishableKey={
        process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
        'pk_test_Y2xlcmsuZXhhbXBsZS5jb20k'
      }
      signInUrl={process.env.NEXT_PUBLIC_CLERK_SIGN_IN_URL || '/sign-in'}
      signUpUrl={process.env.NEXT_PUBLIC_CLERK_SIGN_UP_URL || '/sign-up'}
      appearance={{
        variables: {
          colorPrimary: '#1769AA',
          borderRadius: '0.5rem',
          fontFamily: 'inherit',
        },
        elements: {
          card: 'rounded-xl shadow-xs border border-[#D8E3EF] bg-white',
          formButtonPrimary: 'bg-[#1769AA] hover:bg-[#13568C] text-white font-medium rounded-lg',
          headerTitle: 'text-[#0B1F3A] font-bold text-xl',
          headerSubtitle: 'text-[#20344D] text-xs',
          socialButtonsBlockButton: 'rounded-lg border border-[#D8E3EF] hover:bg-[#F5F9FD]',
          footerActionLink: 'text-[#1769AA] hover:text-[#13568C] font-semibold',
        },
      }}
    >
      <html
        lang="en"
        className="h-full antialiased"
      >
        <body className="min-h-full flex flex-col bg-white text-[#20344D]">
          <WorkspaceProvider>{children}</WorkspaceProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
