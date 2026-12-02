import { useRef, useState } from 'react'
import { Link, useRouteLoaderData } from 'react-router-dom'
import { isEnrolled } from '../services/studentCourses.js'
import useCourseRegistration from '../hooks/useCourseRegistration.js'
import RegistrationDialog from './RegistrationDialog.jsx'

export default function CourseCatalog() {
  const token = useRouteLoaderData('root')
  const role = localStorage.getItem('role')
  const userId = localStorage.getItem('userId')
  const isStudent = token && token !== 'EXPIRED' && role === 'Student'
  const { courses, isLoading, error, register, retry } = useCourseRegistration()
  const dialogRef = useRef(null)
  const [selectedCourse, setSelectedCourse] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [registrationError, setRegistrationError] = useState('')
  const [message, setMessage] = useState('')

  function requestRegistration(course) {
    setSelectedCourse(course)
    setRegistrationError('')
    setMessage('')
    dialogRef.current.showModal()
  }

  async function confirmRegistration() {
    setIsSubmitting(true)
    setRegistrationError('')
    try {
      await register(selectedCourse.id)
      setMessage(`You are registered for ${selectedCourse.title}.`)
      dialogRef.current.close()
    } catch (err) {
      setRegistrationError(err.message || 'Could not register. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="dashboard">
      <h1>Course catalog</h1>
      <p>Browse available classes and register for your next semester.</p>
      <p role="status" className="status-message">{message}</p>
      {isStudent && <p><Link to="/student">View my registered courses</Link></p>}
      {isLoading ? <p role="status">Loading courses…</p> : error ? (
        <div><p role="alert" className="error-message">{error}</p><button className="button" onClick={retry}>Try again</button></div>
      ) : courses.length === 0 ? <p>No courses are available yet.</p> : (
        <div className="course-grid">{courses.map((course) => {
          const enrolled = isStudent && isEnrolled(course.students, userId)
          const occupied = Math.max(Number(course.occupiedSeats) || 0, Object.values(course.students || {}).filter(Boolean).length)
          const available = Math.max(0, (Number(course.seats) || 0) - occupied)
          return <article className="course-card" key={course.id}>
            <div className="card-top"><span className="category">{course.category}</span><span>{course.credits} credits</span></div>
            <h2>{course.title}</h2>
            <p className="course-meta">{course.code} · {course.room}</p>
            <p className="description">{course.description}</p>
            <p>{course.schedule}</p><p>{course.instructor} · {available} seats available</p>
            <div className="card-bottom">
              {isStudent ? <button className="button" disabled={enrolled || available === 0} onClick={() => requestRegistration(course)}>
                {enrolled ? 'Registered' : available === 0 ? 'Course full' : 'Register'}
                <span className="sr-only">: {course.title}</span>
              </button> : !token || token === 'EXPIRED' ? <Link to="/authentication?mode=login">Log in to register</Link> : <span>Student registration only</span>}
            </div>
          </article>
        })}</div>
      )}
      <RegistrationDialog dialogRef={dialogRef} course={selectedCourse} isSubmitting={isSubmitting}
        error={registrationError} onConfirm={confirmRegistration} onCancel={() => dialogRef.current.close()} />
    </main>
  )
}
