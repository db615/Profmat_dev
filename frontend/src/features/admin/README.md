# Admin feature

Role-gated console shown only when `session.user.role === 'ADMIN'`.

- `AdminTab.tsx` — shell, summary cards, and panel layout.
- `UsersPanel.tsx` — search accounts, promote/demote, enable/disable, delete.
- `ProfessorsPanel.tsx` — create, verify, hide, archive, restore, delete professors.
- `CatalogPanel.tsx` — create, edit, and delete countries, universities, departments,
  programmes, funding, and visas; manage a professor's publications and research
  interests.
- `ContentPanel.tsx` — news, advertisements, important information, featured
  opportunities, including click counters.
- `adminApi.ts` — admin-only endpoints, kept separate from student APIs.

The `admin` tab is declared in `src/app/navigation.ts` with `adminOnly: true`; the
shell filters it and renders the tab only for administrators. Every admin route is
also guarded server-side by `AdminDep`.
