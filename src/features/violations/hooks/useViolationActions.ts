import { useCallback } from "react";
import { useConfirm } from "../../../shared/ui/confirm/ConfirmProvider";
import { useToast } from "../../../shared/ui/toast/ToastProvider";
import { violationService } from "../services/violationService";
import { useViolationsList } from "./useViolations";

export interface UseViolationActionsReturn {
  handleApprove: (id: number) => Promise<void>;
  handleReject: (id: number) => Promise<void>;
  handleViewDetails: (id: number) => void;
}

export function useViolationActions(
  navigate: (path: string) => void,
  refresh?: () => void
): UseViolationActionsReturn {
  const confirm = useConfirm();
  const { showToast } = useToast();
  const { refresh: refreshList } = useViolationsList();
  const doRefresh = refresh ?? refreshList;

  const handleApprove = useCallback(async (id: number) => {
    const confirmed = await confirm({
      title: `Approve Deviation #${id}`,
      message: "Are you sure you want to approve this policy deviation?",
      confirmLabel: "Approve Deviation",
      cancelLabel: "Cancel",
    });
    if (!confirmed) return;
    try {
      await violationService.approve(id);
      showToast({
        variant: "success",
        title: "Deviation approved",
        message: `Policy deviation #${id} was approved successfully.`,
      });
      void doRefresh();
    } catch (err) {
      console.error("Failed to approve:", err);
      showToast({
        variant: "error",
        title: "Approval failed",
        message: err instanceof Error ? err.message : "Failed to approve deviation",
      });
    }
  }, [confirm, showToast, doRefresh]);

  const handleReject = useCallback(async (id: number) => {
    const confirmed = await confirm({
      title: `Reject Deviation #${id}`,
      message: "Are you sure you want to reject and remove this policy deviation?",
      confirmLabel: "Reject Deviation",
      cancelLabel: "Cancel",
      danger: true,
    });
    if (!confirmed) return;
    try {
      await violationService.reject(id, "Rejected by administrator");
      showToast({
        variant: "info",
        title: "Deviation rejected",
        message: `Policy deviation #${id} has been rejected.`,
      });
      void doRefresh();
    } catch (err) {
      console.error("Failed to reject:", err);
      showToast({
        variant: "error",
        title: "Rejection failed",
        message: err instanceof Error ? err.message : "Failed to reject deviation",
      });
    }
  }, [confirm, showToast, doRefresh]);

  const handleViewDetails = useCallback((id: number) => {
    navigate(`/deviations/${id}`);
  }, [navigate]);

  return {
    handleApprove,
    handleReject,
    handleViewDetails,
  };
}