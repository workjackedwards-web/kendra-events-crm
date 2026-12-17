import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { isConfigured, supabase } from './lib/supabase'
import { ensureDefaults } from './lib/data'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Events from './pages/Events'
import EventNew from './pages/EventNew'
import EventDetail from './pages/EventDetail'
import EventMemo from './pages/EventMemo'
import Leads from './pages/Leads'
import Partners from './pages/Partners'
import PartnerDetail from './pages/PartnerDetail'
import Tasks from './pages/Tasks'
import CalendarPage from './pages/Calendar'
import WeekPlan from './pages/WeekPlan'
import Donations from './pages/Donations'
import Analytics from './pages/Analytics'
import Templates from './pages/Templates'
import Settings from './pages/Settings'
import { Loading } from './components/ui'

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    if (!isConfigured) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) return
    const name = session.user.user_metadata?.name as string | undefined
    if (name) localStorage.setItem('my_name', name)
    ensureDefaults(session.user.id).catch((e) => console.error('Seeding defaults failed', e))
  }, [session?.user.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!isConfigured)
    return (
      <div className="mx-auto max-w-md p-8 text-sm text-stone-700">
        <h1 className="mb-2 font-serif text-2xl">Almost there</h1>
        <p>
          Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> (see README) and reload.
        </p>
      </div>
    )
  if (session === undefined) return <Loading />
  if (!session) return <Login />

  return (
    <Routes>
      <Route path="/events/:id/memo" element={<EventMemo />} />
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="events" element={<Events />} />
        <Route path="events/new" element={<EventNew />} />
        <Route path="events/:id" element={<EventDetail />} />
        <Route path="leads" element={<Leads />} />
        <Route path="partners" element={<Partners />} />
        <Route path="partners/:id" element={<PartnerDetail />} />
        <Route path="tasks" element={<Tasks />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="plan" element={<WeekPlan />} />
        <Route path="donations" element={<Donations />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="templates" element={<Templates />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Route>
    </Routes>
  )
}
