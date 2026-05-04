import type { Metadata } from 'next'
import SessionProvider from './components/SessionProvider'
import './globals.css'

export const metadata: Metadata = {
  title: 'App Factory Pro',
  description: 'Generate and publish mobile apps at scale',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  )
}
