import { ApiError, errorDetail, query, request } from './client'
import type { Query } from './client'

// Catalog and home
export const getHome = () => request<any>('/api/v1/home')
export const getHomeSummary = () => request<any>('/api/v1/home/summary')
export const getCountries = () => request<any[]>('/api/v1/countries')
export const getVisas = (countryCode: string) => request<any[]>(`/api/v1/countries/${countryCode}/visas`)
export const getUniversities = (params: Query = {}) => request<any[]>(`/api/v1/universities${query(params)}`)
export const getUniversity = (id: string) => request<any>(`/api/v1/universities/${id}`)
export const getPrograms = (universityId: string) => request<any[]>(`/api/v1/universities/${universityId}/programs`)
export const getUniversityProfessors = (universityId: string, departmentId?: string) =>
  request<any[]>(`/api/v1/universities/${universityId}/professors${query({ department_id: departmentId })}`)
export const getFunding = (universityId: string) => request<any[]>(`/api/v1/universities/${universityId}/funding`)
export const getNews = (limit = 20) => request<any[]>(`/api/v1/news${query({ limit })}`)
export const getAds = (universityId?: string) => request<any[]>(`/api/v1/advertisements${query({ university_id: universityId })}`)

// Professors
export const searchProfessors = (params: Query = {}) =>
  request<{ items: any[]; total: number; limit: number; offset: number }>(`/api/v1/professors${query(params)}`)
export const getProfessorFilters = () => request<any>('/api/v1/professors/filters')
export const getProfessor = (id: string) => request<any>(`/api/v1/professors/${id}`)
export const getProfessorMatchDetails = (id: string, token: string) =>
  request<any>(`/api/v1/professors/${id}/match-details`, {}, token)
export const getProfessorOpportunities = (id: string) => request<any>(`/api/v1/professors/${id}/opportunities`)
export const getProfessorResearchInterests = (id: string) =>
  request<any[]>(`/api/v1/professors/${id}/research-interests`)
export const getProfessorPublications = (id: string) =>
  request<any[]>(`/api/v1/professors/${id}/publications`)
export const getRelatedProfessors = (id: string) => request<any[]>(`/api/v1/professors/${id}/related-professors`)

// Profile
export const getAcademicProfile = (token: string) => request<any>('/api/v1/me/academic-profile', {}, token)
export const saveAcademicProfile = (token: string, data: any) => request<any>('/api/v1/me/academic-profile', { method: 'PUT', body: JSON.stringify(data) }, token)
export const getResearchProfile = (token: string) => request<any>('/api/v1/me/research-profile', {}, token)
export const saveResearchProfile = (token: string, data: any) => request<any>('/api/v1/me/research-profile', { method: 'PUT', body: JSON.stringify(data) }, token)
export const getCVs = (token: string) => request<any[]>('/api/v1/me/cvs', {}, token)
export const uploadCV = (token: string, file: File, version?: string) => {
  const form = new FormData()
  form.append('file', file)
  if (version?.trim()) form.append('version', version.trim())
  return request<any>('/api/v1/me/cvs/upload', { method: 'POST', body: form }, token)
}
export const getCV = (token: string, id: string) => request<any>(`/api/v1/me/cvs/${id}`, {}, token)
export const deleteCV = (token: string, id: string) => request<any>(`/api/v1/me/cvs/${id}`, { method: 'DELETE' }, token)
export const applyCV = (token: string, id: string, data: any) => request<any>(`/api/v1/me/cvs/${id}/apply`, { method: 'POST', body: JSON.stringify(data) }, token)
export async function downloadCV(token: string, id: string, filename: string): Promise<void> {
  let response: Response
  try {
    response = await fetch(`/api/v1/me/cvs/${id}/download`, {
      credentials: 'include',
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}` },
    })
  } catch {
    throw new ApiError('Unable to reach the server. Please try again.', 0)
  }
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null)
    throw new ApiError(errorDetail(body) || 'Download failed.', response.status)
  }
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename || 'cv'
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
export const getPreferences = (token: string) => request<any[]>('/api/v1/me/preferences', {}, token)
export const addPreference = (token: string, data: any) => request<any>('/api/v1/me/preferences', { method: 'POST', body: JSON.stringify(data) }, token)
export const deletePreference = (token: string, id: string) => request<any>(`/api/v1/me/preferences/${id}`, { method: 'DELETE' }, token)
export const getCompleteness = (token: string) => request<any>('/api/v1/me/completeness', {}, token)
export const getDegrees = (token: string) => request<any[]>('/api/v1/me/degrees', {}, token)
export const addDegree = (token: string, data: any) => request<any>('/api/v1/me/degrees', { method: 'POST', body: JSON.stringify(data) }, token)
export const deleteDegree = (token: string, id: string) => request<any>(`/api/v1/me/degrees/${id}`, { method: 'DELETE' }, token)
export const getTestScores = (token: string) => request<any[]>('/api/v1/me/test-scores', {}, token)
export const addTestScore = (token: string, data: any) => request<any>('/api/v1/me/test-scores', { method: 'POST', body: JSON.stringify(data) }, token)
export const deleteTestScore = (token: string, id: string) => request<any>(`/api/v1/me/test-scores/${id}`, { method: 'DELETE' }, token)
export const getExperiences = (token: string) => request<any[]>('/api/v1/me/research-experiences', {}, token)
export const addExperience = (token: string, data: any) => request<any>('/api/v1/me/research-experiences', { method: 'POST', body: JSON.stringify(data) }, token)
export const deleteExperience = (token: string, id: string) => request<any>(`/api/v1/me/research-experiences/${id}`, { method: 'DELETE' }, token)
export const getPublications = (token: string) => request<any[]>('/api/v1/me/publications', {}, token)
export const addPublication = (token: string, data: any) => request<any>('/api/v1/me/publications', { method: 'POST', body: JSON.stringify(data) }, token)
export const deletePublication = (token: string, id: string) => request<any>(`/api/v1/me/publications/${id}`, { method: 'DELETE' }, token)

// Matching
export const getProfessorMatches = (token: string) => request<any[]>('/api/v1/me/matches/professors', {}, token)
export const generateProfessorMatches = (token: string) => request<any[]>('/api/v1/me/matches/professors/refresh', { method: 'POST' }, token)
export const getUniversityMatches = (token: string) => request<any[]>('/api/v1/me/matches/universities', {}, token)
export const generateUniversityMatches = (token: string) => request<any[]>('/api/v1/me/matches/universities/refresh', { method: 'POST' }, token)

// Saved professors
export const getSavedProfessors = (token: string) => request<any[]>('/api/v1/me/saved-professors', {}, token)
export const saveProfessor = (token: string, data: any) => request<any>('/api/v1/me/saved-professors', { method: 'POST', body: JSON.stringify(data) }, token)
export const deleteSavedProfessor = (token: string, id: string) => request<any>(`/api/v1/me/saved-professors/${id}`, { method: 'DELETE' }, token)

// Applications
export const getApplications = (token: string) => request<any[]>('/api/v1/applications', {}, token)
export const createApplication = (token: string, data: any) => request<any>('/api/v1/applications', { method: 'POST', body: JSON.stringify(data) }, token)
export const getApplication = (token: string, id: string) => request<any>(`/api/v1/applications/${id}`, {}, token)
export const updateApplication = (token: string, id: string, data: any) => request<any>(`/api/v1/applications/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, token)
export const updateApplicationStage = (token: string, id: string, data: any) => request<any>(`/api/v1/applications/${id}/stage`, { method: 'PATCH', body: JSON.stringify(data) }, token)
export const archiveApplication = (token: string, id: string) => request<any>(`/api/v1/applications/${id}/archive`, { method: 'POST' }, token)
export const getApplicationHistory = (token: string, id: string) => request<any[]>(`/api/v1/applications/${id}/history`, {}, token)
export const getApplicationNotes = (token: string, id: string) => request<any[]>(`/api/v1/applications/${id}/notes`, {}, token)
export const addApplicationNote = (token: string, id: string, data: any) => request<any>(`/api/v1/applications/${id}/notes`, { method: 'POST', body: JSON.stringify(data) }, token)
export const deleteApplicationNote = (token: string, id: string, noteId: string) => request<any>(`/api/v1/applications/${id}/notes/${noteId}`, { method: 'DELETE' }, token)
export const getApplicationDocuments = (token: string, id: string) => request<any[]>(`/api/v1/applications/${id}/documents`, {}, token)
export const addApplicationDocument = (token: string, id: string, data: any) => request<any>(`/api/v1/applications/${id}/documents`, { method: 'POST', body: JSON.stringify(data) }, token)
export const deleteApplicationDocument = (token: string, id: string, documentId: string) => request<any>(`/api/v1/applications/${id}/documents/${documentId}`, { method: 'DELETE' }, token)
export const getApplicationChecklist = (token: string, id: string) => request<any[]>(`/api/v1/applications/${id}/checklist`, {}, token)

// Outreach
export const getOutreach = (token: string) => request<any[]>('/api/v1/outreach', {}, token)
export const createOutreach = (token: string, data: any) => request<any>('/api/v1/outreach', { method: 'POST', body: JSON.stringify(data) }, token)
export const getOutreachDetail = (token: string, id: string) => request<any>(`/api/v1/outreach/${id}`, {}, token)
export const updateOutreach = (token: string, id: string, data: any) => request<any>(`/api/v1/outreach/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, token)
export const updateOutreachStage = (token: string, id: string, data: any) => request<any>(`/api/v1/outreach/${id}/stage`, { method: 'PATCH', body: JSON.stringify(data) }, token)
export const deleteOutreach = (token: string, id: string) => request<any>(`/api/v1/outreach/${id}`, { method: 'DELETE' }, token)
export const getOutreachHistory = (token: string, id: string) => request<any[]>(`/api/v1/outreach/${id}/history`, {}, token)
export const getOutreachEmails = (token: string, id: string) => request<any[]>(`/api/v1/outreach/${id}/emails`, {}, token)
export const addOutreachEmail = (token: string, id: string, data: any) => request<any>(`/api/v1/outreach/${id}/emails`, { method: 'POST', body: JSON.stringify(data) }, token)
export const updateOutreachEmail = (token: string, id: string, emailId: string, data: any) => request<any>(`/api/v1/outreach/${id}/emails/${emailId}`, { method: 'PATCH', body: JSON.stringify(data) }, token)
export const deleteOutreachEmail = (token: string, id: string, emailId: string) => request<any>(`/api/v1/outreach/${id}/emails/${emailId}`, { method: 'DELETE' }, token)
export const getOutreachChecklist = (token: string, id: string) => request<any[]>(`/api/v1/outreach/${id}/checklist`, {}, token)

// Checklists
export const getChecklists = (token: string) => request<any[]>('/api/v1/checklists', {}, token)
export const createChecklist = (token: string, data: any) => request<any>('/api/v1/checklists', { method: 'POST', body: JSON.stringify(data) }, token)
export const getChecklist = (token: string, id: string) => request<any>(`/api/v1/checklists/${id}`, {}, token)
export const updateChecklist = (token: string, id: string, data: any) => request<any>(`/api/v1/checklists/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, token)
export const deleteChecklist = (token: string, id: string) => request<any>(`/api/v1/checklists/${id}`, { method: 'DELETE' }, token)
export const getChecklistItems = (token: string, id: string) => request<any[]>(`/api/v1/checklists/${id}/items`, {}, token)
export const addChecklistItem = (token: string, id: string, data: any) => request<any>(`/api/v1/checklists/${id}/items`, { method: 'POST', body: JSON.stringify(data) }, token)
export const updateChecklistItem = (token: string, id: string, itemId: string, data: any) => request<any>(`/api/v1/checklists/${id}/items/${itemId}`, { method: 'PATCH', body: JSON.stringify(data) }, token)
export const completeChecklistItem = (token: string, checklistId: string, itemId: string) => request<any>(`/api/v1/checklists/${checklistId}/items/${itemId}/complete`, { method: 'PATCH' }, token)
export const deleteChecklistItem = (token: string, id: string, itemId: string) => request<any>(`/api/v1/checklists/${id}/items/${itemId}`, { method: 'DELETE' }, token)

// Strategy
export const getStrategies = (token: string) => request<any[]>('/api/v1/me/strategy', {}, token)
export const generateStrategies = (token: string) => request<any[]>('/api/v1/me/strategy/generate', { method: 'POST' }, token)
export const updateRecommendation = (token: string, id: string, data: any) => request<any>(`/api/v1/me/recommendations/${id}`, { method: 'PATCH', body: JSON.stringify(data) }, token)
