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
  website?: string | null
  ranking?: string | null
  description?: string | null
}

export type AdminCountry = {
  country_code: string
  name: string
  study_information: string | null
  living_cost: string | null
}

export type AdminDepartment = {
  id: string
  university_id: string
  name: string
  description: string | null
}

export type AdminProgram = {
  id: string
  university_id: string
  name: string
  degree_level: string | null
  field_of_study: string | null
  admission_requirements: string | null
  application_deadline: string | null
  application_url: string | null
}

export type AdminFunding = {
  id: string
  university_id: string | null
  title: string
  funding_type: string | null
  eligibility: string | null
  amount: string | null
  deadline: string | null
  application_url: string | null
}

export type AdminVisa = {
  id: string
  country_code: string
  visa_type: string | null
  requirements: string | null
  processing_time: string | null
  last_updated: string
}

export type AdminPublication = {
  id: string
  professor_id: string
  title: string
  venue: string | null
  year: number | null
  url: string | null
  doi: string | null
  status: string | null
}

export type AdminResearchInterest = {
  id: string
  professor_id: string
  name: string
}

export type AdminProfessor = {
  id: string
  university_id: string
  department_id: string | null
  name: string
  email: string | null
  phone: string | null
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
export const getCountries = (token: string, params: Query = {}) =>
  request<Page<AdminCountry>>(`/api/v1/admin/countries${query(params)}`, {}, token)
export const createCountry = (token: string, data: Record<string, unknown>) =>
  request<AdminCountry>('/api/v1/admin/countries', { method: 'POST', body: JSON.stringify(data) }, token)
export const updateCountry = (token: string, countryCode: string, data: Record<string, unknown>) =>
  request<AdminCountry>(
    `/api/v1/admin/countries/${encodeURIComponent(countryCode)}`,
    { method: 'PATCH', body: JSON.stringify(data) },
    token,
  )
export const deleteCountry = (token: string, countryCode: string) =>
  request<{ status: string }>(
    `/api/v1/admin/countries/${encodeURIComponent(countryCode)}`,
    { method: 'DELETE' },
    token,
  )

export const getUniversities = (token: string, params: Query = {}) =>
  request<Page<AdminUniversity>>(`/api/v1/admin/universities${query(params)}`, {}, token)
export const createUniversity = (token: string, data: Record<string, unknown>) =>
  request<AdminUniversity>('/api/v1/admin/universities', { method: 'POST', body: JSON.stringify(data) }, token)
export const updateUniversity = (token: string, id: string, data: Record<string, unknown>) =>
  request<AdminUniversity>(`/api/v1/admin/universities/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, token)
export const deleteUniversity = (token: string, id: string) =>
  request<{ status: string }>(`/api/v1/admin/universities/${id}`, { method: 'DELETE' }, token)

export const getDepartments = (token: string, params: Query = {}) =>
  request<Page<AdminDepartment>>(`/api/v1/admin/departments${query(params)}`, {}, token)
export const createDepartment = (token: string, data: Record<string, unknown>) =>
  request<AdminDepartment>('/api/v1/admin/departments', { method: 'POST', body: JSON.stringify(data) }, token)
export const updateDepartment = (token: string, id: string, data: Record<string, unknown>) =>
  request<AdminDepartment>(`/api/v1/admin/departments/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, token)
export const deleteDepartment = (token: string, id: string) =>
  request<{ status: string }>(`/api/v1/admin/departments/${id}`, { method: 'DELETE' }, token)

export const getPrograms = (token: string, params: Query = {}) =>
  request<Page<AdminProgram>>(`/api/v1/admin/programs${query(params)}`, {}, token)
export const createProgram = (token: string, data: Record<string, unknown>) =>
  request<AdminProgram>('/api/v1/admin/programs', { method: 'POST', body: JSON.stringify(data) }, token)
export const updateProgram = (token: string, id: string, data: Record<string, unknown>) =>
  request<AdminProgram>(`/api/v1/admin/programs/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, token)
export const deleteProgram = (token: string, id: string) =>
  request<{ status: string }>(`/api/v1/admin/programs/${id}`, { method: 'DELETE' }, token)

export const getFunding = (token: string, params: Query = {}) =>
  request<Page<AdminFunding>>(`/api/v1/admin/funding${query(params)}`, {}, token)
export const createFunding = (token: string, data: Record<string, unknown>) =>
  request<AdminFunding>('/api/v1/admin/funding', { method: 'POST', body: JSON.stringify(data) }, token)
export const updateFunding = (token: string, id: string, data: Record<string, unknown>) =>
  request<AdminFunding>(`/api/v1/admin/funding/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, token)
export const deleteFunding = (token: string, id: string) =>
  request<{ status: string }>(`/api/v1/admin/funding/${id}`, { method: 'DELETE' }, token)

export const getVisas = (token: string, params: Query = {}) =>
  request<Page<AdminVisa>>(`/api/v1/admin/visas${query(params)}`, {}, token)
export const createVisa = (token: string, data: Record<string, unknown>) =>
  request<AdminVisa>('/api/v1/admin/visas', { method: 'POST', body: JSON.stringify(data) }, token)
export const updateVisa = (token: string, id: string, data: Record<string, unknown>) =>
  request<AdminVisa>(`/api/v1/admin/visas/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, token)
export const deleteVisa = (token: string, id: string) =>
  request<{ status: string }>(`/api/v1/admin/visas/${id}`, { method: 'DELETE' }, token)

export const getPublications = (token: string, professorId: string) =>
  request<AdminPublication[]>(`/api/v1/admin/professors/${professorId}/publications`, {}, token)
export const createPublication = (token: string, professorId: string, data: Record<string, unknown>) =>
  request<AdminPublication>(
    `/api/v1/admin/professors/${professorId}/publications`,
    { method: 'POST', body: JSON.stringify(data) },
    token,
  )
export const updatePublication = (token: string, id: string, data: Record<string, unknown>) =>
  request<AdminPublication>(`/api/v1/admin/publications/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, token)
export const deletePublication = (token: string, id: string) =>
  request<{ status: string }>(`/api/v1/admin/publications/${id}`, { method: 'DELETE' }, token)

export const getResearchInterests = (token: string, professorId: string) =>
  request<AdminResearchInterest[]>(
    `/api/v1/admin/professors/${professorId}/research-interests`,
    {},
    token,
  )
export const createResearchInterest = (token: string, professorId: string, data: Record<string, unknown>) =>
  request<AdminResearchInterest>(
    `/api/v1/admin/professors/${professorId}/research-interests`,
    { method: 'POST', body: JSON.stringify(data) },
    token,
  )
export const deleteResearchInterest = (token: string, id: string) =>
  request<{ status: string }>(`/api/v1/admin/research-interests/${id}`, { method: 'DELETE' }, token)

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
