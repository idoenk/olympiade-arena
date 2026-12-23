/**
 * IndexedDB persistence layer for Story & Drawing Studio and 3D Car Snapshots.
 * Keeps large canvas PNG data URLs and multi-page storybooks outside localStorage's 5 MB quota.
 */

const DB_NAME = "oaStoryStudioV1";
const DB_VERSION = 1;
const STORE_BOOKS = "books";
const STORE_PAGES = "pages";
const STORE_SNAPSHOTS = "carSnapshots";

const memoryFallback = {
  books: new Map(),
  pages: new Map(),
  carSnapshots: new Map()
};

function openDb() {
  if (typeof indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_BOOKS)) {
          db.createObjectStore(STORE_BOOKS, { keyPath: "playerId" });
        }
        if (!db.objectStoreNames.contains(STORE_PAGES)) {
          const pagesStore = db.createObjectStore(STORE_PAGES, { keyPath: "id" });
          pagesStore.createIndex("byPlayer", "playerId", { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
          db.createObjectStore(STORE_SNAPSHOTS, { keyPath: "playerId" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function txRequest(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IndexedDB request failed"));
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("IndexedDB transaction failed"));
    tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction aborted"));
  });
}

function makeId(prefix = "pg") {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function createDefaultPage(playerId, index = 1) {
  const now = Date.now();
  return {
    id: makeId("pg"),
    playerId,
    title: `Halaman ${index}`,
    bgId: "track",
    drawingDataUrl: "",
    stickers: [],
    caption: "",
    updatedAt: now
  };
}

export class StoryStore {
  constructor() {
    this._dbPromise = null;
  }

  async _db() {
    if (!this._dbPromise) {
      this._dbPromise = openDb();
    }
    return this._dbPromise;
  }

  async getCarSnapshot(playerId) {
    if (!playerId) return null;
    const db = await this._db();
    if (!db) {
      return memoryFallback.carSnapshots.get(playerId) || null;
    }
    try {
      const tx = db.transaction(STORE_SNAPSHOTS, "readonly");
      const rec = await txRequest(tx.objectStore(STORE_SNAPSHOTS).get(playerId));
      return rec || null;
    } catch {
      return memoryFallback.carSnapshots.get(playerId) || null;
    }
  }

  async saveCarSnapshot(playerId, dataUrl) {
    if (!playerId || typeof dataUrl !== "string" || !dataUrl) return null;
    const record = {
      playerId,
      dataUrl,
      updatedAt: Date.now()
    };
    memoryFallback.carSnapshots.set(playerId, record);
    const db = await this._db();
    if (!db) return record;
    try {
      const tx = db.transaction(STORE_SNAPSHOTS, "readwrite");
      tx.objectStore(STORE_SNAPSHOTS).put(record);
      await txDone(tx);
    } catch {
      // Keep memory fallback if storage quota is restricted
    }
    return record;
  }

  async getBookWithPages(playerId) {
    if (!playerId) return { book: null, pages: [] };
    const db = await this._db();
    if (!db) {
      let book = memoryFallback.books.get(playerId);
      if (!book) {
        const firstPage = createDefaultPage(playerId, 1);
        memoryFallback.pages.set(firstPage.id, firstPage);
        book = {
          playerId,
          title: "Buku Cerita Balapanku",
          pageIds: [firstPage.id],
          updatedAt: Date.now()
        };
        memoryFallback.books.set(playerId, book);
      }
      const pages = book.pageIds
        .map((id) => memoryFallback.pages.get(id))
        .filter(Boolean);
      return { book, pages };
    }

    try {
      const tx = db.transaction([STORE_BOOKS, STORE_PAGES], "readonly");
      const bookStore = tx.objectStore(STORE_BOOKS);
      const pageStore = tx.objectStore(STORE_PAGES);
      const book = await txRequest(bookStore.get(playerId));
      const allPlayerPages = await txRequest(pageStore.index("byPlayer").getAll(playerId));
      await txDone(tx);

      if (!book || !Array.isArray(book.pageIds) || book.pageIds.length === 0) {
        const firstPage = allPlayerPages[0] || createDefaultPage(playerId, 1);
        const newBook = {
          playerId,
          title: book?.title || "Buku Cerita Balapanku",
          pageIds: allPlayerPages.length > 0 ? allPlayerPages.map((p) => p.id) : [firstPage.id],
          updatedAt: Date.now()
        };
        const writeTx = db.transaction([STORE_BOOKS, STORE_PAGES], "readwrite");
        writeTx.objectStore(STORE_BOOKS).put(newBook);
        if (allPlayerPages.length === 0) {
          writeTx.objectStore(STORE_PAGES).put(firstPage);
        }
        await txDone(writeTx);
        return {
          book: newBook,
          pages: allPlayerPages.length > 0 ? allPlayerPages : [firstPage]
        };
      }

      const byId = new Map(allPlayerPages.map((p) => [p.id, p]));
      const ordered = book.pageIds.map((id) => byId.get(id)).filter(Boolean);
      if (ordered.length === 0) {
        const fallbackPage = createDefaultPage(playerId, 1);
        book.pageIds = [fallbackPage.id];
        await this.savePage(fallbackPage);
        await this.saveBook(book);
        return { book, pages: [fallbackPage] };
      }
      return { book, pages: ordered };
    } catch {
      const firstPage = createDefaultPage(playerId, 1);
      return {
        book: {
          playerId,
          title: "Buku Cerita Balapanku",
          pageIds: [firstPage.id],
          updatedAt: Date.now()
        },
        pages: [firstPage]
      };
    }
  }

  async saveBook(book) {
    if (!book || !book.playerId) return null;
    const clean = {
      playerId: book.playerId,
      title: String(book.title || "Buku Cerita Balapanku").slice(0, 60),
      pageIds: Array.isArray(book.pageIds) ? book.pageIds.slice() : [],
      updatedAt: Date.now()
    };
    memoryFallback.books.set(clean.playerId, clean);
    const db = await this._db();
    if (!db) return clean;
    try {
      const tx = db.transaction(STORE_BOOKS, "readwrite");
      tx.objectStore(STORE_BOOKS).put(clean);
      await txDone(tx);
    } catch {
      // Ignore quota errors
    }
    return clean;
  }

  async savePage(page) {
    if (!page || !page.id || !page.playerId) return null;
    const clean = {
      id: page.id,
      playerId: page.playerId,
      title: String(page.title || "Halaman").slice(0, 40),
      bgId: String(page.bgId || "track"),
      drawingDataUrl: typeof page.drawingDataUrl === "string" ? page.drawingDataUrl : "",
      stickers: Array.isArray(page.stickers) ? page.stickers.slice(0, 40) : [],
      caption: String(page.caption || "").slice(0, 400),
      updatedAt: Date.now()
    };
    memoryFallback.pages.set(clean.id, clean);
    const db = await this._db();
    if (!db) return clean;
    try {
      const tx = db.transaction(STORE_PAGES, "readwrite");
      tx.objectStore(STORE_PAGES).put(clean);
      await txDone(tx);
    } catch {
      // Ignore quota errors
    }
    return clean;
  }

  async createPage(playerId, book) {
    const nextNum = (book?.pageIds?.length || 0) + 1;
    const page = createDefaultPage(playerId, nextNum);
    await this.savePage(page);
    const nextBook = {
      playerId,
      title: book?.title || "Buku Cerita Balapanku",
      pageIds: [...(book?.pageIds || []), page.id],
      updatedAt: Date.now()
    };
    await this.saveBook(nextBook);
    return { book: nextBook, page };
  }

  async deletePage(playerId, book, pageId) {
    if (!book || !Array.isArray(book.pageIds) || book.pageIds.length <= 1) {
      return { book, deleted: false };
    }
    const nextIds = book.pageIds.filter((id) => id !== pageId);
    const nextBook = {
      ...book,
      pageIds: nextIds,
      updatedAt: Date.now()
    };
    memoryFallback.pages.delete(pageId);
    await this.saveBook(nextBook);
    const db = await this._db();
    if (db) {
      try {
        const tx = db.transaction(STORE_PAGES, "readwrite");
        tx.objectStore(STORE_PAGES).delete(pageId);
        await txDone(tx);
      } catch {
        // Ignore
      }
    }
    return { book: nextBook, deleted: true };
  }

  async deletePlayerData(playerId) {
    if (!playerId) return;
    memoryFallback.books.delete(playerId);
    memoryFallback.carSnapshots.delete(playerId);
    for (const [id, page] of memoryFallback.pages.entries()) {
      if (page.playerId === playerId) memoryFallback.pages.delete(id);
    }
    const db = await this._db();
    if (!db) return;
    try {
      const tx = db.transaction([STORE_BOOKS, STORE_PAGES, STORE_SNAPSHOTS], "readwrite");
      tx.objectStore(STORE_BOOKS).delete(playerId);
      tx.objectStore(STORE_SNAPSHOTS).delete(playerId);
      const pageStore = tx.objectStore(STORE_PAGES);
      const pages = await txRequest(pageStore.index("byPlayer").getAllKeys(playerId));
      for (const key of pages) {
        pageStore.delete(key);
      }
      await txDone(tx);
    } catch {
      // Ignore
    }
  }
}
