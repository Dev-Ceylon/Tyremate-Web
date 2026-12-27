import type { NotificationRecord } from "../models/notification"
import { AppModal } from "../../../shared/ui/modal/AppModal"
import { Icons } from "../../../shared/ui/icons/icon"
import { LoadingState } from "../../../shared/ui/progress"

type NotificationListModalProps = {
  isOpen: boolean
  notifications: NotificationRecord[]
  loading: boolean
  onClose: () => void
  onSelectNotification: (notification: NotificationRecord) => Promise<void> | void
}

export function NotificationListModal({
  isOpen,
  notifications,
  loading,
  onClose,
  onSelectNotification,
}: NotificationListModalProps) {
  return (
    <AppModal isOpen={isOpen} title="Notifications" onClose={onClose}>
      <div className="notification-modal-content">
        {loading ? (
          <LoadingState message="Loading notifications…" />
        ) : notifications.length === 0 ? (
          <div className="tm-notif-empty">
            <span className="tm-notif-empty-icon" aria-hidden="true">
              <Icons.Bell size={22} />
            </span>
            <strong>All caught up</strong>
            <p className="secondary-text">You have no active notifications right now.</p>
          </div>
        ) : (
          <>
            <div className="tm-notif-summary">
              <span className="secondary-text">
                {notifications.length} active {notifications.length === 1 ? "notification" : "notifications"}
              </span>
            </div>
            <div className="notification-list" role="list">
              {notifications.map((notification) => (
                <button
                  key={notification.id}
                  className="notification-list-item tm-notif-item"
                  type="button"
                  onClick={() => onSelectNotification(notification)}
                >
                  <span className="tm-notif-item-icon" aria-hidden="true">
                    <Icons.Bell size={16} />
                  </span>
                  <div className="tm-notif-item-body">
                    <div className="notification-list-item-header">
                      <strong>{notification.title}</strong>
                      {notification.code ? (
                        <span className="notification-code">{notification.code}</span>
                      ) : null}
                    </div>
                    {notification.description ? <p>{notification.description}</p> : null}
                    {notification.navigationPath ? (
                      <span className="notification-link-hint">Open details →</span>
                    ) : null}
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </AppModal>
  )
}
