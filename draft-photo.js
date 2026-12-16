function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('atelier-flora', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('draft-photos');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transact(mode, run) {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction('draft-photos', mode);
      const request = run(transaction.objectStore('draft-photos'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export function storeDraftPhoto(key, blob) {
  return transact('readwrite', store => store.put(blob, key));
}

export function removeDraftPhoto(key) {
  return transact('readwrite', store => store.delete(key));
}

export async function readDraftPhoto(key) {
  const blob = await transact('readonly', store => store.get(key));
  return blob ? blobToDataUrl(blob) : null;
}

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
