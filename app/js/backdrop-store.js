// 背景图持久化：图片 Blob 存在 IndexedDB，localStorage 只保存文件名等元数据。
// 与 main.js 里的自定义字体记忆分开建库，避免互相影响版本。

const DB_NAME = 'mojian-backdrop';
const DB_VERSION = 1;
const STORE = 'images';
const KEY = 'custom';

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run(db, mode, fn) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    let result;
    try {
      result = fn(store);
    } catch (err) {
      db.close();
      reject(err);
      return;
    }
    tx.oncomplete = () => {
      db.close();
      resolve(result && 'result' in result ? result.result : result);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error || new Error('背景图存储事务中止'));
    };
  });
}

export async function saveBackdropBlob(blob, name, type) {
  try {
    const db = await openDb();
    await run(db, 'readwrite', (store) => store.put({
      blob, name, type: type || blob.type || '', time: Date.now(),
    }, KEY));
    return true;
  } catch {
    return false;
  }
}

export async function loadBackdropBlob() {
  try {
    const db = await openDb();
    const value = await run(db, 'readonly', (store) => store.get(KEY));
    return value || null;
  } catch {
    return null;
  }
}

export async function deleteBackdropBlob() {
  try {
    const db = await openDb();
    await run(db, 'readwrite', (store) => store.delete(KEY));
    return true;
  } catch {
    return false;
  }
}
