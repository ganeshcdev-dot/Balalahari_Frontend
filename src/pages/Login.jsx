import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../components/AuthContext'
import { Notice } from '../components/UI'

export default function Login() {
  const navigate = useNavigate()
  const { login, session } = useAuth()
  const [schools, setSchools] = useState([])
  const [form, setForm] = useState({ school_slug: localStorage.getItem('balalahari_school') || '', email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { if (session) navigate('/app') }, [session, navigate])
  useEffect(() => { api('/auth/schools').then((rows) => { setSchools(rows); if (!form.school_slug && rows[0]) setForm((v) => ({ ...v, school_slug: rows[0].slug })) }).catch((e) => setError(e.message)) }, [])

  const submit = async (event) => {
    event.preventDefault(); setError(''); setBusy(true)
    try { await login(form); navigate('/app') } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  return (
    <div className="auth-page">
      <div className="auth-story"><Link to="/" className="brand brand-light"><span className="brand-mark">B</span><span><strong>Balalahari</strong><small>School Community</small></span></Link><div><span className="eyebrow light">Welcome back</span><h1>Continue your school journey.</h1><p>Your last selected school is remembered on this device. You only need to change it when signing into a different Balalahari branch.</p></div></div>
      <div className="auth-form-wrap">
        <form className="auth-form" onSubmit={submit}>
          <div><span className="eyebrow">School portal</span><h2>Sign in</h2><p>Use the credentials connected to your selected school.</p></div>
          {error && <Notice type="error">{error}</Notice>}
          <label>School<select value={form.school_slug} onChange={(e) => setForm({ ...form, school_slug: e.target.value })} required><option value="">Select a school</option>{schools.map((school) => <option key={school.id} value={school.slug}>{school.name} — {school.branch_name || school.city}</option>)}</select></label>
          <label>Email or username<input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com or student-name" required /></label>
          <label>Password<input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Enter your password" required /></label>
          <button className="button full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <p className="center-text">New to Balalahari? <Link to="/register">Register with your school</Link></p>
        </form>
      </div>
    </div>
  )
}
