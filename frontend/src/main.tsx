import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import AuthGate from './AuthGate'
import './style.css'
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><AuthGate>{access => <App cloud={access} />}</AuthGate></React.StrictMode>)

const preloader = document.getElementById('preloader')
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
window.setTimeout(() => {
  preloader?.classList.add('preloader-hide')
  window.setTimeout(() => preloader?.remove(), prefersReducedMotion ? 150 : 420)
}, prefersReducedMotion ? 750 : 2500)
