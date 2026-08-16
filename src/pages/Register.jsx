import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { Notice } from '../components/UI'

export default function Register() {
  const [schools, setSchools] = useState([])
  const [form, setForm] = useState({ school_slug: '', first_name: '', last_name: '', email: '', password: '', role: 'parent', phone: '' })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { api('/auth/schools').then((rows) => { setSchools(rows); if (rows[0]) setForm((v) => ({ ...v, school_slug: rows[0].slug })) }).catch((e) => setError(e.message)) }, [])
  const submit = async (event) => { event.preventDefault(); setError(''); setMessage(''); setBusy(true); try { const result = await api('/auth/register', { method: 'POST', body: JSON.stringify(form) }); setMessage(result.message) } catch (e) { setError(e.message) } finally { setBusy(false) } }
  return (
    <div className="auth-page">
      <div className="auth-story register-story"><Link to="/" className="brand brand-light"><span className="brand-mark">B</span><span><strong>Balalahari</strong><small>School Community</small></span></Link><div><span className="eyebrow light">Join the community</span><h1>Learning begins with belonging.</h1><p>Register as a parent or community member. Your selected school will review the request before activating your account.</p></div></div>
      <div className="auth-form-wrap">
        <form className="auth-form wide" onSubmit={submit}>
          <div><span className="eyebrow">Membership request</span><h2>Create your account</h2><p>Choose the school you want to join.</p></div>
          {error && <Notice type="error">{error}</Notice>}{message && <Notice type="success">{message}</Notice>}
          <label>School<select value={form.school_slug} onChange={(e) => setForm({ ...form, school_slug: e.target.value })} required>{schools.map((school) => <option key={school.id} value={school.slug}>{school.name} — {school.branch_name || school.city}</option>)}</select></label>
          <div className="form-grid"><label>First name<input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required /></label><label>Last name<input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} required /></label></div>
          <div className="form-grid"><label>Email<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></label><label>Phone<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label></div>
          <div className="form-grid"><label>Register as<select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option value="parent">Parent</option><option value="member">Community member</option></select></label><label>Password<input type="password" minLength="8" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /></label></div>
          <button className="button full" disabled={busy}>{busy ? 'Submitting…' : 'Submit membership request'}</button>
          <p className="center-text">Already registered? <Link to="/login">Sign in</Link></p>
        </form>
      </div>
    </div>
  )
}
