/* ============================================================
   Firebase bridge — exposes window.Cloud for app.js
   ------------------------------------------------------------
   - Firestore : everything — transaction records AND receipt/document
                 photos (stored inline as data URIs in the same document).
   - No Firebase Storage is used.
   - No authentication (open access — protect via project rules).

   Everything is stored in Firestore; nothing is kept on the device.
   Without window.FIREBASE_CONFIG (or if Firebase can't load) the app
   fires "cloud-failed" and refuses to save.
   ============================================================ */
const cfg = window.FIREBASE_CONFIG || {};
const configured = !!(cfg.apiKey && cfg.projectId);

window.Cloud = { enabled: false };

if (configured) {
  try {
    const base = "https://www.gstatic.com/firebasejs/10.12.5/";
    const [appMod, fs] = await Promise.all([
      import(base + "firebase-app.js"),
      import(base + "firebase-firestore.js"),
    ]);

    const app = appMod.initializeApp(cfg);
    const db = fs.getFirestore(app);
    const col = fs.collection(db, "transactions");

    window.Cloud = {
      enabled: true,

      // Real-time subscription to all transactions (newest first).
      subscribe(cb, onError) {
        const q = fs.query(col, fs.orderBy("createdAt", "desc"));
        return fs.onSnapshot(
          q,
          snap => cb(snap.docs.map(d => d.data())),
          err => { console.error("[Cloud] subscribe error:", err); if (onError) onError(err); }
        );
      },

      // One-off fetch of all transactions (for pull-to-refresh).
      async refresh() {
        const q = fs.query(col, fs.orderBy("createdAt", "desc"));
        const snap = await fs.getDocs(q);
        return snap.docs.map(d => d.data());
      },

      // Fetch one transaction by id (null if it doesn't exist).
      async get(id) {
        const snap = await fs.getDoc(fs.doc(col, id));
        return snap.exists() ? snap.data() : null;
      },

      // Hand out the next transaction number atomically, so two phones can
      // never get the same one. The counter lives in transactions/_counter;
      // it has no createdAt, so the lists (ordered by createdAt) never show it.
      // atLeast seeds it from the highest number already in use.
      async nextTxnSeq(atLeast = 0) {
        const ref = fs.doc(col, "_counter");
        return fs.runTransaction(db, async (tx) => {
          const snap = await tx.get(ref);
          const cur = snap.exists() ? Number(snap.data().seq) || 0 : 0;
          const next = Math.max(cur, atLeast) + 1;
          tx.set(ref, { id: "_counter", seq: next });
          return next;
        });
      },

      // Read the latest copy of a record, let fn(current | null) build the new
      // one, and write it, all in one transaction: if another phone saves in
      // between, Firestore re-runs fn on the newer copy. fn may throw to refuse.
      // (Firestore caps a document at ~1 MB, so photos are compressed small.)
      async change(id, fn) {
        const ref = fs.doc(col, id);
        return fs.runTransaction(db, async (tx) => {
          const snap = await tx.get(ref);
          const next = fn(snap.exists() ? snap.data() : null);
          tx.set(ref, next);
          return next;
        });
      },

      async remove(id) {
        await fs.deleteDoc(fs.doc(col, id));
      },

      // Delete a request only while it's still unsubmitted.
      async removeDraft(id) {
        const ref = fs.doc(col, id);
        await fs.runTransaction(db, async (tx) => {
          const snap = await tx.get(ref);
          if (!snap.exists()) return;
          if (snap.data().status !== "draft") throw { code: "submitted" };
          tx.delete(ref);
        });
      },
    };

    window.dispatchEvent(new Event("cloud-ready"));
    console.info("[Cloud] Firebase enabled.");
  } catch (err) {
    console.error("[Cloud] Firebase init failed:", err);
    window.Cloud = { enabled: false, failed: true };
    window.dispatchEvent(new Event("cloud-failed"));
  }
} else {
  // The app is cloud-only; without a config nothing can be saved.
  window.Cloud.failed = true;
  window.addEventListener("DOMContentLoaded", () => window.dispatchEvent(new Event("cloud-failed")));
}
