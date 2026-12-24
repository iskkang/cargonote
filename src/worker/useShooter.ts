import { useEffect, useRef, useState } from 'react';
import type { WorkerClient } from './workerClient';
import { enqueueShot, pendingShots } from './offlineQueue';
import { drainShots, sendPhoto } from './sendPhoto';

const rid = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);
export interface Tile { id: string; url: string; containerId: string; slotKey: string; state: 'sending' | 'sent' | 'waiting' | 'failed' }
export const TILE_STATE = { sending: '送信中', sent: '送信済み', waiting: '電波待ち', failed: '送れませんでした' } as const;

/** アルバムから選んだ写真は撮った日時を使う。端末が日時を渡さないときは今の時刻。 */
export function shotTime(f: { lastModified?: number }, now = Date.now()): string {
  return new Date(f.lastModified && f.lastModified > 0 && f.lastModified <= now ? f.lastModified : now).toISOString();
}

/** 撮った写真を1枚ずつ自動で送る。電波がなければ端末に残し、つながったら送り直す。 */
export function useShooter({ client, token, sample, pod = false }: { client: Pick<WorkerClient, 'insertPhoto'>; token: string; sample?: boolean; pod?: boolean }) {
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const known = useRef(new Set<string>());
  const waitingRef = useRef(false);
  waitingRef.current = tiles.some((x) => x.state === 'waiting');
  const chain = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    const up = async () => {
      setOnline(true);
      if (sample) return;
      await drainShots(client, known.current, pod);
      const left = new Set((await pendingShots().catch(() => [])).map((x) => x.id));
      setTiles((ts) => ts.map((x) => (x.state === 'waiting' && !left.has(x.id) ? { ...x, state: 'sent' } : x)));
    };
    const down = () => setOnline(false);
    // 電波はあるのに送れなかった写真も、開いている間は送り直す。
    const id = setInterval(() => { if (navigator.onLine && waitingRef.current) void up(); }, 20000);
    window.addEventListener('online', up); window.addEventListener('offline', down);
    return () => { clearInterval(id); window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, [client, sample, pod]);

  const set = (id: string, state: Tile['state']) => setTiles((ts) => ts.map((x) => (x.id === id ? { ...x, state } : x)));
  // 大きな写真を一度に縮小すると端末が落ちるので、1枚ずつ順に送る。
  function add(files: FileList | null, containerId: string, slotKey: string) {
    for (const f of Array.from(files ?? [])) {
      const id = rid();
      const shot = { token, containerId, slotKey, blob: f, capturedAt: shotTime(f) };
      setTiles((ts) => [{ id, url: URL.createObjectURL(f), containerId, slotKey, state: 'sending' }, ...ts]);
      chain.current = chain.current.then(async () => {
        if (sample) { set(id, 'sent'); return; }
        try { await sendPhoto(client, shot, known.current); set(id, 'sent'); }
        catch {
          try { await enqueueShot({ id, ...shot, status: 'pending' }); set(id, 'waiting'); }
          catch { set(id, 'failed'); }
        }
      });
    }
  }
  return { tiles, online, known, add };
}
