import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import '../src/base.css'
import '../src/atelier.css'
import '../src/small.css'
import '../src/immersive.css'
export const metadata: Metadata = {
  title: 'LUXORA — The Form Collection',
  description:
    'Shape a lounge chair, sofa or ottoman in 3D. Explore six fabrics and preview your design in your own room.',
  metadataBase: new URL('https://luxora-atelier-3d.vercel.app'),
  openGraph: { title: 'LUXORA — Design your own piece', images: ['/luma.webp'] },
  icons: { icon: '/mark.svg' },
}
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
