import { useEffect, useMemo, useState } from 'react'
import { api, openProtectedFile } from '../api'
import { useAuth } from '../components/AuthContext'
import { Card, ProtectedImage } from '../components/UI'

function displayName(user) {
  return user?.name || `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || user?.email || 'School'
}

function initials(user) {
  return displayName(user).split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()
}

function relativeTime(value) {
  if (!value) return ''
  const seconds = Math.max(1, Math.floor((Date.now() - new Date(value).getTime()) / 1000))
  if (seconds < 60) return 'Just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(value).toLocaleDateString()
}

function totalReactions(post) {
  return Object.values(post.reaction_counts || {}).reduce((sum, count) => sum + count, 0) || post.likeCount || post.like_count || 0
}

function normalizedImages(post) {
  if (post.images?.length) return post.images.map((image, index) => ({
    id: image.id || `${post.id}-image-${index}`,
    src: image.src || image.url || image.view_url || image,
    alt: image.alt || image.original_file_name || `Post image ${index + 1}`
  }))
  return (post.attachments || []).filter((attachment) => attachment.is_image).map((attachment) => ({
    id: attachment.id,
    src: attachment.view_url,
    alt: attachment.original_file_name || 'Post image'
  }))
}

function normalizedFiles(post) {
  return (post.attachments || []).filter((attachment) => !attachment.is_image)
}

function SchoolUpdatesFeed({ posts, currentUser, onPostsChange, onRefresh }) {
  const [composerText, setComposerText] = useState('')
  const [composerFiles, setComposerFiles] = useState([])
  const [expandedPosts, setExpandedPosts] = useState({})
  const [openComments, setOpenComments] = useState({})
  const [commentDrafts, setCommentDrafts] = useState({})
  const [menuPostId, setMenuPostId] = useState(null)
  const [lightbox, setLightbox] = useState(null)
  const [busy, setBusy] = useState(false)
  const sortedPosts = useMemo(() => [...posts].sort((a, b) => new Date(b.timestamp || b.created_at || 0) - new Date(a.timestamp || a.created_at || 0)), [posts])
  const canPublish = currentUser?.role === 'admin'

  const updatePost = (updatedPost) => {
    onPostsChange(posts.map((post) => post.id === updatedPost.id ? updatedPost : post))
  }

  const publishPost = async (event) => {
    event.preventDefault()
    if (!composerText.trim() && !composerFiles.length) return
    const form = new FormData()
    form.append('body', composerText)
    composerFiles.forEach((file) => form.append('files', file))
    setBusy(true)
    try {
      await api('/community/posts', { method: 'POST', body: form })
      setComposerText('')
      setComposerFiles([])
      await onRefresh()
    } finally {
      setBusy(false)
    }
  }

  const toggleLike = async (post) => {
    const form = new FormData()
    form.append('reaction', post.my_reaction || 'like')
    const result = await api(`/community/posts/${post.id}/like`, { method: 'POST', body: form })
    if (result.post) updatePost(result.post)
  }

  const submitComment = async (postId) => {
    const body = commentDrafts[postId]?.trim()
    if (!body) return
    const form = new FormData()
    form.append('body', body)
    await api(`/community/posts/${postId}/comments`, { method: 'POST', body: form })
    setCommentDrafts((values) => ({ ...values, [postId]: '' }))
    setOpenComments((values) => ({ ...values, [postId]: true }))
    await onRefresh()
  }

  const editPost = async (post) => {
    const nextBody = window.prompt('Edit post', post.text || post.body || '')
    if (nextBody === null) return
    const updatedPost = await api(`/community/posts/${post.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ body: nextBody })
    })
    updatePost(updatedPost)
    setMenuPostId(null)
  }

  const deletePost = async (post) => {
    if (!window.confirm('Delete this post?')) return
    await api(`/community/posts/${post.id}`, { method: 'DELETE' })
    onPostsChange(posts.filter((row) => row.id !== post.id))
    setMenuPostId(null)
  }

  const deleteComment = async (postId, commentId) => {
    if (!window.confirm('Delete this comment?')) return
    await api(`/community/posts/${postId}/comments/${commentId}`, { method: 'DELETE' })
    await onRefresh()
  }

  const openImage = (post, index) => {
    setLightbox({ images: normalizedImages(post), index })
  }

  const moveLightbox = (direction) => {
    setLightbox((value) => {
      if (!value) return value
      const nextIndex = (value.index + direction + value.images.length) % value.images.length
      return { ...value, index: nextIndex }
    })
  }

  return (
    <section className="span-two school-feed-section">
      <div className="school-feed">
        {canPublish && (
          <form className="school-feed-composer" onSubmit={publishPost}>
            <span className="avatar-badge">{initials(currentUser)}</span>
            <div className="composer-main">
              <textarea value={composerText} onChange={(event) => setComposerText(event.target.value)} placeholder="What's on your mind?" />
              {!!composerFiles.length && <div className="composer-file-list">{composerFiles.map((file) => <span key={file.name}>{file.name}</span>)}</div>}
              <div className="composer-toolbar">
                <label className="composer-upload">Add images<input type="file" accept="image/*" multiple onChange={(event) => setComposerFiles(Array.from(event.target.files || []))} /></label>
                <button className="button small" disabled={busy || (!composerText.trim() && !composerFiles.length)}>Post</button>
              </div>
            </div>
          </form>
        )}

        <div className="school-post-list">
          {sortedPosts.length ? sortedPosts.map((post) => {
            const author = post.author || {}
            const images = normalizedImages(post)
            const files = normalizedFiles(post)
            const comments = post.comments || []
            const isLong = (post.text || post.body || '').length > 220
            const expanded = expandedPosts[post.id]
            const text = post.text || post.body || ''
            const canManage = currentUser?.role === 'admin' || currentUser?.id === post.created_by || currentUser?.id === author.id
            const hiddenImageCount = Math.max(0, images.length - 4)
            return (
              <article className="school-post-card" key={post.id}>
                <div className="school-post-author">
                  {post.avatarUrl || author.profile_photo_view_url ? <ProtectedImage path={post.avatarUrl || author.profile_photo_view_url} alt={displayName(author)} className="avatar-image" /> : <span className="avatar-badge">{initials(author)}</span>}
                  <div>
                    <strong>{displayName(author)}</strong>
                    <span>{post.role || author.role || 'Admin'} · {relativeTime(post.timestamp || post.created_at)}</span>
                  </div>
                  {canManage && <div className="post-menu-wrap">
                    <button className="post-menu" type="button" onClick={() => setMenuPostId(menuPostId === post.id ? null : post.id)} aria-label="Post options">...</button>
                    {menuPostId === post.id && <div className="post-menu-popover"><button type="button" onClick={() => editPost(post)}>Edit</button><button type="button" onClick={() => deletePost(post)}>Delete</button><button type="button">Pin post</button></div>}
                  </div>}
                </div>

                {text && <p className="school-post-copy">{isLong && !expanded ? `${text.slice(0, 220)}...` : text}{isLong && <button type="button" onClick={() => setExpandedPosts((values) => ({ ...values, [post.id]: !expanded }))}>{expanded ? 'See less' : 'See more'}</button>}</p>}

                {!!images.length && <div className={`school-media-grid image-count-${Math.min(images.length, 4)}`}>
                  {images.slice(0, 4).map((image, index) => (
                    <button className="school-media-thumb" type="button" key={image.id} onClick={() => openImage(post, index)}>
                      <ProtectedImage path={image.src} alt={image.alt} className="school-media-image" />
                      {index === 3 && hiddenImageCount > 0 && <span>+{hiddenImageCount} more</span>}
                    </button>
                  ))}
                </div>}

                {!!files.length && <div className="school-file-list">{files.map((file) => <button key={file.id} type="button" onClick={() => openProtectedFile(file.view_url, file.original_file_name)}>{file.original_file_name}</button>)}</div>}

                <div className="school-engagement-summary"><span>{totalReactions(post)} likes</span><span>{post.commentCount ?? post.comment_count ?? comments.length} comments</span></div>
                <div className="school-engagement-actions">
                  <button className={post.my_like ? 'active' : ''} type="button" onClick={() => toggleLike(post)}>Like {totalReactions(post)}</button>
                  <button type="button" onClick={() => setOpenComments((values) => ({ ...values, [post.id]: !values[post.id] }))}>Comment {post.commentCount ?? post.comment_count ?? comments.length}</button>
                  <button type="button">Share</button>
                </div>

                {openComments[post.id] && <div className="school-comments">
                  {comments.length ? comments.map((comment) => <CommentItem key={comment.id} comment={comment} postId={post.id} currentUser={currentUser} onDelete={deleteComment} />) : <p>No comments yet.</p>}
                  <div className="school-comment-form">
                    <span className="comment-avatar">{initials(currentUser)}</span>
                    <input value={commentDrafts[post.id] || ''} onChange={(event) => setCommentDrafts((values) => ({ ...values, [post.id]: event.target.value }))} placeholder="Write a comment..." />
                    <button className="tiny-button" type="button" onClick={() => submitComment(post.id)}>Post</button>
                  </div>
                </div>}
              </article>
            )
          }) : <Card><p>No community posts have been published yet.</p></Card>}
        </div>
      </div>

      {lightbox && <div className="media-viewer">
        <button className="media-viewer-backdrop" type="button" onClick={() => setLightbox(null)} aria-label="Close image viewer" />
        <div className="media-viewer-panel">
          <div className="media-viewer-head"><strong>{lightbox.images[lightbox.index]?.alt || 'Post image'}</strong><button type="button" onClick={() => setLightbox(null)}>Close</button></div>
          <div className="media-viewer-body carousel-body">
            {lightbox.images.length > 1 && <button className="carousel-button previous" type="button" onClick={() => moveLightbox(-1)}>Prev</button>}
            <ProtectedImage path={lightbox.images[lightbox.index]?.src} alt={lightbox.images[lightbox.index]?.alt} className="media-viewer-image" />
            {lightbox.images.length > 1 && <button className="carousel-button next" type="button" onClick={() => moveLightbox(1)}>Next</button>}
          </div>
        </div>
      </div>}
    </section>
  )
}

function CommentItem({ comment, postId, currentUser, onDelete }) {
  const user = comment.user || comment.author || {}
  const canDelete = currentUser?.role === 'admin' || currentUser?.id === comment.user_id || currentUser?.id === user.id
  return (
    <div className="school-comment">
      <span className="comment-avatar">{initials(user)}</span>
      <div>
        <div className="school-comment-bubble"><strong>{displayName(user)}</strong><span>{comment.text || comment.body}</span></div>
        <div className="school-comment-tools"><span>{relativeTime(comment.timestamp || comment.created_at)}</span><button type="button">Reply</button>{canDelete && <button type="button" onClick={() => onDelete(postId, comment.id)}>Delete</button>}</div>
        {!!comment.replies?.length && <div className="school-replies">{comment.replies.map((reply) => <CommentItem key={reply.id} comment={reply} postId={postId} currentUser={currentUser} onDelete={onDelete} />)}</div>}
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { session } = useAuth()
  const [posts, setPosts] = useState([])

  const loadPosts = async () => {
    const rows = await api('/community/posts')
    setPosts(rows)
  }

  useEffect(() => {
    loadPosts().catch(() => [])
  }, [session.user.role])

  return <div className="page-content homepage-feed-only">
    <SchoolUpdatesFeed posts={posts} currentUser={session.user} onPostsChange={setPosts} onRefresh={loadPosts} />
  </div>
}
