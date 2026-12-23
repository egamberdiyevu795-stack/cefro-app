/** The owner's prepared answers, kept on this device (IndexedDB: sound is too big for localStorage). Never uploaded. */
export type SavedReply = { id: number; name: string; data: ArrayBuffer; text: string };

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("cefro-voice", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("kept");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("kept", mode);
      const request = work(tx.objectStore("kept"));
      tx.oncomplete = () => {
        db.close();
        resolve(request.result);
      };
      tx.onerror = tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}

export const readReplies = async (): Promise<SavedReply[]> => ((await run("readonly", (s) => s.get("replies"))) as SavedReply[] | undefined) ?? [];
export const keepReplies = async (replies: SavedReply[]): Promise<void> => void (await run("readwrite", (s) => s.put(replies, "replies")));
