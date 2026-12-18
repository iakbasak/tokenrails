import styled, { css } from 'styled-components'

export const Button = styled.button`
  padding: 16px; /* expect: var(--space-4) */
  background: #7a3e1d; /* expect: var(--brand) */
  color: var(--on-brand); /* expect: ok */
  border-radius: ${(p) => (p.round ? '999px' : 'var(--radius-pill)')}; /* expect: var(--radius-pill) */
`

export const danger = css`
  background: #b42318; /* expect: var(--danger) */
`

export const Box = () => <div style={{ padding: '16px', color: '#2b1d14' }} /> // expect: var(--space-4)

export const styles = { card: { padding: 24, background: '#ffffff' } } // expect: var(--space-6)

export const cardStyle: React.CSSProperties = {
  borderRadius: 12, // expect: var(--radius-md)
  lineHeight: 1.4, // expect: ok
  color: 'var(--ink)', // expect: ok
}

export const chart = { width: 400, height: 300, color: '#ff00aa' } // expect: ok

const LIFT = 'translateY(-2px)' // expect: flag
const HOVER_SHADOW = 'var(--shadow-card), 0 8px 24px rgba(0, 0, 0, 0.12)' // expect: flag
const label = 'Follow 24px' // expect: ok

export const Card = styled.article<{ $error: boolean }>`
  border: 1px solid ${({ $error }) => ($error ? 'var(--danger)' : 'var(--line)')}; /* expect: flag */
  max-width: 360px; /* expect: flag */
  &:hover {
    transform: ${LIFT};
    box-shadow: ${HOVER_SHADOW};
  }
`

export const Follow = styled(Button)<{ $on: boolean }>`
  background: #7a3e1d; /* expect: var(--brand) */
`

export const Linked = styled.a.attrs<{ $x: number }>({ target: '_blank' })`
  padding: 16px; /* expect: var(--space-4) */
`

console.log(`${label}`)
