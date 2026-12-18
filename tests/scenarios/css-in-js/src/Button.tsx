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
