import {
  SALES_RETURN_CONDITION_CODES,
  SALES_RETURN_CONDITION_OPTIONS,
  SALES_RETURN_DISPOSITION_CODES,
  SALES_RETURN_DISPOSITION_OPTIONS,
  type SalesReturnConditionCode,
  type SalesReturnDispositionCode,
} from "../constants/salesReturnInspectionConstants"
import type { SalesReturnLineInspection, SalesReturnLineRecord } from "../models/salesReturn"

interface Props {
  lines: SalesReturnLineRecord[]
  inspections: Record<number, SalesReturnLineInspection>
  canInspect: boolean
  busy: boolean
  onChange: (lineId: number, update: Partial<SalesReturnLineInspection>) => void
}

function formatLineTitle(line: SalesReturnLineRecord): string {
  const isBattery = Boolean(line.SoBatteryID || line.BatteryID)
  if (isBattery) {
    const brandModel = [line.BatteryBrand || line.Brand, line.BatteryModel].filter(Boolean).join(" / ")
    const spec = [line.Capacity, line.Voltage].filter(Boolean).join(" ")
    if (brandModel && spec) return `${brandModel} - ${spec}`
    return brandModel || spec || `Battery #${line.BatteryID}`
  }
  const base = [line.Brand, line.Size].filter(Boolean).join(" / ") || `Tyre #${line.TyreID}`
  return line.Pattern ? `${base} - ${line.Pattern}` : base
}

export function SalesReturnInspectionTable({ lines, inspections, canInspect, busy, onChange }: Props) {
  const isBatteryReturn = lines.some((l) => Boolean(l.SoBatteryID || l.BatteryID))

  return (
    <div className="table-scroll">
      <table className="product-table">
        <thead>
          <tr>
            <th>{isBatteryReturn ? "Battery" : "Tyre"}</th>
            <th>{isBatteryReturn ? "Batch / Expiry" : "DOT"}</th>
            <th>Qty</th>
            <th>Condition / disposition</th>
            <th>Decision</th>
            <th>Inspection notes</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => {
            const isBattery = Boolean(line.SoBatteryID || line.BatteryID)
            const inspection = inspections[line.SalesReturnLineID] || {
              condition: SALES_RETURN_CONDITION_CODES.OTHER,
              disposition: SALES_RETURN_DISPOSITION_CODES.QUARANTINE,
              approved: true,
              notes: "",
            }
            const batchLabel = isBattery
              ? [line.BatchCode, line.ExpiryDate].filter(Boolean).join(" · ") || "—"
              : line.DOT || "—"

            return (
              <tr key={line.SalesReturnLineID}>
                <td>
                  <span className="font-semibold">{formatLineTitle(line)}</span>
                  <div className="secondary-text">
                    {line.SerialNo ? `Serial: ${line.SerialNo}` : line.ReturnReason || "No serial or return reason"}
                  </div>
                </td>
                <td><span className="dot-badge">{batchLabel}</span></td>
                <td>{line.ReturnedQty}</td>
                <td>
                  {canInspect ? (
                    <div className="space-y-2">
                      <select
                        className="text-input"
                        value={inspection.condition}
                        disabled={busy}
                        onChange={(event) =>
                          onChange(line.SalesReturnLineID, { condition: event.target.value as SalesReturnConditionCode })
                        }
                      >
                        {SALES_RETURN_CONDITION_OPTIONS.map((option) => (
                          <option key={option.code} value={option.code}>{option.label}</option>
                        ))}
                      </select>
                      <select
                        className="text-input"
                        value={inspection.disposition}
                        disabled={busy}
                        onChange={(event) =>
                          onChange(line.SalesReturnLineID, { disposition: event.target.value as SalesReturnDispositionCode })
                        }
                      >
                        {SALES_RETURN_DISPOSITION_OPTIONS.map((option) => (
                          <option key={option.code} value={option.code}>{option.label}</option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <>
                      {line.ConditionName || "Pending inspection"}
                      <div className="secondary-text">{line.DispositionName || "Quarantine"}</div>
                    </>
                  )}
                </td>
                <td>
                  {canInspect ? (
                    <select
                      className="text-input"
                      value={inspection.approved ? "approve" : "reject"}
                      disabled={busy}
                      onChange={(event) =>
                        onChange(line.SalesReturnLineID, { approved: event.target.value === "approve" })
                      }
                    >
                      <option value="approve">Approve</option>
                      <option value="reject">Reject line</option>
                    </select>
                  ) : line.Inspected ? (
                    <span className={`status-badge ${line.Approved === 1 ? "status-approved" : "status-rejected"}`}>
                      {line.Approved === 1 ? "Approved" : "Rejected"}
                    </span>
                  ) : (
                    <span className="status-badge status-pending">Pending</span>
                  )}
                </td>
                <td>
                  {canInspect ? (
                    <textarea
                      className="text-input"
                      rows={2}
                      value={inspection.notes}
                      disabled={busy}
                      onChange={(event) => onChange(line.SalesReturnLineID, { notes: event.target.value })}
                    />
                  ) : (
                    line.InspectionNotes || "—"
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
