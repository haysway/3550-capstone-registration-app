import { DATABASE_URL } from '../utils/firebase.js'

const dayOrder = ["M", "T", "W", "TH", "F"];
const dayNames = { M: 'Mon', T: 'Tue', W: 'Wed', TH: 'Thu', F: 'Fri' }

// Enrollment contract: students is a list of Firebase Auth user IDs.
// A UID-keyed map ({ uid: true }) is also accepted.
export function isEnrolled(students, userId) {
  return getEnrolledStudentIds(students).includes(userId)
}

export function getEnrolledStudentIds(students) {
  if (Array.isArray(students)) {
    return students.filter((userId) => typeof userId === 'string' && userId)
  }
  if (!students || typeof students !== 'object') return []
  return Object.entries(students).flatMap(([key, value]) => {
    if (value === true) return [key]
    return typeof value === 'string' && value ? [value] : []
  })
}

export function toDashboardCourse(id, course) {
  return {
    ...course,
    id,
    category: course.department || 'Course',
    code: [course.department, course.number].filter(Boolean).join('-'),
    room: course.location || 'Not assigned',
    schedule: `${(course.days || []).sort((a, b) => dayOrder.indexOf(a) - dayOrder.indexOf(b)).map((day) => dayNames[day] || day).join('/')} ${course.startTime || ''}–${course.endTime || ''}`.trim(),
    credits: Number(course.credits) || 0,
  }
}

function databaseUrl(path, token) {
  const url = `${DATABASE_URL.replace(/\/$/, '')}/${path}.json`
  return token ? `${url}?auth=${encodeURIComponent(token)}` : url
}

async function checkedFetch(url, options) {
  const response = await fetch(url, options)
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error('Access denied. Please log in again. If this continues, check Firebase permissions.')
    }
    throw new Error('Could not reach the database. Please try again.')
  }
  return response
}

export async function loadStudentDashboard({ userId, token, signal }) {
  const [coursesResponse, profileResponse] = await Promise.all([
    checkedFetch(databaseUrl('courses', token), { signal }),
    checkedFetch(databaseUrl(`users/${userId}`, token), { signal }),
  ])
  const [courses, profile] = await Promise.all([coursesResponse.json(), profileResponse.json()])
  return {
    studentName: [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || 'Student',
    courses: Object.entries(courses || {})
      .filter(([, course]) => course && isEnrolled(course.students, userId))
      .map(([id, course]) => toDashboardCourse(id, course)),
  }
}

export async function dropStudentCourse({ courseId, userId, token }) {
  const url = databaseUrl(`courses/${encodeURIComponent(courseId)}`, token)
  // Conditional writes keep the roster and seat count together and avoid
  // overwriting another student's enrollment or an instructor's edit.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await checkedFetch(url, { headers: { 'X-Firebase-ETag': 'true' } })
    const course = await response.json()
    if (!course || !isEnrolled(course.students, userId)) return

    const students = Array.isArray(course.students)
      ? course.students.filter((id) => id !== userId)
      : Object.fromEntries(Object.entries(course.students).filter(([key, value]) =>
        value !== userId && !(key === userId && value === true),
      ))
    const etag = response.headers.get('ETag')
    if (!etag) throw new Error('Could not safely update this course. Please try again.')
    const updatedCourse = {
      ...course,
      students,
      occupiedSeats: Math.max(0, (Number(course.occupiedSeats) || 0) - 1),
    }
    const saved = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'if-match': etag },
      body: JSON.stringify(updatedCourse),
    })
    if (saved.status === 412) continue
    if (!saved.ok) throw new Error('Could not save the course drop. Please try again or check Firebase permissions.')
    return
  }
  throw new Error('This course is being updated. Please try dropping it again.')
}

export async function loadCourseCatalog({ token = '', signal } = {}) {
  const response = await checkedFetch(databaseUrl('courses', token), { signal })
  const courses = await response.json()
  return Object.entries(courses || {}).filter(([, course]) => course)
    .map(([id, course]) => toDashboardCourse(id, course))
}

function timeMinutes(value) {
  if (!/^\d{2}:\d{2}$/.test(value || '')) return null
  const [hours, minutes] = value.split(':').map(Number)
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null
}

function validSchedule(course) {
  const start = timeMinutes(course.startTime)
  const end = timeMinutes(course.endTime)
  return Array.isArray(course.days) && course.days.length > 0 &&
    course.days.every((day) => Object.hasOwn(dayNames, day)) &&
    start !== null && end !== null && start < end
}

export function findScheduleConflict(course, registeredCourses) {
  if (!validSchedule(course) || registeredCourses.some((item) => !validSchedule(item))) {
    throw new Error('A course has missing or invalid meeting times. Please contact the instructor before registering.')
  }
  return registeredCourses.find((registered) =>
    course.days.some((day) => registered.days.includes(day)) &&
    timeMinutes(course.startTime) < timeMinutes(registered.endTime) &&
    timeMinutes(registered.startTime) < timeMinutes(course.endTime),
  )
}

export async function registerStudentCourse({ courseId, userId, token }) {
  if (!userId || !token || token === 'EXPIRED') throw new Error('Please log in as a student to register.')
  const profileResponse = await checkedFetch(databaseUrl(`users/${userId}`, token))
  const profile = await profileResponse.json()
  if (profile?.role !== 'Student') throw new Error('Only students can register for courses.')

  // A conditional write on the catalog also protects against two simultaneous
  // registrations for different, overlapping courses by the same student.
  const url = databaseUrl('courses', token)
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await checkedFetch(url, { headers: { 'X-Firebase-ETag': 'true' } })
    const courses = await response.json()
    const course = courses?.[courseId]
    if (!course) throw new Error('This course is no longer available.')
    if (isEnrolled(course.students, userId)) throw new Error('You are already registered for this course.')
    const rosterCount = Object.values(course.students || {}).filter(Boolean).length
    const occupiedSeats = Math.max(Number(course.occupiedSeats) || 0, rosterCount)
    if (!Number.isFinite(Number(course.seats)) || occupiedSeats >= Number(course.seats)) {
      throw new Error('This course is full.')
    }
    const registeredCourses = Object.values(courses).filter((item) => item && isEnrolled(item.students, userId))
    const conflict = findScheduleConflict(course, registeredCourses)
    if (conflict) throw new Error(`Schedule conflict with ${conflict.title}. Choose a different meeting time.`)
    const students = Array.isArray(course.students) || !course.students
      ? [...(course.students || []).filter(Boolean), userId]
      : { ...course.students, [userId]: true }
    const updatedCourse = { ...course, students, occupiedSeats: occupiedSeats + 1 }
    const etag = response.headers.get('ETag')
    if (!etag) throw new Error('Could not safely register. Please try again.')
    const saved = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'if-match': etag },
      body: JSON.stringify({ ...courses, [courseId]: updatedCourse }),
    })
    if (saved.status === 412) continue
    if (!saved.ok) throw new Error('Could not save registration. Please try again or check Firebase permissions.')
    return toDashboardCourse(courseId, updatedCourse)
  }
  throw new Error('The catalog is being updated. Please try registering again.')
}
