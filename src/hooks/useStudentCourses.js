import { useCallback, useEffect, useState } from 'react'
import { getAuthToken } from '../utils/auth-utils.js'
import { dropStudentCourse, loadStudentDashboard } from '../services/studentCourses.js'

function getSession() {
  const userId = localStorage.getItem('userId')
  const token = getAuthToken()
  if (!userId || !token || token === 'EXPIRED') {
    throw new Error('Your session has expired. Please log in again.')
  }
  return { userId, token }
}

export default function useStudentCourses() {
  const [courses, setCourses] = useState([])
  const [studentName, setStudentName] = useState('Student')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      setIsLoading(true)
      setError('')
      try {
        const data = await loadStudentDashboard({ ...getSession(), signal: controller.signal })
        if (controller.signal.aborted) return
        setCourses(data.courses)
        setStudentName(data.studentName)
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message || 'Could not load your courses.')
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }
    load()
    return () => controller.abort()
  }, [reloadKey])

  const dropCourse = useCallback(async (courseId) => {
    await dropStudentCourse({ ...getSession(), courseId })
    // Update the screen only after Firebase confirms the write.
    setCourses((current) => current.filter((course) => course.id !== courseId))
  }, [])

  return { courses, studentName, isLoading, error, dropCourse, retry: () => setReloadKey((key) => key + 1) }
}
