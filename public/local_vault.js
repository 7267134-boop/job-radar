// Local-First IndexedDB PDF Vault: PDF binaries stay 100% on the user's own device (0 server storage, 0 R2 needed)
(function (global) {
  const DB_NAME = "JobRadarLocalVaultV6";
  const STORE = "pdfs";

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function savePdfLocal(id, filename, arrayBuffer) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put({ id, filename, blob: new Blob([arrayBuffer], { type: "application/pdf" }), savedAt: Date.now() });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getPdfLocal(id) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function deletePdfLocal(id) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function hasPdfLocal(id) {
    const rec = await getPdfLocal(id);
    return Boolean(rec && rec.blob);
  }

  global.LocalPdfVault = { savePdfLocal, getPdfLocal, deletePdfLocal, hasPdfLocal };
})(typeof window !== "undefined" ? window : globalThis);
