const realtimeSyncService = require("../../../packages/services/realtimeSyncService");
const { registerIpcHandler } = require("./errorMiddleware");

registerIpcHandler("realtime:getSyncState", { silent: true }, () => realtimeSyncService.getSyncState());

registerIpcHandler("realtime:setVisibility", { silent: true }, (_event, payload) => {
  const visible =
    typeof payload === "boolean"
      ? payload
      : payload && typeof payload === "object" && "visible" in payload
        ? Boolean(payload.visible)
        : true;
  realtimeSyncService.setVisibility(visible);
  return { visible };
});
