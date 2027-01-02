import { useCallback, useEffect, useRef, useState } from "react"
import { AppModal } from "../../../shared/ui/modal/AppModal"

interface PosCameraScannerModalProps {
  open: boolean
  onClose: () => void
  onDetected: (barcode: string) => void
}

interface BarcodeDetectorLike {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>
}

export function PosCameraScannerModal({
  open,
  onClose,
  onDetected,
}: PosCameraScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [manualCode, setManualCode] = useState("")
  const [cameraError, setCameraError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return

    let active = true
    let stream: MediaStream | null = null
    let timerId: number | null = null

    const startScanner = async () => {
      const Detector = (window as unknown as { BarcodeDetector?: new (opts?: { formats?: string[] }) => BarcodeDetectorLike })
        .BarcodeDetector

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Camera access is not available in this browser. Enter barcode manually below.")
        return
      }
      if (!Detector) {
        setCameraError("Live camera BarcodeDetector is unsupported in this browser. Use USB scanner or enter barcode below.")
        return
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        })
        if (!active) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play()
        }
        const detector = new Detector({
          formats: ["code_128", "ean_13", "ean_8", "upc_a", "qr_code"],
        })
        const tick = async () => {
          if (!active || !videoRef.current) return
          try {
            const found = await detector.detect(videoRef.current)
            const code = found[0]?.rawValue?.trim()
            if (code) {
              onDetected(code)
              onClose()
              return
            }
          } catch {
            // ignore transient frame error
          }
          if (active) {
            timerId = window.setTimeout(() => void tick(), 250)
          }
        }
        timerId = window.setTimeout(() => void tick(), 300)
      } catch {
        if (active) {
          setCameraError("Could not start camera. Check browser permissions or enter barcode manually.")
        }
      }
    }

    void startScanner()

    return () => {
      active = false
      if (timerId !== null) window.clearTimeout(timerId)
      if (stream) stream.getTracks().forEach((t) => t.stop())
    }
  }, [open, onDetected, onClose])

  const handleManualSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault()
      const trimmed = manualCode.trim()
      if (!trimmed) return
      onDetected(trimmed)
      setManualCode("")
      onClose()
    },
    [manualCode, onDetected, onClose],
  )

  return (
    <AppModal
      isOpen={open}
      title="Scan Barcode"
      onClose={onClose}
    >
      <p className="muted-caption">Point camera at a barcode or enter it manually</p>
      {cameraError ? (
        <p className="muted-caption">{cameraError}</p>
      ) : (
        <div className="pos-camera-preview">
          <video ref={videoRef} muted playsInline className="pos-camera-video" />
        </div>
      )}
      <form onSubmit={handleManualSubmit} className="pos-manual-barcode-form">
        <input
          type="text"
          className="text-input"
          placeholder="Type or paste barcode…"
          aria-label="Manual barcode"
          value={manualCode}
          onChange={(e) => setManualCode(e.target.value)}
        />
        <button type="submit" className="primary-action">
          Lookup
        </button>
      </form>
    </AppModal>
  )
}
