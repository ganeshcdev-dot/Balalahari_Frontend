import { useEffect, useMemo, useState } from 'react'
import { API_URL, api, openProtectedFile } from '../api'
import { useAuth } from '../components/AuthContext'
import { Card, Notice, PageHeader, ProtectedImage } from '../components/UI'

const emptyEvent = {
  title: '',
  description: '',
  event_type: 'community',
  start_at: '',
  end_at: '',
  location: '',
  volunteer_slots: 0,
  contribution_notes: ''
}

const emptyPoll = { question: '', options: 'Yes\nNo', audience: 'all', closes_at: '' }
const emptyGroup = { name: '', group_type: 'community', reply_permission: 'members', member_ids: [] }
const emptyPost = { body: '', files: [] }
const quickEmojis = ['🙂', '👏', '🙏', '❤️', '🎉']
const reactionOptions = [
  { key: 'like', emoji: '👍', label: 'Like' },
  { key: 'love', emoji: '❤️', label: 'Love' },
  { key: 'celebrate', emoji: '🎉', label: 'Celebrate' },
  { key: 'laugh', emoji: '😂', label: 'Laugh' },
  { key: 'wow', emoji: '😮', label: 'Wow' }
]

function displayName(user) {
  return user?.name || `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || user?.email || 'User'
}

function initials(user) {
  const name = displayName(user)
  return name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString() : ''
}

function formatDateTime(value) {
  return value ? new Date(value).toLocaleString() : ''
}

function ProtectedVideo({ path, className = '' }) {
  const [url, setUrl] = useState('')

  useEffect(() => {
    if (!path) {
      setUrl('')
      return undefined
    }
    let objectUrl = ''
    let cancelled = false
    const token = localStorage.getItem('balalahari_token')
    fetch(`${API_URL}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
      .then((response) => response.ok ? response.blob() : null)
      .then((blob) => {
        if (!blob || cancelled) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
      })
      .catch(() => setUrl(''))
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [path])

  if (!url) return <div className={`video-placeholder ${className}`}>Loading video</div>
  return <video className={className} src={url} controls preload="metadata" />
}

export default function Community() {
  const { session } = useAuth()
  const isAdmin = session.user.role === 'admin'
  const [communityTab, setCommunityTab] = useState(isAdmin ? 'feed' : 'events')
  const [events, setEvents] = useState([])
  const [posts, setPosts] = useState([])
  const [polls, setPolls] = useState([])
  const [groups, setGroups] = useState([])
  const [messages, setMessages] = useState([])
  const [memberOptions, setMemberOptions] = useState([])
  const [selectedGroupId, setSelectedGroupId] = useState('')
  const [selectedEvent, setSelectedEvent] = useState(null)
  const [showEventsModal, setShowEventsModal] = useState(false)
  const [body, setBody] = useState('')
  const [chatFile, setChatFile] = useState(null)
  const [eventResponses, setEventResponses] = useState({})
  const [pollResponses, setPollResponses] = useState({})
  const [eventForm, setEventForm] = useState(emptyEvent)
  const [postForm, setPostForm] = useState(emptyPost)
  const [selectedMedia, setSelectedMedia] = useState(null)
  const [commentDrafts, setCommentDrafts] = useState({})
  const [replyDrafts, setReplyDrafts] = useState({})
  const [replyingTo, setReplyingTo] = useState(null)
  const [reactingPost, setReactingPost] = useState(null)
  const [reactionPulse, setReactionPulse] = useState({})
  const [pollForm, setPollForm] = useState(emptyPoll)
  const [groupForm, setGroupForm] = useState(emptyGroup)
  const [eventReply, setEventReply] = useState({})
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const selectedGroup = useMemo(
    () => groups.find((group) => String(group.id) === String(selectedGroupId)),
    [groups, selectedGroupId]
  )

  const load = async () => {
    const requests = [api('/community/posts'), api('/community/events'), api('/community/polls'), api('/community/groups')]
    if (isAdmin) requests.push(api('/community/member-options'))
    const [postRows, eventRows, pollRows, groupRows, members = []] = await Promise.all(requests)
    setPosts(postRows)
    setEvents(eventRows)
    setPolls(pollRows)
    setGroups(groupRows)
    setMemberOptions(members)
  }

  useEffect(() => {
    load().catch((err) => setError(err.message))
  }, [])

  const action = async (fn, success) => {
    setError('')
    setMessage('')
    try {
      await fn()
      setMessage(success)
      await load()
      return true
    } catch (err) {
      setError(err.message)
      return false
    }
  }

  const createEvent = async (event) => {
    event.preventDefault()
    const ok = await action(
      () => api('/community/events', {
        method: 'POST',
        body: JSON.stringify({
          ...eventForm,
          start_at: new Date(eventForm.start_at).toISOString(),
          end_at: eventForm.end_at ? new Date(eventForm.end_at).toISOString() : null,
          volunteer_slots: Number(eventForm.volunteer_slots || 0)
        })
      }),
      'Event published.'
    )
    if (ok) setEventForm(emptyEvent)
  }

  const createPost = async (event) => {
    event.preventDefault()
    const data = new FormData()
    data.append('body', postForm.body)
    postForm.files.forEach((file) => data.append('files', file))
    const ok = await action(
      () => api('/community/posts', { method: 'POST', body: data }),
      'Post published.'
    )
    if (ok) setPostForm(emptyPost)
  }

  const toggleLike = async (postId, reaction = 'like') => {
    const data = new FormData()
    data.append('reaction', reaction)
    setError('')
    try {
      await api(`/community/posts/${postId}/like`, { method: 'POST', body: data })
      setReactingPost(null)
      setReactionPulse((current) => ({ ...current, [postId]: reaction }))
      window.setTimeout(() => setReactionPulse((current) => ({ ...current, [postId]: '' })), 650)
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const addComment = async (event, postId, parentCommentId = null) => {
    event.preventDefault()
    const draftKey = parentCommentId || postId
    const body = (parentCommentId ? replyDrafts[draftKey] : commentDrafts[draftKey])?.trim()
    if (!body) return
    const data = new FormData()
    data.append('body', body)
    if (parentCommentId) data.append('parent_comment_id', parentCommentId)
    setError('')
    try {
      await api(`/community/posts/${postId}/comments`, { method: 'POST', body: data })
      if (parentCommentId) {
        setReplyDrafts((current) => ({ ...current, [draftKey]: '' }))
        setReplyingTo(null)
      } else {
        setCommentDrafts((current) => ({ ...current, [draftKey]: '' }))
      }
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const addEmoji = (kind, key, emoji) => {
    if (kind === 'reply') {
      setReplyDrafts((current) => ({ ...current, [key]: `${current[key] || ''}${emoji}` }))
    } else {
      setCommentDrafts((current) => ({ ...current, [key]: `${current[key] || ''}${emoji}` }))
    }
  }

  const reactionMeta = (key) => reactionOptions.find((item) => item.key === key) || reactionOptions[0]

  const createPoll = async (event) => {
    event.preventDefault()
    const ok = await action(
      () => api('/community/polls', {
        method: 'POST',
        body: JSON.stringify({
          ...pollForm,
          closes_at: pollForm.closes_at ? new Date(pollForm.closes_at).toISOString() : null,
          options: pollForm.options.split('\n').map((option) => option.trim()).filter(Boolean)
        })
      }),
      'Poll published.'
    )
    if (ok) setPollForm(emptyPoll)
  }

  const createGroup = async (event) => {
    event.preventDefault()
    const ok = await action(
      () => api('/community/groups', {
        method: 'POST',
        body: JSON.stringify({ ...groupForm, member_ids: groupForm.member_ids.map(Number) })
      }),
      'Group conversation created.'
    )
    if (ok) setGroupForm(emptyGroup)
  }

  const toggleMember = (id) => {
    setGroupForm((current) => ({
      ...current,
      member_ids: current.member_ids.includes(id)
        ? current.member_ids.filter((memberId) => memberId !== id)
        : [...current.member_ids, id]
    }))
  }

  const openGroup = async (id) => {
    setSelectedGroupId(id)
    setError('')
    try {
      setMessages(await api(`/community/groups/${id}/messages`))
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  const sendMessage = async (event) => {
    event.preventDefault()
    if ((!body.trim() && !chatFile) || !selectedGroup?.can_reply) return
    try {
      if (chatFile) {
        const data = new FormData()
        data.append('body', body.trim())
        data.append('file', chatFile)
        await api(`/community/groups/${selectedGroupId}/messages/upload`, { method: 'POST', body: data })
      } else {
        await api(`/community/groups/${selectedGroupId}/messages`, {
          method: 'POST',
          body: JSON.stringify({ body: body.trim() })
        })
      }
      setBody('')
      setChatFile(null)
      await openGroup(selectedGroupId)
    } catch (err) {
      setError(err.message)
    }
  }

  const loadEventResponses = async (eventId) => {
    setError('')
    try {
      const rows = await api(`/community/events/${eventId}/participants`)
      setEventResponses((current) => ({ ...current, [eventId]: rows }))
    } catch (err) {
      setError(err.message)
    }
  }

  const loadPollResponses = async (pollId) => {
    setError('')
    try {
      const rows = await api(`/community/polls/${pollId}/votes`)
      setPollResponses((current) => ({ ...current, [pollId]: rows }))
    } catch (err) {
      setError(err.message)
    }
  }

  const volunteer = (eventId) => {
    const draft = eventReply[eventId] || {}
    return action(
      () => api(`/community/events/${eventId}/participate`, {
        method: 'POST',
        body: JSON.stringify({
          participation_type: draft.participation_type || 'volunteer',
          contribution: draft.contribution || '',
          quantity_type: draft.quantity_type || ''
        })
      }),
      'Your response was saved.'
    )
  }

  const communityTabs = [
    ...(isAdmin ? [{ key: 'feed', label: 'Feed' }] : []),
    { key: 'events', label: 'Events & polls' },
    { key: 'groups', label: 'Groups' },
    ...(isAdmin ? [{ key: 'manage', label: 'Manage' }] : [])
  ]

  return (
    <div className="page-content">
      <PageHeader
        eyebrow="Community"
        title="Events, volunteering, polls, and conversations"
        description="Publish opportunities, collect parent responses, and control who can view or reply in group discussions."
      />
      {error && <Notice type="error">{error}</Notice>}
      {message && <Notice type="success">{message}</Notice>}

      <div className="community-tabs">
        {communityTabs.map((tab) => (
          <button key={tab.key} className={communityTab === tab.key ? 'active' : ''} type="button" onClick={() => setCommunityTab(tab.key)}>
            {tab.label}
          </button>
        ))}
      </div>

      {communityTab === 'manage' && isAdmin && (
        <div className="community-admin-grid">
          <Card title="Publish volunteer event">
            <form className="compact-form" onSubmit={createEvent}>
              <label>Title<input value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} required /></label>
              <div className="form-grid">
                <label>Start<input type="datetime-local" value={eventForm.start_at} onChange={(e) => setEventForm({ ...eventForm, start_at: e.target.value })} required /></label>
                <label>Volunteer slots<input type="number" min="0" value={eventForm.volunteer_slots} onChange={(e) => setEventForm({ ...eventForm, volunteer_slots: e.target.value })} /></label>
              </div>
              <label>Location<input value={eventForm.location} onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })} /></label>
              <label>Description<textarea value={eventForm.description} onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })} /></label>
              <button className="button">Publish event</button>
            </form>
          </Card>

          <Card title="Publish poll">
            <form className="compact-form" onSubmit={createPoll}>
              <label>Question<input value={pollForm.question} onChange={(e) => setPollForm({ ...pollForm, question: e.target.value })} required /></label>
              <label>Options, one per line<textarea value={pollForm.options} onChange={(e) => setPollForm({ ...pollForm, options: e.target.value })} /></label>
              <button className="button">Publish poll</button>
            </form>
          </Card>

          <Card title="Create group conversation" description="Admin selects members, and decides whether members can reply.">
            <form className="compact-form" onSubmit={createGroup}>
              <label>Group name<input value={groupForm.name} onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })} required /></label>
              <div className="form-grid">
                <label>Type<select value={groupForm.group_type} onChange={(e) => setGroupForm({ ...groupForm, group_type: e.target.value })}><option value="community">Community</option><option value="class">Class</option><option value="volunteer">Volunteer</option><option value="announcement">Announcement</option></select></label>
                <label>Who can reply<select value={groupForm.reply_permission} onChange={(e) => setGroupForm({ ...groupForm, reply_permission: e.target.value })}><option value="members">Selected members and admin</option><option value="admin">Admin only</option></select></label>
              </div>
              <div className="member-picker">
                {memberOptions.filter((member) => member.role !== 'admin').map((member) => (
                  <label className="member-check" key={member.id}>
                    <input type="checkbox" checked={groupForm.member_ids.includes(member.id)} onChange={() => toggleMember(member.id)} />
                    <span><strong>{displayName(member)}</strong><small>{member.role} - {member.email}</small></span>
                  </label>
                ))}
              </div>
              <button className="button">Create group</button>
            </form>
          </Card>
        </div>
      )}

      {communityTab === 'feed' && isAdmin && <section className="social-feed-shell">
        <div className="section-title">
          <div><span className="eyebrow">School Feed</span><h2>Community updates</h2></div>
        </div>
        {isAdmin && (
          <section className="feed-composer">
            <form onSubmit={createPost}>
              <div className="composer-row">
                <span className="avatar-badge">{initials(session.user)}</span>
                <textarea value={postForm.body} onChange={(e) => setPostForm({ ...postForm, body: e.target.value })} placeholder="Share an update with the school community..." />
              </div>
              {!!postForm.files.length && <div className="selected-files">{postForm.files.map((file) => <span key={file.name}>{file.name}</span>)}</div>}
              <div className="composer-actions">
                <label className="composer-upload">
                  <input type="file" multiple accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png,.gif,.mp4,.mov,.webm,.txt" onChange={(e) => setPostForm({ ...postForm, files: Array.from(e.target.files || []) })} />
                  Photo/video/file
                </label>
                <button className="button small">Post</button>
              </div>
            </form>
          </section>
        )}
        <div className="feed-list">
          {posts.map((post) => (
            <article className="feed-post" key={post.id}>
              <div className="feed-post-head">
                <span className="avatar-badge">{initials(post.author)}</span>
                <div><strong>{displayName(post.author)}</strong><span>School administrator · {formatDateTime(post.created_at)}</span></div>
                <button className="post-menu" type="button" aria-label="Post options">...</button>
              </div>
              {post.body && <p className="feed-copy">{post.body}</p>}
              {!!post.attachments?.length && (
                <div className={`feed-media-grid count-${Math.min(post.attachments.length, 4)}`}>
                  {post.attachments.map((attachment) => (
                    <div className="feed-media" key={attachment.id}>
                      {attachment.is_image && (
                        <button className="feed-media-button" type="button" onClick={() => setSelectedMedia(attachment)}>
                          <ProtectedImage path={attachment.view_url} alt={attachment.original_file_name} className="feed-image" />
                        </button>
                      )}
                      {attachment.is_video && (
                        <button className="feed-media-button" type="button" onClick={() => setSelectedMedia(attachment)}>
                          <ProtectedVideo path={attachment.view_url} className="feed-video" />
                        </button>
                      )}
                      {!attachment.is_image && !attachment.is_video && (
                        <button className="feed-file" type="button" onClick={() => openProtectedFile(attachment.view_url, attachment.original_file_name)}>
                          <strong>{attachment.original_file_name}</strong>
                          <span>{attachment.mime_type}</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <div className="reaction-summary">
                <span className="reaction-stack">
                  {Object.entries(post.reaction_counts || {}).filter(([, count]) => count > 0).slice(0, 3).map(([reaction]) => <i key={reaction}>{reactionMeta(reaction).emoji}</i>)}
                  {!post.like_count && <i>👍</i>}
                </span>
                <strong>{post.like_count}</strong>
                <span>{post.comment_count} comments</span>
              </div>
              <div className="feed-actions">
                <div className="reaction-control">
                  {reactingPost === post.id && (
                    <div className="reaction-picker">
                      {reactionOptions.map((reaction) => (
                        <button key={reaction.key} type="button" title={reaction.label} onClick={() => toggleLike(post.id, reaction.key)}>
                          <span>{reaction.emoji}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  <button className={post.my_like ? `feed-action active reaction-${post.my_reaction}` : 'feed-action'} type="button" onClick={() => toggleLike(post.id, post.my_reaction || 'like')} onMouseEnter={() => setReactingPost(post.id)}>
                    <span className={reactionPulse[post.id] ? 'reaction-pop' : ''}>{post.my_like ? reactionMeta(post.my_reaction).emoji : '👍'}</span>
                    {post.my_like ? reactionMeta(post.my_reaction).label : 'Like'}
                  </button>
                </div>
                <button className="feed-action" type="button" onClick={() => document.getElementById(`comment-${post.id}`)?.focus()}>Comment</button>
              </div>
              <div className="feed-comments">
                {post.comments?.map((comment) => (
                  <div className="comment-thread" key={comment.id}>
                    <div className="feed-comment">
                      <span className="comment-avatar">{initials(comment.user)}</span>
                      <div className="comment-bubble"><strong>{displayName(comment.user)}</strong><span>{comment.body}</span></div>
                    </div>
                    <div className="comment-tools">
                      <button type="button" onClick={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)}>Reply</button>
                    </div>
                    {!!comment.replies?.length && (
                      <div className="reply-list">
                        {comment.replies.map((reply) => (
                          <div className="feed-comment reply-comment" key={reply.id}>
                            <span className="comment-avatar">{initials(reply.user)}</span>
                            <div className="comment-bubble"><strong>{displayName(reply.user)}</strong><span>{reply.body}</span></div>
                          </div>
                        ))}
                      </div>
                    )}
                    {replyingTo === comment.id && (
                      <form className="reply-form" onSubmit={(event) => addComment(event, post.id, comment.id)}>
                        <span className="comment-avatar">{initials(session.user)}</span>
                        <div className="comment-input-wrap">
                          <input value={replyDrafts[comment.id] || ''} onChange={(e) => setReplyDrafts({ ...replyDrafts, [comment.id]: e.target.value })} placeholder={`Reply to ${displayName(comment.user)}...`} />
                          <div className="emoji-row">{quickEmojis.map((emoji) => <button key={emoji} type="button" onClick={() => addEmoji('reply', comment.id, emoji)}>{emoji}</button>)}</div>
                        </div>
                        <button className="button small">Reply</button>
                      </form>
                    )}
                  </div>
                ))}
                <form className="comment-form" onSubmit={(event) => addComment(event, post.id)}>
                  <span className="comment-avatar">{initials(session.user)}</span>
                  <div className="comment-input-wrap">
                    <input id={`comment-${post.id}`} value={commentDrafts[post.id] || ''} onChange={(e) => setCommentDrafts({ ...commentDrafts, [post.id]: e.target.value })} placeholder="Write a comment..." />
                    <div className="emoji-row">{quickEmojis.map((emoji) => <button key={emoji} type="button" onClick={() => addEmoji('comment', post.id, emoji)}>{emoji}</button>)}</div>
                  </div>
                  <button className="button small">Comment</button>
                </form>
              </div>
            </article>
          ))}
          {!posts.length && <p className="empty-copy">No community posts yet.</p>}
        </div>
      </section>}

      {selectedMedia && (
        <div className="media-viewer" role="dialog" aria-modal="true">
          <button className="media-viewer-backdrop" type="button" aria-label="Close media viewer" onClick={() => setSelectedMedia(null)} />
          <div className="media-viewer-panel">
            <div className="media-viewer-head">
              <strong>{selectedMedia.original_file_name}</strong>
              <button type="button" onClick={() => setSelectedMedia(null)}>Close</button>
            </div>
            <div className="media-viewer-body">
              {selectedMedia.is_image && <ProtectedImage path={selectedMedia.view_url} alt={selectedMedia.original_file_name} className="media-viewer-image" />}
              {selectedMedia.is_video && <ProtectedVideo path={selectedMedia.view_url} className="media-viewer-video" />}
            </div>
          </div>
        </div>
      )}

      {communityTab === 'events' && <div className="community-board">
        <Card title="Volunteer opportunities">
          {!!events.length && <button className="ghost-button compact community-view-all" type="button" onClick={() => setShowEventsModal(true)}>View all events</button>}
          <div className="event-list rich">
            {events.map((item) => (
              <article key={item.id}>
                <span className="event-date">{formatDate(item.start_at)}</span>
                <div>
                  <div className="item-title-row"><h3>{item.title}</h3><span className="status-pill">{item.event_type}</span></div>
                  <p>{item.description}</p>
                  <small>{item.location || 'Location not set'} - {formatDateTime(item.start_at)}</small>
                  <button className="tiny-button muted response-button" type="button" onClick={() => setSelectedEvent(item)}>View details</button>
                  {isAdmin ? (
                    <>
                      <button className="tiny-button" type="button" onClick={() => loadEventResponses(item.id)}>View responses</button>
                      {eventResponses[item.id] && (
                        <div className="response-panel">
                          {eventResponses[item.id].length ? eventResponses[item.id].map((row) => (
                            <div key={row.id}><strong>{displayName(row.user)}</strong><span>{row.participation_type}{row.contribution ? ` - ${row.contribution}` : ''}</span></div>
                          )) : <p>No parent responses yet.</p>}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="volunteer-response">
                      <select value={eventReply[item.id]?.participation_type || 'volunteer'} onChange={(e) => setEventReply({ ...eventReply, [item.id]: { ...eventReply[item.id], participation_type: e.target.value } })}>
                        <option value="volunteer">Volunteer</option>
                        <option value="attendee">Attend</option>
                        <option value="contributor">Contribute item</option>
                      </select>
                      <input placeholder="Optional note" value={eventReply[item.id]?.contribution || ''} onChange={(e) => setEventReply({ ...eventReply, [item.id]: { ...eventReply[item.id], contribution: e.target.value } })} />
                      <button className="tiny-button" type="button" onClick={() => volunteer(item.id)}>Send response</button>
                    </div>
                  )}
                </div>
              </article>
            ))}
            {!events.length && <p className="empty-copy">No events published yet.</p>}
          </div>
        </Card>

        <Card title="Open polls">
          <div className="poll-list rich">
            {polls.map((poll) => (
              <article key={poll.id}>
                <div className="item-title-row"><h3>{poll.question}</h3><span className="status-pill">{poll.status}</span></div>
                {poll.options.map((option) => (
                  <button key={option.id} className={`poll-option ${poll.my_vote === option.id ? 'selected' : ''}`} type="button" onClick={() => action(() => api(`/community/polls/${poll.id}/vote`, { method: 'POST', body: JSON.stringify({ option_id: option.id }) }), 'Vote recorded.')}>
                    <span>{option.option_text}</span><strong>{option.votes}</strong>
                  </button>
                ))}
                {isAdmin && (
                  <>
                    <button className="tiny-button muted response-button" type="button" onClick={() => loadPollResponses(poll.id)}>View voters</button>
                    {pollResponses[poll.id] && (
                      <div className="response-panel">
                        {pollResponses[poll.id].length ? pollResponses[poll.id].map((row) => (
                          <div key={row.id}><strong>{displayName(row.user)}</strong><span>{row.option.option_text}</span></div>
                        )) : <p>No votes yet.</p>}
                      </div>
                    )}
                  </>
                )}
              </article>
            ))}
            {!polls.length && <p className="empty-copy">No polls published yet.</p>}
          </div>
        </Card>
      </div>}

      {(selectedEvent || showEventsModal) && <div className="community-modal">
        <button className="community-modal-backdrop" type="button" onClick={() => { setSelectedEvent(null); setShowEventsModal(false) }} aria-label="Close community events" />
        <div className="community-modal-panel">
          <div className="community-modal-head"><div><span className="eyebrow">Community</span><h3>{selectedEvent ? selectedEvent.title : 'Upcoming community events'}</h3></div><button type="button" onClick={() => { setSelectedEvent(null); setShowEventsModal(false) }}>Close</button></div>
          {selectedEvent ? <div className="community-event-detail">
            <span className="status-pill">{formatDateTime(selectedEvent.start_at)}</span>
            <p>{selectedEvent.description || 'No description has been added yet.'}</p>
            <dl className="detail-list">
              <div><dt>Location</dt><dd>{selectedEvent.location || 'Location to be announced'}</dd></div>
              <div><dt>Type</dt><dd>{selectedEvent.event_type || 'community'}</dd></div>
              <div><dt>Volunteer slots</dt><dd>{selectedEvent.volunteer_slots || 0}</dd></div>
              {selectedEvent.contribution_notes && <div><dt>Notes</dt><dd>{selectedEvent.contribution_notes}</dd></div>}
            </dl>
          </div> : <div className="community-modal-events">
            {events.map((event) => <button className="event-modal-row" type="button" key={event.id} onClick={() => { setSelectedEvent(event); setShowEventsModal(false) }}><div><strong>{event.title}</strong><small>{event.location || 'Location to be announced'}</small></div><span>{formatDateTime(event.start_at)}</span></button>)}
          </div>}
        </div>
      </div>}

      {communityTab === 'groups' && <Card title="Group conversations" description="Only selected members and school administrators can view each group.">
        <div className="chat-layout community-chat">
          <div className="group-list">
            {groups.map((group) => (
              <button key={group.id} className={String(selectedGroupId) === String(group.id) ? 'active' : ''} type="button" onClick={() => openGroup(group.id)}>
                <strong>{group.name}</strong>
                <small>{group.member_count || 0} members - {group.reply_permission === 'admin' ? 'admin replies' : 'member replies'}</small>
                {!!group.unread_count && <span className="unread-badge">{group.unread_count}</span>}
              </button>
            ))}
          </div>
          <div className="message-panel">
            {selectedGroup ? (
              <>
                <div className="chat-header">
                  <div><strong>{selectedGroup.name}</strong><span>{selectedGroup.members?.map(displayName).join(', ')}</span></div>
                  <span className="status-pill">{selectedGroup.can_reply ? 'Reply allowed' : 'Read only'}</span>
                </div>
                <div className="messages">
                  {messages.map((item) => (
                    <div className={item.sender_id === session.user.id ? 'message mine' : 'message'} key={item.id}>
                      <strong>{displayName(item.sender)}</strong>
                      {item.body && <span>{item.body}</span>}
                      {item.attachment_view_url && (
                        <div className="chat-attachment">
                          {item.is_image && <ProtectedImage path={item.attachment_view_url} alt={item.original_file_name || 'Chat image'} className="chat-image" />}
                          <button className="attachment-link" type="button" onClick={() => openProtectedFile(item.attachment_view_url, item.original_file_name || 'chat-attachment')}>
                            {item.original_file_name || 'Open attachment'}
                          </button>
                        </div>
                      )}
                      <small>{formatDateTime(item.created_at)}</small>
                    </div>
                  ))}
                  {!messages.length && <p className="empty-copy">No messages in this group yet.</p>}
                </div>
                {selectedGroup.can_reply ? (
                  <form className="message-form" onSubmit={sendMessage}>
                    <input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a message..." />
                    <label className="chat-file-button">
                      <input type="file" accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png,.gif,.txt" onChange={(e) => setChatFile(e.target.files?.[0] || null)} />
                      {chatFile ? chatFile.name : 'Attach'}
                    </label>
                    <button className="button small">Send</button>
                  </form>
                ) : (
                  <Notice>Only administrators can reply in this group.</Notice>
                )}
              </>
            ) : <p className="empty-copy">Select a group conversation.</p>}
          </div>
        </div>
      </Card>}
    </div>
  )
}
