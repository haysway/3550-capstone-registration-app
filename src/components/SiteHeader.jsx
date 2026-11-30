export default function SiteHeader({ studentName }) {
  return (
    <header className="site-header">
      <span className="brand">Register</span>
      <span className="user-label">Logged in as: {studentName}</span>
    </header>
  )
}
