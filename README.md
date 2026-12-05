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


## Course registration

The catalog now loads Firebase courses and opens a confirmation dialog for student
registration. Guests can browse (when public reads are allowed by Firebase rules)
and follow the login link; instructors do not receive a registration button.
Confirmation verifies the saved profile is a Student and checks the latest roster,
capacity, and registered course times. A shared day with intersecting time ranges
is a conflict; a class ending exactly when another begins is allowed. Missing or
invalid meeting times block registration until the course is corrected.

Registration uses a conditional PUT at `/courses` so both capacity and conflicts
across different courses are checked against one catalog version. A concurrent
change triggers a fresh check, with at most three attempts. This is appropriate
for the small project catalog; larger applications should move enrollment to a
server transaction. Firebase rules must authorize and validate this update at the
catalog level while preventing changes to other students or course metadata.
Do not grant unrestricted catalog writes to make registration work. Rules are
managed outside this repository and have not been changed or verified here.

Manual verification: sign in as a Student, register from the catalog, then open
My Courses and refresh to confirm persistence. Try registering for an overlapping
course, a full course, and an already registered course. Verify adjacent meeting
times and different meeting days are allowed. Verify an Instructor cannot register.
Automated mocked request tests run with `npm test`; live Firebase verification
requires a signed-in account and courses with valid meeting times.

OpenAI Codex also assisted with the registration dialog, catalog integration,
registration hook/service, schedule checks, and automated request tests.


## UI component tests

Following the Product Tester examples, Vitest and React Testing Library render
real components and use user-event for clicks. `src/test/mockFirebase.js` replaces
`fetch` with mock API responses. The actual registration/drop hooks and Firebase
service code still run, but no network requests reach Firebase.

The catalog tests cover confirmation, cancellation, pending buttons, saved
registration/seat display, conflict feedback, failed saves and retry, full or
already registered courses, guest/instructor controls, and failed catalog loads.
The student dashboard tests cover loading, drop confirmation/cancellation,
pending saves, saved removal from cards and schedule, updated counts/credits,
empty state, failed drops with retry, and failed dashboard loads with retry.

- `npm test`: run service tests and UI tests once.
- `npm run test:ui`: run just the UI tests once.
- `npm run test:ui:watch`: rerun UI tests while editing.
- `npm run test:services`: run the original request/schedule tests.

The jsdom setup supplies native dialog open/close methods because jsdom does not
implement them. These tests check visible dialog states and interactions; actual
browser focus trapping and live Firebase rules are covered by manual testing.
OpenAI Codex assisted with the UI test setup, mock API helper, and test cases.
