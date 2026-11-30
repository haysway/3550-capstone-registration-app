import StudentDashboard from '../components/StudentDashboard.jsx'
import SiteHeader from '../components/SiteHeader.jsx'
import useStudentCourses from '../hooks/useStudentCourses.js'

export default function StudentDashboardPage() {
  const { courses, studentName, isLoading, error, dropCourse, retry } = useStudentCourses()

  return (
    <>
      <SiteHeader studentName={studentName} />
      {isLoading ? (
        <main className="dashboard" role="status">Loading your registered courses…</main>
      ) : error ? (
        <main className="dashboard">
          <h1>My registered courses</h1>
          <p role="alert" className="error-message">{error}</p>
          <button className="button" onClick={retry}>Try again</button>
        </main>
      ) : (
        <StudentDashboard courses={courses} onDropCourse={dropCourse} />
      )}
    </>
  )
}
