import { useEffect, useState } from 'react'
import { api, openProtectedFile } from '../api'
import { useAuth } from '../components/AuthContext'
import { Card, Notice } from '../components/UI'

function fileSize(bytes) {
  if (!bytes) return '0 B'
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function isPast(value) {
  return value && new Date(value).getTime() < Date.now()
}

function canSubmitAssignment(assignment) {
  if (assignment.can_submit !== undefined) return Boolean(assignment.can_submit)
  if (!assignment.submission) return !isPast(assignment.due_date)
  if (['graded', 'reviewed'].includes(assignment.submission.status)) return false
  if (assignment.submission.status === 'needs_revision') return true
  return !isPast(assignment.due_date)
}

function assignmentActionLabel(assignment) {
  if (assignment.submit_block_reason) return assignment.submit_block_reason
  if (assignment.submission?.status === 'graded') return 'Result published'
  if (assignment.submission?.status === 'reviewed') return 'Reviewed'
  if (!assignment.submission && isPast(assignment.due_date)) return 'Past due'
  return assignment.submission ? 'Update submission' : 'Submit assignment'
}

function canSubmitTest(test, answers) {
  if (test.submission?.status === 'graded') return false
  if (!test.questions?.length) return false
  return test.questions.every((question) => answers?.[String(question.index)])
}

function answersForTest(test, draftAnswers) {
  if (test.submission?.answers_json) {
    try {
      return JSON.parse(test.submission.answers_json)
    } catch {
      return {}
    }
  }
  return draftAnswers[test.id] || {}
}

function statusText(value) {
  if (!value) return 'Not started'
  return value.replace(/_/g, ' ')
}

function scoreText(score, maxPoints) {
  return score === null || score === undefined ? `Waiting / ${maxPoints}` : `${score} / ${maxPoints}`
}

const assignmentFileTypes = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.webp,.heic,.txt'

export default function StudentPortal() {
  const { session } = useAuth()
  const [activeView, setActiveView] = useState('classes')
  const [lessons, setLessons] = useState([])
  const [assignments, setAssignments] = useState([])
  const [tests, setTests] = useState([])
  const [materials, setMaterials] = useState([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [answers, setAnswers] = useState({})
  const [assignmentFiles, setAssignmentFiles] = useState({})
  const [testAnswers, setTestAnswers] = useState({})

  const load = async () => {
    try {
      const [l, a, t, m] = await Promise.all([
        api('/student/lessons'),
        api('/student/assignments'),
        api('/student/tests'),
        api('/study-materials')
      ])
      setLessons(l)
      setAssignments(a)
      setTests(t)
      setMaterials(m)
    } catch (e) {
      setError(e.message)
    }
  }

  useEffect(() => { load() }, [])

  const submit = async (id) => {
    try {
      const assignment = assignments.find((item) => item.id === id)
      if (assignment && !canSubmitAssignment(assignment)) {
        setError(assignment.submit_block_reason || 'This assignment cannot be submitted now.')
        return
      }
      const file = assignmentFiles[id]
      if (file) {
        const form = new FormData()
        form.append('answer_text', answers[id] || '')
        form.append('file', file)
        await api(`/student/assignments/${id}/submit-file`, { method: 'POST', body: form })
      } else {
        await api(`/student/assignments/${id}/submit`, { method: 'POST', body: JSON.stringify({ answer_text: answers[id] || '' }) })
      }
      setMessage('Assignment submitted successfully.')
      setAssignmentFiles({ ...assignmentFiles, [id]: null })
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  const submitTest = async (test) => {
    try {
      await api(`/student/tests/${test.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers_json: JSON.stringify(testAnswers[test.id] || {}) })
      })
      setMessage('Test submitted. Your result is ready.')
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  const pendingAssignments = assignments.filter((assignment) => canSubmitAssignment(assignment)).length
  const gradedAssignments = assignments.filter((assignment) => assignment.submission?.status === 'graded').length
  const gradedTests = tests.filter((test) => test.submission?.status === 'graded').length
  const nextAssignment = assignments.find((assignment) => canSubmitAssignment(assignment))
  const firstName = session?.user?.first_name || 'Student'
  const classCards = Array.from(new Map(materials.map((material) => [
    material.class_name || material.course_name || 'My Class',
    {
      name: material.course_name || material.class_name || 'My Class',
      className: material.class_name || 'Current class',
      teacher: material.teacher_name || 'Teacher',
      room: material.room || 'Room not set'
    }
  ])).values())
  const visibleClasses = classCards.length ? classCards : [{ name: 'My Learning', className: 'Current class', teacher: 'Teacher', room: 'Room not set' }]
  const learningNav = [
    ['classes', 'My Classes'],
    ['assignments', 'Assignments'],
    ['lessons', 'Lessons'],
    ['exams', 'Exams'],
    ['materials', 'Study Materials']
  ]

  return (
    <div className="page-content student-page">
      {error && <Notice type="error">{error}</Notice>}
      {message && <Notice type="success">{message}</Notice>}
      <div className="student-school-dashboard">
        <aside className="student-learning-nav">
          <h2>My Learning</h2>
          {learningNav.map(([key, label]) => <button key={key} className={activeView === key ? 'active' : ''} type="button" onClick={() => setActiveView(key)}>{label}</button>)}
        </aside>
        <main className="student-learning-main">
          <section className="student-summary-strip">
            <div><span className="eyebrow">Student portal</span><h1>Welcome back, {firstName}</h1><p>{nextAssignment ? `Next assignment: ${nextAssignment.title}` : 'Your learning work is up to date.'}</p></div>
            <div className="student-quick-stats">
              <article><strong>{gradedAssignments}/{assignments.length}</strong><span>Assignments</span></article>
              <article><strong>{gradedTests}/{tests.length}</strong><span>Exams</span></article>
              <article><strong>{pendingAssignments}</strong><span>To do</span></article>
            </div>
          </section>

          {activeView === 'classes' && <section className="student-section">
            <div className="student-class-grid">
              {visibleClasses.map((item, index) => <article className="student-class-card" key={`${item.name}-${index}`}>
                <div className="class-card-head"><span>{item.name.slice(0, 1).toUpperCase()}</span><div><h3>{item.name}</h3><em>{item.className}</em></div><button type="button" aria-label="Class details">i</button></div>
                <p><strong>Teacher:</strong> {item.teacher}</p>
                <p><strong>Room:</strong> {item.room}</p>
                <div className="class-card-foot"><span>{lessons.length} Lessons</span><span>{assignments.length} Assignments</span><button type="button" onClick={() => setActiveView('lessons')}>View Details</button></div>
              </article>)}
            </div>
          </section>}

          {activeView === 'lessons' && <section className="student-section">
            <div className="section-title"><span className="eyebrow">Lessons</span><h2>Class lessons</h2></div>
            <Card>
              <div className="learning-list">{lessons.length ? lessons.map((lesson) => <article key={lesson.id}>
                <div className="learning-date">{new Date(lesson.lesson_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</div>
                <div><strong>{lesson.title}</strong><p>{lesson.objectives || lesson.content || 'Lesson content will be shared by your teacher.'}</p></div>
              </article>) : <p className="empty-copy">No lessons are available yet.</p>}</div>
            </Card>
          </section>}

          {activeView === 'materials' && <section className="student-section">
            <div className="section-title"><span className="eyebrow">Materials</span><h2>Study materials</h2></div>
            <Card>
              <div className="material-list">{materials.length ? materials.map((material) => <article key={material.id}>
                <div><span className="status-pill">{material.material_type}</span><strong>{material.title}</strong><p>{material.description || material.course_name || material.class_name}</p><small>{fileSize(material.file_size)} - {material.teacher_name || 'Teacher'}</small></div>
                <div className="inline-actions"><button className="tiny-button" onClick={() => openProtectedFile(material.view_url, material.original_file_name)}>View</button>{material.allow_download && <button className="tiny-button muted" onClick={() => openProtectedFile(material.download_url, material.original_file_name, true)}>Download</button>}</div>
              </article>) : <p className="empty-copy">No study materials have been published for your classes yet.</p>}</div>
            </Card>
          </section>}

          {activeView === 'exams' && <section className="student-section">
            <div className="section-title"><span className="eyebrow">Practice</span><h2>Tests</h2></div>
            <div className="learning-card-grid">{tests.length ? tests.map((test) => {
              const selectedAnswers = answersForTest(test, testAnswers)
              const submitted = test.submission?.status === 'graded'
              const ready = canSubmitTest(test, selectedAnswers)
              const answeredCount = test.questions?.filter((question) => selectedAnswers[String(question.index)]).length || 0
              return <article className="learning-card test-card" key={test.id}>
                <div className="learning-card-head">
                  <div><span className="card-meta">{new Date(test.test_date).toLocaleString()}</span><h3>{test.title}</h3><p>{test.instructions || `${test.duration_minutes} minutes`}</p></div>
                  <span className={`state-pill ${submitted ? 'done' : 'open'}`}>{submitted ? 'Completed' : 'Open'}</span>
                </div>
                <div className="test-progress">
                  <span>{answeredCount} of {test.questions?.length || 0} answered</span>
                  <div><i style={{ width: `${test.questions?.length ? (answeredCount / test.questions.length) * 100 : 0}%` }} /></div>
                </div>
                {test.submission && <div className="submission-summary">
                  <strong>{scoreText(test.submission.score, test.max_points)}</strong>
                  <span>{statusText(test.submission.status)}</span>
                </div>}
                {test.attachment_view_url && <button className="ghost-button compact" type="button" onClick={() => openProtectedFile(test.attachment_view_url, 'test-file')}>View test file</button>}
                {test.questions?.length ? <div className="question-builder">{test.questions.map((question) => <div className={`question-card ${submitted ? (question.is_correct ? 'correct' : 'wrong') : ''}`} key={question.index}>
                  <div className="question-title"><span>{question.index + 1}</span><strong>{question.prompt}</strong>{submitted && <em>{question.is_correct ? 'Correct' : 'Review'}</em>}</div>
                  <div className="choice-grid">{question.options.map((option) => {
                    const selected = selectedAnswers[String(question.index)] === option
                    const correct = submitted && question.correct_answer === option
                    return <button className={`choice-button ${selected ? 'selected' : ''} ${correct ? 'correct' : ''} ${submitted && selected && !correct ? 'wrong' : ''}`} type="button" disabled={submitted} key={option} onClick={() => setTestAnswers({ ...testAnswers, [test.id]: { ...selectedAnswers, [String(question.index)]: option } })}>
                      <span>{option}</span>
                      {submitted && selected && <small>Your answer</small>}
                      {correct && <small>Correct</small>}
                    </button>
                  })}</div>
                </div>)}</div> : <p>No multiple choice questions were added.</p>}
                <button className="button full" disabled={!ready} onClick={() => submitTest(test)}>{submitted ? 'Result published' : 'Submit test'}</button>
              </article>
            }) : <p className="empty-copy">No tests are available yet.</p>}</div>
          </section>}

          {activeView === 'assignments' && <section className="student-section">
            <div className="section-title"><span className="eyebrow">Assignments</span><h2>Written work</h2></div>
            <div className="learning-card-grid">{assignments.length ? assignments.map((a) => {
              const canSubmit = canSubmitAssignment(a)
              return <article className="learning-card assignment-work-card" key={a.id}>
                <div className="learning-card-head">
                  <div><span className="card-meta">Due {new Date(a.due_date).toLocaleString()}</span><h3>{a.title}</h3></div>
                  <span className={`state-pill ${canSubmit ? 'open' : 'done'}`}>{canSubmit ? 'Open' : statusText(a.submission?.status) || 'Closed'}</span>
                </div>
                <div className="assignment-copy"><p>{a.instructions}</p></div>
                {a.attachment_view_url && <button className="ghost-button compact" type="button" onClick={() => openProtectedFile(a.attachment_view_url, 'assignment-file')}>View assignment file</button>}
                {a.submission && <div className="submission-summary">
                  <strong>{scoreText(a.submission.score, a.max_points)}</strong>
                  <span>{statusText(a.submission.status)}</span>
                  <span>Submitted: {new Date(a.submission.submitted_at).toLocaleString()}</span>
                  {a.submission.feedback && <p>{a.submission.feedback}</p>}
                  {a.submission.attachment_view_url && <button className="tiny-button muted" type="button" onClick={() => openProtectedFile(a.submission.attachment_view_url, 'assignment-submission')}>Submitted file</button>}
                </div>}
                {!canSubmit && a.submit_block_reason && <div className="closed-note">{a.submit_block_reason}</div>}
                {canSubmit && <>
                  <textarea className="student-answer-box" placeholder="Write your answer or notes here..." value={answers[a.id] || ''} onChange={(e) => setAnswers({ ...answers, [a.id]: e.target.value })} />
                  <label className="file-drop">Upload file<input type="file" accept={assignmentFileTypes} onChange={(e) => setAssignmentFiles({ ...assignmentFiles, [a.id]: e.target.files?.[0] || null })} /></label>
                </>}
                <button className="button full" disabled={!canSubmit} onClick={() => submit(a.id)}>{assignmentActionLabel(a)}</button>
              </article>
            }) : <p className="empty-copy">No assignments are available yet.</p>}</div>
          </section>}
        </main>
      </div>
    </div>
  )
}
