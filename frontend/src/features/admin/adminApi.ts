import { query, request } from '../../api/client'
import type { Query } from '../../api/client'

export type Page<T> = { items: T[]; total: number; limit: number; offset: number }

export type AdminUser = {
  id: string
  email: string
  full_name: string | null
  role: 'USER' | 'ADMIN'
  is_active: boolean
  email_verified: boolean
  created_at: string
}

export type AdminUniversity = {
  id: string
  name: string
  country_code: string
  ranking?: string | null
}

export type AdminProfessor = {
  id: string
  university_id: string
  department_id: string | null
  name: string
  email: string | null
  designation: string | null
  research_areas: string | null
  profile_url: string | null
  university: AdminUniversity
  department: { id: string; name: string } | null
  is_verified: boolean
  is_visible: boolean
  archived_at: string | null
}

export type AdminNews = {
  id: string
  title: string
  content: string | null
  source_url: string | null
  category: string | null
  published_at: string | null
  is_published: boolean
}

export type AdminAdvertisement = {
  id: string
  university_id: string
  title: string
  description: string | null
  target_url: string | null
  start_date: string | null
  end_date: string | null
  clicks: number
  is_active: boolean
}

export type AdminInformation = {
  id: string
  title: string
  content: string | null
  category: string | null
  published_at: string | null
  expires_at: string | null
  is_active: boolean
}

export type AdminOpportunity = {
  id: string
  university_id: string | null
  funding_id: string | null
  title: string
  description: string | null
  target_url: string | null
  clicks: number
  is_active: boolean
  start_date: string | null
  end_date: string | null
}

export type AdminSummary = {
  users: number
  active_users: number
  admins: number
  countries: number
  universities: number
  departments: number
  professors: number
  visible_professors: number
  programs: number
  funding: number
  news: number
  advertisements: number
  applications: number
  outreach: number
}

// Overview
export const getSummary = (token: string) => request<AdminSummary>('/api/v1/admin/summary', {}, token)

// Users
export const getUsers = (token: string, params: Query = {}) =>
  request<Page<AdminUser>>(`/api/v1/admin/users${query(params)}`, {}, token)
export const updateUser = (token: string, id: string, data: Record<string, unknown>) =>
  request<AdminUser>(`/api/v1/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, token)
export const deleteUser = (token: string, id: string) =>
  request<{ status: string }>(`/api/v1/admin/users/${id}`, { method: 'DELETE' }, token)

// Catalog
export const getUniversities = (token: string, params: Query = {}) =>
  request<Page<AdminUniversity>>(`/api/v1/admin/universities${query(params)}`, {}, token)
export const getProfessors = (token: string, params: Query = {}) =>
  request<Page<AdminProfessor>>(`/api/v1/admin/professors${query(params)}`, {}, token)
export const createProfessor = (token: string, data: Record<string, unknown>) =>
  request<AdminProfessor>('/api/v1/admin/professors', { method: 'POST', body: JSON.stringify(data) }, token)
export const updateProfessor = (token: string, id: string, data: Record<string, unknown>) =>
  request<AdminProfessor>(`/api/v1/admin/professors/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, token)
export const verifyProfessor = (token: string, id: string) =>
  request<AdminProfessor>(`/api/v1/admin/professors/${id}/verify`, { method: 'POST' }, token)
export const unverifyProfessor = (token: string, id: string) =>
  request<AdminProfessor>(`/api/v1/admin/professors/${id}/unverify`, { method: 'POST' }, token)
export const setProfessorVisibility = (token: string, id: string, isVisible: boolean) =>
  request<AdminProfessor>(
    `/api/v1/admin/professors/${id}/visibility`,
    { method: 'POST', body: JSON.stringify({ is_visible: isVisible }) },
    token,
  )
export const archiveProfessor = (token: string, id: string) =>
  request<AdminProfessor>(`/api/v1/admin/professors/${id}/archive`, { method: 'POST' }, token)
export const restoreProfessor = (token: string, id: string) =>
  request<AdminProfessor>(`/api/v1/admin/professors/${id}/restore`, { method: 'POST' }, token)
export const deleteProfessor = (token: string, id: string) =>
  request<{ status: string }>(`/api/v1/admin/professors/${id}`, { method: 'DELETE' }, token)

// News
export const getNews = (token: string, params: Query = {}) =>
  request<Page<AdminNews>>(`/api/v1/admin/news${query(params)}`, {}, token)
export const createNews = (token: string, data: Record<string, unknown>) =>
  request<AdminNews>('/api/v1/admin/news', { method: 'POST', body: JSON.stringify(data) }, token)
export const updateNews = (token: string, id: string, data: Record<string, unknown>) =>
  request<AdminNews>(`/api/v1/admin/news/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, token)
export const deleteNews = (token: string, id: string) =>
  request<{ status: string }>(`/api/v1/admin/news/${id}`, { method: 'DELETE' }, token)

// Advertisements
export const getAdvertisements = (token: string, params: Query = {}) =>
  request<Page<AdminAdvertisement>>(`/api/v1/admin/advertisements${query(params)}`, {}, token)
export const createAdvertisement = (token: string, data: Record<string, unknown>) =>
  request<AdminAdvertisement>('/api/v1/admin/advertisements', { method: 'POST', body: JSON.stringify(data) }, token)
export const updateAdvertisement = (token: string, id: string, data: Record<string, unknown>) =>
  request<AdminAdvertisement>(
    `/api/v1/admin/advertisements/${id}`,
    { method: 'PATCH', body: JSON.stringify(data) },
    token,
  )
export const deleteAdvertisement = (token: string, id: string) =>
  request<{ status: string }>(`/api/v1/admin/advertisements/${id}`, { method: 'DELETE' }, token)
export const resetAdvertisementClicks = (token: string, id: string) =>
  request<AdminAdvertisement>(`/api/v1/admin/advertisements/${id}/reset-clicks`, { method: 'POST' }, token)

// Important information
export const getInformation = (token: string, params: Query = {}) =>
  request<Page<AdminInformation>>(`/api/v1/admin/important-information${query(params)}`, {}, token)
export const createInformation = (token: string, data: Record<string, unknown>) =>
  request<AdminInformation>(
    '/api/v1/admin/important-information',
    { method: 'POST', body: JSON.stringify(data) },
    token,
  )
export const updateInformation = (token: string, id: string, data: Record<string, unknown>) =>
  request<AdminInformation>(
    `/api/v1/admin/important-information/${id}`,
    { method: 'PATCH', body: JSON.stringify(data) },
    token,
  )
export const deleteInformation = (token: string, id: string) =>
  request<{ status: string }>(`/api/v1/admin/important-information/${id}`, { method: 'DELETE' }, token)

// Featured opportunities
export const getOpportunities = (token: string, params: Query = {}) =>
  request<Page<AdminOpportunity>>(`/api/v1/admin/featured-opportunities${query(params)}`, {}, token)
export const createOpportunity = (token: string, data: Record<string, unknown>) =>
  request<AdminOpportunity>(
    '/api/v1/admin/featured-opportunities',
    { method: 'POST', body: JSON.stringify(data) },
    token,
  )
export const updateOpportunity = (token: string, id: string, data: Record<string, unknown>) =>
  request<AdminOpportunity>(
    `/api/v1/admin/featured-opportunities/${id}`,
    { method: 'PATCH', body: JSON.stringify(data) },
    token,
  )
export const deleteOpportunity = (token: string, id: string) =>
  request<{ status: string }>(`/api/v1/admin/featured-opportunities/${id}`, { method: 'DELETE' }, token)
