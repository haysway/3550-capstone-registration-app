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
  return `${DATABASE_URL.replace(/\/$/, '')}/${path}.json?auth=${encodeURIComponent(token)}`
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
