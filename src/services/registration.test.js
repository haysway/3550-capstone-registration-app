import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { findScheduleConflict, registerStudentCourse } from './studentCourses.js'

const originalFetch = globalThis.fetch
const session = { userId: 'student-1', token: 'token', courseId: 'target' }
const target = { title: 'React', days: ['M', 'W'], startTime: '10:00', endTime: '11:00', seats: 3, occupiedSeats: 1, students: ['other'], credits: 3 }
const existing = { ...target, title: 'Math', startTime: '10:30', endTime: '11:30', students: ['student-1'] }
const response = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { ETag: '"version"' } })
afterEach(() => { globalThis.fetch = originalFetch })

function mockCatalog(courses, onSave = () => response({}), role = 'Student') {
  globalThis.fetch = async (url, options = {}) => {
    if (url.includes('/users/')) return response({ role })
    if (options.method === 'PUT') return onSave(JSON.parse(options.body), options)
    return response(courses)
  }
}

test('detects overlap, including one meeting contained inside another', () => {
  assert.equal(findScheduleConflict(target, [existing]), existing)
  assert.ok(findScheduleConflict({ ...target, startTime: '10:40', endTime: '10:50' }, [existing]))
})

test('permits different days and back-to-back classes', () => {
  assert.equal(findScheduleConflict(target, [{ ...existing, days: ['T'] }]), undefined)
  assert.equal(findScheduleConflict(target, [{ ...existing, startTime: '11:00', endTime: '12:00' }]), undefined)
})

test('rejects missing or invalid times instead of skipping conflict checks', () => {
  for (const startTime of ['', '25:00', '11:00']) {
    assert.throws(() => findScheduleConflict({ ...target, startTime }, []), /invalid meeting times/)
  }
})

test('saves enrollment and seat count together, preserving other courses', async () => {
  let saved = false
  mockCatalog({ target, unrelated: { ...existing, students: [] } }, (data, options) => {
    saved = true
    assert.deepEqual(data.target.students, ['other', 'student-1'])
    assert.equal(data.target.occupiedSeats, 2)
    assert.equal(data.unrelated.title, 'Math')
    assert.equal(options.headers['if-match'], '"version"')
    return response(data)
  })
  const result = await registerStudentCourse(session)
  assert.equal(saved, true)
  assert.equal(result.id, 'target')
})

test('blocks duplicate registrations, full courses, deleted courses, and conflicts without writing', async () => {
  const scenarios = [
    [{ target: { ...target, students: ['student-1'] } }, /already registered/],
    [{ target: { ...target, occupiedSeats: 3 } }, /full/],
    [{}, /no longer available/],
    [{ target, existing }, /Schedule conflict with Math/],
  ]
  for (const [courses, expected] of scenarios) {
    mockCatalog(courses, () => assert.fail('must not save invalid enrollment'))
    await assert.rejects(registerStudentCourse(session), expected)
  }
})

test('blocks instructors and missing sessions', async () => {
  mockCatalog({ target }, () => assert.fail('must not save'), 'Instructor')
  await assert.rejects(registerStudentCourse(session), /Only students/)
  await assert.rejects(registerStudentCourse({ ...session, token: null }), /log in/)
})

test('failed writes reject so the UI does not show success', async () => {
  mockCatalog({ target }, () => response({}, 403))
  await assert.rejects(registerStudentCourse(session), /Could not save registration/)
})

test('rechecks schedule after a concurrent registration and blocks the new conflict', async () => {
  let writes = 0
  globalThis.fetch = async (url, options = {}) => {
    if (url.includes('/users/')) return response({ role: 'Student' })
    if (options.method === 'PUT') { writes += 1; return response({}, 412) }
    return response(writes ? { target, existing } : { target })
  }
  await assert.rejects(registerStudentCourse(session), /Schedule conflict/)
  assert.equal(writes, 1)
})

test('retries are bounded when the catalog keeps changing', async () => {
  let writes = 0
  mockCatalog({ target }, () => { writes += 1; return response({}, 412) })
  await assert.rejects(registerStudentCourse(session), /catalog is being updated/)
  assert.equal(writes, 3)
})
