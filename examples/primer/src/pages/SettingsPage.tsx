import { Banner, Button, Checkbox, FormControl, Heading, PageHeader, Select, TextInput } from '@primer/react'
import { useState } from 'react'
import styles from './pages.module.css'

export function SettingsPage() {
  const [saved, setSaved] = useState(false)
  return (
    <div className={styles.page}>
      <PageHeader>
        <PageHeader.TitleArea>
          <PageHeader.Title>Settings</PageHeader.Title>
        </PageHeader.TitleArea>
      </PageHeader>

      {saved && <Banner title="Saved" description="Registry settings are updated." variant="success" onDismiss={() => setSaved(false)} />}

      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault()
          setSaved(true)
        }}
      >
        <Heading as="h2" variant="small">
          Registry
        </Heading>
        <FormControl>
          <FormControl.Label>Registry name</FormControl.Label>
          <TextInput defaultValue="acme-inc" block />
          <FormControl.Caption>Shown in install commands: npm i @acme-inc/name</FormControl.Caption>
        </FormControl>
        <FormControl>
          <FormControl.Label>Default visibility</FormControl.Label>
          <Select defaultValue="internal" block>
            <Select.Option value="public">Public</Select.Option>
            <Select.Option value="internal">Internal</Select.Option>
            <Select.Option value="private">Private</Select.Option>
          </Select>
        </FormControl>
        <FormControl>
          <Checkbox defaultChecked />
          <FormControl.Label>Require two-factor authentication to publish</FormControl.Label>
        </FormControl>
        <div className={styles.formActions}>
          <Button type="submit" variant="primary">
            Save settings
          </Button>
          <Button type="reset">Cancel</Button>
        </div>
      </form>
    </div>
  )
}
