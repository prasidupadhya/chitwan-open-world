// After the first visit the finished game starts from the computer and works offline (scripts/build/service-worker.js).
export function keepOffline() {
  if (!globalThis.__PACKED__ || !/^http/.test(location.protocol)) return;
  try {
    navigator.serviceWorker?.register("sw.js").catch(() => {});
  } catch {
    // some embedded pages do not allow it: the game then needs the network each time
  }
}
