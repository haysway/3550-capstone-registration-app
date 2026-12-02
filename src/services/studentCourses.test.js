import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { dropStudentCourse, getEnrolledStudentIds, isEnrolled, loadStudentDashboard } from './studentCourses.js'

const originalFetch = globalThis.fetch
const session = { userId: 'student-1', token: 'test-token' }
const course = {
  title: 'Frameworks', department: 'CS', number: '3350', location: 'Lab A',
  days: ['T', 'TH'], startTime: '14:00', endTime: '15:15', credits: '3',
  students: ['student-1', 'student-2'], occupiedSeats: 2,
}
function response(data, status = 200, etag = '"version-1"') {
  return new Response(JSON.stringify(data), { status, headers: { ETag: etag } })
}
afterEach(() => { globalThis.fetch = originalFetch })

test('loads only the signed-in student’s registrations and adapts Firebase fields', async () => {
  globalThis.fetch = async (url) => url.includes('/users/')
    ? response({ firstName: 'Alex', lastName: 'Student' })
    : response({ enrolled: course, other: { ...course, students: ['student-2'] } })
  const result = await loadStudentDashboard(session)
  assert.equal(result.studentName, 'Alex Student')
  assert.equal(result.courses.length, 1)
  assert.equal(result.courses[0].id, 'enrolled')
  assert.equal(result.courses[0].code, 'CS-3350')
  assert.equal(result.courses[0].room, 'Lab A')
  assert.equal(result.courses[0].schedule, 'Tue/Thu 14:00–15:15')
  assert.equal(result.courses[0].credits, 3)
})

test('handles an empty Firebase catalog', async () => {
  globalThis.fetch = async () => response(null)
  assert.deepEqual((await loadStudentDashboard(session)).courses, [])
})

test('rejects a denied load instead of showing an empty schedule', async () => {
  globalThis.fetch = async () => response({ error: 'Permission denied' }, 401)
  await assert.rejects(loadStudentDashboard(session), /Access denied/)
})

test('persists the drop and seat count together while preserving other course data', async () => {
  let saved
  globalThis.fetch = async (url, options) => {
    assert.ok(url.includes('auth=test-token'))
    if (options.method === 'PUT') {
      assert.equal(options.headers['if-match'], '"version-1"')
      saved = JSON.parse(options.body)
      return response(saved)
    }
    return response(course)
  }
  await dropStudentCourse({ ...session, courseId: 'course-1' })
  assert.deepEqual(saved.students, ['student-2'])
  assert.equal(saved.occupiedSeats, 1)
  assert.equal(saved.title, course.title)
  assert.equal(saved.location, course.location)
})

test('retries concurrent changes using the latest roster', async () => {
  let writes = 0
  globalThis.fetch = async (url, options) => {
    if (options.method !== 'PUT') return response(writes ? { ...course, students: [...course.students, 'student-3'], occupiedSeats: 3 } : course)
    writes += 1
    if (writes === 1) return response({}, 412)
    const saved = JSON.parse(options.body)
    assert.deepEqual(saved.students, ['student-2', 'student-3'])
    assert.equal(saved.occupiedSeats, 2)
    return response(saved)
  }
  await dropStudentCourse({ ...session, courseId: 'course-1' })
  assert.equal(writes, 2)
})

test('rejects failed saves so the dashboard can keep the course and show an error', async () => {
  globalThis.fetch = async (url, options) => options.method === 'PUT' ? response({}, 403) : response(course)
  await assert.rejects(dropStudentCourse({ ...session, courseId: 'course-1' }), /Could not save/)
})

test('a repeated drop does not decrement seats twice', async () => {
  globalThis.fetch = async (url, options) => {
    assert.notEqual(options.method, 'PUT')
    return response({ ...course, students: ['student-2'], occupiedSeats: 1 })
  }
  await dropStudentCourse({ ...session, courseId: 'course-1' })
})

test('supports Firebase sparse lists and UID-keyed enrollment maps', async () => {
  assert.equal(isEnrolled({ 2: 'student-1' }, 'student-1'), true)
  assert.deepEqual(getEnrolledStudentIds(['student-1', 'student-2']), ['student-1', 'student-2'])
  assert.deepEqual(getEnrolledStudentIds({ 'student-1': true, 'student-2': false }), ['student-1'])
  globalThis.fetch = async (url, options) => {
    if (options.method === 'PUT') {
      assert.deepEqual(JSON.parse(options.body).students, { 'student-2': true })
      return response({})
    }
    return response({ ...course, students: { 'student-1': true, 'student-2': true } })
  }
  await dropStudentCourse({ ...session, courseId: 'course-1' })
})
