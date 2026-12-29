import { Icons } from "../../../shared/ui/icons/icon"
import type { HrDocumentRecord } from "../models/hr"
import { getDocumentExpiryBadge } from "../utils/hrDisplay"

type EmployeeDocumentsCardProps = {
  documents: HrDocumentRecord[]
  canManageDocs: boolean
  onOpenUpload: () => void
  onPreview: (doc: HrDocumentRecord) => void
  onDownload: (doc: HrDocumentRecord) => void
  onDelete: (doc: HrDocumentRecord) => void
}

export function EmployeeDocumentsCard({
  documents,
  canManageDocs,
  onOpenUpload,
  onPreview,
  onDownload,
  onDelete,
}: EmployeeDocumentsCardProps) {
  return (
    <section className="table-panel panel panel-strong hr-emp-card">
      <div className="tm-profile-card-header">
        <div className="tm-profile-card-title-group">
          <span className="tm-profile-card-icon" aria-hidden="true">
            <Icons.FileText size={18} />
          </span>
          <div>
            <p className="section-label">Encrypted Vault</p>
            <h2>Employee Documents</h2>
          </div>
        </div>
        <div className="header-actions">
          <span className="opex-kpi-tag">{documents.length} files</span>
          {canManageDocs && (
            <button type="button" className="primary-action" onClick={onOpenUpload}>
              <Icons.Plus size={16} />
              <span>Upload Document</span>
            </button>
          )}
        </div>
      </div>

      {documents.length === 0 ? (
        <div className="hr-empty-state">
          <Icons.FileText size={24} />
          <p>No encrypted documents uploaded yet.</p>
          {canManageDocs && (
            <button type="button" className="secondary-action" onClick={onOpenUpload}>
              <Icons.Plus size={16} />
              <span>Upload First Document</span>
            </button>
          )}
        </div>
      ) : (
        <div className="table-scroll">
          <table className="product-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Title</th>
                <th>File</th>
                <th>Expiry</th>
                <th>Uploaded</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((doc) => {
                const expiry = getDocumentExpiryBadge(doc.ExpiryDate)
                return (
                  <tr key={doc.Id}>
                    <td>
                      <span className="status-badge status-badge--info">{doc.DocType}</span>
                    </td>
                    <td>
                      <strong>{doc.Title}</strong>
                    </td>
                    <td>{doc.OriginalFileName || "—"}</td>
                    <td>{expiry ? <span className={expiry.className}>{expiry.label}</span> : "—"}</td>
                    <td>{doc.UploadedAt}</td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          className="secondary-action table-action"
                          aria-label={`Preview ${doc.Title}`}
                          onClick={() => onPreview(doc)}
                        >
                          Preview
                        </button>
                        <button
                          type="button"
                          className="secondary-action table-action"
                          aria-label={`Open ${doc.Title}`}
                          onClick={() => onDownload(doc)}
                        >
                          Open
                        </button>
                        {canManageDocs && (
                          <button
                            type="button"
                            className="danger-action table-action"
                            aria-label={`Delete ${doc.Title}`}
                            onClick={() => onDelete(doc)}
                          >
                            <Icons.Trash size={14} />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
