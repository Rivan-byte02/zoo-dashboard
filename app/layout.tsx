import type { Metadata } from 'next'
import { Inter, DM_Sans } from 'next/font/google'

import { Providers } from '@/app/providers'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const dmSans = DM_Sans({ subsets: ['latin'], variable: '--font-dm-sans' })

export const metadata: Metadata = {
  title: 'WIT Leisure Park - Zoo Management System',
  description: 'Zookeeper Management System for WIT Leisure Park',
  icons: {
    icon: '/icon.svg',
    shortcut: '/icon.svg',
    apple: '/icon.svg',
  },
  manifest: '/manifest.webmanifest',
  themeColor: '#0f172a',
  openGraph: {
    title: 'WIT Leisure Park - Zoo Management System',
    description: 'Zookeeper Management System for WIT Leisure Park',
    images: [
      {
        url: '/assets/brand/logo-wordmark.svg',
        width: 420,
        height: 84,
        alt: 'WIT Leisure Park Dashboard',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'WIT Leisure Park - Zoo Management System',
    description: 'Zookeeper Management System for WIT Leisure Park',
    images: ['/assets/brand/logo-wordmark.svg'],
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${dmSans.variable} font-sans antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
