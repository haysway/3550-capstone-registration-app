import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, test } from 'vitest'
import HomePage from './HomePage.jsx'

function renderHomePage({ token = null, role } = {}) {
  if (role) localStorage.setItem('role', role)
  const router = createMemoryRouter([{
    id: 'root',
    path: '/',
    loader: () => token,
    Component: HomePage,
  }], { initialEntries: ['/'] })
  render(<RouterProvider router={router} />)
}

describe('home page', () => {
  test('shows browse and login links to guests', async () => {
    renderHomePage()

    expect(await screen.findByRole('heading', { name: 'Find your next class.' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse Classes' })).toHaveAttribute('href', '/courses')
    expect(screen.getByRole('link', { name: 'Log In' })).toHaveAttribute('href', '/authentication?mode=login')
    expect(screen.queryByRole('link', { name: 'Student Dashboard' })).not.toBeInTheDocument()
  })

  test('shows student navigation to signed-in students', async () => {
    renderHomePage({ token: 'test-token', role: 'Student' })

    expect(await screen.findByRole('heading', { name: 'Welcome Back!' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse Classes' })).toHaveAttribute('href', '/courses')
    expect(screen.getByRole('link', { name: 'Student Dashboard' })).toHaveAttribute('href', '/student')
    expect(screen.queryByRole('link', { name: 'Log In' })).not.toBeInTheDocument()
  })

  test('shows instructor navigation to signed-in instructors', async () => {
    renderHomePage({ token: 'test-token', role: 'Instructor' })

    expect(await screen.findByRole('heading', { name: 'Welcome back, Professor.' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse Classes' })).toHaveAttribute('href', '/courses')
    expect(screen.getByRole('link', { name: 'Instructor Dashboard' })).toHaveAttribute('href', '/instructor')
    expect(screen.queryByRole('link', { name: 'Student Dashboard' })).not.toBeInTheDocument()
  })
})
