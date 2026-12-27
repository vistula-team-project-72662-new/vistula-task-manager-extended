const workerUrl = new URL("./api-worker.js", import.meta.url);

/** Register the worker and wait until this page is controlled by it. */
export async function enableTaskApi() {
  if (!("serviceWorker" in navigator)) throw new Error("Service Workers require HTTPS or localhost and a supported browser.");
  await navigator.serviceWorker.register(workerUrl, { type: "module", updateViaCache: "none" });
  const isControlled = () => navigator.serviceWorker.controller?.scriptURL === workerUrl.href;
  if (!isControlled()) {
    await new Promise((resolve, reject) => {
      const finish = () => {
        if (!isControlled()) return;
        clearTimeout(timeout);
        navigator.serviceWorker.removeEventListener("controllerchange", finish);
        resolve();
      };
      const timeout = setTimeout(() => {
        navigator.serviceWorker.removeEventListener("controllerchange", finish);
        reject(new Error("The API worker did not activate. Reload the page and try again."));
      }, 15000);
      navigator.serviceWorker.addEventListener("controllerchange", finish);
      finish();
    });
  }
  return new URL("./api/", import.meta.url);
}
