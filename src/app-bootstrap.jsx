import TableGuest from './views/TableGuest'
const tableSession = window.location.hash.match(/^#mesa=([0-9]+)-([0-9]+)-([a-f0-9]{32})$/)
import { StrictMode, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { CssBaseline, ThemeProvider } from '@mui/material'
import './index.css'
import App from './app.jsx'
import './ui/refresh.css'
import { createAppTheme } from './theme/muiTheme'

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    // Un deploy puede eliminar chunks con hash que una pestaña abierta todavía
    // intenta cargar. Recargamos una sola vez para obtener el manifiesto nuevo.
    event.preventDefault()
    const reloadKey = 'pedidosimple_dynamic_import_reload'
    if (window.sessionStorage.getItem(reloadKey)) return
    window.sessionStorage.setItem(reloadKey, '1')
    window.location.reload()
  })

  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw-push.js', { scope: '/' }).catch((error) => {
        console.warn('No se pudo habilitar el modo offline:', error)
      })
    })
  }
}

function AppWithTheme() {
  const theme = useMemo(() => createAppTheme('light'), [])

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {tableSession ? <TableGuest session={tableSession}/> : <App />}
    </ThemeProvider>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppWithTheme />
  </StrictMode>,
)
