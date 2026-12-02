// IndexedDB keeps the form values and original files together for each announcement.
const NewsFeedbackStore = (() => {
  const storeName = 'feedback';

  function transact(mode, operation) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('peoplehcm-news-feedback', 1);
      let blocked = false;
      open.onblocked = () => {
        blocked = true;
        reject(new Error('Another tab is blocking news feedback storage.'));
      };
      open.onupgradeneeded = () => open.result.createObjectStore(storeName);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        try {
          if (blocked) return;
          const transaction = db.transaction(storeName, mode);
          const request = operation(transaction.objectStore(storeName));
          transaction.oncomplete = () => resolve(request.result);
          transaction.onabort = () => reject(transaction.error || new Error('News feedback storage was interrupted.'));
        } catch (error) {
          reject(error);
        } finally {
          // Closing here lets the current transaction finish before releasing the connection.
          db.close();
        }
      };
    });
  }

  return {
    get: id => transact('readonly', store => store.get(id)),
    save: (id, entry) => transact('readwrite', store => store.put(entry, id))
  };
})();
