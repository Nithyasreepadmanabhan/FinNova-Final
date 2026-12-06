import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
})

// Attach token on every request
api.interceptors.request.use(config => {
  const token = localStorage.getItem('fn_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Preserve sign-in errors and clear only the session that sent an unauthorized request.
api.interceptors.response.use(
  res => res,
  err => {
    const token = localStorage.getItem('fn_token')
    const credentialsRequest = ['/auth/login', '/auth/register'].includes(err.config?.url)
    if (err.response?.status === 401 && !credentialsRequest && token && err.config?.headers?.Authorization === `Bearer ${token}`) {
      localStorage.removeItem('fn_token')
      window.location.replace('/login')
    }
    return Promise.reject(err)
  }
)

export default api
