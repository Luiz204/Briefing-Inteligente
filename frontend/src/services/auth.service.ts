import type { AdminUser } from '../types/auth'
import { apiRequest } from './api'

export const login = (email: string, password: string) =>
  apiRequest<{ user: AdminUser }>('/auth/login', { method: 'POST', json: { email, password } })
export const fetchMe = () => apiRequest<{ user: AdminUser }>('/auth/me')
export const logout = () => apiRequest<void>('/auth/logout', { method: 'POST', json: {} })
