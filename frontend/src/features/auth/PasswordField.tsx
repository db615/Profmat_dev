import { useState } from 'react'
import { Eye, EyeOff, LockKeyhole } from 'lucide-react'

export default function PasswordField({ confirm = false, registering = false }: {
  confirm?: boolean
  registering?: boolean
}) {
  const [visible, setVisible] = useState(false)
  const name = confirm ? 'confirmation' : 'password'
  const label = confirm ? 'Confirm password' : 'Password'

  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <div className="input-wrap">
        <LockKeyhole size={17} aria-hidden="true" />
        <input
          id={name}
          name={name}
          type={visible ? 'text' : 'password'}
          autoComplete={registering ? 'new-password' : 'current-password'}
          placeholder={registering ? 'At least 12 characters' : 'Enter your password'}
          minLength={registering ? 12 : 1}
          maxLength={128}
          required
        />
        <button
          type="button"
          className="icon-button"
          onClick={() => setVisible(!visible)}
          aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
          title={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
          aria-pressed={visible}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  )
}
