import { makeVariants } from '../lib/image';
import { sha256Hex } from '../lib/hash';
import { supabase } from '../lib/supabase';
import type { WorkerClient } from './workerClient';
import { uploadSlotPhoto } from './uploadPhoto';
import { markShotUploaded, pendingShots } from './offlineQueue';

export interface Shot { token: string; containerId: string; slotKey: string; blob: Blob; capturedAt: string }

/** 1枚を縮小して送る。撮影日時は送信時ではなく撮った時のものを残す。 */
export async function sendPhoto(client: WorkerClient, s: Shot, known?: Set<string>): Promise<void> {
  await uploadSlotPhoto(s.blob, { slotKey: s.slotKey, containerId: s.containerId }, {
    makeVariants, sha256Hex,
    storage: { upload: (path, body, opts) => supabase.storage.from('captures').upload(path, body, opts) },
    insertPhoto: async (p) => {
      const key = `${p.containerId}:${p.slotKey}:${p.fileHash}`;
      if (known?.has(key)) return;
      await client.insertPhoto(s.token, p);
      known?.add(key);
    },
    now: () => s.capturedAt,
  });
}

let draining: Promise<void> | null = null;
/** 電波がなくて残った写真を送り直す。同時に二重で走らせない。 */
export function drainShots(client: WorkerClient, known?: Set<string>): Promise<void> {
  return (draining ??= (async () => {
    for (const it of await pendingShots().catch(() => [])) {
      try { await sendPhoto(client, it, known); await markShotUploaded(it.id); } catch { /* 次につながったときに送る */ }
    }
  })().finally(() => { draining = null; }));
}
