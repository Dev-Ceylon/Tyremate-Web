import { Icons } from "../../../shared/ui/icons/icon"
import type { HrDocumentRecord } from "../models/hr"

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
    <section className="table-panel panel panel-strong">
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
        <p className="hero-text">No documents uploaded yet.</p>
      ) : (
        <div className="table-scroll">
          <table className="product-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Title</th>
                <th>File</th>
                <th>Expiry Date</th>
                <th>Uploaded</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((doc) => (
                <tr key={doc.Id}>
                  <td>
                    <span className="status-badge">{doc.DocType}</span>
                  </td>
                  <td>
                    <strong>{doc.Title}</strong>
                  </td>
                  <td>{doc.OriginalFileName || "—"}</td>
                  <td>{doc.ExpiryDate || "—"}</td>
                  <td>{doc.UploadedAt}</td>
                  <td>
                    <div className="table-actions">
                      <button type="button" className="secondary-action table-action" onClick={() => onPreview(doc)}>
                        Preview
                      </button>
                      <button type="button" className="secondary-action table-action" onClick={() => onDownload(doc)}>
                        Open
                      </button>
                      {canManageDocs && (
                        <button type="button" className="danger-action table-action" onClick={() => onDelete(doc)}>
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
