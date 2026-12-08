(function (root) {
  "use strict";
  async function access(mode, action) {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("crest-local-backups-v2", 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("copies", { keyPath: ["owner", "id"] }).createIndex("owner", "owner");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("Local backup storage is unavailable"));
    });
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction("copies", mode);
        const request = action(tx.objectStore("copies"));
        tx.oncomplete = () => resolve(request?.result);
        tx.onabort = tx.onerror = () => reject(tx.error || new Error("Local backup storage failed"));
      });
    } finally { db.close(); }
  }
  root.CrestBackupStorage = {
    save: (owner, id, backup) => access("readwrite", store => store.add({ owner, id, backup })),
    list: async owner => (await access("readonly", store => store.index("owner").getAll(owner)))
      .filter(({ backup }) => backup).map(({ id, backup }) => ({ ...backup, localId: id })),
    remove: (owner, id) => access("readwrite", store => store.delete([owner, id])),
    clear: owner => access("readwrite", store => {
      const cursor = store.index("owner").openKeyCursor(owner);
      cursor.onsuccess = () => {
        const row = cursor.result;
        if (row) { store.delete(row.primaryKey); row.continue(); }
      };
    })
  };
  root.CrestProgressDisk = {
    async read(owner, text) {
      const marker = JSON.parse(text || "null");
      if (!marker?.progressRef) return marker || {};
      const record = await access("readonly", store => store.get([owner, marker.progressRef]));
      if (!record?.progress) throw new Error("Missing local progress");
      return JSON.parse(record.progress);
    },
    async write(owner, progress, previous) {
      const ref = previous && JSON.parse(previous)?.progressRef;
      if (progress.length < 750000 && !ref) {
        try {
          localStorage.setItem(owner, progress);
          return progress;
        } catch (error) { if (error?.name !== "QuotaExceededError") throw error; }
      }
      const { theme, accent, uiLanguage } = JSON.parse(progress);
      const id = "progress:" + crypto.randomUUID();
      await access("readwrite", store => store.add({ owner, id, progress }));
      const marker = JSON.stringify({ progressRef: id, theme, accent, uiLanguage });
      try {
        if (localStorage.getItem(owner) !== previous) throw new Error("Progress changed during storage");
        localStorage.setItem(owner, marker);
      } catch (error) {
        await root.CrestBackupStorage.remove(owner, id).catch(() => {});
        throw error;
      }
      return marker;
    },
    prune: (owner, current, previous) => access("readwrite", store => {
      const cursor = store.index("owner").openKeyCursor(owner);
      cursor.onsuccess = () => {
        const row = cursor.result;
        if (!row) return;
        const id = row.primaryKey[1];
        if (id.startsWith("progress:") && id !== current && id !== previous) store.delete(row.primaryKey);
        row.continue();
      };
    })
  };
}(globalThis));
