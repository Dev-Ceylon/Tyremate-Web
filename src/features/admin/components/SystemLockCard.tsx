"use client"
import { useEffect, useId, useState } from "react"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import type { DevTempLockStatus } from "../../dev-temp-lock/models/devTempLock"

function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

function formatDate(iso: string | null | undefined) {
  if (!iso) return "Not set"
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? "Invalid date" : date.toLocaleString()
}

/**
 * Super Admin panel card to configure the temporary development/trial lock.
 * Allows enabling/disabling the lock and modifying the access duration in days.
 */
export function SystemLockCard() {
  const ids = useId()
  const { showToast } = useToast()

  const [status, setStatus] = useState<DevTempLockStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [enabled, setEnabled] = useState(false)
  const [durationDays, setDurationDays] = useState(14)
  const [restartPeriod, setRestartPeriod] = useState(false)

  const loadStatus = async () => {
    try {
      const s = await window.api.devTempLock.getStatus()
      setStatus(s)
      setEnabled(Boolean(s.enabled))
      setDurationDays(s.durationDays && s.durationDays > 0 ? s.durationDays : 14)
      setRestartPeriod(false)
    } catch (error) {
      showToast({
        variant: "error",
        title: "Could not load lock status",
        message: errorText(error),
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadStatus()
  }, [])

  const handleSave = async () => {
    if (durationDays < 1) {
      showToast({
        variant: "error",
        title: "Invalid duration",
        message: "Lock duration must be at least 1 day.",
      })
      return
    }

    setSaving(true)
    try {
      const next = await window.api.devTempLock.configure({
        enabled,
        durationDays,
        restartPeriod,
      })
      setStatus(next)
      setRestartPeriod(false)
      showToast({
        variant: "success",
        title: "Lock settings updated",
        message: next.enabled
          ? `Temporary lock enabled (${next.durationDays} days access period).`
          : "Temporary lock is now disabled.",
      })
    } catch (error) {
      showToast({
        variant: "error",
        title: "Failed to update lock settings",
        message: errorText(error),
      })
    } finally {
      setSaving(false)
    }
  }

  const handleUnlockAndExtend = async () => {
    setSaving(true)
    try {
      const next = await window.api.devTempLock.configure({
        enabled: true,
        durationDays: durationDays > 0 ? durationDays : 14,
        restartPeriod: true,
      })
      setStatus(next)
      setEnabled(true)
      setRestartPeriod(false)
      showToast({
        variant: "success",
        title: "System unlocked",
        message: `Lock cleared and renewed for ${next.durationDays} days from now.`,
      })
    } catch (error) {
      showToast({
        variant: "error",
        title: "Unlock failed",
        message: errorText(error),
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="panel tm-card" aria-labelledby={`${ids}-title`}>
      <div>
        <p className="eyebrow">Security & Licensing</p>
        <h2 id={`${ids}-title`}>Temporary System Lock</h2>
        <p className="tm-card-sub">
          Configure demo and development access periods for this installation. When enabled, non-superadmin users
          are locked out once the configured period expires. Your database and business records are never deleted.
        </p>
      </div>

      <dl className="tm-kv">
        <dt>Lock Status</dt>
        <dd>
          {loading ? (
            "Loading…"
          ) : !status?.enabled ? (
            <span className="tm-status">Disabled (Unrestricted)</span>
          ) : status.locked ? (
            <span className="tm-status tm-status-danger">Locked (Access Expired)</span>
          ) : (
            <span className="tm-status tm-status-ok">Active (Protected)</span>
          )}
        </dd>
        <dt>Configured Duration</dt>
        <dd>{loading ? "—" : `${status?.durationDays ?? durationDays} days`}</dd>
        <dt>Expiration</dt>
        <dd>{loading ? "—" : formatDate(status?.expiresAtUtc)}</dd>
        <dt>First Started</dt>
        <dd>{loading ? "—" : formatDate(status?.firstStartedAtUtc)}</dd>
        {status?.lockedAtUtc ? (
          <>
            <dt>Locked At</dt>
            <dd>{formatDate(status.lockedAtUtc)}</dd>
          </>
        ) : null}
      </dl>

      <div className="tm-grid">
        <div className="tm-form-row">
          <label className="field-label" htmlFor={`${ids}-enabled`}>
            Lock enforcement
          </label>
          <select
            id={`${ids}-enabled`}
            className="text-input"
            value={enabled ? "enabled" : "disabled"}
            onChange={(e) => setEnabled(e.target.value === "enabled")}
          >
            <option value="disabled">Disabled (No time limit)</option>
            <option value="enabled">Enabled (Enforce temporary lock)</option>
          </select>
        </div>

        <div className="tm-form-row">
          <label className="field-label" htmlFor={`${ids}-duration`}>
            Access duration (days)
          </label>
          <input
            id={`${ids}-duration`}
            type="number"
            min={1}
            max={365}
            className="text-input"
            value={durationDays}
            onChange={(e) => setDurationDays(Math.max(1, parseInt(e.target.value, 10) || 1))}
          />
        </div>
      </div>

      {enabled ? (
        <div className="tm-form-row">
          <label className="checkbox-label" htmlFor={`${ids}-restart`}>
            <input
              id={`${ids}-restart`}
              type="checkbox"
              checked={restartPeriod}
              onChange={(e) => setRestartPeriod(e.target.checked)}
            />
            <span>Restart period countdown from now (grants a fresh {durationDays}-day period)</span>
          </label>
        </div>
      ) : null}

      <div className="header-actions">
        <button
          type="button"
          className="primary-action"
          onClick={() => void handleSave()}
          disabled={saving || loading}
        >
          {saving ? "Saving…" : "Save lock settings"}
        </button>

        {status?.locked ? (
          <button
            type="button"
            className="secondary-action"
            onClick={() => void handleUnlockAndExtend()}
            disabled={saving || loading}
          >
            Unlock & grant {durationDays} days
          </button>
        ) : null}
      </div>

      <p className="tm-note">
        Super Admin accounts bypass the system lock at all times, allowing you to log in, renew access periods, and manage settings even when the installation is locked.
      </p>
    </section>
  )
}
