import { useEffect, useState } from 'react'
import { api, API_URL, openProtectedFile } from '../api'
import { Card, DataTable, Notice, PageHeader } from '../components/UI'

const materialTypes = ['document', 'slides', 'worksheet', 'image', 'audio', 'video', 'notes']
const emptyMaterial = {
  title: '',
  description: '',
  class_id: '',
  course_id: '',
  lesson_plan_id: '',
  material_type: 'document',
  is_published: true,
  allow_download: true,
  available_from: '',
  file: null
}
const emptyQuestion = { prompt: '', options: ['', '', '', ''], answer: '', points: '' }

function fileSize(bytes) {
  if (!bytes) return '0 B'
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function fullName(user) {
  return `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || 'Student'
}

export default function TeacherPortal() {
  const [classes, setClasses] = useState([])
  const [courses, setCourses] = useState([])
  const [lessons, setLessons] = useState([])
  const [assignments, setAssignments] = useState([])
  const [assignmentSubmissions, setAssignmentSubmissions] = useState([])
  const [tests, setTests] = useState([])
  const [materials, setMaterials] = useState([])
  const [tab, setTab] = useState('lessons')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [editingMaterial, setEditingMaterial] = useState(null)
  const [material, setMaterial] = useState(emptyMaterial)
  const [lesson, setLesson] = useState({ class_id: '', title: '', lesson_date: new Date().toISOString().slice(0, 10), objectives: '', content: '', status: 'published' })
  const [assignment, setAssignment] = useState({ class_id: '', title: '', instructions: '', due_date: '', max_points: 100, file: null })
  const [grades, setGrades] = useState({})
  const [test, setTest] = useState({ class_id: '', title: '', instructions: '', test_date: '', duration_minutes: 30, max_points: 100, file: null })
  const [questions, setQuestions] = useState([{ ...emptyQuestion }])
  const [attendance, setAttendance] = useState({ class_id: '', attendance_date: new Date().toISOString().slice(0, 10), students: [] })

  const load = async () => {
    try {
      const [options, l, a, s, t, m] = await Promise.all([
        api('/study-materials/options'),
        api('/teacher/lesson-plans'),
        api('/teacher/assignments'),
        api('/teacher/assignment-submissions'),
        api('/teacher/tests'),
        api('/study-materials')
      ])
      setClasses(options.classes)
      setCourses(options.courses)
      setLessons(l)
      setAssignments(a)
      setAssignmentSubmissions(s)
      setTests(t)
      setMaterials(m)
      setGrades(Object.fromEntries(s.map((row) => [row.id, {
        score: row.score ?? '',
        feedback: row.feedback || '',
        status: row.status === 'submitted' || row.status === 'resubmitted' ? 'graded' : row.status
      }])))
      if (options.classes[0]) {
        setLesson((v) => ({ ...v, class_id: v.class_id || options.classes[0].id }))
        setAssignment((v) => ({ ...v, class_id: v.class_id || options.classes[0].id }))
        setTest((v) => ({ ...v, class_id: v.class_id || options.classes[0].id }))
        setMaterial((v) => ({ ...v, class_id: v.class_id || options.classes[0].id }))
      }
      if (options.courses[0]) setMaterial((v) => ({ ...v, course_id: v.course_id || options.courses[0].id }))
    } catch (e) {
      setError(e.message)
    }
  }

  useEffect(() => { load() }, [])

  const action = async (fn, msg) => {
    setError('')
    setMessage('')
    try {
      await fn()
      setMessage(msg)
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  const loadStudents = async (classId) => {
    setAttendance((v) => ({ ...v, class_id: classId, students: [] }))
    if (!classId) return
    try {
      const rows = await api(`/teacher/classes/${classId}/students`)
      setAttendance((v) => ({ ...v, students: rows.map((s) => ({ student_id: s.id, name: `${s.first_name} ${s.last_name}`, status: 'present', notes: '' })) }))
    } catch (e) {
      setError(e.message)
    }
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

  const materialFormData = (value, includeFile = true) => {
    const form = new FormData()
    form.append('title', value.title)
    form.append('description', value.description || '')
    form.append('class_id', value.class_id)
    form.append('course_id', value.course_id)
    if (value.lesson_plan_id) form.append('lesson_plan_id', value.lesson_plan_id)
    form.append('material_type', value.material_type)
    form.append('is_published', String(value.is_published))
    form.append('allow_download', String(value.allow_download))
    if (value.available_from) form.append('available_from', new Date(value.available_from).toISOString())
    if (includeFile && value.file) form.append('file', value.file)
    return form
  }

  const assignmentFormData = () => {
    const form = new FormData()
    form.append('class_id', assignment.class_id)
    form.append('title', assignment.title)
    form.append('instructions', assignment.instructions || '')
    form.append('due_date', new Date(assignment.due_date).toISOString())
    form.append('max_points', String(Number(assignment.max_points)))
    if (assignment.file) form.append('file', assignment.file)
    return form
  }

  const testFormData = () => {
    const cleanQuestions = questions
      .map((question) => ({
        prompt: question.prompt.trim(),
        options: question.options.map((option) => option.trim()).filter(Boolean),
        answer: question.answer,
        points: question.points ? Number(question.points) : undefined
      }))
      .filter((question) => question.prompt && question.options.length >= 2 && question.answer)
    const form = new FormData()
    form.append('class_id', test.class_id)
    form.append('title', test.title)
    form.append('instructions', test.instructions || '')
    form.append('test_date', new Date(test.test_date).toISOString())
    form.append('duration_minutes', String(Number(test.duration_minutes)))
    form.append('max_points', String(Number(test.max_points)))
    form.append('questions_json', JSON.stringify(cleanQuestions))
    if (test.file) form.append('file', test.file)
    return form
  }

  const updateQuestion = (index, patch) => {
    setQuestions(questions.map((question, i) => i === index ? { ...question, ...patch } : question))
  }

  const updateOption = (questionIndex, optionIndex, value) => {
    setQuestions(questions.map((question, i) => {
      if (i !== questionIndex) return question
      const options = question.options.map((option, j) => j === optionIndex ? value : option)
      return { ...question, options, answer: question.answer === question.options[optionIndex] ? value : question.answer }
    }))
  }

  const uploadMaterial = async (event) => {
    event.preventDefault()
    setError('')
    setMessage('')
    setUploading(true)
    setUploadProgress(0)
    try {
      if (!material.file) throw new Error('Choose a file to upload')
      await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        xhr.open('POST', `${API_URL}/study-materials`)
        const token = localStorage.getItem('balalahari_token')
        if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) setUploadProgress(Math.round((e.loaded / e.total) * 100))
        }
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve()
          else {
            const data = JSON.parse(xhr.responseText || '{}')
            reject(new Error(data?.detail || 'Upload failed'))
          }
        }
        xhr.onerror = () => reject(new Error('Upload failed'))
        xhr.send(materialFormData(material))
      })
      setMessage('Study material uploaded.')
      setMaterial(emptyMaterial)
      setUploadProgress(100)
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setUploading(false)
    }
  }

  const beginEdit = (row) => {
    setEditingMaterial(row.id)
    setMaterial({
      title: row.title,
      description: row.description || '',
      class_id: row.class_id,
      course_id: row.course_id,
      lesson_plan_id: row.lesson_plan_id || '',
      material_type: row.material_type,
      is_published: row.is_published,
      allow_download: row.allow_download,
      available_from: row.available_from ? row.available_from.slice(0, 16) : '',
      file: null
    })
  }

  const saveEdit = async (event) => {
    event.preventDefault()
    await action(() => api(`/study-materials/${editingMaterial}`, {
      method: 'PUT',
      body: materialFormData(material, false)
    }), 'Study material updated.')
    setEditingMaterial(null)
    setMaterial(emptyMaterial)
  }

  return (
    <div className="page-content">
      <PageHeader eyebrow="Teacher workspace" title="Plan, teach, assess, and communicate" description="Everything here is restricted to classes assigned within the current school." />
      {error && <Notice type="error">{error}</Notice>}
      {message && <Notice type="success">{message}</Notice>}
      <div className="tabs">{['lessons', 'materials', 'assignments', 'tests', 'attendance'].map((i) => <button key={i} className={tab === i ? 'active' : ''} onClick={() => setTab(i)}>{i}</button>)}</div>

      {tab === 'lessons' && <div className="content-grid two"><Card title="Create lesson plan"><form className="compact-form" onSubmit={(e) => { e.preventDefault(); action(() => api('/teacher/lesson-plans', { method: 'POST', body: JSON.stringify({ ...lesson, class_id: Number(lesson.class_id) }) }), 'Lesson plan created.') }}><label>Class<select value={lesson.class_id} onChange={(e) => setLesson({ ...lesson, class_id: e.target.value })}>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Lesson title<input value={lesson.title} onChange={(e) => setLesson({ ...lesson, title: e.target.value })} required /></label><label>Date<input type="date" value={lesson.lesson_date} onChange={(e) => setLesson({ ...lesson, lesson_date: e.target.value })} /></label><label>Objectives<textarea value={lesson.objectives} onChange={(e) => setLesson({ ...lesson, objectives: e.target.value })} /></label><label>Lesson content<textarea value={lesson.content} onChange={(e) => setLesson({ ...lesson, content: e.target.value })} /></label><button className="button">Publish lesson</button></form></Card><Card title="Lesson plans"><DataTable rows={lessons} columns={[{ key: 'title', label: 'Lesson' }, { key: 'lesson_date', label: 'Date' }, { key: 'class_id', label: 'Class ID' }, { key: 'status', label: 'Status' }]} /></Card></div>}

      {tab === 'materials' && <div className="content-grid two">
        <Card title={editingMaterial ? 'Edit material' : 'Upload material'}>
          <form className="compact-form" onSubmit={editingMaterial ? saveEdit : uploadMaterial}>
            <div className="form-grid">
              <label>Class<select value={material.class_id} onChange={(e) => setMaterial({ ...material, class_id: e.target.value })} required>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
              <label>Course<select value={material.course_id} onChange={(e) => setMaterial({ ...material, course_id: e.target.value })} required>{courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            </div>
            <label>Lesson/topic<select value={material.lesson_plan_id} onChange={(e) => setMaterial({ ...material, lesson_plan_id: e.target.value })}><option value="">No lesson link</option>{lessons.filter((l) => !material.class_id || Number(l.class_id) === Number(material.class_id)).map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</select></label>
            <label>Title<input value={material.title} onChange={(e) => setMaterial({ ...material, title: e.target.value })} required /></label>
            <label>Description<textarea value={material.description} onChange={(e) => setMaterial({ ...material, description: e.target.value })} /></label>
            <div className="form-grid">
              <label>Material type<select value={material.material_type} onChange={(e) => setMaterial({ ...material, material_type: e.target.value })}>{materialTypes.map((type) => <option key={type}>{type}</option>)}</select></label>
              <label>Available From<input type="datetime-local" value={material.available_from} onChange={(e) => setMaterial({ ...material, available_from: e.target.value })} /></label>
            </div>
            {!editingMaterial && <label>File<input type="file" onChange={(e) => setMaterial({ ...material, file: e.target.files?.[0] || null })} required /></label>}
            <label className="check-label"><input type="checkbox" checked={material.is_published} onChange={(e) => setMaterial({ ...material, is_published: e.target.checked })} /> Publish Now</label>
            <label className="check-label"><input type="checkbox" checked={material.allow_download} onChange={(e) => setMaterial({ ...material, allow_download: e.target.checked })} /> Allow Download</label>
            {uploading && <progress value={uploadProgress} max="100" />}
            <div className="inline-actions"><button className="button" disabled={uploading}>{editingMaterial ? 'Save changes' : 'Upload Material'}</button>{editingMaterial && <button className="ghost-button" type="button" onClick={() => { setEditingMaterial(null); setMaterial(emptyMaterial) }}>Cancel</button>}</div>
          </form>
        </Card>
        <Card title="Study materials">
          <DataTable rows={materials} empty="No study materials yet." columns={[
            { key: 'title', label: 'Title' },
            { key: 'class_name', label: 'Class' },
            { key: 'course_name', label: 'Course' },
            { key: 'material_type', label: 'Type' },
            { key: 'file_size', label: 'Size', render: (r) => fileSize(r.file_size) },
            { key: 'is_published', label: 'Status', render: (r) => r.is_published ? 'Published' : 'Draft' },
            { key: 'action', label: 'Action', render: (r) => <div className="inline-actions"><button className="tiny-button" onClick={() => openProtectedFile(r.view_url, r.original_file_name)}>View</button>{r.allow_download && <button className="tiny-button muted" onClick={() => openProtectedFile(r.download_url, r.original_file_name, true)}>Download</button>}<button className="tiny-button muted" onClick={() => beginEdit(r)}>Edit</button><button className="tiny-button muted" onClick={() => action(() => api(`/study-materials/${r.id}`, { method: 'PUT', body: materialFormData({ ...r, is_published: !r.is_published, available_from: r.available_from || '' }, false) }), r.is_published ? 'Material unpublished.' : 'Material published.')}>{r.is_published ? 'Unpublish' : 'Publish'}</button><button className="tiny-button muted" onClick={() => action(() => api(`/study-materials/${r.id}`, { method: 'DELETE' }), 'Material deleted.')}>Delete</button></div> }
          ]} />
        </Card>
      </div>}

      {tab === 'assignments' && <div className="content-grid two"><Card title="Create assignment"><form className="compact-form" onSubmit={(e) => { e.preventDefault(); action(() => api('/teacher/assignments/upload', { method: 'POST', body: assignmentFormData() }), 'Assignment published.'); setAssignment({ ...assignment, title: '', instructions: '', due_date: '', file: null }) }}><label>Class<select value={assignment.class_id} onChange={(e) => setAssignment({ ...assignment, class_id: e.target.value })}>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Title<input value={assignment.title} onChange={(e) => setAssignment({ ...assignment, title: e.target.value })} required /></label><label>Due date and time<input type="datetime-local" value={assignment.due_date} onChange={(e) => setAssignment({ ...assignment, due_date: e.target.value })} required /></label><label>Instructions<textarea value={assignment.instructions} onChange={(e) => setAssignment({ ...assignment, instructions: e.target.value })} /></label><label>Assignment file<input type="file" accept=".pdf,.docx,.pptx,.jpg,.jpeg,.png,.txt" onChange={(e) => setAssignment({ ...assignment, file: e.target.files?.[0] || null })} /></label><button className="button">Publish assignment</button></form></Card><Card title="Assignments"><DataTable rows={assignments} columns={[{ key: 'title', label: 'Assignment' }, { key: 'due_date', label: 'Due' }, { key: 'max_points', label: 'Points' }, { key: 'status', label: 'Status' }, { key: 'attachment', label: 'File', render: (r) => r.attachment_view_url ? <button className="tiny-button muted" type="button" onClick={() => openProtectedFile(r.attachment_view_url, 'assignment-file')}>View</button> : 'None' }]} /></Card><Card className="span-two" title="Submitted assignments" description="Review student answers and update scores or feedback."><DataTable rows={assignmentSubmissions} empty="No student submissions yet." columns={[
        { key: 'student', label: 'Student', render: (r) => fullName(r.student) },
        { key: 'assignment', label: 'Assignment', render: (r) => r.assignment?.title || `Assignment #${r.assignment_id}` },
        { key: 'classroom', label: 'Class', render: (r) => r.classroom?.name || r.assignment?.class_id },
        { key: 'submitted_at', label: 'Submitted', render: (r) => new Date(r.submitted_at).toLocaleString() },
        { key: 'answer_text', label: 'Answer', render: (r) => <div className="submission-answer"><span>{r.answer_text || 'No answer text'}</span>{r.attachment_view_url && <button className="tiny-button muted" type="button" onClick={() => openProtectedFile(r.attachment_view_url, 'assignment-submission')}>View file</button>}</div> },
        { key: 'score', label: 'Result', render: (r) => <div className="inline-actions"><input className="tiny-input" type="number" min="0" max={r.assignment?.max_points || 100} value={grades[r.id]?.score ?? ''} onChange={(e) => setGrades({ ...grades, [r.id]: { ...(grades[r.id] || {}), score: e.target.value } })} placeholder="Score" /><span>/ {r.assignment?.max_points || 100}</span><select value={grades[r.id]?.status || 'graded'} onChange={(e) => setGrades({ ...grades, [r.id]: { ...(grades[r.id] || {}), status: e.target.value } })}><option value="graded">Graded</option><option value="reviewed">Reviewed</option><option value="needs_revision">Needs revision</option></select></div> },
        { key: 'feedback', label: 'Feedback', render: (r) => <textarea value={grades[r.id]?.feedback ?? ''} onChange={(e) => setGrades({ ...grades, [r.id]: { ...(grades[r.id] || {}), feedback: e.target.value } })} placeholder="Feedback" /> },
        { key: 'action', label: 'Action', render: (r) => <button className="tiny-button" onClick={() => saveGrade(r)}>Save result</button> }
      ]} /></Card></div>}
      {tab === 'tests' && <div className="content-grid two"><Card title="Create test"><form className="compact-form" onSubmit={(e) => { e.preventDefault(); action(() => api('/teacher/tests/upload', { method: 'POST', body: testFormData() }), 'Test published.'); setTest({ ...test, title: '', instructions: '', test_date: '', file: null }); setQuestions([{ ...emptyQuestion }]) }}><label>Class<select value={test.class_id} onChange={(e) => setTest({ ...test, class_id: e.target.value })}>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Test title<input value={test.title} onChange={(e) => setTest({ ...test, title: e.target.value })} required /></label><label>Test date<input type="datetime-local" value={test.test_date} onChange={(e) => setTest({ ...test, test_date: e.target.value })} required /></label><div className="form-grid"><label>Duration<input type="number" value={test.duration_minutes} onChange={(e) => setTest({ ...test, duration_minutes: e.target.value })} /></label><label>Max points<input type="number" value={test.max_points} onChange={(e) => setTest({ ...test, max_points: e.target.value })} /></label></div><label>Test file<input type="file" accept=".pdf,.docx,.pptx,.jpg,.jpeg,.png,.txt" onChange={(e) => setTest({ ...test, file: e.target.files?.[0] || null })} /></label><label>Instructions<textarea value={test.instructions} onChange={(e) => setTest({ ...test, instructions: e.target.value })} /></label><div className="question-builder">{questions.map((question, index) => <div className="question-card" key={index}><div className="inline-actions"><strong>Question {index + 1}</strong>{questions.length > 1 && <button className="tiny-button muted" type="button" onClick={() => setQuestions(questions.filter((_, i) => i !== index))}>Remove</button>}</div><label>Question<input value={question.prompt} onChange={(e) => updateQuestion(index, { prompt: e.target.value })} /></label><div className="form-grid">{question.options.map((option, optionIndex) => <label key={optionIndex}>Option {optionIndex + 1}<input value={option} onChange={(e) => updateOption(index, optionIndex, e.target.value)} /></label>)}</div><div className="form-grid"><label>Correct answer<select value={question.answer} onChange={(e) => updateQuestion(index, { answer: e.target.value })}><option value="">Select answer</option>{question.options.filter(Boolean).map((option) => <option key={option} value={option}>{option}</option>)}</select></label><label>Points<input type="number" value={question.points} onChange={(e) => updateQuestion(index, { points: e.target.value })} placeholder="Auto" /></label></div></div>)}</div><button className="ghost-button" type="button" onClick={() => setQuestions([...questions, { ...emptyQuestion }])}>Add question</button><button className="button">Publish test</button></form></Card><Card title="Tests"><DataTable rows={tests} columns={[{ key: 'title', label: 'Test' }, { key: 'test_date', label: 'Date' }, { key: 'duration_minutes', label: 'Minutes' }, { key: 'status', label: 'Status' }, { key: 'questions_json', label: 'Questions', render: (r) => r.questions_json ? JSON.parse(r.questions_json).length : 0 }, { key: 'attachment', label: 'File', render: (r) => r.attachment_view_url ? <button className="tiny-button muted" type="button" onClick={() => openProtectedFile(r.attachment_view_url, 'test-file')}>View</button> : 'None' }]} /></Card></div>}
      {tab === 'attendance' && <div className="content-grid two"><Card title="Select class and date"><form className="compact-form"><label>Class<select value={attendance.class_id} onChange={(e) => loadStudents(e.target.value)}><option value="">Select class</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Date<input type="date" value={attendance.attendance_date} onChange={(e) => setAttendance({ ...attendance, attendance_date: e.target.value })} /></label></form></Card><Card title="Mark attendance">{attendance.students.length ? <form className="compact-form" onSubmit={(e) => { e.preventDefault(); action(() => api('/teacher/attendance', { method: 'POST', body: JSON.stringify({ class_id: Number(attendance.class_id), attendance_date: attendance.attendance_date, records: attendance.students.map(({ student_id, status, notes }) => ({ student_id, status, notes })) }) }), 'Attendance saved.') }}>{attendance.students.map((s, i) => <div className="attendance-row" key={s.student_id}><strong>{s.name}</strong><select value={s.status} onChange={(e) => setAttendance({ ...attendance, students: attendance.students.map((r, j) => j === i ? { ...r, status: e.target.value } : r) })}><option value="present">Present</option><option value="absent">Absent</option><option value="late">Late</option><option value="excused">Excused</option></select></div>)}<button className="button">Save attendance</button></form> : <p>Select a class to load enrolled students.</p>}</Card></div>}
    </div>
  )
}
