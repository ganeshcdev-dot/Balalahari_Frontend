import { useEffect, useState } from 'react'
import { api } from '../api'
import { Card, DataTable, Notice, PageHeader } from '../components/UI'

const emptyChild = {
  first_name: '',
  last_name: '',
  date_of_birth: '',
  email: '',
  username: '',
  enable_student_login: false
}

const emptyLogin = { email: '', username: '' }

function scoreText(score, maxPoints) {
  return score === null || score === undefined ? `Waiting / ${maxPoints}` : `${score} / ${maxPoints}`
}

function childName(row) {
  return row.child?.name || `Student #${row.student_id}`
}

function CredentialsPanel({ credentials, onCopy }) {
  if (!credentials) return null
  return (
    <Notice type="success">
      <div className="credentials-panel">
        <strong>Student account created successfully.</strong>
        <span>Login email: {credentials.email || credentials.username}</span>
        <span>Temporary password: {credentials.temporary_password}</span>
        <span>The student must change this password during the first login.</span>
        <button className="tiny-button" type="button" onClick={onCopy}>Copy Credentials</button>
      </div>
    </Notice>
  )
}

export default function ParentPortal() {
  const [children, setChildren] = useState([])
  const [classes, setClasses] = useState([])
  const [enrollments, setEnrollments] = useState([])
  const [results, setResults] = useState({ assignments: [], tests: [] })
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [credentials, setCredentials] = useState(null)
  const [child, setChild] = useState(emptyChild)
  const [enrollment, setEnrollment] = useState({ student_id: '', class_id: '' })
  const [loginChildId, setLoginChildId] = useState('')
  const [resetChildId, setResetChildId] = useState('')
  const [loginForm, setLoginForm] = useState(emptyLogin)

  const load = async () => {
    try {
      const [ch, cl, en, re] = await Promise.all([
        api('/parent/children'),
        api('/parent/available-classes'),
        api('/parent/enrollments'),
        api('/parent/results')
      ])
      setChildren(ch)
      setClasses(cl)
      setEnrollments(en)
      setResults(re)
      if (ch[0]) setEnrollment((v) => ({ ...v, student_id: v.student_id || ch[0].id }))
      if (cl[0]) setEnrollment((v) => ({ ...v, class_id: v.class_id || cl[0].id }))
    } catch (e) {
      setError(e.message)
    }
  }

  useEffect(() => { load() }, [])

  const action = async (callback, success, captureCredentials = false) => {
    setError('')
    setMessage('')
    setCredentials(null)
    try {
      const result = await callback()
      if (captureCredentials && result?.temporary_password) {
        setCredentials({
          email: result.email,
          username: result.username,
          temporary_password: result.temporary_password
        })
      } else {
        setMessage(success)
      }
      await load()
      return result
    } catch (e) {
      setError(e.message)
      return null
    }
  }

  const copyCredentials = async () => {
    if (!credentials) return
    const identifier = credentials.email || credentials.username
    await navigator.clipboard.writeText(
      `Login email: ${identifier}\nTemporary password: ${credentials.temporary_password}`
    )
    setMessage('Credentials copied.')
  }

  return (
    <div className="page-content">
      <PageHeader eyebrow="Family" title="Manage children and class enrollment" description="Add family members, manage student login access, and submit enrollment requests." />
      {error && <Notice type="error">{error}</Notice>}
      {message && <Notice type="success">{message}</Notice>}
      <CredentialsPanel credentials={credentials} onCopy={copyCredentials} />

      <div className="content-grid two">
        <Card title="Add a child">
          <form className="compact-form" onSubmit={(e) => {
            e.preventDefault()
            action(() => api('/parent/children', {
              method: 'POST',
              body: JSON.stringify({
                ...child,
                date_of_birth: child.date_of_birth || null,
                email: child.enable_student_login ? child.email || null : null,
                username: child.enable_student_login ? child.username || null : null
              })
            }), 'Child added.', child.enable_student_login)
            setChild(emptyChild)
          }}>
            <div className="form-grid">
              <label>First name<input value={child.first_name} onChange={(e) => setChild({ ...child, first_name: e.target.value })} required /></label>
              <label>Last name<input value={child.last_name} onChange={(e) => setChild({ ...child, last_name: e.target.value })} required /></label>
            </div>
            <label>Date of birth<input type="date" value={child.date_of_birth} onChange={(e) => setChild({ ...child, date_of_birth: e.target.value })} /></label>
            <label className="check-label"><input type="checkbox" checked={child.enable_student_login} onChange={(e) => setChild({ ...child, enable_student_login: e.target.checked })} /> Enable Student Login</label>
            {child.enable_student_login && <div className="form-grid">
              <label>Student email<input type="email" value={child.email} onChange={(e) => setChild({ ...child, email: e.target.value })} /></label>
              <label>Username<input value={child.username} onChange={(e) => setChild({ ...child, username: e.target.value })} /></label>
            </div>}
            <button className="button">Add child</button>
          </form>
        </Card>

        <Card title="Request class enrollment">
          <form className="compact-form" onSubmit={(e) => {
            e.preventDefault()
            action(() => api('/parent/enrollments', {
              method: 'POST',
              body: JSON.stringify({ student_id: Number(enrollment.student_id), class_id: Number(enrollment.class_id) })
            }), 'Enrollment request submitted.')
          }}>
            <label>Child<select value={enrollment.student_id} onChange={(e) => setEnrollment({ ...enrollment, student_id: e.target.value })}><option value="">Select child</option>{children.map((c) => <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>)}</select></label>
            <label>Class<select value={enrollment.class_id} onChange={(e) => setEnrollment({ ...enrollment, class_id: e.target.value })}><option value="">Select class</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name} - {c.weekday}</option>)}</select></label>
            <button className="button" disabled={!children.length || !classes.length}>Submit enrollment</button>
          </form>
        </Card>

        <Card className="span-two" title="My children">
          <DataTable rows={children} columns={[
            { key: 'name', label: 'Name', render: (r) => `${r.first_name} ${r.last_name}` },
            { key: 'date_of_birth', label: 'Date of birth' },
            { key: 'login_enabled', label: 'Login', render: (r) => r.login_enabled ? 'Enabled' : 'Not enabled' },
            { key: 'email', label: 'Login email' },
            { key: 'username', label: 'Username' },
            { key: 'action', label: 'Action', render: (r) => <div className="inline-actions">{!r.login_enabled && <button className="tiny-button" onClick={() => { setLoginChildId(r.id); setResetChildId('') }}>Create Login</button>}{r.login_enabled && <button className="tiny-button muted" onClick={() => { setResetChildId(r.id); setLoginChildId('') }}>Reset Password</button>}</div> }
          ]} />
        </Card>

        {loginChildId && <Card title="Create student login">
          <form className="compact-form" onSubmit={(e) => {
            e.preventDefault()
            action(() => api(`/parent/children/${loginChildId}/login`, {
              method: 'POST',
              body: JSON.stringify({
                email: loginForm.email || null,
                username: loginForm.username || null
              })
            }), 'Student login created.', true)
            setLoginForm(emptyLogin)
            setLoginChildId('')
          }}>
            <div className="form-grid">
              <label>Student email<input type="email" value={loginForm.email} onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })} /></label>
              <label>Username<input value={loginForm.username} onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })} /></label>
            </div>
            <button className="button">Create login</button>
          </form>
        </Card>}

        {resetChildId && <Card title="Reset student password">
          <div className="compact-form">
            <p className="muted-copy">Reset this student's password to the temporary school password and require a change at next login.</p>
            <div className="inline-actions">
              <button className="button" onClick={() => {
                action(() => api(`/parent/children/${resetChildId}/reset-password`, {
                  method: 'POST',
                  body: JSON.stringify({})
                }), 'Student password reset.', true)
                setResetChildId('')
              }}>Reset password</button>
              <button className="ghost-button" onClick={() => setResetChildId('')}>Cancel</button>
            </div>
          </div>
        </Card>}

        <Card title="Enrollment requests">
          <DataTable rows={enrollments} columns={[
            { key: 'student_id', label: 'Student ID' },
            { key: 'class_id', label: 'Class ID' },
            { key: 'status', label: 'Status' },
            { key: 'created_at', label: 'Requested' }
          ]} />
        </Card>

        <Card className="span-two" title="Student results" description="View assignment and test scores for your children.">
          <div className="parent-results">
            <section>
              <h4>Assignments</h4>
              <DataTable rows={results.assignments} empty="No assignment results yet." columns={[
                { key: 'child', label: 'Child', render: childName },
                { key: 'assignment', label: 'Assignment', render: (r) => r.assignment?.title || `Assignment #${r.assignment_id}` },
                { key: 'class_name', label: 'Class', render: (r) => r.class_name || 'Not set' },
                { key: 'score', label: 'Score', render: (r) => scoreText(r.score, r.assignment?.max_points || 100) },
                { key: 'status', label: 'Status', render: (r) => r.status?.replace(/_/g, ' ') },
                { key: 'feedback', label: 'Feedback', render: (r) => r.feedback || 'No feedback yet' }
              ]} />
            </section>
            <section>
              <h4>Tests</h4>
              <DataTable rows={results.tests} empty="No test results yet." columns={[
                { key: 'child', label: 'Child', render: childName },
                { key: 'test', label: 'Test', render: (r) => r.test?.title || `Test #${r.test_id}` },
                { key: 'class_name', label: 'Class', render: (r) => r.class_name || 'Not set' },
                { key: 'score', label: 'Score', render: (r) => scoreText(r.score, r.test?.max_points || 100) },
                { key: 'status', label: 'Status', render: (r) => r.status?.replace(/_/g, ' ') },
                { key: 'created_at', label: 'Submitted', render: (r) => new Date(r.created_at).toLocaleString() }
              ]} />
            </section>
          </div>
        </Card>
      </div>
    </div>
  )
}
