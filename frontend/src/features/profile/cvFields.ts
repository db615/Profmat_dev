const CV_DEGREE_RANK: Record<string, number> = {
  Postdoc: 8,
  PhD: 7,
  MPhil: 6,
  MSc: 5,
  MEng: 5,
  MBA: 5,
  MTech: 5,
  MA: 5,
  Masters: 4,
  BSc: 3,
  BEng: 3,
  BTech: 3,
  BBA: 3,
  BCom: 3,
  BA: 3,
  Bachelors: 2,
  Associate: 1,
}

export const CV_FIELD_LABELS: Record<string, string> = {
  full_name: 'Full name',
  degree_level: 'Degree level',
  field_of_study: 'Field of study',
  previous_university: 'Previous university',
  gpa: 'GPA',
  graduation_year: 'Graduation year',
  english_test_score: 'English test',
  research_interests: 'Research interests',
  skills: 'Skills',
  publications: 'Publications',
  research_experience: 'Research experience',
  preferred_degree: 'Preferred degree',
}

export function cvFieldValues(parsed: any): Record<string, string> {
  if (!parsed) return {}
  const education = [...(parsed.education || [])].sort(
    (a: any, b: any) =>
      (CV_DEGREE_RANK[b.degree_level] || 0) - (CV_DEGREE_RANK[a.degree_level] || 0) ||
      (b.end_year || 0) - (a.end_year || 0),
  )
  const highest = education[0] || {}
  const english = (parsed.test_scores || [])
    .filter((item: any) => ['TOEFL', 'IELTS', 'PTE', 'Duolingo'].includes(item.test_type))
    .map((item: any) => `${item.test_type} ${item.score}`)
  const publications = (parsed.publications || [])
    .filter((item: any) => item.title)
    .map((item: any) => (item.year ? `${item.title} (${item.year})` : item.title))
  const raw: Record<string, any> = {
    full_name: parsed.full_name,
    degree_level: highest.degree_level,
    field_of_study: highest.field_of_study,
    previous_university: highest.institution,
    gpa: highest.gpa,
    graduation_year: parsed.graduation_year,
    english_test_score: english.join('; '),
    research_interests: parsed.research_interests,
    skills: (parsed.skills || []).join(', '),
    publications: publications.join('; '),
    research_experience: parsed.research_experience,
    preferred_degree: parsed.preferred_degree,
  }
  return Object.fromEntries(
    Object.entries(raw)
      .filter(([, value]) => value !== null && value !== undefined && String(value).trim() !== '')
      .map(([key, value]) => [key, String(value)]),
  )
}
