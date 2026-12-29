import type { HrEmployeeEventRecord } from "../models/hr"

type EmployeeTimelineCardProps = {
  events: HrEmployeeEventRecord[]
  canManage: boolean
  onAddEvent: () => void
}

export function EmployeeTimelineCard({ events, canManage, onAddEvent }: EmployeeTimelineCardProps) {
  return (
    <section className="table-panel panel panel-strong">
      <div className="table-panel-header">
        <div>
          <p className="section-label">HR History</p>
          <h2>Lifecycle &amp; Notes Timeline</h2>
        </div>
        {canManage && (
          <button type="button" className="secondary-action" onClick={onAddEvent}>
            Add HR Event
          </button>
        )}
      </div>

      {events.length === 0 ? (
        <p className="hero-text">No lifecycle events recorded yet.</p>
      ) : (
        <div className="table-scroll">
          <table className="product-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Title</th>
                <th>Details</th>
                <th>Recorded By</th>
              </tr>
            </thead>
            <tbody>
              {events.map((ev) => (
                <tr key={ev.Id}>
                  <td>{ev.EventDate}</td>
                  <td>
                    <span className="status-badge">{ev.EventType.replace(/_/g, " ")}</span>
                  </td>
                  <td>
                    <strong>{ev.Title}</strong>
                  </td>
                  <td>{ev.Details || "—"}</td>
                  <td>{ev.RecordedBy || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
