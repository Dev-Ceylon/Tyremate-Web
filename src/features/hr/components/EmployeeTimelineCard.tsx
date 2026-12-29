import { Icons } from "../../../shared/ui/icons/icon"
import type { HrEmployeeEventRecord } from "../models/hr"
import { getTimelineEventBadgeClass } from "../utils/hrDisplay"

type EmployeeTimelineCardProps = {
  events: HrEmployeeEventRecord[]
  canManage: boolean
  onAddEvent: () => void
}

export function EmployeeTimelineCard({ events, canManage, onAddEvent }: EmployeeTimelineCardProps) {
  return (
    <section className="table-panel panel panel-strong hr-emp-card">
      <div className="tm-profile-card-header">
        <div className="tm-profile-card-title-group">
          <span className="tm-profile-card-icon" aria-hidden="true">
            <Icons.Calendar size={18} />
          </span>
          <div>
            <p className="section-label">HR History</p>
            <h2>Lifecycle &amp; Notes Timeline</h2>
          </div>
        </div>
        <div className="header-actions">
          <span className="opex-kpi-tag">{events.length} events</span>
          {canManage && (
            <button type="button" className="secondary-action" onClick={onAddEvent}>
              <Icons.Plus size={16} />
              <span>Add HR Event</span>
            </button>
          )}
        </div>
      </div>

      {events.length === 0 ? (
        <div className="hr-empty-state">
          <Icons.Calendar size={24} />
          <p>No lifecycle events recorded yet.</p>
          {canManage && (
            <button type="button" className="secondary-action" onClick={onAddEvent}>
              <Icons.Plus size={16} />
              <span>Record First Event</span>
            </button>
          )}
        </div>
      ) : (
        <ol className="hr-timeline-list">
          {events.map((ev) => (
            <li key={ev.Id} className="hr-timeline-item">
              <span className="hr-timeline-dot" aria-hidden="true" />
              <div className="hr-timeline-card">
                <div className="hr-timeline-head">
                  <div className="hr-timeline-title-row">
                    <strong>{ev.Title}</strong>
                    <span className={getTimelineEventBadgeClass(ev.EventType)}>
                      {ev.EventType.replace(/_/g, " ")}
                    </span>
                  </div>
                  <span className="opex-kpi-tag">{ev.EventDate}</span>
                </div>
                {ev.Details ? <p className="hr-timeline-details">{ev.Details}</p> : null}
                <p className="hr-timeline-meta">
                  Recorded by {ev.RecordedBy || "System"}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
