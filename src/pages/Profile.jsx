import { useState } from 'react'
import { api, openProtectedFile } from '../api'
import { useAuth } from '../components/AuthContext'
import { Card, Notice, PageHeader, ProtectedImage } from '../components/UI'

export default function Profile() {
  const { session, setSession } = useAuth()
  const [form, setForm] = useState({ current_password: '', new_password: '' })
  const [photoFile, setPhotoFile] = useState(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setMessage('')
    try {
      const result = await api('/auth/change-password', { method: 'POST', body: JSON.stringify(form) })
      setSession({ ...session, user: result.user })
      setMessage(result.message)
      setForm({ current_password: '', new_password: '' })
    } catch (err) {
      setError(err.message)
    }
  }

  const uploadPhoto = async (e) => {
    e.preventDefault()
    setError('')
    setMessage('')
    try {
      if (!photoFile) throw new Error('Choose a profile photo')
      const formData = new FormData()
      formData.append('file', photoFile)
      const user = await api('/auth/profile-photo', { method: 'POST', body: formData })
      setSession({ ...session, user })
      setPhotoFile(null)
      setMessage('Profile photo updated.')
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="page-content">
      <PageHeader eyebrow="Account" title="Profile and security" description="Review your current school identity and protect your account." />
      {session.user.must_change_password && <Notice>Change your temporary password to continue.</Notice>}
      {error && <Notice type="error">{error}</Notice>}
      {message && <Notice type="success">{message}</Notice>}
      <div className="content-grid two">
        <Card title="Profile">
          <div className="profile-photo-panel">
            <ProtectedImage path={session.user.profile_photo_view_url} alt={`${session.user.first_name} ${session.user.last_name}`} className="profile-photo-large" />
            <form className="compact-form" onSubmit={uploadPhoto}>
              <label>Profile photo<input type="file" accept=".jpg,.jpeg,.png,.webp" onChange={(e) => setPhotoFile(e.target.files?.[0] || null)} /></label>
              <div className="inline-actions">
                <button className="button small">Upload photo</button>
                {session.user.profile_photo_view_url && <button className="ghost-button" type="button" onClick={() => openProtectedFile(session.user.profile_photo_view_url, 'profile-photo')}>View photo</button>}
              </div>
            </form>
          </div>
          <dl className="profile-list">
            <div><dt>Name</dt><dd>{session.user.first_name} {session.user.last_name}</dd></div>
            <div><dt>Email</dt><dd>{session.user.email}</dd></div>
            <div><dt>Username</dt><dd>{session.user.username || 'Not set'}</dd></div>
            <div><dt>Role</dt><dd>{session.user.role}</dd></div>
            <div><dt>School</dt><dd>{session.school.name} - {session.school.branch_name}</dd></div>
            <div><dt>Status</dt><dd>{session.user.status}</dd></div>
          </dl>
        </Card>
        <Card title="Change password">
          <form className="compact-form" onSubmit={submit}>
            <label>Current password<input type="password" value={form.current_password} onChange={(e) => setForm({ ...form, current_password: e.target.value })} required /></label>
            <label>New password<input type="password" minLength="8" value={form.new_password} onChange={(e) => setForm({ ...form, new_password: e.target.value })} required /></label>
            <button className="button">Update password</button>
          </form>
        </Card>
      </div>
    </div>
  )
}
