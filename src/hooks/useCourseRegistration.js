import { useCallback, useEffect, useState } from 'react'
import { getAuthToken } from '../utils/auth-utils.js'
import { loadCourseCatalog, registerStudentCourse } from '../services/studentCourses.js'

export default function useCourseRegistration() {
  const [courses, setCourses] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      setIsLoading(true)
      setError('')
      try {
        const token = getAuthToken()
        const data = await loadCourseCatalog({ token: token && token !== 'EXPIRED' ? token : '', signal: controller.signal })
        if (!controller.signal.aborted) setCourses(data)
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message || 'Could not load courses.')
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }
    load()
    return () => controller.abort()
  }, [reloadKey])

  const register = useCallback(async (courseId) => {
    const token = getAuthToken()
    if (localStorage.getItem('role') !== 'Student') throw new Error('Please log in as a student to register.')
    const updated = await registerStudentCourse({ courseId, userId: localStorage.getItem('userId'), token })
    setCourses((current) => current.map((course) => course.id === courseId ? updated : course))
  }, [])

  return { courses, isLoading, error, register, retry: () => setReloadKey((key) => key + 1) }
}
