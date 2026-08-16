import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../components/AuthContext'
import { Card, Notice, PageHeader } from '../components/UI'

export default function ChangeTemporaryPassword() {
  const navigate = useNavigate()
  const { session, setSession, logout } = useAuth()
  const [form, setForm] = useState({ current_password: '', new_password: '', confirm_password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await api('/auth/change-temporary-password', {
        method: 'POST',
        body: JSON.stringify(form)
      })
      setSession({ ...session, user: result.user })
      setForm({ current_password: '', new_password: '', confirm_password: '' })
      navigate('/app/student', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page-content">
      <PageHeader eyebrow="Security" title="Change temporary password" description="Choose a private password before entering the student workspace." />
      <div className="content-grid two">
        <Card title="First login password change">
          {error && <Notice type="error">{error}</Notice>}
          <Notice>Temporary passwords are only for first sign-in. Create a new password to continue.</Notice>
          <form className="compact-form" onSubmit={submit}>
            <label>Current temporary password<input type="password" value={form.current_password} onChange={(e) => setForm({ ...form, current_password: e.target.value })} required /></label>
            <label>New password<input type="password" minLength="8" value={form.new_password} onChange={(e) => setForm({ ...form, new_password: e.target.value })} required /></label>
            <label>Confirm new password<input type="password" minLength="8" value={form.confirm_password} onChange={(e) => setForm({ ...form, confirm_password: e.target.value })} required /></label>
            <div className="inline-actions">
              <button className="button" disabled={busy}>{busy ? 'Updating...' : 'Update password'}</button>
              <button className="ghost-button" type="button" onClick={logout}>Logout</button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  )
}
