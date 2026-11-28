import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import axios from 'axios'
import App from './pages/App.jsx'
import { AuthProvider } from './auth.jsx'
import { installRipple } from './ui/ripple.js'
import { PopupHost, ToastHost } from './ui/index.jsx'
import './index.css'

installRipple()

axios.interceptors.request.use(config => {
  if (config.url?.startsWith('http://localhost:4000/api/')) {
    const token = sessionStorage.getItem('auth_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
      config.authToken = token
    }
  }
  return config
})
axios.interceptors.response.use(
  response => response,
  error => {
    const isSessionCheck = error.config?.url?.includes('/api/auth/me')
    if (error.response?.status === 401 && !isSessionCheck
      && error.config?.authToken === sessionStorage.getItem('auth_token')) {
      window.dispatchEvent(new Event('royalstays:unauthorized'))
    }
    return Promise.reject(error)
  }
)

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <App />
      <PopupHost />
      <ToastHost />
    </AuthProvider>
  </BrowserRouter>
)
