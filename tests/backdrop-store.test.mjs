import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deleteBackdropBlob, loadBackdropBlob, saveBackdropBlob,
} from '../app/js/backdrop-store.js';

// 极简内存版 IndexedDB，只覆盖 backdrop-store.js 用到的接口。
class FakeRequest {
  constructor() {
    this.result = undefined;
    this.error = null;
    this.onsuccess = null;
    this.onerror = null;
    this.onupgradeneeded = null;
  }
}

class FakeStore {
  constructor(map) { this.map = map; }

  put(value, key) {
    const req = new FakeRequest();
    this.map.set(key, value);
    req.result = key;
    return req;
  }

  get(key) {
    const req = new FakeRequest();
    req.result = this.map.get(key);
    return req;
  }

  delete(key) {
    const req = new FakeRequest();
    this.map.delete(key);
    req.result = undefined;
    return req;
  }
}

class FakeDb {
  constructor() {
    this.map = new Map();
    this.closed = false;
    this.objectStoreNames = { contains: () => false };
  }

  createObjectStore() {
    this.objectStoreNames = { contains: () => true };
  }

  transaction() {
    const tx = {
      oncomplete: null,
      onerror: null,
      onabort: null,
      objectStore: () => new FakeStore(this.map),
    };
    queueMicrotask(() => tx.oncomplete && tx.oncomplete());
    return tx;
  }

  close() { this.closed = true; }
}

function installFakeIndexedDB({ failOpen = false } = {}) {
  const databases = new Map();
  globalThis.indexedDB = {
    open(name) {
      const req = new FakeRequest();
      queueMicrotask(() => {
        if (failOpen) {
          req.error = new Error('配额不足');
          req.onerror && req.onerror();
          return;
        }
        let db = databases.get(name);
        if (!db) {
          db = new FakeDb();
          databases.set(name, db);
          req.result = db;
          req.onupgradeneeded && req.onupgradeneeded();
        } else {
          req.result = db;
        }
        req.onsuccess && req.onsuccess();
      });
      return req;
    },
  };
  return {
    databases,
    restore() { delete globalThis.indexedDB; },
  };
}

test('背景图存取：保存、读取、删除', async () => {
  const fake = installFakeIndexedDB();
  try {
    const blob = { size: 2048, type: 'image/png' };
    assert.equal(await saveBackdropBlob(blob, 'qa.png', 'image/png'), true);

    const saved = await loadBackdropBlob();
    assert.equal(saved.name, 'qa.png');
    assert.equal(saved.type, 'image/png');
    assert.equal(saved.blob.size, 2048);

    assert.equal(await deleteBackdropBlob(), true);
    assert.equal(await loadBackdropBlob(), null);
  } finally {
    fake.restore();
  }
});

test('背景图存取：数据库打不开时安全降级', async () => {
  const fake = installFakeIndexedDB({ failOpen: true });
  try {
    assert.equal(await saveBackdropBlob({ size: 1 }, 'x.png', 'image/png'), false);
    assert.equal(await loadBackdropBlob(), null);
    assert.equal(await deleteBackdropBlob(), false);
  } finally {
    fake.restore();
  }
});
