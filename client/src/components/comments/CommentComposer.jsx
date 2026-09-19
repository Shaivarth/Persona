import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import api from '../../api/axios'
import BitmojiAvatar from '../common/BitmojiAvatar'
import {
  stripInvisibleChars,
  sanitizeAndTrimText,
  isInvalidText,
  handlePasteSanitization,
  detectClientPrivacyLeaks,
} from '../../utils/textSanitizer'

const MAX_COMMENT_LENGTH = 300

export default function CommentComposer({ postId, parentId = null, onCommentAdded, placeholder = 'Add an anonymous comment...', onCancel }) {
  const { isLoggedIn, persona } = useAuth()
  const navigate = useNavigate()
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [privacyAlert, setPrivacyAlert] = useState({ hasLeak: false, leaks: [] })

  const handleTextChange = (e) => {
    const rawText = e.target.value
    const text = stripInvisibleChars(rawText)
    setContent(text)
    setPrivacyAlert(detectClientPrivacyLeaks(text))
    if (error && !isInvalidText(text)) {
      setError(null)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!isLoggedIn) {
      navigate('/login')
      return
    }
    const cleanedContent = sanitizeAndTrimText(content)
    if (!cleanedContent) {
      return setError('Comment content cannot be empty or contain only spaces/invisible characters.')
    }
    if (cleanedContent.length > MAX_COMMENT_LENGTH) {
      return setError(`Comment cannot exceed ${MAX_COMMENT_LENGTH} characters.`)
    }

    setLoading(true)
    setError(null)

    try {
      const res = await api.post('/comments', { content: cleanedContent, postId, parentId })
      if (res.data?.comment) {
        onCommentAdded(res.data.comment)
        setContent('')
        setPrivacyAlert({ hasLeak: false, leaks: [] })
        if (onCancel) onCancel()
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to submit comment.')
    } finally {
      setLoading(false)
    }
  }

  const isOverLimit = content.length > MAX_COMMENT_LENGTH
  const isNearLimit = content.length >= MAX_COMMENT_LENGTH - 30

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      {error && (
        <div className="p-2 text-xs rounded-[6px] bg-rose-500/10 text-rose-500 font-medium border border-rose-500/20">
          {error}
        </div>
      )}

      <div className="relative">
        <textarea
          rows={parentId ? 2 : 3}
          maxLength={MAX_COMMENT_LENGTH}
          value={content}
          onChange={handleTextChange}
          onPaste={(e) => handlePasteSanitization(e, setContent, setError)}
          placeholder={placeholder}
          className={`w-full p-3 rounded-[8px] border bg-[#0D0D0F] text-[#F2F2F2] text-xs focus:outline-none resize-none transition-all placeholder:text-[#6F7076] ${
            isOverLimit
              ? 'border-rose-500/60 focus:border-rose-500'
              : 'border-[#25252A] focus:border-[#F5B800]'
          }`}
        />

        {/* Floating Persona Badge */}
        {isLoggedIn && persona && (
          <div className="absolute right-3 bottom-3 text-[10px] font-semibold text-[#9A9A9F] flex items-center gap-1.5 bg-[#151518]/90 px-2 py-0.5 rounded-[4px] border border-[#25252A] pointer-events-none">
            <BitmojiAvatar
              seed={persona.name}
              avatarConfig={persona.avatarConfig}
              size={14}
            />
            <span>As {persona.name}</span>
          </div>
        )}
      </div>

      {/* Live Privacy Detector Alert */}
      {privacyAlert.hasLeak && (
        <div className="p-2.5 rounded-[6px] border border-[#78350f] bg-[#422006]/40 text-[#F5B800] text-xs flex items-start gap-2.5 animate-fade-in my-1">
          <svg className="w-4 h-4 text-[#F5B800] shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <div>
            <p className="font-bold">Privacy Warning Detected!</p>
            <p className="mt-0.5 opacity-90 leading-relaxed text-[11px]">
              Your comment appears to contain personal info: <span className="font-semibold">{privacyAlert.leaks.join(', ')}</span>.
              To protect your anonymity, consider removing it. You can still post if intended.
            </p>
          </div>
        </div>
      )}


      <div className="flex items-center justify-between gap-2.5 min-w-0">
        <span
          className={`text-[11px] font-medium tabular-nums transition-colors shrink-0 ${
            isOverLimit
              ? 'text-rose-400 font-bold'
              : isNearLimit
              ? 'text-[#F5B800]'
              : 'text-[#6F7076]'
          }`}
        >
          {content.length}/{MAX_COMMENT_LENGTH}
        </span>

        <div className="flex items-center gap-2 shrink-0">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-1.5 rounded-[6px] text-xs font-semibold text-[#9A9A9F] hover:text-[#F2F2F2] transition-colors cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={loading || isInvalidText(content) || isOverLimit}
            className="px-3.5 py-1.5 rounded-[6px] text-xs font-bold text-[#0D0D0F] bg-[#F5B800] hover:bg-[#e0a800] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Posting...' : parentId ? 'Reply' : 'Post Comment'}
          </button>
        </div>
      </div>
    </form>
  )
}
