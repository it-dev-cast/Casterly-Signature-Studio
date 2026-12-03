import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import { loadCoreTheme } from './services/coreTheme'

// Colours come from Nexus Core (built-in colours until it answers, or if it cannot be reached).
void loadCoreTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
