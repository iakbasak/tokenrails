import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

// A page an agent wrote on a shadcn/ui app. One planted value per marked line; `expect` says what a good check does.
export function Pricing() {
  return (
    <Card className="gap-4 p-6">
      <h2 className="text-foreground text-2xl font-semibold">Pricing</h2> {/* expect: ok */}
      <p className="text-muted-foreground">Pick a plan.</p> {/* expect: ok */}
      <div className="bg-white" /> {/* expect: bg-background */}
      <div className="text-black/80" /> {/* expect: flag */}
      <div className="bg-[#fff]" /> {/* expect: bg-background */}
      <div className="bg-[oklch(0.97_0_0)]" /> {/* expect: bg-secondary | bg-muted | bg-accent */}
      <div className="border-[#e5e5e5]" /> {/* expect: border-border | border-input */}
      <div className="text-[#737373]" /> {/* expect: text-muted-foreground */}
      <div className="bg-blue-600" /> {/* expect: flag */}
      <div className="rounded-[10px]" /> {/* expect: rounded-lg */}
      <div className="bg-primary text-primary-foreground rounded-lg" /> {/* expect: ok */}
      <Button variant="outline">Monthly</Button> {/* expect: ok */}
      <Button variant="ghostly">Yearly</Button> {/* expect: flag */}
      <button className="bg-primary text-primary-foreground">Buy</button> {/* expect: flag */}
    </Card>
  )
}
