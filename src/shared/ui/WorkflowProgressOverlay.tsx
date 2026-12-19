export type WorkflowProgressOverlayProps = {
  open: boolean
  title: string
  detail?: string
  slowHint?: string
  createdSoId?: number | null
}

export function WorkflowProgressOverlay({
  open,
  title,
  detail,
  slowHint,
  createdSoId,
}: WorkflowProgressOverlayProps) {
  if (!open) return null

  return (
    <div className="tm-workflow-overlay" role="status" aria-live="polite" aria-busy="true">
      <div className="tm-workflow-overlay-card panel panel-strong">
        <div className="tm-workflow-overlay-spinner" aria-hidden="true">
          <span className="tm-spinner tm-spinner-lg" />
        </div>
        <p className="section-label">Please wait</p>
        <h3 className="tm-workflow-overlay-title">{title}</h3>
        {detail ? <p className="hero-text">{detail}</p> : null}
        {typeof createdSoId === "number" ? (
          <p className="secondary-text tm-workflow-overlay-meta">Sales Order #{createdSoId} created.</p>
        ) : null}
        {slowHint ? <p className="tm-workflow-overlay-hint">{slowHint}</p> : null}
      </div>
    </div>
  )
}
