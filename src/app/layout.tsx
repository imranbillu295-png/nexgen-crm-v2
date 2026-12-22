import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/Providers';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'NexGen CRM — Education & Migration Lightning Platform',
  description: 'Salesforce Lightning-inspired CRM for NexGen Education & Migration Consultants',
  icons: {
    icon: '/favicon-nexgen.png',
    shortcut: '/favicon-nexgen.png',
    apple: '/favicon-nexgen.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
