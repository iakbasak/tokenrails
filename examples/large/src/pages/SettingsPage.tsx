import { AppShell, Button, Card, Field, Input, PageHeader, Stack, Switch, Tabs } from '@/components'
import './pages.css'

export function SettingsPage() {
  return (
    <AppShell active="settings">
      <PageHeader>
        <h1 className="page-title">Settings</h1>
      </PageHeader>
      <Stack direction="column" gap="6" className="page-body">
        <Tabs variant="underline">General · Members · Billing</Tabs>
        <Card>
          <Stack direction="column" gap="4">
            <Field>
              Workspace name
              <Input size="md" defaultValue="Atlas" />
            </Field>
            <Field>
              Email notifications
              <Switch size="md" aria-checked="true" />
            </Field>
            <Button variant="primary" size="md">
              Save changes
            </Button>
          </Stack>
        </Card>
      </Stack>
    </AppShell>
  )
}
