'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const links = [
  { href: '/',         label: 'Research' },
  { href: '/history',  label: 'Vault' },
  { href: '/settings', label: 'Settings' },
]

export default function Nav() {
  const pathname = usePathname()

  return (
    <nav
      className="relative z-20 border-b flex items-center justify-between px-8 h-14"
      style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
    >
      <Link href="/" className="flex items-center gap-3 no-underline">
        <span
          className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
          style={{ background: 'var(--amber-glow)', border: '1px solid var(--amber-dim)', color: 'var(--amber)' }}
        >
          R
        </span>
        <span
          className="text-sm font-semibold tracking-wide"
          style={{ color: 'var(--white)', fontFamily: 'var(--font-mono)' }}
        >
          research machine
        </span>
      </Link>

      <div className="flex items-center gap-1">
        {links.map(({ href, label }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
          return (
            <Link
              key={href}
              href={href}
              className="px-3 py-1.5 rounded text-xs font-medium tracking-wide transition-colors no-underline"
              style={{
                fontFamily: 'var(--font-mono)',
                color: active ? 'var(--amber)' : 'var(--muted)',
                background: active ? 'var(--amber-glow2)' : 'transparent',
                letterSpacing: '0.1em',
              }}
            >
              {label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
