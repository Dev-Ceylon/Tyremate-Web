import { formatMoney } from "../../../../shared/utils/formatters";
import { formatDate } from "../../../../shared/utils/dateUtils";
import type { ViolationGroup } from "../../models/violation";
import { getViolationItem, getViolationSource } from "../../utils/violationDisplay";

interface ViolationBasicInfoProps {
  violation: ViolationGroup;
  onViewSO?: (soId: number) => void;
  onViewInquiry?: (inquiryId: number) => void;
  onViewLine?: (soId: number, soTyreId: number) => void;
  typeName: string;
  totalValue: number;
}

export function ViolationBasicInfo({
  violation,
  onViewSO,
  onViewInquiry,
  onViewLine,
  typeName,
  totalValue,
}: ViolationBasicInfoProps) {
  const source = getViolationSource(violation);
  const item = getViolationItem(violation);

  return (
    <div className="detail-section">
      <h4>Basic Information</h4>
      <dl className="detail-list">
        <div><dt>Type</dt><dd>{typeName}</dd></div>
        <div>
          <dt>{source.label}</dt>
          <dd>
            {source.kind === "inquiry" && source.id != null ? (
              onViewInquiry ? (
                <button className="link" onClick={() => onViewInquiry(source.id!)}>{source.code}</button>
              ) : (
                source.code
              )
            ) : source.id != null && onViewSO ? (
              <button className="link" onClick={() => onViewSO(source.id!)}>{source.code}</button>
            ) : (
              source.code
            )}
          </dd>
        </div>
        {violation.SoID != null && violation.SoTyreID && onViewLine && (
          <div>
            <dt>Line Item</dt>
            <dd><button className="link" onClick={() => onViewLine(violation.SoID!, violation.SoTyreID!)}>{item.title}</button></dd>
          </div>
        )}
        <div><dt>{item.label}</dt><dd>{item.title}</dd></div>
        <div><dt>Quantity</dt><dd>{violation.Qty}</dd></div>
        <div><dt>Unit Price</dt><dd>{formatMoney(violation.Price)}</dd></div>
        <div><dt>Total Value</dt><dd className="font-bold">{formatMoney(totalValue)}</dd></div>
        <div><dt>Created</dt><dd>{violation.CreatedDateTime ? formatDate(violation.CreatedDateTime) : "—"}</dd></div>
        <div><dt>Responsible</dt><dd>{violation.ResponsibleUser || "—"}</dd></div>
        {violation.ApprovedBy && <div><dt>Approved By</dt><dd>{violation.ApprovedBy}</dd></div>}
        {violation.ApprovedDateTime && <div><dt>Approved On</dt><dd>{formatDate(violation.ApprovedDateTime)}</dd></div>}
      </dl>
    </div>
  );
}

export default ViolationBasicInfo;