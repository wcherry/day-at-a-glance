import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import TvLinkPage from './components/TvLinkPage'

// The address in the QR code a TV shows: /tv/<code>
const tvCode = window.location.pathname.match(/^\/tv\/([A-Z0-9]+)\/?$/)?.[1]

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {tvCode ? <TvLinkPage code={tvCode} /> : <App />}
  </StrictMode>,
)
