import type { FormEvent } from "react"
import { Icons } from "../../../shared/ui/icons/icon"
import type { BranchRecord } from "../../master-data/branches/models/branch"
import { AVATAR_SWATCHES } from "../hooks/useUserProfile"

type ProfileDetailsFormCardProps = {
  branches: BranchRecord[]
  saving: boolean
  error: string | null
  displayName: string
  setDisplayName: (v: string) => void
  employeeCode: string
  setEmployeeCode: (v: string) => void
  jobTitle: string
  setJobTitle: (v: string) => void
  department: string
  setDepartment: (v: string) => void
  branchId: string
  setBranchId: (v: string) => void
  nicOrIdNo: string
  setNicOrIdNo: (v: string) => void
  email: string
  setEmail: (v: string) => void
  phone: string
  setPhone: (v: string) => void
  secondaryPhone: string
  setSecondaryPhone: (v: string) => void
  address: string
  setAddress: (v: string) => void
  emergencyContactName: string
  setEmergencyContactName: (v: string) => void
  emergencyContactPhone: string
  setEmergencyContactPhone: (v: string) => void
  bio: string
  setBio: (v: string) => void
  avatarColor: string
  setAvatarColor: (v: string) => void
  onSubmit: (e: FormEvent) => void
  onReset: () => void
}

export function ProfileDetailsFormCard(props: ProfileDetailsFormCardProps) {
  return (
    <section className="panel panel-strong tm-profile-card">
      <div className="tm-profile-card-header">
        <div className="tm-profile-card-title-group">
          <span className="tm-profile-card-icon" aria-hidden="true">
            <Icons.User size={18} />
          </span>
          <div>
            <h2>Profile Details</h2>
            <p className="secondary-text">Manage your personal, work, contact, and emergency details.</p>
          </div>
        </div>
      </div>

      <form className="tm-profile-form" onSubmit={props.onSubmit}>
        {props.error ? (
          <p className="tm-message tm-message-error" role="alert">
            {props.error}
          </p>
        ) : null}

        <div className="opex-section-box">
          <div className="tm-profile-section-head">
            <span className="section-label">Identity &amp; Work</span>
          </div>
          <div className="tm-profile-fields-grid">
            <label className="field-label">
              <span>Display Name</span>
              <input
                type="text"
                className="text-input"
                maxLength={100}
                placeholder="Full name shown in TyreMate"
                value={props.displayName}
                onChange={(e) => props.setDisplayName(e.target.value)}
              />
            </label>
            <label className="field-label">
              <span>Employee Code</span>
              <input
                type="text"
                className="text-input"
                maxLength={40}
                placeholder="e.g. EMP-014"
                value={props.employeeCode}
                onChange={(e) => props.setEmployeeCode(e.target.value)}
              />
            </label>
            <label className="field-label">
              <span>NIC / ID Number</span>
              <input
                type="text"
                className="text-input"
                maxLength={40}
                placeholder="National ID / Passport"
                value={props.nicOrIdNo}
                onChange={(e) => props.setNicOrIdNo(e.target.value)}
              />
            </label>
            <label className="field-label">
              <span>Job Title</span>
              <input
                type="text"
                className="text-input"
                maxLength={80}
                placeholder="e.g. Branch Manager"
                value={props.jobTitle}
                onChange={(e) => props.setJobTitle(e.target.value)}
              />
            </label>
            <label className="field-label">
              <span>Department</span>
              <input
                type="text"
                className="text-input"
                maxLength={80}
                placeholder="e.g. Sales & Service"
                value={props.department}
                onChange={(e) => props.setDepartment(e.target.value)}
              />
            </label>
            <label className="field-label">
              <span>Assigned Branch</span>
              <select
                className="text-input"
                value={props.branchId}
                onChange={(e) => props.setBranchId(e.target.value)}
              >
                <option value="">All Branches / Head Office</option>
                {props.branches.map((b) => (
                  <option key={b.Id} value={b.Id}>
                    {b.BranchName}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="opex-section-box">
          <div className="tm-profile-section-head">
            <span className="section-label">Contact Information</span>
          </div>
          <div className="tm-profile-fields-grid">
            <label className="field-label">
              <span>Email Address</span>
              <input
                type="email"
                className="text-input"
                maxLength={120}
                placeholder="name@company.com"
                value={props.email}
                onChange={(e) => props.setEmail(e.target.value)}
              />
            </label>
            <label className="field-label">
              <span>Primary Phone</span>
              <input
                type="tel"
                className="text-input"
                maxLength={40}
                placeholder="077 123 4567"
                value={props.phone}
                onChange={(e) => props.setPhone(e.target.value)}
              />
            </label>
            <label className="field-label">
              <span>Secondary Phone</span>
              <input
                type="tel"
                className="text-input"
                maxLength={40}
                placeholder="Optional alternate phone"
                value={props.secondaryPhone}
                onChange={(e) => props.setSecondaryPhone(e.target.value)}
              />
            </label>
          </div>
          <label className="field-label">
            <span>Address</span>
            <input
              type="text"
              className="text-input"
              maxLength={250}
              placeholder="Street, city"
              value={props.address}
              onChange={(e) => props.setAddress(e.target.value)}
            />
          </label>
        </div>

        <div className="opex-section-box">
          <div className="tm-profile-section-head">
            <span className="section-label">Emergency Contact &amp; Preferences</span>
          </div>
          <div className="tm-profile-fields-grid">
            <label className="field-label">
              <span>Emergency Contact Name</span>
              <input
                type="text"
                className="text-input"
                maxLength={100}
                value={props.emergencyContactName}
                onChange={(e) => props.setEmergencyContactName(e.target.value)}
              />
            </label>
            <label className="field-label">
              <span>Emergency Contact Phone</span>
              <input
                type="tel"
                className="text-input"
                maxLength={40}
                value={props.emergencyContactPhone}
                onChange={(e) => props.setEmergencyContactPhone(e.target.value)}
              />
            </label>
            <div className="field-label">
              <span>Avatar Accent</span>
              <div className="tm-profile-swatches" role="radiogroup" aria-label="Avatar accent color">
                {AVATAR_SWATCHES.map((swatch) => {
                  const selected = props.avatarColor.toLowerCase() === swatch.color
                  return (
                    <button
                      key={swatch.color}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={swatch.label}
                      title={swatch.label}
                      className={`tm-avatar-swatch ${swatch.className}${selected ? " is-selected" : ""}`}
                      onClick={() => props.setAvatarColor(swatch.color)}
                    />
                  )
                })}
              </div>
            </div>
          </div>

          <label className="field-label">
            <span>Bio / Notes</span>
            <textarea
              className="text-input"
              rows={2}
              maxLength={400}
              placeholder="Role responsibilities, shift notes, or bio…"
              value={props.bio}
              onChange={(e) => props.setBio(e.target.value)}
            />
          </label>
        </div>

        <div className="opex-modal-actions">
          <button type="button" className="secondary-action" onClick={props.onReset} disabled={props.saving}>
            Reset
          </button>
          <button type="submit" className="primary-action" disabled={props.saving}>
            <Icons.Check size={15} />
            <span>{props.saving ? "Saving…" : "Save Profile"}</span>
          </button>
        </div>
      </form>
    </section>
  )
}
