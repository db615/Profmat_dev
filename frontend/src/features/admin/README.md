# Admin feature

Role-gated console shown only when `session.user.role === 'ADMIN'`.

- `AdminLayout.tsx` — routed shell with the admin section navigation.
- `AdminOverview.tsx` — summary totals and shortcuts to each admin area.
- `adminNavigation.ts` — admin route paths, labels, and descriptions.
- `AdminPages.tsx` — token/notice wiring for the routed admin panels.
- `UsersPanel.tsx` — search accounts, promote/demote, enable/disable, delete.
- `ProfessorsPanel.tsx` — create, verify, hide, archive, restore, delete professors.
- `CatalogPanel.tsx` — create, edit, and delete countries, universities, departments,
  programmes, funding, and visas; manage a professor's publications and research
  interests.
- `ContentPanel.tsx` — news, advertisements, important information, featured
  opportunities, including click counters.
- `adminApi.ts` — admin-only endpoints, kept separate from student APIs.

The `admin` tab is declared in `src/app/navigation.ts` with `adminOnly: true`; the
shell filters it and renders the routed admin console only for administrators. The
console owns `/admin` (overview), `/admin/users`, `/admin/professors`,
`/admin/catalog`, and `/admin/content`. Every admin endpoint is also guarded
server-side by `AdminDep`.
