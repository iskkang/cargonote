import { createClient } from '@supabase/supabase-js';
import { linkClient } from '../lib/supabase';

export interface CheckPhoto { id: string; slotKey: string | null; thumb: string | null; display: string | null; capturedAt: string | null; state: 'pending' | 'sent' | 'excluded'; reason: string | null }
export interface CheckJob { nos: string[]; bookingNo: string | null; cargoName: string | null; cargoQty: number | null; cargoUnit: string | null; workerToken: string | null; photos: CheckPhoto[] }
export type OpenResult = { state: 'ok'; key: string } | { state: 'wrong' | 'locked' | 'invalid' | 'format' };
export interface CheckClient {
  /** new: まだだれも開いていない / set: 暗証番号が決まっている / null: リンクが無い */
  status(token: string): Promise<'new' | 'set' | null>;
  open(token: string, pin: string): Promise<OpenResult>;
  list(key: string): Promise<CheckJob | null>;
  decide(key: string, send: string[], exclude: { id: string; reason: string }[]): Promise<void>;
  urls(key: string, paths: string[]): Promise<Record<string, string>>;
}

async function rpc<T>(name: string, params: Record<string, unknown>): Promise<T> {
  const { data, error } = await linkClient.rpc(name, params);
  if (error) throw new Error(error.message);
  return data as T;
}
const s = (v: unknown) => (typeof v === 'string' ? v : null);

/** 写真ファイルは、鍵をヘッダーに付けた通信だけが読める。鍵ごとに1つ作って使い回す。 */
let files: { key: string; client: ReturnType<typeof createClient> } | null = null;
function filesFor(key: string) {
  if (files?.key !== key) files = { key, client: createClient(
    (import.meta.env.VITE_SUPABASE_URL as string) || 'https://placeholder.supabase.co', (import.meta.env.VITE_SUPABASE_ANON_KEY as string) || 'placeholder-anon-key',
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'concheck-check' }, global: { headers: { 'x-check-key': key } } }) };
  return files.client.storage.from('captures');
}

export const supabaseCheckClient: CheckClient = {
  status: (token) => rpc('check_status', { p_token: token }),
  open: (token, pin) => rpc('check_open', { p_token: token, p_pin: pin }),
  async list(key) {
    const d = await rpc<Record<string, unknown> | null>('check_list', { p_key: key });
    return d && {
      nos: (d.nos as string[]) ?? [], bookingNo: s(d.booking_no), cargoName: s(d.cargo_name), cargoQty: typeof d.cargo_qty === 'number' ? d.cargo_qty : null, cargoUnit: s(d.cargo_unit), workerToken: s(d.worker_token),
      photos: (d.photos as Record<string, unknown>[]).map((p) => ({ id: String(p.id), slotKey: s(p.slot_key), thumb: s(p.thumb), display: s(p.display), capturedAt: s(p.captured_at), state: p.state as CheckPhoto['state'], reason: s(p.reason) })),
    };
  },
  async decide(key, send, exclude) { await rpc('check_decide', { p_key: key, p_send: send, p_exclude: exclude }); },
  async urls(key, paths) {
    if (!paths.length) return {};
    const { data, error } = await filesFor(key).createSignedUrls(paths, 3600);
    if (error) throw new Error(error.message);
    return Object.fromEntries((data ?? []).filter((d) => d.path && d.signedUrl).map((d) => [d.path as string, d.signedUrl as string]));
  },
};
