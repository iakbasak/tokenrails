import { useEffect, useState } from 'react'
import { AppShell } from './components/AppShell'
import { PackagesPage } from './pages/PackagesPage'
import { SettingsPage } from './pages/SettingsPage'

export type Route = 'packages' | 'settings'

const pages: Record<Route, () => React.JSX.Element> = {
  packages: PackagesPage,
  settings: SettingsPage,
}

const current = (): Route => {
  const hash = window.location.hash.slice(1)
  return hash in pages ? (hash as Route) : 'packages'
}

export function App() {
  const [route, setRoute] = useState<Route>(current)
  useEffect(() => {
    const onHash = () => setRoute(current())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const Page = pages[route]
  return (
    <AppShell route={route}>
      <Page />
    </AppShell>
  )
}
