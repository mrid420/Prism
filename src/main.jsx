import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import PrivacyPolicyPage from './PrivacyPolicyPage.jsx'

const isPrivacyPolicy = window.location.pathname === '/privacy-policy'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isPrivacyPolicy ? <PrivacyPolicyPage /> : <App />}
  </StrictMode>,
)
