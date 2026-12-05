export const course = {
  id: 'react-3350', title: 'Client Side Frameworks', code: 'CS-3350',
  department: 'CS', category: 'CS', instructor: 'Jane Doe', room: 'Lab A',
  schedule: 'Mon/Wed 10:00–11:00', days: ['M', 'W'], startTime: '10:00',
  endTime: '11:00', credits: 3, seats: 10, occupiedSeats: 0, students: [],
  description: 'Build React applications.',
}

export function signIn(role = 'Student') {
  localStorage.setItem('userId', 'student-1')
  localStorage.setItem('role', role)
  localStorage.setItem('token', 'test-token')
  localStorage.setItem('expiration', new Date(Date.now() + 3600000).toISOString())
}

export function deferred() {
  let resolve
  let reject
  const promise = new Promise((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}
