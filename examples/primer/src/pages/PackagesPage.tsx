import { DownloadIcon, PackageIcon, SearchIcon } from '@primer/octicons-react'
import { Button, Label, Link, PageHeader, SegmentedControl, Text, TextInput } from '@primer/react'
import { Blankslate } from '@primer/react/experimental'
import { useState } from 'react'
import styles from './pages.module.css'

interface Package {
  name: string
  description: string
  version: string
  visibility: 'Public' | 'Private' | 'Internal'
  downloads: string
  updated: string
}

const packages: Package[] = [
  {
    name: '@acme/ui',
    description: 'Shared React components for every Acme app.',
    version: '4.12.0',
    visibility: 'Internal',
    downloads: '18,204',
    updated: '2 hours ago',
  },
  {
    name: '@acme/api-client',
    description: 'Typed client for the Acme REST API.',
    version: '2.3.1',
    visibility: 'Public',
    downloads: '9,877',
    updated: 'yesterday',
  },
  {
    name: '@acme/config',
    description: 'Lint, format and TypeScript presets.',
    version: '1.0.4',
    visibility: 'Public',
    downloads: '6,120',
    updated: '3 days ago',
  },
  {
    name: '@acme/billing-core',
    description: 'Invoices, plans and proration rules.',
    version: '0.9.0',
    visibility: 'Private',
    downloads: '412',
    updated: 'last week',
  },
]

const variants = { Public: 'success', Private: 'attention', Internal: 'accent' } as const

export function PackagesPage() {
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState(0)
  const shown = packages.filter((p) => p.name.includes(query.trim()) && (kind === 0 || p.visibility === (['', 'Public', 'Private'] as const)[kind]))
  return (
    <div className={styles.page}>
      <PageHeader>
        <PageHeader.TitleArea>
          <PageHeader.Title>Packages</PageHeader.Title>
        </PageHeader.TitleArea>
        <PageHeader.Actions>
          <Button variant="primary" leadingVisual={PackageIcon}>
            Publish package
          </Button>
        </PageHeader.Actions>
      </PageHeader>

      <div className={styles.toolbar}>
        <TextInput
          leadingVisual={SearchIcon}
          placeholder="Find a package"
          aria-label="Find a package"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <SegmentedControl aria-label="Visibility" onChange={setKind}>
          <SegmentedControl.Button selected={kind === 0}>All</SegmentedControl.Button>
          <SegmentedControl.Button selected={kind === 1}>Public</SegmentedControl.Button>
          <SegmentedControl.Button selected={kind === 2}>Private</SegmentedControl.Button>
        </SegmentedControl>
      </div>

      {shown.length ? (
        <ul className={styles.list}>
          {shown.map((p) => (
            <li key={p.name} className={styles.row}>
              <div className={styles.rowMain}>
                <div className={styles.rowTitle}>
                  <Link href={`#packages/${p.name}`}>{p.name}</Link>
                  <Label variant={variants[p.visibility]}>{p.visibility}</Label>
                </div>
                <Text as="p" className={styles.muted}>
                  {p.description}
                </Text>
              </div>
              <div className={styles.rowMeta}>
                <span>v{p.version}</span>
                <span className={styles.downloads}>
                  <DownloadIcon size={16} /> {p.downloads}
                </span>
                <span>Updated {p.updated}</span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Blankslate border>
          <Blankslate.Visual>
            <PackageIcon size="medium" />
          </Blankslate.Visual>
          <Blankslate.Heading>No packages match</Blankslate.Heading>
          <Blankslate.Description>Try another name, or publish your first package.</Blankslate.Description>
        </Blankslate>
      )}
    </div>
  )
}
