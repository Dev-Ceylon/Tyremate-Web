const db = require("../database/connection");

function getSyncState() {
  const rows = db
    .prepare(
      `SELECT EntityKey, Version, LastEntityId, LastAction, UpdatedAt
       FROM RealtimeSyncState`,
    )
    .all();

  const state = {
    inquiry: { version: 0, lastEntityId: null, lastAction: null, updatedAt: null },
    so: { version: 0, lastEntityId: null, lastAction: null, updatedAt: null },
    po: { version: 0, lastEntityId: null, lastAction: null, updatedAt: null },
  };

  for (const row of rows) {
    if (row.EntityKey && state[row.EntityKey]) {
      state[row.EntityKey] = {
        version: Number(row.Version) || 0,
        lastEntityId: row.LastEntityId ?? null,
        lastAction: row.LastAction ?? null,
        updatedAt: row.UpdatedAt ?? null,
      };
    }
  }

  return state;
}

module.exports = {
  getSyncState,
};
