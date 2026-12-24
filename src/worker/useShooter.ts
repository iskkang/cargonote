import { useEffect, useRef, useState } from 'react';
import { isPod } from '../domain/pod';
import type { WorkerClient } from './workerClient';
import { draftShots, dropShot, enqueueShot, pendingShots } from './offlineQueue';
import { drainShots, sendPhoto, type Shot } from './sendPhoto';

const rid = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);
/** ready: 撮ったがまだ送っていない。waiting: 送ろうとしたが電波がなく、端末に残っている。 */
export interface Tile { id: string; url: string; containerId: string; slotKey: string; state: 'ready' | 'sending' | 'sent' | 'waiting' | 'failed' }
export const TILE_STATE = { ready: '未送信', sending: '送信中', sent: '送信済み', waiting: '電波待ち', failed: '送れませんでした' } as const;
export interface SendResult { sent: number; left: number }

/** アルバムから選んだ写真は撮った日時を使う。端末が日時を渡さないときは今の時刻。 */
export function shotTime(f: { lastModified?: number }, now = Date.now()): string {
  return new Date(f.lastModified && f.lastModified > 0 && f.lastModified <= now ? f.lastModified : now).toISOString();
}

/**
 * 撮った写真をためておき、「送信する」で1枚ずつ送る。
 * カメラを開いた拍子にページが読み直されることがあるので、送る前の写真も端末に控えておく。
 */
export function useShooter({ client, token, sample, pod = false }: { client: Pick<WorkerClient, 'insertPhoto'>; token: string; sample?: boolean; pod?: boolean }) {
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const known = useRef(new Set<string>());
  const shots = useRef(new Map<string, Shot>());
  const now = useRef<Tile[]>([]);
  now.current = tiles;
  const sending = useRef(false);

  const resend = useRef(async () => {});
  resend.current = async () => {
    if (sample || sending.current) return;
    await drainShots(client, known.current, pod);
    const left = new Set((await pendingShots().catch(() => [])).map((x) => x.id));
    setTiles((ts) => ts.map((x) => (x.state === 'waiting' && !left.has(x.id) ? { ...x, state: 'sent' } : x)));
  };

  useEffect(() => {
    if (sample) return;
    let off = false;
    draftShots(token).then((ds) => {
      if (off) return;
      const mine = ds.filter((d) => isPod(d.slotKey) === pod && !now.current.some((x) => x.id === d.id));
      mine.forEach((d) => shots.current.set(d.id, d));
      if (mine.length) setTiles((ts) => [...ts, ...mine.map((d) => ({ id: d.id, url: URL.createObjectURL(d.blob), containerId: d.containerId, slotKey: d.slotKey, state: 'ready' as const }))]);
    }).catch(() => {});
    return () => { off = true; };
  }, [token, sample, pod]);

  useEffect(() => {
    const up = () => { setOnline(true); void resend.current(); };
    const down = () => setOnline(false);
    // 送ろうとして残った写真は、開いている間は送り直す。
    const id = setInterval(() => { if (navigator.onLine && now.current.some((x) => x.state === 'waiting')) void resend.current(); }, 20000);
    const leave = (e: BeforeUnloadEvent) => { if (now.current.some((x) => x.state === 'ready' || x.state === 'sending')) e.preventDefault(); };
    window.addEventListener('online', up); window.addEventListener('offline', down); window.addEventListener('beforeunload', leave);
    return () => { clearInterval(id); window.removeEventListener('online', up); window.removeEventListener('offline', down); window.removeEventListener('beforeunload', leave); };
  }, []);

  const set = (id: string, state: Tile['state']) => setTiles((ts) => ts.map((x) => (x.id === id ? { ...x, state } : x)));

  function add(files: FileList | null, containerId: string, slotKey: string) {
    for (const f of Array.from(files ?? [])) {
      const id = rid();
      const shot = { token, containerId, slotKey, blob: f, capturedAt: shotTime(f) };
      shots.current.set(id, shot);
      setTiles((ts) => [{ id, url: URL.createObjectURL(f), containerId, slotKey, state: 'ready' }, ...ts]);
      if (!sample) enqueueShot({ id, ...shot, status: 'draft' }).catch(() => {});
    }
  }
  function remove(id: string) {
    shots.current.delete(id);
    setTiles((ts) => ts.filter((x) => x.id !== id || x.state === 'sending' || x.state === 'sent'));
    if (!sample) dropShot(id).catch(() => {});
  }

  /** まだ届いていない写真をすべて送る。大きな写真を一度に縮小すると端末が落ちるので、順に送る。 */
  async function send(onStep?: (i: number, n: number) => void): Promise<SendResult> {
    if (sending.current) return { sent: 0, left: 0 };
    sending.current = true;
    const list = now.current.filter((x) => x.state !== 'sent' && x.state !== 'sending' && shots.current.has(x.id)).reverse();
    let ok = 0;
    try {
      for (const [i, x] of list.entries()) {
        const shot = shots.current.get(x.id)!;
        onStep?.(i + 1, list.length); set(x.id, 'sending');
        try {
          if (!sample) { await sendPhoto(client, shot, known.current); await dropShot(x.id).catch(() => {}); }
          shots.current.delete(x.id); set(x.id, 'sent'); ok++;
        } catch {
          try { await enqueueShot({ id: x.id, ...shot, status: 'pending' }); set(x.id, 'waiting'); }
          catch { set(x.id, 'failed'); }
        }
      }
    } finally { sending.current = false; }
    return { sent: ok, left: list.length - ok };
  }
  return { tiles, online, known, add, remove, send };
}
