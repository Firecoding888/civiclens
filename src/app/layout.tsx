import type { Metadata } from 'next';
import { Fraunces, Noto_Sans_Devanagari, Plus_Jakarta_Sans } from 'next/font/google';
import 'lenis/dist/lenis.css';
import './globals.css';
import { Providers } from '@/components/providers/Providers';
import { Toaster } from '@/components/ui/sonner';
import { getServerSessionSummary } from '@/lib/auth/session';
import { getServerLocale } from '@/lib/i18n/server';

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['400', '600'],
  variable: '--font-fraunces',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '600'],
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
});

const notoSansDevanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari', 'latin'],
  weight: ['400', '600'],
  variable: '--font-noto-devanagari',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'CivicLens — Evidence-to-Accountability for Delhi NCR',
  description:
    'AI-powered civic intelligence turning scattered Delhi NCR resident reports into verified, trackable canonical issues.',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [locale, { user, authMode }] = await Promise.all([
    getServerLocale(),
    getServerSessionSummary(),
  ]);

  return (
    <html
      lang={locale}
      className={`${fraunces.variable} ${plusJakartaSans.variable} ${notoSansDevanagari.variable}`}
    >
      <body className="min-h-screen bg-background font-sans text-foreground antialiased overflow-x-clip">
        <Providers
          initialLocale={locale}
          initialSession={user}
          authMode={authMode}
        >
          {children}
          <Toaster position="bottom-right" />
        </Providers>
      </body>
    </html>
  );
}
