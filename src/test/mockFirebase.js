import { vi } from 'vitest'
import { course } from './fixtures.js'

// Product Tester-style fetch mock: exercise real components, hooks, and services
// without sending any HTTP requests to Firebase.
export function mockFirebase() {
  const database = {
    courses: { [course.id]: { ...course, number: '3350', location: 'Lab A' } },
    profile: { firstName: 'Alex', lastName: 'Student', role: 'Student' },
    loadError: false,
    saveError: false,
    loadGate: null,
    saveGate: null,
  }
  const fetchMock = vi.fn(async (url, options = {}) => {
    if (options.method === 'PUT') {
      if (database.saveGate) await database.saveGate.promise
      return response(database.saveError ? { error: 'Permission denied' } : {}, database.saveError ? 403 : 200)
    }
    if (database.loadGate) await database.loadGate.promise
    if (database.loadError) return response({ error: 'Unavailable' }, 503)
    if (url.includes('/users/')) return response(database.profile)
    if (url.includes(`/courses/${course.id}.json`)) return response(database.courses[course.id])
    if (url.includes('/courses.json')) return response(database.courses)
    throw new Error(`Unexpected mocked request: ${url}`)
  })
  vi.stubGlobal('fetch', fetchMock)
  return { database, fetchMock, writes: () => fetchMock.mock.calls.filter(([, options]) => options?.method === 'PUT') }
}

function response(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ETag: '"test-version"' } })
}
