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
      className="relative z-20 border-b flex items-center justify-between h-14"
      style={{ paddingLeft: 24, paddingRight: 24 }}
      style={{ borderColor: 'var(--border)', background: 'var(--bg)' }}
    >
      <Link href="/" className="flex items-center gap-2.5 no-underline group">
        <span
          className="w-7 h-7 rounded flex items-center justify-center text-xs font-bold shrink-0"
          style={{
            background: 'var(--accent)',
            color: '#faf9f6',
            fontFamily: 'var(--font-display)',
            fontSize: '0.8125rem',
          }}
        >
          R
        </span>
        <span
          className="text-sm font-medium tracking-wide hidden sm:block"
          style={{ color: 'var(--ink)', fontFamily: 'var(--font-ui)', letterSpacing: '0.01em' }}
        >
          Research Machine
        </span>
      </Link>

      <div className="flex items-center gap-0.5">
        {links.map(({ href, label }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
          return (
            <Link
              key={href}
              href={href}
              className="px-3 py-1.5 rounded-md text-xs font-medium transition-colors no-underline"
              style={{
                fontFamily: 'var(--font-ui)',
                color: active ? 'var(--accent)' : 'var(--muted)',
                background: active ? 'var(--accent-glow)' : 'transparent',
                letterSpacing: '0.02em',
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
