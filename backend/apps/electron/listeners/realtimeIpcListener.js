const { BrowserWindow } = require("electron");
const realtimeEvents = require("../../../packages/events/realtimeEvents");

realtimeEvents.on("entitiesChanged", (payload) => {
  try {
    for (const win of BrowserWindow.getAllWindows()) {
      if (win && !win.isDestroyed()) {
        win.webContents.send("realtime:entities-changed", payload);
      }
    }
  } catch (error) {
    console.error("realtime:entities-changed IPC send error", error);
  }
});
