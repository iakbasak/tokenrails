import { BaseStyles, ThemeProvider } from '@primer/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../design/primer.css'
import App from './App'

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <ThemeProvider>
      <BaseStyles>
        <App />
      </BaseStyles>
    </ThemeProvider>
  </StrictMode>,
)
