import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test } from 'vitest'
import StudentDashboardPage from './StudentDashboardPage.jsx'
import { course, deferred, signIn } from '../test/fixtures.js'
import { mockFirebase } from '../test/mockFirebase.js'

let api
beforeEach(() => {
  signIn()
  api = mockFirebase()
  api.database.courses[course.id].students = ['student-1']
  api.database.courses[course.id].occupiedSeats = 1
})

describe('drop course UI with mocked Firebase requests', () => {
  test('loads the dashboard, confirms a drop, waits for saving, and updates cards, schedule, and credits', async () => {
    api.database.loadGate = deferred()
    api.database.saveGate = deferred()
    const user = userEvent.setup()
    render(<StudentDashboardPage />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading your registered courses…')
    await act(async () => api.database.loadGate.resolve())
    expect(await screen.findByText('Logged in as: Alex Student')).toBeInTheDocument()
    expect(await screen.findByRole('table')).toHaveTextContent(course.title)
    await user.click(screen.getByRole('button', { name: `Drop course: ${course.title}` }))
    const dialog = screen.getByRole('dialog', { name: 'Drop this course?' })
    expect(within(dialog).getByText(course.title)).toBeInTheDocument()
    expect(api.writes()).toHaveLength(0)
    await user.click(within(dialog).getByRole('button', { name: 'Drop course' }))
    expect(within(dialog).getByRole('button', { name: 'Dropping…' })).toBeDisabled()
    expect(within(dialog).getByRole('button', { name: /Keep course/ })).toBeDisabled()
    expect(screen.getByRole('table')).toHaveTextContent(course.title)
    await act(async () => api.database.saveGate.resolve())
    expect(await screen.findByRole('heading', { name: 'Your schedule is open.' })).toBeInTheDocument()
    const [[url, options]] = api.writes()
    expect(url).toContain(`/courses/${course.id}.json?auth=test-token`)
    expect(JSON.parse(options.body)).toMatchObject({ students: [], occupiedSeats: 0 })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Active registrations 0' })).toBeInTheDocument()
    expect(document.querySelector('.credit-total')).toHaveTextContent('0total credits')
    expect(screen.getByRole('status')).toHaveTextContent(`${course.title} was dropped from your schedule.`)
  })

  test('Keep course closes confirmation without writing or removing the course', async () => {
    const user = userEvent.setup()
    render(<StudentDashboardPage />)
    await user.click(await screen.findByRole('button', { name: `Drop course: ${course.title}` }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Keep course/ }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('table')).toHaveTextContent(course.title)
    expect(api.writes()).toHaveLength(0)
  })

  test('failed drops keep the course and dialog visible, then allow a successful retry', async () => {
    api.database.saveError = true
    const user = userEvent.setup()
    render(<StudentDashboardPage />)
    await user.click(await screen.findByRole('button', { name: `Drop course: ${course.title}` }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Drop course' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Could not save the course drop.')
    expect(screen.getByRole('table')).toHaveTextContent(course.title)
    expect(within(dialog).getByRole('button', { name: 'Drop course' })).toBeEnabled()
    expect(screen.getByRole('status')).not.toHaveTextContent('was dropped')
    api.database.saveError = false
    await user.click(within(dialog).getByRole('button', { name: 'Drop course' }))
    expect(await screen.findByRole('heading', { name: 'Your schedule is open.' })).toBeInTheDocument()
  })

  test('a failed API load shows an error and can be retried', async () => {
    api.database.loadError = true
    const user = userEvent.setup()
    render(<StudentDashboardPage />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the database')
    expect(screen.queryByText('Your schedule is open.')).not.toBeInTheDocument()
    api.database.loadError = false
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('button', { name: `Drop course: ${course.title}` })).toBeInTheDocument()
  })
})
