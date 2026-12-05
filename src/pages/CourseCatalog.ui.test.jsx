import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, test } from 'vitest'
import CourseCatalog from './CourseCatalog.jsx'
import { course, deferred, signIn } from '../test/fixtures.js'
import { mockFirebase } from '../test/mockFirebase.js'

let api
function renderCatalog(token = 'test-token') {
  const router = createMemoryRouter([{
    id: 'root', path: '/', loader: () => token, Component: CourseCatalog,
  }], { initialEntries: ['/'] })
  render(<RouterProvider router={router} />)
  return userEvent.setup()
}

beforeEach(() => {
  api = mockFirebase()
  signIn()
})

describe('course registration UI with mocked Firebase requests', () => {
  test('loads courses, confirms registration, disables pending actions, and shows saved enrollment', async () => {
    api.database.loadGate = deferred()
    api.database.saveGate = deferred()
    const user = renderCatalog()
    expect(await screen.findByText('Loading courses…')).toBeInTheDocument()
    await act(async () => api.database.loadGate.resolve())
    await user.click(await screen.findByRole('button', { name: `Register: ${course.title}` }))
    const dialog = screen.getByRole('dialog', { name: 'Confirm registration' })
    expect(within(dialog).getByText(course.title)).toBeInTheDocument()
    expect(api.writes()).toHaveLength(0)
    await user.click(within(dialog).getByRole('button', { name: 'Confirm registration' }))
    expect(await within(dialog).findByRole('button', { name: 'Registering…' })).toBeDisabled()
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled()
    await act(async () => api.database.saveGate.resolve())
    expect(await screen.findByText(`You are registered for ${course.title}.`)).toBeInTheDocument()
    const [[url, options]] = api.writes()
    expect(url).toContain('/courses.json?auth=test-token')
    expect(JSON.parse(options.body)[course.id]).toMatchObject({ students: ['student-1'], occupiedSeats: 1 })
    expect(options.headers['if-match']).toBe('"test-version"')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: `Registered: ${course.title}` })).toBeDisabled()
    expect(screen.getByText(/9 seats available/)).toBeInTheDocument()
  })

  test('cancel closes the dialog without sending a write request', async () => {
    const user = renderCatalog()
    await user.click(await screen.findByRole('button', { name: `Register: ${course.title}` }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(api.writes()).toHaveLength(0)
  })

  test('a conflicting registered class displays an alert and prevents a write', async () => {
    api.database.courses.math = { ...course, title: 'Math', students: ['student-1'], startTime: '10:30', endTime: '11:30' }
    const user = renderCatalog()
    await user.click(await screen.findByRole('button', { name: `Register: ${course.title}` }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Confirm registration' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Schedule conflict with Math')
    expect(within(dialog).getByRole('button', { name: 'Confirm registration' })).toBeEnabled()
    expect(api.writes()).toHaveLength(0)
  })

  test('a failed save keeps confirmation open, then allows a successful retry', async () => {
    api.database.saveError = true
    const user = renderCatalog()
    await user.click(await screen.findByRole('button', { name: `Register: ${course.title}` }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Confirm registration' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Could not save registration')
    expect(screen.queryByText(`You are registered for ${course.title}.`)).not.toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Confirm registration' })).toBeEnabled()
    api.database.saveError = false
    await user.click(within(dialog).getByRole('button', { name: 'Confirm registration' }))
    expect(await screen.findByText(`You are registered for ${course.title}.`)).toBeInTheDocument()
  })

  test('disables registration for full and already registered courses', async () => {
    api.database.courses[course.id].occupiedSeats = 10
    api.database.courses.math = { ...course, title: 'Math', students: ['student-1'] }
    renderCatalog()
    expect(await screen.findByRole('button', { name: `Course full: ${course.title}` })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Registered: Math' })).toBeDisabled()
    expect(api.writes()).toHaveLength(0)
  })

  test.each(['Guest', 'Instructor'])('%s cannot open student registration', async (role) => {
    if (role === 'Guest') localStorage.clear()
    else signIn(role)
    renderCatalog(role === 'Guest' ? null : 'test-token')
    await screen.findByRole('heading', { name: course.title })
    expect(screen.queryByRole('button', { name: /^Register:/ })).not.toBeInTheDocument()
    if (role === 'Guest') expect(screen.getByRole('link', { name: 'Log in to register' })).toBeInTheDocument()
    else expect(screen.getByText('Student registration only')).toBeInTheDocument()
    expect(api.writes()).toHaveLength(0)
  })

  test('a failed API load shows an error and reloads when retry is clicked', async () => {
    api.database.loadError = true
    const user = renderCatalog()
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the database')
    api.database.loadError = false
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('button', { name: `Register: ${course.title}` })).toBeInTheDocument()
  })

  test('filters courses by department and submitted title', async () => {
    api.database.courses.math = {
      ...course,
      id: 'math-2050',
      title: 'Discrete Mathematics',
      code: 'MATH-2050',
      department: 'MATH',
      category: 'MATH',
    }
    const user = renderCatalog()
    await screen.findByRole('heading', { name: course.title })

    const departmentSelect = screen.getByRole('combobox', { name: 'Department' })
    await user.selectOptions(departmentSelect, 'MATH')
    expect(screen.getByRole('heading', { name: 'Discrete Mathematics' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: course.title })).not.toBeInTheDocument()
    expect(screen.getByText('1 course')).toBeInTheDocument()

    await user.selectOptions(departmentSelect, '')
    const titleSearch = screen.getByRole('searchbox', { name: 'Search by course title' })
    await user.type(titleSearch, 'client side')
    await user.click(screen.getByRole('button', { name: 'Search' }))
    expect(screen.getByRole('heading', { name: course.title })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Discrete Mathematics' })).not.toBeInTheDocument()
  })

  test('switches between course cards and the course table', async () => {
    const user = renderCatalog()
    await screen.findByRole('heading', { name: course.title })

    const cardsButton = screen.getByRole('button', { name: 'Cards' })
    const tableButton = screen.getByRole('button', { name: 'Table' })
    expect(cardsButton).toHaveAttribute('aria-pressed', 'true')
    expect(tableButton).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()

    await user.click(tableButton)
    expect(tableButton).toHaveAttribute('aria-pressed', 'true')
    expect(cardsButton).toHaveAttribute('aria-pressed', 'false')
    expect(within(screen.getByRole('table')).getByRole('row', { name: new RegExp(course.title) })).toBeInTheDocument()

    await user.click(cardsButton)
    expect(cardsButton).toHaveAttribute('aria-pressed', 'true')
    expect(tableButton).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: course.title })).toBeInTheDocument()
  })
})
