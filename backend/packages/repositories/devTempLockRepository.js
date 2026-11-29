const db = require("../database/connection")

exports.get = () => db.prepare("SELECT * FROM DevTempLock WHERE Id = 1").get()

exports.initialize = ({ firstStartedAtUtc, expiresAtUtc }) => {
  db.prepare(`
    INSERT OR IGNORE INTO DevTempLock (Id, FirstStartedAtUtc, ExpiresAtUtc, LockedAtUtc)
    VALUES (1, ?, ?, NULL)
  `).run(firstStartedAtUtc, expiresAtUtc)
  return exports.get()
}

exports.markLocked = (lockedAtUtc) => {
  db.prepare(`
    UPDATE DevTempLock
    SET LockedAtUtc = COALESCE(LockedAtUtc, ?)
    WHERE Id = 1
  `).run(lockedAtUtc)
  return exports.get()
}

exports.setLockPeriod = ({ expiresAtUtc, lockedAtUtc = null }) => {
  const current = exports.get()
  const firstStartedAtUtc = current ? current.FirstStartedAtUtc : new Date().toISOString()
  db.prepare(`
    INSERT INTO DevTempLock (Id, FirstStartedAtUtc, ExpiresAtUtc, LockedAtUtc)
    VALUES (1, ?, ?, ?)
    ON CONFLICT(Id) DO UPDATE SET
      ExpiresAtUtc = excluded.ExpiresAtUtc,
      LockedAtUtc = excluded.LockedAtUtc
  `).run(firstStartedAtUtc, expiresAtUtc, lockedAtUtc)
  return exports.get()
}

exports.clearLocked = () => {
  db.prepare("UPDATE DevTempLock SET LockedAtUtc = NULL WHERE Id = 1").run()
  return exports.get()
}
