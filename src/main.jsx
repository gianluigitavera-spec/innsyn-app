import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'

// Il service worker serve all'installazione e a far partire l'app senza rete.
// In sviluppo resta spento, altrimenti la cache confonde le modifiche.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
