import { useId } from "react"
import { useChangePassword } from "../hooks/useChangePassword"

export function ChangePasswordCard() {
  const ids = useId()
  const {
    current,
    setCurrent,
    next,
    setNext,
    repeat,
    setRepeat,
    saving,
    error,
    handleSubmit,
  } = useChangePassword()

  return (
    <section className="panel panel-strong tm-profile-card" aria-labelledby={`${ids}-title`}>
      <div className="tm-profile-card-header">
        <div>
          <h2 id={`${ids}-title`}>Change password</h2>
          <p className="secondary-text">Update your sign-in password (minimum 6 characters).</p>
        </div>
      </div>

      <form className="tm-form" onSubmit={handleSubmit}>
        <div className="tm-form-row">
          <label className="field-label" htmlFor={`${ids}-current`}>
            Current password
          </label>
          <input
            id={`${ids}-current`}
            className="text-input"
            type="password"
            autoComplete="current-password"
            required
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </div>
        <div className="tm-form-row">
          <label className="field-label" htmlFor={`${ids}-new`}>
            New password
          </label>
          <input
            id={`${ids}-new`}
            className="text-input"
            type="password"
            autoComplete="new-password"
            minLength={6}
            required
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
        </div>
        <div className="tm-form-row">
          <label className="field-label" htmlFor={`${ids}-repeat`}>
            Repeat new password
          </label>
          <input
            id={`${ids}-repeat`}
            className="text-input"
            type="password"
            autoComplete="new-password"
            minLength={6}
            required
            value={repeat}
            onChange={(e) => setRepeat(e.target.value)}
          />
        </div>
        {error ? (
          <p className="tm-message tm-message-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="tm-inline">
          <button type="submit" className="primary-action" disabled={saving}>
            {saving ? "Saving…" : "Change password"}
          </button>
        </div>
      </form>
    </section>
  )
}
