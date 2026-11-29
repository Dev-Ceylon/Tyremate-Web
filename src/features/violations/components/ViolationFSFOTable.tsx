import type { ViolationGroup } from "../models/violation";

interface ViolationFSFOTableProps {
  violation: ViolationGroup;
  isFSFO: boolean;
}

export function ViolationFSFOTable({
  violation,
  isFSFO,
}: ViolationFSFOTableProps) {
  if (!isFSFO || !violation.DOTs?.length) return null;

  const totalOffendingQty = violation.DOTs.reduce((sum, d) => sum + (Number(d.Qty) || 0), 0);

  return (
    <section className="info-panel panel panel-strong">
      <div className="panel-header">
        <div>
          <h2>Old-Stock-First (FIFO / FEFO) Audit Breakdown</h2>
          <p className="secondary-text">
            Offending batches allocated with newer manufacturing date codes while older inventory remained in stock.
          </p>
        </div>
        <span className="badge badge-violation fsfo">
          {violation.DOTs.length} {violation.DOTs.length === 1 ? "Batch" : "Batches"} · {totalOffendingQty} Qty
        </span>
      </div>

      <div className="violation-callout warning">
        <span className="violation-callout-icon" aria-hidden="true">⏱️</span>
        <div>
          <strong>Old-Stock-First Policy Violation:</strong> The inventory allocation engine recorded that newer DOT batches
          were selected for this sales order, bypassing available older inventory lots in storage. Review the batch comparisons below.
        </div>
      </div>

      <div className="table-scroll">
        <table className="violation-dots-table">
          <thead>
            <tr>
              <th>Sold / Allocated DOT</th>
              <th>Oldest Available DOT (Skipped)</th>
              <th>Storage Location &amp; Batch</th>
              <th className="text-right">Allocated Qty</th>
            </tr>
          </thead>
          <tbody>
            {violation.DOTs.map((dot) => (
              <tr key={dot.Id}>
                <td>
                  <span className="badge badge-violation fsfo" title="Allocated manufacturing DOT code">
                    DOT {dot.DOT || "N/A"}
                  </span>
                </td>
                <td>
                  <span className="badge badge-violation ovmx" title="Older batch that was available and skipped">
                    DOT {dot.OldestAvailableDOT || "N/A"}
                  </span>
                </td>
                <td>
                  <div>
                    <strong>{dot.StorageManagerID ? `Storage Lot #${dot.StorageManagerID}` : "Lot N/A"}</strong>
                    {dot.StorageManagerBatchID ? (
                      <span className="secondary-text"> (Batch #{dot.StorageManagerBatchID})</span>
                    ) : null}
                  </div>
                </td>
                <td className="text-right font-bold">{dot.Qty}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default ViolationFSFOTable;
