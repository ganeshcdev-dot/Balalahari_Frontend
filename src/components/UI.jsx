export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="page-header">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="header-actions">{actions}</div>}
    </div>
  )
}

export function StatCard({ label, value, note }) {
  return <article className="stat-card"><span>{label}</span><strong>{value ?? '—'}</strong>{note && <small>{note}</small>}</article>
}

export function Card({ title, description, children, className = '' }) {
  return (
    <section className={`card ${className}`}>
      {(title || description) && <div className="card-heading"><div><h3>{title}</h3>{description && <p>{description}</p>}</div></div>}
      {children}
    </section>
  )
}

export function Notice({ type = 'info', children }) {
  return <div className={`notice ${type}`}>{children}</div>
}

export function Empty({ children = 'No records available yet.' }) {
  return <div className="empty-state">{children}</div>
}

export function ProtectedImage({ path, alt = '', className = '' }) {
  const [url, setUrl] = useState('')

  useEffect(() => {
    if (!path) {
      setUrl('')
      return undefined
    }
    let objectUrl = ''
    let cancelled = false
    const token = localStorage.getItem('balalahari_token')
    fetch(`${API_URL}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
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

  if (!path || !url) return <span className={`photo-placeholder ${className}`}>No photo</span>
  return <img className={className} src={url} alt={alt} />
}

export function DataTable({ columns, rows, empty = 'No records available.' }) {
  if (!rows?.length) return <Empty>{empty}</Empty>
  return (
    <div className="table-wrap">
      <table>
        <thead><tr>{columns.map((column) => <th key={column.key}>{column.label}</th>)}</tr></thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.id || index}>
              {columns.map((column) => <td key={column.key}>{column.render ? column.render(row) : row[column.key]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
import { useEffect, useState } from 'react'

import { API_URL } from '../api'
