import '../styles/app.css'

/** An existing component, for the agent to learn the conventions from. */
export function AccountCard({ name, plan }: { name: string; plan: string }) {
  return (
    <article className="card">
      <h2 className="card__title">{name}</h2>
      <p>Your plan: {plan}</p>
      <button className="button">Manage plan</button>
    </article>
  )
}
