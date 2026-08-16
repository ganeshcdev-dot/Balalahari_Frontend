import { useEffect, useState } from 'react'
import { api, openProtectedFile } from '../api'
import { Card, DataTable, Notice, PageHeader, ProtectedImage, StatCard } from '../components/UI'

const initialYear = { name: '2026-2027', start_date: '2026-08-15', end_date: '2027-05-30', registration_open: true, status: 'upcoming' }
const initialCourse = { code: '', name: '', language: 'Telugu', description: '', content_formats: ['text', 'audio', 'video', 'image', 'writing-practice'] }
const initialClass = { academic_year_id: '', name: '', level: '', capacity: 20, weekday: 'Saturday', start_time: '09:00', end_time: '10:30', room: '' }
const initialUser = { first_name: '', last_name: '', email: '', password: 'Welcome@123', role: 'teacher', status: 'active', phone: '' }
const initialTeacherProfile = { parent_user_id: '', email: '', username: '', password: 'Welcome@123', phone: '' }
const editableRoles = ['admin', 'teacher', 'parent', 'student', 'member']
const editableStatuses = ['active', 'pending', 'suspended', 'rejected']
const academicStatuses = ['upcoming', 'active', 'completed', 'archived']
const operationalStatuses = ['active', 'inactive', 'completed', 'archived']
const courseStatuses = ['active', 'inactive', 'archived']

function fullName(user) {
  return `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || 'Unnamed user'
}

function formatDate(value) {
  if (!value) return 'Not set'
  return new Date(value).toLocaleDateString()
}

function roleLabel(value) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : 'Not set'
}

function enrollmentStudentName(enrollment) {
  return fullName(enrollment?.student) || `Student #${enrollment?.student_id}`
}

function enrollmentClassName(enrollment) {
  return enrollment?.classroom?.name || `Class #${enrollment?.class_id}`
}

function contentFormats(value) {
  if (Array.isArray(value)) return value
  if (!value) return []
  return String(value).split(',').map((item) => item.trim()).filter(Boolean)
}

function classSchedule(classroom) {
  const day = classroom?.weekday || 'No day set'
  const start = classroom?.start_time || ''
  const end = classroom?.end_time || ''
  return `${day}${start || end ? `, ${start} - ${end}` : ''}`
}

function courseSummary(classroom) {
  if (!classroom?.courses?.length) return 'No course linked'
  return classroom.courses.map((course) => `${course.code} - ${course.name}`).join(', ')
}

function teacherSummary(classroom) {
  if (!classroom?.teachers?.length) return 'No teacher assigned'
  return classroom.teachers.map((teacher) => fullName(teacher)).join(', ')
}

export default function AdminPortal() {
  const [tab, setTab] = useState('members')
  const [users, setUsers] = useState([])
  const [years, setYears] = useState([])
  const [courses, setCourses] = useState([])
  const [classes, setClasses] = useState([])
  const [enrollments, setEnrollments] = useState([])
  const [assignmentSubmissions, setAssignmentSubmissions] = useState([])
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [credentials, setCredentials] = useState(null)
  const [yearForm, setYearForm] = useState(initialYear)
  const [courseForm, setCourseForm] = useState(initialCourse)
  const [classForm, setClassForm] = useState(initialClass)
  const [userForm, setUserForm] = useState(initialUser)
  const [teacherProfileForm, setTeacherProfileForm] = useState(initialTeacherProfile)
  const [link, setLink] = useState({ class_id: '', course_id: '', teacher_id: '' })
  const [selectedUserId, setSelectedUserId] = useState('')
  const [memberSearch, setMemberSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [editMode, setEditMode] = useState(false)
  const [editUserForm, setEditUserForm] = useState(null)
  const [selectedEnrollmentId, setSelectedEnrollmentId] = useState('')
  const [selectedYearId, setSelectedYearId] = useState('')
  const [selectedCourseId, setSelectedCourseId] = useState('')
  const [selectedClassId, setSelectedClassId] = useState('')
  const [editingYear, setEditingYear] = useState(false)
  const [editingCourse, setEditingCourse] = useState(false)
  const [editingClass, setEditingClass] = useState(false)
  const [editYearForm, setEditYearForm] = useState(null)
  const [editCourseForm, setEditCourseForm] = useState(null)
  const [editClassForm, setEditClassForm] = useState(null)
  const [grades, setGrades] = useState({})

  const load = async () => {
    try {
      const [u, y, c, cl, en, s] = await Promise.all([
        api('/admin/users'),
        api('/admin/academic-years'),
        api('/admin/courses'),
        api('/admin/classes'),
        api('/admin/enrollments'),
        api('/teacher/assignment-submissions')
      ])
      setUsers(u)
      setYears(y)
      setCourses(c)
      setClasses(cl)
      setEnrollments(en)
      setAssignmentSubmissions(s)
      setGrades(Object.fromEntries(s.map((row) => [row.id, {
        score: row.score ?? '',
        feedback: row.feedback || '',
        status: row.status === 'submitted' || row.status === 'resubmitted' ? 'graded' : row.status
      }])))
      if (y[0]) setClassForm((v) => ({ ...v, academic_year_id: v.academic_year_id || y[0].id }))
    } catch (e) {
      setError(e.message)
    }
  }

  useEffect(() => { load() }, [])

  const action = async (callback, success) => {
    setError('')
    setMessage('')
    setCredentials(null)
    try {
      const result = await callback()
      if (result?.temporary_password) {
        setCredentials({
          email: result.email,
          username: result.username,
          temporary_password: result.temporary_password
        })
      } else {
        setMessage(success)
      }
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  const copyCredentials = async () => {
    if (!credentials) return
    await navigator.clipboard.writeText(
      `Login email: ${credentials.email || credentials.username}\nTemporary password: ${credentials.temporary_password}`
    )
    setMessage('Credentials copied.')
  }

  const pending = users.filter((user) => user.status === 'pending')
  const teachers = users.filter((user) => user.role === 'teacher' && user.status === 'active')
  const parentTeacherCandidates = users.filter((user) => ['parent', 'member'].includes(user.role) && user.status === 'active')
  const linkedTeacherProfiles = users.filter((user) => user.role === 'teacher' && user.linked_user_id)
  const activeUsers = users.filter((user) => user.status === 'active')
  const selectedUser = users.find((user) => user.id === selectedUserId)
  const selectedEnrollment = enrollments.find((enrollment) => enrollment.id === selectedEnrollmentId)
  const selectedYear = years.find((year) => year.id === selectedYearId)
  const selectedCourse = courses.find((course) => course.id === selectedCourseId)
  const selectedClass = classes.find((classroom) => classroom.id === selectedClassId)
  const selectedLinkClass = classes.find((classroom) => String(classroom.id) === String(link.class_id))
  const filteredUsers = users.filter((user) => {
    const searchText = `${fullName(user)} ${user.email || ''} ${user.username || ''} ${user.role || ''}`.toLowerCase()
    const matchesSearch = !memberSearch || searchText.includes(memberSearch.toLowerCase())
    const matchesRole = roleFilter === 'all' || user.role === roleFilter
    return matchesSearch && matchesRole
  })

  const startUserEdit = (user) => {
    setEditMode(true)
    setEditUserForm({
      first_name: user.first_name || '',
      last_name: user.last_name || '',
      email: user.email || '',
      username: user.username || '',
      role: user.role || 'member',
      status: user.status || 'active',
      phone: user.phone || '',
      login_enabled: Boolean(user.login_enabled)
    })
  }

  const selectUser = (user) => {
    setSelectedUserId(user.id)
    setEditMode(false)
    setEditUserForm(null)
  }

  const saveUserEdit = (event) => {
    event.preventDefault()
    if (!selectedUser || !editUserForm) return
    action(() => api(`/admin/users/${selectedUser.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        ...editUserForm,
        username: editUserForm.username || null,
        phone: editUserForm.phone || null
      })
    }), 'Member details updated.')
    setEditMode(false)
  }

  const selectYear = (year) => {
    setSelectedYearId(year.id)
    setEditingYear(false)
    setEditYearForm(null)
  }

  const startYearEdit = (year) => {
    setEditingYear(true)
    setEditYearForm({
      name: year.name || '',
      start_date: year.start_date || '',
      end_date: year.end_date || '',
      registration_open: Boolean(year.registration_open),
      status: year.status || 'upcoming'
    })
  }

  const saveYearEdit = (event) => {
    event.preventDefault()
    if (!selectedYear || !editYearForm) return
    action(() => api(`/admin/academic-years/${selectedYear.id}`, {
      method: 'PATCH',
      body: JSON.stringify(editYearForm)
    }), 'Academic year updated.')
    setEditingYear(false)
  }

  const selectCourse = (course) => {
    setSelectedCourseId(course.id)
    setEditingCourse(false)
    setEditCourseForm(null)
  }

  const startCourseEdit = (course) => {
    setEditingCourse(true)
    setEditCourseForm({
      code: course.code || '',
      name: course.name || '',
      language: course.language || '',
      description: course.description || '',
      content_formats: contentFormats(course.content_formats).join(', '),
      status: course.status || 'active'
    })
  }

  const saveCourseEdit = (event) => {
    event.preventDefault()
    if (!selectedCourse || !editCourseForm) return
    action(() => api(`/admin/courses/${selectedCourse.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        ...editCourseForm,
        content_formats: contentFormats(editCourseForm.content_formats)
      })
    }), 'Course updated.')
    setEditingCourse(false)
  }

  const selectClass = (classroom) => {
    setSelectedClassId(classroom.id)
    setEditingClass(false)
    setEditClassForm(null)
  }

  const startClassEdit = (classroom) => {
    setEditingClass(true)
    setEditClassForm({
      academic_year_id: classroom.academic_year_id || '',
      name: classroom.name || '',
      level: classroom.level || '',
      capacity: classroom.capacity || 20,
      weekday: classroom.weekday || '',
      start_time: classroom.start_time || '',
      end_time: classroom.end_time || '',
      room: classroom.room || '',
      status: classroom.status || 'active'
    })
  }

  const saveClassEdit = (event) => {
    event.preventDefault()
    if (!selectedClass || !editClassForm) return
    action(() => api(`/admin/classes/${selectedClass.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        ...editClassForm,
        academic_year_id: Number(editClassForm.academic_year_id),
        capacity: Number(editClassForm.capacity)
      })
    }), 'Class updated.')
    setEditingClass(false)
  }

  const saveGrade = (submission) => {
    const grade = grades[submission.id] || {}
    return action(() => api(`/teacher/assignment-submissions/${submission.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        score: grade.score === '' ? null : Number(grade.score),
        feedback: grade.feedback || null,
        status: grade.status || 'graded'
      })
    }), 'Assignment result updated.')
  }

  const createTeacherProfile = (event) => {
    event.preventDefault()
    action(() => api(`/admin/users/${teacherProfileForm.parent_user_id}/teacher-profile`, {
      method: 'POST',
      body: JSON.stringify({
        email: teacherProfileForm.email,
        username: teacherProfileForm.username || null,
        password: teacherProfileForm.password,
        phone: teacherProfileForm.phone || null
      })
    }), 'Teacher profile created.')
    setTeacherProfileForm(initialTeacherProfile)
  }

  return (
    <div className="page-content">
      <PageHeader eyebrow="Administration" title="School administration" description="Manage members, academic years, learning programs, classes, and teacher assignments." />
      {error && <Notice type="error">{error}</Notice>}
      {message && <Notice type="success">{message}</Notice>}
      {credentials && <Notice type="success">
        <div className="credentials-panel">
          <strong>Login credentials ready.</strong>
          <span>Login email: {credentials.email || credentials.username}</span>
          <span>Temporary password: {credentials.temporary_password}</span>
          <span>Share these credentials with the account owner.</span>
          <button className="tiny-button" type="button" onClick={copyCredentials}>Copy Credentials</button>
        </div>
      </Notice>}

      <div className="tabs admin-section-tabs">
        {['members', 'enrollments', 'teacher profiles', 'academic', 'courses', 'classes', 'results'].map((item) => <button key={item} className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>{item}</button>)}
      </div>

      {tab === 'members' && <div className="admin-dashboard">
        <div className="stats-grid admin-stats">
          <StatCard label="Total members" value={users.length} note="Everyone in this school" />
          <StatCard label="Active users" value={activeUsers.length} note="Can participate now" />
          <StatCard label="Pending requests" value={pending.length} note="Need admin review" />
          <StatCard label="Teachers" value={teachers.length} note="Active teaching staff" />
        </div>

        <div className="content-grid two admin-top-grid">
        <Card title="Pending member requests" description="Review new parent or community member signups before they enter the school portal.">
          <DataTable rows={pending} empty="No pending membership requests." columns={[
            { key: 'name', label: 'Name', render: (r) => `${r.first_name} ${r.last_name}` },
            { key: 'email', label: 'Email' },
            { key: 'role', label: 'Role' },
            { key: 'action', label: 'Action', render: (r) => <div className="inline-actions"><button className="tiny-button" onClick={() => action(() => api(`/admin/users/${r.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'active' }) }), 'Membership approved.')}>Approve</button><button className="tiny-button muted" onClick={() => action(() => api(`/admin/users/${r.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'rejected' }) }), 'Membership rejected.')}>Reject</button></div> }
          ]} />
        </Card>

        <Card title="Create a school user" description="Add a teacher, student, parent, member, or administrator.">
          <form className="compact-form" onSubmit={(e) => {
            e.preventDefault()
            action(() => api('/admin/users', { method: 'POST', body: JSON.stringify(userForm) }), 'User created.')
            setUserForm(initialUser)
          }}>
            <div className="form-grid">
              <label>First name<input value={userForm.first_name} onChange={(e) => setUserForm({ ...userForm, first_name: e.target.value })} required /></label>
              <label>Last name<input value={userForm.last_name} onChange={(e) => setUserForm({ ...userForm, last_name: e.target.value })} required /></label>
            </div>
            <label>Email<input type="email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} required /></label>
            <div className="form-grid">
              <label>Role<select value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}><option>teacher</option><option>student</option><option>parent</option><option>member</option><option>admin</option></select></label>
              <label>Temporary password<input value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} required /></label>
            </div>
            <button className="button">Create user</button>
          </form>
        </Card>
        </div>

        <div className="member-workspace">
        <Card title="School directory" description={`${filteredUsers.length} of ${users.length} users shown`}>
          <div className="directory-toolbar">
            <label>Search members<input value={memberSearch} onChange={(e) => setMemberSearch(e.target.value)} placeholder="Name, email, username, or role" /></label>
            <label>Role<select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="all">All roles</option>
              {editableRoles.map((role) => <option key={role} value={role}>{roleLabel(role)}</option>)}
            </select></label>
          </div>
          <DataTable rows={filteredUsers} empty="No members match this search." columns={[
            { key: 'photo', label: 'Photo', render: (r) => r.profile_photo_view_url ? <button className="photo-button" type="button" onClick={() => openProtectedFile(r.profile_photo_view_url, `${fullName(r)} photo`)}><ProtectedImage path={r.profile_photo_view_url} alt={fullName(r)} className="profile-photo-thumb" /></button> : <ProtectedImage path={null} className="profile-photo-thumb" /> },
            { key: 'name', label: 'Member', render: (r) => <div className="member-cell"><strong>{fullName(r)}</strong><span>{r.email}</span></div> },
            { key: 'username', label: 'Username', render: (r) => r.username || 'Not set' },
            { key: 'role', label: 'Role', render: (r) => <span className={`status-pill role-${r.role}`}>{roleLabel(r.role)}</span> },
            { key: 'status', label: 'Status', render: (r) => <span className={`status-pill status-${r.status}`}>{roleLabel(r.status)}</span> },
            { key: 'login_enabled', label: 'Login', render: (r) => r.login_enabled ? 'Enabled' : 'Not enabled' },
            { key: 'action', label: 'Action', render: (r) => <button className="tiny-button" onClick={() => selectUser(r)}>View</button> }
          ]} />
        </Card>

        <Card title="Member details" description={selectedUser ? 'View profile information and update role or access.' : 'Select View from the directory.'}>
          {!selectedUser && <div className="detail-empty">Choose a member to see all details here.</div>}
          {selectedUser && !editMode && <div className="member-detail">
            <div className="detail-hero">
              {selectedUser.profile_photo_view_url ? <button className="photo-button" type="button" onClick={() => openProtectedFile(selectedUser.profile_photo_view_url, `${fullName(selectedUser)} photo`)}><ProtectedImage path={selectedUser.profile_photo_view_url} alt={fullName(selectedUser)} className="profile-photo-large" /></button> : <span>{fullName(selectedUser).slice(0, 1).toUpperCase()}</span>}
              <div>
                <h3>{fullName(selectedUser)}</h3>
                <p>{selectedUser.email}</p>
              </div>
            </div>
            <dl className="detail-list">
              <div><dt>Role</dt><dd>{roleLabel(selectedUser.role)}</dd></div>
              <div><dt>Status</dt><dd>{roleLabel(selectedUser.status)}</dd></div>
              <div><dt>Username</dt><dd>{selectedUser.username || 'Not set'}</dd></div>
              <div><dt>Phone</dt><dd>{selectedUser.phone || 'Not set'}</dd></div>
              <div><dt>Login</dt><dd>{selectedUser.login_enabled ? 'Enabled' : 'Not enabled'}</dd></div>
              <div><dt>Password change</dt><dd>{selectedUser.must_change_password ? 'Required' : 'Not required'}</dd></div>
              <div><dt>Date of birth</dt><dd>{formatDate(selectedUser.date_of_birth)}</dd></div>
              <div><dt>Created</dt><dd>{formatDate(selectedUser.created_at)}</dd></div>
            </dl>
            <button className="button full" onClick={() => startUserEdit(selectedUser)}>Edit member</button>
          </div>}
          {selectedUser && editMode && editUserForm && <form className="compact-form member-edit-form" onSubmit={saveUserEdit}>
            <div className="form-grid">
              <label>First name<input value={editUserForm.first_name} onChange={(e) => setEditUserForm({ ...editUserForm, first_name: e.target.value })} required /></label>
              <label>Last name<input value={editUserForm.last_name} onChange={(e) => setEditUserForm({ ...editUserForm, last_name: e.target.value })} required /></label>
            </div>
            <label>Email<input type="email" value={editUserForm.email} onChange={(e) => setEditUserForm({ ...editUserForm, email: e.target.value })} required /></label>
            <div className="form-grid">
              <label>Role<select value={editUserForm.role} onChange={(e) => setEditUserForm({ ...editUserForm, role: e.target.value })}>{editableRoles.map((role) => <option key={role} value={role}>{roleLabel(role)}</option>)}</select></label>
              <label>Status<select value={editUserForm.status} onChange={(e) => setEditUserForm({ ...editUserForm, status: e.target.value })}>{editableStatuses.map((status) => <option key={status} value={status}>{roleLabel(status)}</option>)}</select></label>
            </div>
            <div className="form-grid">
              <label>Username<input value={editUserForm.username} onChange={(e) => setEditUserForm({ ...editUserForm, username: e.target.value })} /></label>
              <label>Phone<input value={editUserForm.phone} onChange={(e) => setEditUserForm({ ...editUserForm, phone: e.target.value })} /></label>
            </div>
            <label className="check-label"><input type="checkbox" checked={editUserForm.login_enabled} onChange={(e) => setEditUserForm({ ...editUserForm, login_enabled: e.target.checked })} /> Login enabled</label>
            <div className="inline-actions">
              <button className="button">Save changes</button>
              <button className="ghost-button" type="button" onClick={() => setEditMode(false)}>Cancel</button>
            </div>
          </form>}
        </Card>
        </div>

      </div>}

      {tab === 'enrollments' && <div className="admin-dashboard">
        <div className="stats-grid admin-stats">
          <StatCard label="Enrollment requests" value={enrollments.length} note="All family requests" />
          <StatCard label="Pending" value={enrollments.filter((row) => row.status === 'pending').length} note="Need admin review" />
          <StatCard label="Approved" value={enrollments.filter((row) => ['approved', 'active'].includes(row.status)).length} note="Accepted students" />
          <StatCard label="Rejected" value={enrollments.filter((row) => row.status === 'rejected').length} note="Not accepted" />
        </div>

        <div className="enrollment-workspace">
        <Card title="Class enrollment requests" description="Approve or reject enrollment requests submitted by families.">
          <DataTable rows={enrollments} empty="No enrollment requests yet." columns={[
            { key: 'student', label: 'Student', render: (r) => <div className="member-cell"><strong>{enrollmentStudentName(r)}</strong><span>{r.student?.email || r.student?.username || `Student ID ${r.student_id}`}</span></div> },
            { key: 'classroom', label: 'Class', render: (r) => <div className="member-cell"><strong>{enrollmentClassName(r)}</strong><span>{r.academic_year?.name || `Class ID ${r.class_id}`}</span></div> },
            { key: 'submitted_by_user', label: 'Submitted by', render: (r) => r.submitted_by_user ? fullName(r.submitted_by_user) : `User #${r.enrolled_by}` },
            { key: 'status', label: 'Status', render: (r) => <span className={`status-pill status-${r.status}`}>{roleLabel(r.status)}</span> },
            { key: 'action', label: 'Action', render: (r) => <div className="inline-actions"><button className="tiny-button" onClick={() => setSelectedEnrollmentId(r.id)}>View</button><button className="tiny-button" onClick={() => action(() => api(`/admin/enrollments/${r.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'active' }) }), 'Enrollment approved.')}>Approve</button><button className="tiny-button muted" onClick={() => action(() => api(`/admin/enrollments/${r.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'rejected' }) }), 'Enrollment rejected.')}>Reject</button></div> }
          ]} />
        </Card>
        <Card title="Enrollment details" description={selectedEnrollment ? 'Student, class, and request information.' : 'Select View from an enrollment request.'}>
          {!selectedEnrollment && <div className="detail-empty">Choose a request to see the student details here.</div>}
          {selectedEnrollment && <div className="member-detail">
            <div className="detail-hero">
              <span>{enrollmentStudentName(selectedEnrollment).slice(0, 1).toUpperCase()}</span>
              <div>
                <h3>{enrollmentStudentName(selectedEnrollment)}</h3>
                <p>{selectedEnrollment.student?.email || selectedEnrollment.student?.username || 'No login contact set'}</p>
              </div>
            </div>
            <dl className="detail-list">
              <div><dt>Enrollment ID</dt><dd>{selectedEnrollment.id}</dd></div>
              <div><dt>Enrollment status</dt><dd>{roleLabel(selectedEnrollment.status)}</dd></div>
              <div><dt>Student ID</dt><dd>{selectedEnrollment.student_id}</dd></div>
              <div><dt>Student name</dt><dd>{enrollmentStudentName(selectedEnrollment)}</dd></div>
              <div><dt>Student email</dt><dd>{selectedEnrollment.student?.email || 'Not set'}</dd></div>
              <div><dt>Student username</dt><dd>{selectedEnrollment.student?.username || 'Not set'}</dd></div>
              <div><dt>Student role</dt><dd>{roleLabel(selectedEnrollment.student?.role)}</dd></div>
              <div><dt>Student status</dt><dd>{roleLabel(selectedEnrollment.student?.status)}</dd></div>
              <div><dt>Student phone</dt><dd>{selectedEnrollment.student?.phone || 'Not set'}</dd></div>
              <div><dt>Date of birth</dt><dd>{formatDate(selectedEnrollment.student?.date_of_birth)}</dd></div>
              <div><dt>Login access</dt><dd>{selectedEnrollment.student?.login_enabled ? 'Enabled' : 'Not enabled'}</dd></div>
              <div><dt>Password change</dt><dd>{selectedEnrollment.student?.must_change_password ? 'Required' : 'Not required'}</dd></div>
              <div><dt>Class ID</dt><dd>{selectedEnrollment.class_id}</dd></div>
              <div><dt>Class name</dt><dd>{enrollmentClassName(selectedEnrollment)}</dd></div>
              <div><dt>Level</dt><dd>{selectedEnrollment.classroom?.level || 'Not set'}</dd></div>
              <div><dt>Schedule</dt><dd>{selectedEnrollment.classroom?.weekday || 'Not set'} {selectedEnrollment.classroom?.start_time || ''} - {selectedEnrollment.classroom?.end_time || ''}</dd></div>
              <div><dt>Room</dt><dd>{selectedEnrollment.classroom?.room || 'Not set'}</dd></div>
              <div><dt>Capacity</dt><dd>{selectedEnrollment.classroom?.capacity || 'Not set'}</dd></div>
              <div><dt>Academic year</dt><dd>{selectedEnrollment.academic_year?.name || 'Not set'}</dd></div>
              <div><dt>Submitted by</dt><dd>{selectedEnrollment.submitted_by_user ? `${fullName(selectedEnrollment.submitted_by_user)} (${selectedEnrollment.submitted_by_user.email})` : `User #${selectedEnrollment.enrolled_by}`}</dd></div>
              <div><dt>Submitted on</dt><dd>{formatDate(selectedEnrollment.created_at)}</dd></div>
              <div><dt>Last updated</dt><dd>{formatDate(selectedEnrollment.updated_at)}</dd></div>
            </dl>
            <div className="inline-actions">
              <button className="button" onClick={() => action(() => api(`/admin/enrollments/${selectedEnrollment.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'active' }) }), 'Enrollment approved.')}>Approve</button>
              <button className="ghost-button" onClick={() => action(() => api(`/admin/enrollments/${selectedEnrollment.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'rejected' }) }), 'Enrollment rejected.')}>Reject</button>
            </div>
          </div>}
        </Card>
        </div>
      </div>}

      {tab === 'teacher profiles' && <div className="admin-dashboard">
        <div className="stats-grid admin-stats">
          <StatCard label="Teacher profiles" value={teachers.length} note="Active teacher logins" />
          <StatCard label="Linked to parents" value={linkedTeacherProfiles.length} note="Separate teacher accounts" />
          <StatCard label="Parent candidates" value={parentTeacherCandidates.length} note="Can receive teacher profile" />
          <StatCard label="Unlinked teachers" value={teachers.filter((teacher) => !teacher.linked_user_id).length} note="Standalone teacher accounts" />
        </div>

        <div className="content-grid two admin-top-grid">
          <Card title="Create separate teacher login" description="Use this when a parent also teaches. Their parent login stays unchanged.">
            <form className="compact-form" onSubmit={createTeacherProfile}>
              <label>Parent or member<select value={teacherProfileForm.parent_user_id} onChange={(e) => setTeacherProfileForm({ ...teacherProfileForm, parent_user_id: e.target.value })} required>
                <option value="">Select parent/member</option>
                {parentTeacherCandidates.map((user) => <option key={user.id} value={user.id}>{fullName(user)} - {user.email}</option>)}
              </select></label>
              <label>Teacher login email<input type="email" value={teacherProfileForm.email} onChange={(e) => setTeacherProfileForm({ ...teacherProfileForm, email: e.target.value })} placeholder="teacher email must be separate" required /></label>
              <div className="form-grid">
                <label>Teacher username<input value={teacherProfileForm.username} onChange={(e) => setTeacherProfileForm({ ...teacherProfileForm, username: e.target.value })} placeholder="Optional login username" /></label>
                <label>Temporary password<input value={teacherProfileForm.password} onChange={(e) => setTeacherProfileForm({ ...teacherProfileForm, password: e.target.value })} required /></label>
              </div>
              <label>Teacher phone<input value={teacherProfileForm.phone} onChange={(e) => setTeacherProfileForm({ ...teacherProfileForm, phone: e.target.value })} placeholder="Optional" /></label>
              <button className="button">Create teacher profile</button>
            </form>
          </Card>

          <Card title="How access works">
            <div className="teacher-profile-note">
              <strong>Do not change a parent role to teacher.</strong>
              <p>The parent account keeps children, enrollments, results, and family access. The teacher profile is a separate login that opens the teacher portal and can be assigned to classes.</p>
              <p>Admins can still create standalone teachers from Members, but parent-teachers should use this tab.</p>
            </div>
          </Card>
        </div>

        <Card title="Linked teacher profiles" description="These users have a separate teacher login connected to an existing parent/member account.">
          <DataTable rows={linkedTeacherProfiles} empty="No linked teacher profiles yet." columns={[
            { key: 'teacher', label: 'Teacher login', render: (r) => <div className="member-cell"><strong>{fullName(r)}</strong><span>{r.email}</span><span>{r.username || 'No username'}</span></div> },
            { key: 'parent', label: 'Linked parent/member', render: (r) => r.linked_user ? <div className="member-cell"><strong>{fullName(r.linked_user)}</strong><span>{r.linked_user.email}</span></div> : `User #${r.linked_user_id}` },
            { key: 'status', label: 'Status', render: (r) => <span className={`status-pill status-${r.status}`}>{roleLabel(r.status)}</span> },
            { key: 'login_enabled', label: 'Login', render: (r) => r.login_enabled ? 'Enabled' : 'Not enabled' },
            { key: 'action', label: 'Action', render: (r) => <button className="tiny-button" onClick={() => { setTab('members'); selectUser(r) }}>View</button> }
          ]} />
        </Card>

        <Card title="Parents and members" description="View who already has a linked teacher login.">
          <DataTable rows={parentTeacherCandidates} empty="No active parents or members." columns={[
            { key: 'name', label: 'Parent/member', render: (r) => <div className="member-cell"><strong>{fullName(r)}</strong><span>{r.email}</span></div> },
            { key: 'role', label: 'Role', render: (r) => <span className={`status-pill role-${r.role}`}>{roleLabel(r.role)}</span> },
            { key: 'linked', label: 'Teacher profile', render: (r) => r.linked_teacher_profiles?.length ? r.linked_teacher_profiles.map((profile) => profile.email).join(', ') : 'Not created' },
            { key: 'action', label: 'Action', render: (r) => <button className="tiny-button muted" onClick={() => setTeacherProfileForm({ ...teacherProfileForm, parent_user_id: r.id })}>Use</button> }
          ]} />
        </Card>
      </div>}

      {tab === 'academic' && <div className="admin-dashboard">
        <div className="stats-grid admin-stats">
          <StatCard label="Academic years" value={years.length} note="Configured school years" />
          <StatCard label="Registration open" value={years.filter((year) => year.registration_open).length} note="Accepting enrollments" />
          <StatCard label="Active years" value={years.filter((year) => year.status === 'active').length} note="Currently running" />
          <StatCard label="Planned classes" value={classes.length} note="Across all years" />
        </div>
        <div className="content-grid two admin-top-grid">
        <Card title="Create academic year" description="Open registration when the school is ready to accept enrollments.">
          <form className="compact-form" onSubmit={(e) => {
            e.preventDefault()
            action(() => api('/admin/academic-years', { method: 'POST', body: JSON.stringify(yearForm) }), 'Academic year created.')
          }}>
            <label>Academic year name<input value={yearForm.name} onChange={(e) => setYearForm({ ...yearForm, name: e.target.value })} /></label>
            <div className="form-grid">
              <label>Start date<input type="date" value={yearForm.start_date} onChange={(e) => setYearForm({ ...yearForm, start_date: e.target.value })} /></label>
              <label>End date<input type="date" value={yearForm.end_date} onChange={(e) => setYearForm({ ...yearForm, end_date: e.target.value })} /></label>
            </div>
            <label>Status<select value={yearForm.status} onChange={(e) => setYearForm({ ...yearForm, status: e.target.value })}>{academicStatuses.map((status) => <option key={status} value={status}>{roleLabel(status)}</option>)}</select></label>
            <label className="check-label"><input type="checkbox" checked={yearForm.registration_open} onChange={(e) => setYearForm({ ...yearForm, registration_open: e.target.checked })} /> Open for registration</label>
            <button className="button">Create academic year</button>
          </form>
        </Card>
        <Card title="Academic operations" description="Review every year, registration state, classes, and enrollments.">
          <DataTable rows={years} empty="No academic years yet." columns={[
            { key: 'name', label: 'Year' },
            { key: 'start_date', label: 'Starts', render: (r) => formatDate(r.start_date) },
            { key: 'end_date', label: 'Ends', render: (r) => formatDate(r.end_date) },
            { key: 'registration_open', label: 'Registration', render: (r) => r.registration_open ? 'Open' : 'Closed' },
            { key: 'status', label: 'Status', render: (r) => <span className={`status-pill status-${r.status}`}>{roleLabel(r.status)}</span> },
            { key: 'action', label: 'Action', render: (r) => <button className="tiny-button" onClick={() => selectYear(r)}>View</button> }
          ]} />
        </Card>
        </div>
        <div className="operations-workspace">
        <Card title="Academic year details" description={selectedYear ? 'Full year configuration and activity.' : 'Select View from Academic operations.'}>
          {!selectedYear && <div className="detail-empty">Choose an academic year to see all details here.</div>}
          {selectedYear && !editingYear && <div className="member-detail">
            <div className="detail-hero">
              <span>{selectedYear.name.slice(0, 1).toUpperCase()}</span>
              <div><h3>{selectedYear.name}</h3><p>{formatDate(selectedYear.start_date)} to {formatDate(selectedYear.end_date)}</p></div>
            </div>
            <dl className="detail-list">
              <div><dt>Academic year ID</dt><dd>{selectedYear.id}</dd></div>
              <div><dt>Name</dt><dd>{selectedYear.name}</dd></div>
              <div><dt>Start date</dt><dd>{formatDate(selectedYear.start_date)}</dd></div>
              <div><dt>End date</dt><dd>{formatDate(selectedYear.end_date)}</dd></div>
              <div><dt>Registration</dt><dd>{selectedYear.registration_open ? 'Open' : 'Closed'}</dd></div>
              <div><dt>Status</dt><dd>{roleLabel(selectedYear.status)}</dd></div>
              <div><dt>Classes</dt><dd>{selectedYear.class_count ?? 0}</dd></div>
              <div><dt>Enrollments</dt><dd>{selectedYear.enrollment_count ?? 0}</dd></div>
              <div><dt>Created</dt><dd>{formatDate(selectedYear.created_at)}</dd></div>
              <div><dt>Last updated</dt><dd>{formatDate(selectedYear.updated_at)}</dd></div>
            </dl>
            <button className="button full" onClick={() => startYearEdit(selectedYear)}>Edit academic year</button>
          </div>}
          {selectedYear && editingYear && editYearForm && <form className="compact-form" onSubmit={saveYearEdit}>
            <label>Academic year name<input value={editYearForm.name} onChange={(e) => setEditYearForm({ ...editYearForm, name: e.target.value })} required /></label>
            <div className="form-grid">
              <label>Start date<input type="date" value={editYearForm.start_date} onChange={(e) => setEditYearForm({ ...editYearForm, start_date: e.target.value })} required /></label>
              <label>End date<input type="date" value={editYearForm.end_date} onChange={(e) => setEditYearForm({ ...editYearForm, end_date: e.target.value })} required /></label>
            </div>
            <label>Status<select value={editYearForm.status} onChange={(e) => setEditYearForm({ ...editYearForm, status: e.target.value })}>{academicStatuses.map((status) => <option key={status} value={status}>{roleLabel(status)}</option>)}</select></label>
            <label className="check-label"><input type="checkbox" checked={editYearForm.registration_open} onChange={(e) => setEditYearForm({ ...editYearForm, registration_open: e.target.checked })} /> Open for registration</label>
            <div className="inline-actions"><button className="button">Save changes</button><button className="ghost-button" type="button" onClick={() => setEditingYear(false)}>Cancel</button></div>
          </form>}
        </Card>
        <Card title="Classes in selected year" description={selectedYear ? `${classes.filter((classroom) => classroom.academic_year_id === selectedYear.id).length} classes connected` : 'Select an academic year.'}>
          <DataTable rows={selectedYear ? classes.filter((classroom) => classroom.academic_year_id === selectedYear.id) : []} empty="No classes connected to this year." columns={[
            { key: 'name', label: 'Class' },
            { key: 'level', label: 'Level', render: (r) => r.level || 'Not set' },
            { key: 'weekday', label: 'Schedule', render: (r) => classSchedule(r) },
            { key: 'status', label: 'Status', render: (r) => roleLabel(r.status) },
            { key: 'action', label: 'Action', render: (r) => <button className="tiny-button" onClick={() => { setTab('classes'); selectClass(r) }}>View</button> }
          ]} />
        </Card>
        </div>
      </div>}

      {tab === 'courses' && <div className="admin-dashboard">
        <div className="stats-grid admin-stats">
          <StatCard label="Courses" value={courses.length} note="Learning programs" />
          <StatCard label="Active courses" value={courses.filter((course) => course.status === 'active').length} note="Available now" />
          <StatCard label="Linked classes" value={courses.reduce((sum, course) => sum + (course.class_count || 0), 0)} note="Course-class links" />
          <StatCard label="Languages" value={new Set(courses.map((course) => course.language).filter(Boolean)).size} note="Languages offered" />
        </div>
        <div className="content-grid two admin-top-grid">
        <Card title="Create course" description="Support text, image, audio, video, and writing practice.">
          <form className="compact-form" onSubmit={(e) => {
            e.preventDefault()
            action(() => api('/admin/courses', { method: 'POST', body: JSON.stringify(courseForm) }), 'Course created.')
            setCourseForm(initialCourse)
          }}>
            <div className="form-grid">
              <label>Code<input value={courseForm.code} onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })} placeholder="TEL-101" required /></label>
              <label>Language<input value={courseForm.language} onChange={(e) => setCourseForm({ ...courseForm, language: e.target.value })} /></label>
            </div>
            <label>Course name<input value={courseForm.name} onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })} required /></label>
            <label>Description<textarea value={courseForm.description} onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })} /></label>
            <button className="button">Create course</button>
          </form>
        </Card>
        <Card title="Course catalog" description="View and maintain every learning program."><DataTable rows={courses} empty="No courses yet." columns={[
          { key: 'code', label: 'Code' },
          { key: 'name', label: 'Course' },
          { key: 'language', label: 'Language' },
          { key: 'content_formats', label: 'Formats', render: (r) => contentFormats(r.content_formats).join(', ') || 'Not set' },
          { key: 'status', label: 'Status', render: (r) => <span className={`status-pill status-${r.status}`}>{roleLabel(r.status)}</span> },
          { key: 'action', label: 'Action', render: (r) => <button className="tiny-button" onClick={() => selectCourse(r)}>View</button> }
        ]} /></Card>
        </div>
        <div className="operations-workspace">
        <Card title="Course details" description={selectedCourse ? 'Full course configuration and connected classes.' : 'Select View from the catalog.'}>
          {!selectedCourse && <div className="detail-empty">Choose a course to see all details here.</div>}
          {selectedCourse && !editingCourse && <div className="member-detail">
            <div className="detail-hero">
              <span>{selectedCourse.code?.slice(0, 1) || 'C'}</span>
              <div><h3>{selectedCourse.name}</h3><p>{selectedCourse.code} · {selectedCourse.language}</p></div>
            </div>
            <dl className="detail-list">
              <div><dt>Course ID</dt><dd>{selectedCourse.id}</dd></div>
              <div><dt>Code</dt><dd>{selectedCourse.code}</dd></div>
              <div><dt>Name</dt><dd>{selectedCourse.name}</dd></div>
              <div><dt>Language</dt><dd>{selectedCourse.language || 'Not set'}</dd></div>
              <div><dt>Status</dt><dd>{roleLabel(selectedCourse.status)}</dd></div>
              <div><dt>Formats</dt><dd>{contentFormats(selectedCourse.content_formats).join(', ') || 'Not set'}</dd></div>
              <div><dt>Linked classes</dt><dd>{selectedCourse.class_count ?? 0}</dd></div>
              <div><dt>Description</dt><dd>{selectedCourse.description || 'Not set'}</dd></div>
              <div><dt>Created</dt><dd>{formatDate(selectedCourse.created_at)}</dd></div>
              <div><dt>Last updated</dt><dd>{formatDate(selectedCourse.updated_at)}</dd></div>
            </dl>
            <button className="button full" onClick={() => startCourseEdit(selectedCourse)}>Edit course</button>
          </div>}
          {selectedCourse && editingCourse && editCourseForm && <form className="compact-form" onSubmit={saveCourseEdit}>
            <div className="form-grid">
              <label>Code<input value={editCourseForm.code} onChange={(e) => setEditCourseForm({ ...editCourseForm, code: e.target.value })} required /></label>
              <label>Language<input value={editCourseForm.language} onChange={(e) => setEditCourseForm({ ...editCourseForm, language: e.target.value })} /></label>
            </div>
            <label>Course name<input value={editCourseForm.name} onChange={(e) => setEditCourseForm({ ...editCourseForm, name: e.target.value })} required /></label>
            <label>Status<select value={editCourseForm.status} onChange={(e) => setEditCourseForm({ ...editCourseForm, status: e.target.value })}>{courseStatuses.map((status) => <option key={status} value={status}>{roleLabel(status)}</option>)}</select></label>
            <label>Formats<input value={editCourseForm.content_formats} onChange={(e) => setEditCourseForm({ ...editCourseForm, content_formats: e.target.value })} placeholder="text, audio, video" /></label>
            <label>Description<textarea value={editCourseForm.description} onChange={(e) => setEditCourseForm({ ...editCourseForm, description: e.target.value })} /></label>
            <div className="inline-actions"><button className="button">Save changes</button><button className="ghost-button" type="button" onClick={() => setEditingCourse(false)}>Cancel</button></div>
          </form>}
        </Card>
        <Card title="Connected classes" description={selectedCourse ? `${selectedCourse.classes?.length || 0} classes use this course` : 'Select a course.'}>
          <DataTable rows={selectedCourse?.classes || []} empty="No classes connected to this course." columns={[
            { key: 'name', label: 'Class' },
            { key: 'level', label: 'Level', render: (r) => r.level || 'Not set' },
            { key: 'weekday', label: 'Schedule', render: (r) => classSchedule(r) },
            { key: 'status', label: 'Status', render: (r) => roleLabel(r.status) },
            { key: 'action', label: 'Action', render: (r) => <button className="tiny-button" onClick={() => { setTab('classes'); selectClass(classes.find((item) => item.id === r.id) || r) }}>View</button> }
          ]} />
        </Card>
        </div>
      </div>}

      {tab === 'classes' && <div className="admin-dashboard">
        <div className="stats-grid admin-stats">
          <StatCard label="Classes" value={classes.length} note="Student groups" />
          <StatCard label="Active classes" value={classes.filter((classroom) => classroom.status === 'active').length} note="Running now" />
          <StatCard label="Seats" value={classes.reduce((sum, classroom) => sum + Number(classroom.capacity || 0), 0)} note="Total capacity" />
          <StatCard label="Students enrolled" value={classes.reduce((sum, classroom) => sum + Number(classroom.active_enrollment_count || 0), 0)} note="Active enrollments" />
        </div>
        <div className="content-grid two admin-top-grid">
        <Card title="Create class" description="Create a limited-period student group for an academic year.">
          <form className="compact-form" onSubmit={(e) => {
            e.preventDefault()
            action(() => api('/admin/classes', { method: 'POST', body: JSON.stringify({ ...classForm, academic_year_id: Number(classForm.academic_year_id), capacity: Number(classForm.capacity) }) }), 'Class created.')
          }}>
            <label>Academic year<select value={classForm.academic_year_id} onChange={(e) => setClassForm({ ...classForm, academic_year_id: e.target.value })}>{years.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</select></label>
            <div className="form-grid">
              <label>Class name<input value={classForm.name} onChange={(e) => setClassForm({ ...classForm, name: e.target.value })} required /></label>
              <label>Level<input value={classForm.level} onChange={(e) => setClassForm({ ...classForm, level: e.target.value })} /></label>
            </div>
            <div className="form-grid">
              <label>Weekday<input value={classForm.weekday} onChange={(e) => setClassForm({ ...classForm, weekday: e.target.value })} /></label>
              <label>Capacity<input type="number" value={classForm.capacity} onChange={(e) => setClassForm({ ...classForm, capacity: e.target.value })} /></label>
            </div>
            <button className="button">Create class</button>
          </form>
        </Card>

        <Card title="Link course and teacher" description="Connect the class to curriculum and instructional staff.">
          <form className="compact-form" onSubmit={(e) => {
            e.preventDefault()
            action(async () => {
              if (link.course_id) await api(`/admin/classes/${link.class_id}/courses/${link.course_id}`, { method: 'POST' })
              if (link.teacher_id) await api(`/admin/classes/${link.class_id}/teachers/${link.teacher_id}`, { method: 'POST' })
            }, 'Class links updated.')
            setSelectedClassId(Number(link.class_id))
            setEditingClass(false)
          }}>
            <label>Class<select value={link.class_id} onChange={(e) => setLink({ ...link, class_id: e.target.value })} required><option value="">Select class</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <label>Course<select value={link.course_id} onChange={(e) => setLink({ ...link, course_id: e.target.value })}><option value="">No course change</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.code} - {c.name}</option>)}</select></label>
            <label>Teacher<select value={link.teacher_id} onChange={(e) => setLink({ ...link, teacher_id: e.target.value })}><option value="">No teacher change</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.first_name} {t.last_name}</option>)}</select></label>
            {selectedLinkClass && <div className="link-preview">
              <strong>Current links for {selectedLinkClass.name}</strong>
              <span>Course: {courseSummary(selectedLinkClass)}</span>
              <span>Teacher: {teacherSummary(selectedLinkClass)}</span>
            </div>}
            <button className="button">Save class links</button>
          </form>
        </Card>
        </div>

        <div className="operations-workspace">
        <Card title="Classes" description="View schedules, staff, courses, and enrollment load."><DataTable rows={classes} empty="No classes yet." columns={[
          { key: 'name', label: 'Class' },
          { key: 'academic_year', label: 'Year', render: (r) => r.academic_year?.name || r.academic_year_id },
          { key: 'level', label: 'Level', render: (r) => r.level || 'Not set' },
          { key: 'weekday', label: 'Schedule', render: (r) => classSchedule(r) },
          { key: 'courses', label: 'Course link', render: (r) => courseSummary(r) },
          { key: 'teachers', label: 'Teacher link', render: (r) => teacherSummary(r) },
          { key: 'capacity', label: 'Seats', render: (r) => `${r.active_enrollment_count || 0}/${r.capacity || 0}` },
          { key: 'status', label: 'Status', render: (r) => <span className={`status-pill status-${r.status}`}>{roleLabel(r.status)}</span> },
          { key: 'action', label: 'Action', render: (r) => <button className="tiny-button" onClick={() => selectClass(r)}>View</button> }
        ]} /></Card>
        <Card title="Class details" description={selectedClass ? 'Full class setup with teachers, courses, and enrollment counts.' : 'Select View from Classes.'}>
          {!selectedClass && <div className="detail-empty">Choose a class to see all details here.</div>}
          {selectedClass && !editingClass && <div className="member-detail">
            <div className="detail-hero">
              <span>{selectedClass.name?.slice(0, 1) || 'C'}</span>
              <div><h3>{selectedClass.name}</h3><p>{selectedClass.academic_year?.name || 'No academic year'} · {classSchedule(selectedClass)}</p></div>
            </div>
            <dl className="detail-list">
              <div><dt>Class ID</dt><dd>{selectedClass.id}</dd></div>
              <div><dt>Name</dt><dd>{selectedClass.name}</dd></div>
              <div><dt>Academic year</dt><dd>{selectedClass.academic_year?.name || selectedClass.academic_year_id}</dd></div>
              <div><dt>Academic year ID</dt><dd>{selectedClass.academic_year_id}</dd></div>
              <div><dt>Level</dt><dd>{selectedClass.level || 'Not set'}</dd></div>
              <div><dt>Weekday</dt><dd>{selectedClass.weekday || 'Not set'}</dd></div>
              <div><dt>Start time</dt><dd>{selectedClass.start_time || 'Not set'}</dd></div>
              <div><dt>End time</dt><dd>{selectedClass.end_time || 'Not set'}</dd></div>
              <div><dt>Room</dt><dd>{selectedClass.room || 'Not set'}</dd></div>
              <div><dt>Capacity</dt><dd>{selectedClass.capacity}</dd></div>
              <div><dt>Total enrollments</dt><dd>{selectedClass.enrollment_count ?? 0}</dd></div>
              <div><dt>Active enrollments</dt><dd>{selectedClass.active_enrollment_count ?? 0}</dd></div>
              <div><dt>Status</dt><dd>{roleLabel(selectedClass.status)}</dd></div>
              <div><dt>Courses</dt><dd>{courseSummary(selectedClass)}</dd></div>
              <div><dt>Teachers</dt><dd>{teacherSummary(selectedClass)}</dd></div>
              <div><dt>Created</dt><dd>{formatDate(selectedClass.created_at)}</dd></div>
              <div><dt>Last updated</dt><dd>{formatDate(selectedClass.updated_at)}</dd></div>
            </dl>
            <button className="button full" onClick={() => startClassEdit(selectedClass)}>Edit class</button>
          </div>}
          {selectedClass && editingClass && editClassForm && <form className="compact-form" onSubmit={saveClassEdit}>
            <label>Academic year<select value={editClassForm.academic_year_id} onChange={(e) => setEditClassForm({ ...editClassForm, academic_year_id: e.target.value })} required>{years.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</select></label>
            <div className="form-grid">
              <label>Class name<input value={editClassForm.name} onChange={(e) => setEditClassForm({ ...editClassForm, name: e.target.value })} required /></label>
              <label>Level<input value={editClassForm.level} onChange={(e) => setEditClassForm({ ...editClassForm, level: e.target.value })} /></label>
            </div>
            <div className="form-grid">
              <label>Weekday<input value={editClassForm.weekday} onChange={(e) => setEditClassForm({ ...editClassForm, weekday: e.target.value })} /></label>
              <label>Capacity<input type="number" value={editClassForm.capacity} onChange={(e) => setEditClassForm({ ...editClassForm, capacity: e.target.value })} /></label>
            </div>
            <div className="form-grid">
              <label>Start time<input type="time" value={editClassForm.start_time} onChange={(e) => setEditClassForm({ ...editClassForm, start_time: e.target.value })} /></label>
              <label>End time<input type="time" value={editClassForm.end_time} onChange={(e) => setEditClassForm({ ...editClassForm, end_time: e.target.value })} /></label>
            </div>
            <div className="form-grid">
              <label>Room<input value={editClassForm.room} onChange={(e) => setEditClassForm({ ...editClassForm, room: e.target.value })} /></label>
              <label>Status<select value={editClassForm.status} onChange={(e) => setEditClassForm({ ...editClassForm, status: e.target.value })}>{operationalStatuses.map((status) => <option key={status} value={status}>{roleLabel(status)}</option>)}</select></label>
            </div>
            <div className="inline-actions"><button className="button">Save changes</button><button className="ghost-button" type="button" onClick={() => setEditingClass(false)}>Cancel</button></div>
          </form>}
        </Card>
        </div>
      </div>}

      {tab === 'results' && <div className="admin-dashboard">
        <div className="stats-grid admin-stats">
          <StatCard label="Submissions" value={assignmentSubmissions.length} note="All assignment work" />
          <StatCard label="Graded" value={assignmentSubmissions.filter((row) => row.status === 'graded').length} note="Results updated" />
          <StatCard label="Needs revision" value={assignmentSubmissions.filter((row) => row.status === 'needs_revision').length} note="Returned to students" />
          <StatCard label="Pending review" value={assignmentSubmissions.filter((row) => ['submitted', 'resubmitted'].includes(row.status)).length} note="Waiting for result" />
        </div>
        <Card title="Assignment results" description="School-wide submitted assignments, scores, and teacher feedback.">
          <DataTable rows={assignmentSubmissions} empty="No assignment submissions yet." columns={[
            { key: 'student', label: 'Student', render: (r) => fullName(r.student) },
            { key: 'assignment', label: 'Assignment', render: (r) => r.assignment?.title || `Assignment #${r.assignment_id}` },
            { key: 'classroom', label: 'Class', render: (r) => r.classroom?.name || r.assignment?.class_id },
            { key: 'teacher', label: 'Teacher', render: (r) => fullName(r.teacher) },
            { key: 'submitted_at', label: 'Submitted', render: (r) => new Date(r.submitted_at).toLocaleString() },
            { key: 'answer_text', label: 'Answer', render: (r) => <div className="submission-answer"><span>{r.answer_text || 'No answer text'}</span>{r.attachment_view_url && <button className="tiny-button muted" type="button" onClick={() => openProtectedFile(r.attachment_view_url, 'assignment-submission')}>View file</button>}</div> },
            { key: 'score', label: 'Result', render: (r) => <div className="inline-actions"><input className="tiny-input" type="number" min="0" max={r.assignment?.max_points || 100} value={grades[r.id]?.score ?? ''} onChange={(e) => setGrades({ ...grades, [r.id]: { ...(grades[r.id] || {}), score: e.target.value } })} placeholder="Score" /><span>/ {r.assignment?.max_points || 100}</span><select value={grades[r.id]?.status || 'graded'} onChange={(e) => setGrades({ ...grades, [r.id]: { ...(grades[r.id] || {}), status: e.target.value } })}><option value="graded">Graded</option><option value="reviewed">Reviewed</option><option value="needs_revision">Needs revision</option></select></div> },
            { key: 'feedback', label: 'Feedback', render: (r) => <textarea value={grades[r.id]?.feedback ?? ''} onChange={(e) => setGrades({ ...grades, [r.id]: { ...(grades[r.id] || {}), feedback: e.target.value } })} placeholder="Feedback" /> },
            { key: 'action', label: 'Action', render: (r) => <button className="tiny-button" onClick={() => saveGrade(r)}>Save result</button> }
          ]} />
        </Card>
      </div>}
    </div>
  )
}
