import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { cx } from './ui'
import BackupReminder from './BackupReminder'

const NAV = [
  { to: '/', label: 'Dashboard', icon: '◎' },
  { to: '/events', label: 'Events', icon: '✦' },
  { to: '/tasks', label: 'Tasks', icon: '☑' },
  { to: '/calendar', label: 'Calendar', icon: '▦' },
  { to: '/leads', label: 'Outreach & leads', icon: '✉' },
  { to: '/partners', label: 'Partners', icon: '♡' },
  { to: '/donations', label: 'Donations', icon: '❖' },
  { to: '/plan', label: 'Week plan', icon: '☰' },
  { to: '/analytics', label: 'Results', icon: '↗' },
  { to: '/templates', label: 'Templates', icon: '✎' },
  { to: '/settings', label: 'Settings', icon: '⚙' },
]
const MOBILE = ['/', '/events', '/tasks', '/calendar', '/leads']

export default function Layout() {
  const [more, setMore] = useState(false)
  const loc = useLocation()
  const link = (n: (typeof NAV)[number], compact = false) => (
    <NavLink
      key={n.to}
      to={n.to}
      end={n.to === '/'}
      onClick={() => setMore(false)}
      className={({ isActive }) =>
        compact
          ? cx('flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px]', isActive ? 'text-amber-700' : 'text-stone-500')
          : cx('flex items-center gap-3 rounded-lg px-3 py-2 text-sm', isActive ? 'bg-amber-50 font-medium text-amber-900' : 'text-stone-600 hover:bg-stone-100')
      }
    >
      <span className={compact ? 'text-lg leading-none' : 'w-4 text-center'}>{n.icon}</span>
      {compact ? n.label.split(' ')[0] : n.label}
    </NavLink>
  )
  return (
    <div className="min-h-screen md:flex">
      <aside className="no-print sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-stone-200 bg-white p-3 md:flex">
        <div className="mb-4 px-3 pt-2">
          <div className="font-serif text-lg leading-tight">Events &amp; Partnerships</div>
          <div className="text-xs text-stone-400">King Street</div>
        </div>
        <nav className="flex flex-col gap-0.5">{NAV.map((n) => link(n))}</nav>
      </aside>
      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 pb-28 pt-5 md:px-8 md:pb-10 md:pt-8" key={loc.pathname}>
        <BackupReminder />
        <Outlet />
      </main>
      <nav className="no-print fixed inset-x-0 bottom-0 z-40 flex border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {NAV.filter((n) => MOBILE.includes(n.to)).map((n) => link(n, true))}
        <button onClick={() => setMore(true)} className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] text-stone-500">
          <span className="text-lg leading-none">⋯</span>More
        </button>
      </nav>
      {more && (
        <div className="fixed inset-0 z-50 bg-black/30 md:hidden" onClick={() => setMore(false)}>
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-white p-3 pb-[calc(env(safe-area-inset-bottom)+12px)]" onClick={(e) => e.stopPropagation()}>
            <nav className="grid grid-cols-2 gap-1">{NAV.filter((n) => !MOBILE.includes(n.to)).map((n) => link(n))}</nav>
          </div>
        </div>
      )}
    </div>
  )
}
