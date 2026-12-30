[← Tokenrails](../README.md)

# Component guidelines

An agent that writes its own `<button>`, invents a `danger` variant, or gives one card more padding than the rest is sent back to the component you already have:

```text
src/Pricing.tsx:6  component-variants  Button has no variant "danger"
    use one of primary, secondary, ghost
src/Pricing.tsx:7  component-reuse  hand-written <button> where Button exists
    use <Button> from @/components/Button
src/pricing.css:2  component-overrides  `.pricing .card` overrides Card's padding, which the component owns
    use a modifier: card--featured
```

Tokens keep values on the system; components keep whole controls on it. List your components in `design/components.json` (or point `"components"` in `.tokenrails.json` elsewhere):

```json
{
  "Button": {
    "usage": "Every action: submit, confirm, open a dialog. Links that go somewhere are <Link>.",
    "import": "@/components/Button",
    "files": ["src/components/Button.tsx"],
    "replaces": ["button"],
    "props": { "variant": ["primary", "secondary", "ghost"], "size": ["sm", "md"] },
    "locked": ["background", "color", "padding", "border-radius"],
    "example": "<Button variant=\"primary\" onClick={save}>Save</Button>"
  },
  "Card": {
    "usage": "A group of related content on a page.",
    "class": "card",
    "modifiers": ["featured"],
    "locked": ["padding", "border-radius", "background", "box-shadow"]
  }
}
```

- The key is the component's tag (`<Button>`). For a component that is a CSS class, give `class` instead.
- `usage`: when to use it. The agent chooses components by this note, as it chooses tokens.
- `import`: where it comes from, so the fix says what to import.
- `files`: the component's own files, where it is defined. Its rules don't apply there.
- `replaces`: HTML elements the component stands for. A hand-written `<button>` is reported; for a CSS component, a `<button>` without its class.
- `parts`: HTML elements that belong to this component when they sit inside it, such as a segmented control's or a menu's `<button>`s (`"parts": ["button"]`). They are not reported as copies of Button. An element carrying a BEM part of a component's class (`seg__item`) is left alone too.
- `props` / `modifiers`: the variants it has. `variant="danger"` or `card--pro` is a new variant: add it to the guideline first.
- `example`: one line that uses it as the system intends. The brief and every finding about the component show it, so the agent copies a correct use instead of guessing one.
- `locked`: CSS properties the component owns. A page that sets them on the component (`<Card className="p-8">`, `style={{ padding: 32 }}`, `.pricing .card { padding: … }`) makes a one-off version of it. A look-alike class such as `.pricing-card` that sets them is a new card written next to the old one.

`npx tokenrails components` lists them and any without a usage note. Every field is optional: start with `replaces` and `locked` for the two or three components agents rebuild most.
