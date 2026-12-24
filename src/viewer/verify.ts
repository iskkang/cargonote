import { sha256Hex } from '../lib/hash';
import type { Received } from './viewerClient';

export type Verified = { state: 'same'; receivedAt: string } | { state: 'different' } | { state: 'unknown' };

const load = async (url: string) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  return r.blob();
};

/** いま表示している写真そのものから値を計算し、受信時の記録と比べる。レポートに書かれた値は信用しない。 */
export async function verifyPhotos(urls: string[], received: Received[], get: (url: string) => Promise<Blob> = load, hash: (b: Blob) => Promise<string> = sha256Hex): Promise<Record<string, Verified>> {
  const known = new Map(received.map((r) => [r.hash, r.receivedAt]));
  const out: Record<string, Verified> = {};
  const queue = [...new Set(urls)];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let url = queue.shift(); url; url = queue.shift()) {
      try {
        const at = known.get(await hash(await get(url)));
        out[url] = at ? { state: 'same', receivedAt: at } : { state: 'different' };
      } catch { out[url] = { state: 'unknown' }; }
    }
  }));
  return out;
}
