import { db } from "./firebase";
import { ref, onValue, set as fbSet } from "firebase/database";

// Subscribes to a path and calls `callback(value)` every time it changes,
// including immediately with the current value. Returns an unsubscribe fn.
export function subscribe(path, callback) {
  const r = ref(db, path);
  return onValue(r, (snapshot) => callback(snapshot.val()));
}

// Writes a value to a path. All subscribers (this device and any other
// device pointed at the same Firebase project) receive the update.
export async function save(path, value) {
  await fbSet(ref(db, path), value);
}
