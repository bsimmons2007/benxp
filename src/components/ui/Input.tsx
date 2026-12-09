import { forwardRef, useId } from 'react'
import { today } from '../../lib/utils'
import type { InputHTMLAttributes } from 'react'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, className = '', id, ...props }, ref) => {
    const autoId = useId()
    const inputId = id ?? autoId
    const noteId = `${inputId}-note`

    // Surface a mobile numeric keypad for number inputs unless the caller set one.
    // "decimal" when a fractional step is allowed (miles, hours), else "numeric".
    let inputMode = props.inputMode
    if (inputMode == null && props.type === 'number') {
      const step = props.step
      inputMode = step != null && step !== 1 && step !== '1' ? 'decimal' : 'numeric'
    }

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="section-label"
          >
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={`w-full px-3 py-2.5 rounded-xl text-sm font-medium outline-none transition-all ${className}`}
          style={{
            background: 'var(--input-bg)',
            border: `1px solid ${error ? 'var(--error)' : 'var(--border)'}`,
            color: 'var(--text-primary)',
          }}
          // log dates cannot be in the future (they would farm ring/season XP); callers can still pass max
          max={props.type === 'date' && props.max == null ? today() : props.max}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? noteId : undefined}
          {...props}
          inputMode={inputMode}
          enterKeyHint={props.enterKeyHint ?? (props.type === "number" || props.type === "text" || props.type == null ? "done" : undefined)}
        />
        {error && (
          <span id={noteId} role="alert" className="text-xs font-medium" style={{ color: 'var(--error)' }}>
            {error}
          </span>
        )}
        {hint && !error && (
          <span id={noteId} className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {hint}
          </span>
        )}
      </div>
    )
  }
)
Input.displayName = 'Input'
