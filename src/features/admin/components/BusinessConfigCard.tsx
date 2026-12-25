"use client"
import { useCallback, useId, type ChangeEvent } from "react"
import { StatusBadge } from "../../../shared/ui/StatusBadge"
import { LoadingState } from "../../../shared/ui/progress"
import { useBusinessConfigCard } from "../hooks/useBusinessConfigCard"
import type { BusinessConfigPayload } from "../services/adminClient"

export function BusinessConfigCard() {
  const ids = useId()
  const {
    form,
    configured,
    updatedAt,
    loading,
    saving,
    error,
    updateField,
    handleSubmit,
  } = useBusinessConfigCard()

  const handleFieldChange = useCallback(
    (field: keyof BusinessConfigPayload) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      updateField(field, e.target.value)
    },
    [updateField],
  )

  const previewPhones = [form.phone.trim(), form.secondaryPhone.trim()].filter(Boolean).join(" / ")
  const previewContactLine = [
    previewPhones ? `Tel: ${previewPhones}` : "",
    form.email.trim() ? `Email: ${form.email.trim()}` : "",
    form.website.trim(),
  ]
    .filter(Boolean)
    .join(" | ")
  const previewTaxLine = [
    form.registrationNo.trim() ? `Reg No: ${form.registrationNo.trim()}` : "",
    form.vatNo.trim() ? `VAT: ${form.vatNo.trim()}` : "",
    form.tinNo.trim() ? `TIN: ${form.tinNo.trim()}` : "",
  ]
    .filter(Boolean)
    .join(" | ")

  return (
    <section className="panel tm-card" aria-labelledby={`${ids}-title`}>
      <div className="table-panel-header">
        <div>
          <p className="eyebrow">Company Identity</p>
          <h2 id={`${ids}-title`}>Business &amp; Print Configuration</h2>
          <p className="tm-card-sub">
            Configure your company name, address, contact details, and tax registration numbers. These details
            appear automatically on all invoices, payment receipts, statements, gate passes, and exported reports.
          </p>
        </div>
        <div className="header-actions">
          <StatusBadge
            label={configured ? "Configured" : "Not Configured"}
            tone={configured ? "completed" : "pending"}
          />
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading business configuration…" />
      ) : (
        <form className="login-form" onSubmit={handleSubmit}>
          {error ? <div className="alert-banner alert-danger login-form-full-span">{error}</div> : null}

          <label className="field-label" htmlFor={`${ids}-name`}>
            Business / Company Name *
            <input
              id={`${ids}-name`}
              type="text"
              className="text-input"
              placeholder="e.g. TyreHouse (Pvt) Ltd"
              value={form.businessName}
              onChange={handleFieldChange("businessName")}
              disabled={saving}
              maxLength={120}
              required
            />
          </label>

          <label className="field-label" htmlFor={`${ids}-tagline`}>
            Tagline / Subtitle
            <input
              id={`${ids}-tagline`}
              type="text"
              className="text-input"
              placeholder="e.g. Authorised Tyre & Battery Specialists"
              value={form.tagline}
              onChange={handleFieldChange("tagline")}
              disabled={saving}
              maxLength={150}
            />
          </label>

          <label className="field-label login-form-full-span" htmlFor={`${ids}-address`}>
            Business Address *
            <input
              id={`${ids}-address`}
              type="text"
              className="text-input"
              placeholder="e.g. No. 124, Peradeniya Road, Kandy"
              value={form.address}
              onChange={handleFieldChange("address")}
              disabled={saving}
              maxLength={250}
              required
            />
          </label>

          <label className="field-label" htmlFor={`${ids}-phone`}>
            Primary Phone *
            <input
              id={`${ids}-phone`}
              type="tel"
              className="text-input"
              placeholder="e.g. 081-222-3344"
              value={form.phone}
              onChange={handleFieldChange("phone")}
              disabled={saving}
              maxLength={40}
              required
            />
          </label>

          <label className="field-label" htmlFor={`${ids}-secondary-phone`}>
            Secondary Phone / Hotline
            <input
              id={`${ids}-secondary-phone`}
              type="tel"
              className="text-input"
              placeholder="e.g. 077-123-4567"
              value={form.secondaryPhone}
              onChange={handleFieldChange("secondaryPhone")}
              disabled={saving}
              maxLength={40}
            />
          </label>

          <label className="field-label" htmlFor={`${ids}-email`}>
            Email Address
            <input
              id={`${ids}-email`}
              type="email"
              className="text-input"
              placeholder="e.g. sales@tyrehouse.lk"
              value={form.email}
              onChange={handleFieldChange("email")}
              disabled={saving}
              maxLength={120}
            />
          </label>

          <label className="field-label" htmlFor={`${ids}-website`}>
            Website
            <input
              id={`${ids}-website`}
              type="text"
              className="text-input"
              placeholder="e.g. www.tyrehouse.lk"
              value={form.website}
              onChange={handleFieldChange("website")}
              disabled={saving}
              maxLength={150}
            />
          </label>

          <label className="field-label" htmlFor={`${ids}-reg`}>
            Business Reg. No (BR)
            <input
              id={`${ids}-reg`}
              type="text"
              className="text-input"
              placeholder="e.g. PV 00123456"
              value={form.registrationNo}
              onChange={handleFieldChange("registrationNo")}
              disabled={saving}
              maxLength={80}
            />
          </label>

          <label className="field-label" htmlFor={`${ids}-vat`}>
            VAT Registration No
            <input
              id={`${ids}-vat`}
              type="text"
              className="text-input"
              placeholder="e.g. 123456789-7000"
              value={form.vatNo}
              onChange={handleFieldChange("vatNo")}
              disabled={saving}
              maxLength={80}
            />
          </label>

          <label className="field-label" htmlFor={`${ids}-tin`}>
            TIN / Tax ID
            <input
              id={`${ids}-tin`}
              type="text"
              className="text-input"
              placeholder="e.g. 123456789"
              value={form.tinNo}
              onChange={handleFieldChange("tinNo")}
              disabled={saving}
              maxLength={80}
            />
          </label>

          <label className="field-label login-form-full-span" htmlFor={`${ids}-footer`}>
            Invoice &amp; Receipt Footer Note
            <textarea
              id={`${ids}-footer`}
              className="text-input"
              rows={2}
              placeholder="e.g. Thank you for your business. Goods once sold cannot be returned without the original invoice."
              value={form.footerNote}
              onChange={handleFieldChange("footerNote")}
              disabled={saving}
              maxLength={250}
            />
          </label>

          <div className="info-panel panel login-form-full-span">
            <p className="section-label">Print &amp; PDF Letterhead Preview</p>
            <div className="detail-notes-block">
              <p className="font-semibold">{form.businessName.trim() || "TyreMate"}</p>
              {form.tagline.trim() ? <p className="secondary-text">{form.tagline.trim()}</p> : null}
              {form.address.trim() ? <p className="secondary-text">{form.address.trim()}</p> : null}
              {previewContactLine ? <p className="secondary-text">{previewContactLine}</p> : null}
              {previewTaxLine ? <p className="secondary-text">{previewTaxLine}</p> : null}
              <p className="secondary-text">
                Footer: {form.footerNote.trim() || "Thank you for your business."}
              </p>
            </div>
          </div>

          <div className="header-actions form-submit-row login-form-full-span">
            {updatedAt ? <span className="secondary-text">Last updated: {updatedAt}</span> : null}
            <button type="submit" className="primary-action" disabled={saving}>
              {saving ? "Saving..." : "Save Business Configuration"}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
