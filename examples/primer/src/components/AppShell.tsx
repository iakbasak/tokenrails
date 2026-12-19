import { GearIcon, PackageIcon } from '@primer/octicons-react'
import { Avatar, NavList, PageLayout } from '@primer/react'
import type { ReactNode } from 'react'
import type { Route } from '../App'
import styles from './AppShell.module.css'

const avatar = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" fill="#8250df"/><text x="12" y="16" font-size="11" text-anchor="middle" fill="#fff" font-family="sans-serif">D</text></svg>')}`

/** The frame every page sits in: the top bar, the side menu and the footer. */
export function AppShell({ route, children }: { route: Route; children: ReactNode }) {
  return (
    <div className={styles.shell}>
      <header className={styles.topbar}>
        <span className={styles.brand}>Harbor</span>
        <span className={styles.org}>acme-inc</span>
        <Avatar src={avatar} alt="Signed in as Dana" size={24} />
      </header>
      <PageLayout containerWidth="xlarge">
        <PageLayout.Pane position="start" aria-label="Main menu">
          <NavList>
            <NavList.Item href="#packages" aria-current={route === 'packages' ? 'page' : undefined}>
              <NavList.LeadingVisual>
                <PackageIcon />
              </NavList.LeadingVisual>
              Packages
            </NavList.Item>
            <NavList.Item href="#settings" aria-current={route === 'settings' ? 'page' : undefined}>
              <NavList.LeadingVisual>
                <GearIcon />
              </NavList.LeadingVisual>
              Settings
            </NavList.Item>
          </NavList>
        </PageLayout.Pane>
        <PageLayout.Content>{children}</PageLayout.Content>
        <PageLayout.Footer divider="line">
          <footer className={styles.footer}>Harbor package registry · Status · Docs</footer>
        </PageLayout.Footer>
      </PageLayout>
    </div>
  )
}
