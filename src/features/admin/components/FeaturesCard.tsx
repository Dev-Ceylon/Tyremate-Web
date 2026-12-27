import { Icons } from "../../../shared/ui/icons/icon"
import { LoadingState } from "../../../shared/ui/progress"
import { useFeaturesCard } from "../hooks/useFeaturesCard"

export function FeaturesCard() {
  const vm = useFeaturesCard()

  return (
    <section className="panel panel-strong tm-features-card">
      <div className="tm-features-header">
        <div>
          <p className="eyebrow">Super Admin Control</p>
          <h2>Feature Management</h2>
          <p className="hero-text">
            Enable or disable modules across the system. Disabled features are hidden from navigation, blocked on
            direct routes, and rejected at the backend API layer. Core Admin, Master Data, and Account stay enabled.
          </p>
        </div>
        <div className="tm-features-stats">
          <span className="status-badge status-completed">{vm.enabledCount} Enabled</span>
          <span className="status-badge status-pending">{vm.disabledCount} Disabled</span>
        </div>
      </div>

      <div className="tm-features-toolbar">
        <div className="opex-search-wrap tm-features-search">
          <Icons.Search size={15} className="opex-search-icon" />
          <input
            type="search"
            className="text-input opex-search-input"
            placeholder="Search features by name, module, or key…"
            aria-label="Search features"
            value={vm.search}
            onChange={(e) => vm.setSearch(e.target.value)}
          />
        </div>
        <button
          type="button"
          className="secondary-action"
          disabled={vm.busyKey !== null || vm.disabledCount === 0}
          onClick={vm.handleEnableAll}
        >
          Enable All Features
        </button>
      </div>

      {vm.error && (
        <p className="error-text" role="alert">
          {vm.error}
        </p>
      )}

      {vm.loading ? (
        <LoadingState message="Loading feature flags…" />
      ) : vm.grouped.length === 0 ? (
        <p className="secondary-text">No features match "{vm.search}".</p>
      ) : (
        <div className="tm-features-groups">
          {vm.grouped.map(([groupName, items]) => (
            <div key={groupName} className="tm-feature-group">
              <h3 className="tm-feature-group-title">{groupName}</h3>
              <div className="tm-feature-grid">
                {items.map((feature) => {
                  const enabled = vm.flags[feature.key] !== false
                  const isBusy = vm.busyKey === feature.key || vm.busyKey === "__all__"
                  return (
                    <div
                      key={feature.key}
                      className={`tm-feature-item${enabled ? "" : " tm-feature-item--disabled"}`}
                    >
                      <div className="tm-feature-info">
                        <div className="tm-feature-title-row">
                          <strong>{feature.label}</strong>
                          <span className={`status-badge ${enabled ? "status-completed" : "status-cancelled"}`}>
                            {enabled ? "Enabled" : "Disabled"}
                          </span>
                        </div>
                        <p className="tm-feature-desc">{feature.description}</p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        aria-label={`Toggle ${feature.label}`}
                        disabled={isBusy}
                        className={`tm-switch${enabled ? " tm-switch--on" : ""}`}
                        onClick={() => vm.handleToggle(feature)}
                      >
                        <span className="tm-switch-thumb" />
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
