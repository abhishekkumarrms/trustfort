import { useState } from 'react'
import { leavePreview, previewExpired, previewToken } from './api'
import Style from './PreviewBar.module.css'

/** Shown while the site is opened from the admin panel with unpublished content. */
export function PreviewBar() {
  const [open, setOpen] = useState(true)
  const expired = previewExpired()
  if (!open || (!previewToken() && !expired)) return null
  return (
    <div className={Style.bar} role="status">
      <span>{expired ? 'This preview has expired. You are viewing the published site.' : 'Preview. Drafts are visible only to you.'}</span>
      <button type="button" onClick={expired ? () => setOpen(false) : leavePreview}>
        {expired ? 'Close' : 'Exit preview'}
      </button>
    </div>
  )
}
