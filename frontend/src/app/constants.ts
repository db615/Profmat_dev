export const APPLICATION_STAGES = [
  'SAVED',
  'SHORTLISTED',
  'PREPARING_DOCUMENTS',
  'SUBMITTED',
  'UNDER_REVIEW',
  'INTERVIEW',
  'OFFER',
  'REJECTED',
]

export const OUTREACH_STAGES = [
  'RESEARCHING',
  'DRAFTING_EMAIL',
  'SENT',
  'WAITING_FOR_REPLY',
  'REPLIED',
  'INTERVIEW',
  'OFFER',
  'CLOSED',
]

/** Document kinds offered by the application dossier. */
export const DOCUMENT_TYPES = [
  'TRANSCRIPT',
  'CV',
  'STATEMENT_OF_PURPOSE',
  'RECOMMENDATION',
  'TEST_SCORE',
  'OTHER',
]

const LABELS: Record<string, string> = {
  TRANSCRIPT: 'Transcript',
  CV: 'CV',
  STATEMENT_OF_PURPOSE: 'Statement of purpose',
  RECOMMENDATION: 'Recommendation',
  TEST_SCORE: 'Test score',
  OTHER: 'Other',
  SAVED: 'Saved',
  SHORTLISTED: 'Shortlisted',
  PREPARING_DOCUMENTS: 'Preparing documents',
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under review',
  INTERVIEW: 'Interview',
  OFFER: 'Offer',
  REJECTED: 'Rejected',
  RESEARCHING: 'Researching',
  DRAFTING_EMAIL: 'Drafting email',
  SENT: 'Sent',
  WAITING_FOR_REPLY: 'Waiting for reply',
  REPLIED: 'Replied',
  CLOSED: 'Closed',
  COMPLETED: 'Completed',
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  APPLICATION: 'Application',
  OUTREACH: 'Outreach',
  DOCUMENT: 'Document',
  TEST: 'Test',
  GENERAL: 'General',
}

/** Turns an API enum such as PREPARING_DOCUMENTS into readable text. */
export function labelFor(value?: string | null): string {
  if (!value) return '—'
  const known = LABELS[value]
  if (known) return known
  const words = value.toLowerCase().replace(/_/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}
