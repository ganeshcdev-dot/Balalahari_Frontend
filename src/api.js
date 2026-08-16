const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api'

export async function api(path, options = {}) {
  const token = localStorage.getItem('balalahari_token')
  const isFormData = options.body instanceof FormData
  const headers = {
    ...(options.headers || {})
  }
  if (!isFormData) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`${API_URL}${path}`, { ...options, headers })
  const data = response.status === 204 ? null : await response.json().catch(() => ({}))
  if (!response.ok) {
    const detail = Array.isArray(data?.detail)
      ? data.detail.map((item) => item.msg).join(', ')
      : data?.detail || 'Request failed'
    throw new Error(detail)
  }
  return data
}

export async function openProtectedFile(path, filename = 'study-material', download = false) {
  const token = localStorage.getItem('balalahari_token')
  const response = await fetch(`${API_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data?.detail || 'File request failed')
  }
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  if (download) {
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  } else {
    window.open(url, '_blank', 'noopener,noreferrer')
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }
}

export { API_URL }
