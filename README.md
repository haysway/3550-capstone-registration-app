# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.


## Student dashboard Firebase integration

The `/student` page loads the authenticated user's profile from `users/{userId}`
and filters `courses` to the courses whose `students` list contains that Firebase
Auth UID. Enrollment uses `students: ["uid-1", "uid-2"]`; a UID-keyed map such as
`students: { "uid-1": true }` is also supported. The future registration feature
must write this same roster and keep `occupiedSeats` in sync.

Dropping a course reads its latest Firebase ETag, removes only the current user,
and conditionally saves the course with its decremented seat count. A conflicting
write is retried up to three times. The dashboard removes the course only after a
successful save. Existing course fields and other students are preserved.

Firebase rules must allow the signed-in student to read courses and their own
profile and to make the enrollment update. Enforce authorization and validation
in Firebase rules; client route protection alone is insufficient. No database
rules are changed by this integration.

Run `npm test` for mocked Firebase request tests. To check persistence against the
live database, sign in as a student enrolled in a test course, open My Courses,
drop that course, and refresh. Verify the student is removed from that course's
`students` roster and `occupiedSeats` decreases by one. Registration is not yet
implemented, so an account with no existing enrollments shows the empty state.

AI assistance: OpenAI Codex assisted with the student dashboard Firebase service,
custom hook, page integration, and automated tests. Review and supplement this
acknowledgment as required by the course AI citation policy.
