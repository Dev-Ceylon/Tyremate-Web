import { AppModal } from "../../../shared/ui/modal/AppModal"

type DocumentPreviewModalProps = {
  previewDoc: { title: string; dataUrl: string; mime: string } | null
  onClose: () => void
}

export function DocumentPreviewModal({ previewDoc, onClose }: DocumentPreviewModalProps) {
  if (!previewDoc) return null

  return (
    <AppModal isOpen={Boolean(previewDoc)} onClose={onClose} title={previewDoc.title}>
      {previewDoc.mime === "application/pdf" ? (
        <iframe title={previewDoc.title} src={previewDoc.dataUrl} className="receipt-preview-frame" />
      ) : (
        <img src={previewDoc.dataUrl} alt={previewDoc.title} className="receipt-preview-image" />
      )}
    </AppModal>
  )
}
