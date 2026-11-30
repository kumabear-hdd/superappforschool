import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: {
    default: 'EDUVERSE — Workspace Sekolah',
    template: '%s | EDUVERSE',
  },
  description: 'Workspace pendidikan terpadu untuk mengelola akademik, pembelajaran, komunikasi, dan operasional sekolah dengan akses berbasis peran.',
  applicationName: 'EDUVERSE',
  keywords: ['manajemen sekolah', 'workspace pendidikan', 'akademik', 'EDUVERSE'],
  metadataBase: new URL('https://eduverse.vercel.app'),
  openGraph: {
    title: 'EDUVERSE — Workspace Sekolah',
    description: 'Satu ruang kerja yang teratur dan aman untuk komunitas pendidikan Indonesia.',
    type: 'website',
    locale: 'id_ID',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light',
  themeColor: '#f5f6f2',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body className="antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
