import { AppShell, Badge, Button, Card, PageHeader, SearchField, Stack, Table, Pagination, Avatar, Breadcrumbs } from '@/components'
import './pages.css'

const projects = [
  { id: 'p1', name: 'Website relaunch', owner: 'Deniz', status: 'Active', updated: '2 hours ago' },
  { id: 'p2', name: 'Mobile onboarding', owner: 'Ada', status: 'Draft', updated: 'Yesterday' },
  { id: 'p3', name: 'Billing migration', owner: 'Kerem', status: 'Failed', updated: '3 days ago' },
]

const tone = { Active: 'success', Draft: 'neutral', Failed: 'danger' } as const

/** An existing page: the conventions every page follows. */
export function ProjectsPage() {
  return (
    <AppShell active="projects">
      <PageHeader>
        <Breadcrumbs>Workspace / Projects</Breadcrumbs>
        <h1 className="page-title">Projects</h1>
        <Button variant="primary" size="md">
          New project
        </Button>
      </PageHeader>
      <Stack direction="column" gap="6" className="page-body">
        <SearchField size="md" aria-label="Search projects" />
        <Card>
          <Table density="default">
            <thead>
              <tr>
                <th>Name</th>
                <th>Owner</th>
                <th>Status</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {projects.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>
                    <Avatar size="sm" aria-label={p.owner} /> {p.owner}
                  </td>
                  <td>
                    <Badge tone={tone[p.status as keyof typeof tone]}>{p.status}</Badge>
                  </td>
                  <td className="muted">{p.updated}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
        <Pagination />
      </Stack>
    </AppShell>
  )
}
