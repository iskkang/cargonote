import type { AdminRepo, NewPhoto } from '../admin/repo';
import { POD } from '../domain/pod';
import { linkClient } from '../lib/supabase';

export interface DriverCargo { id: string; no: string; cargo: number; doc: number; cmr: number }
export interface DriverJob { needCmr: boolean; place: string | null; bookingNo: string | null; cargoName: string | null; cargoQty: number | null; cargoUnit: string | null; containers: DriverCargo[] }
export interface DriverClient {
  bootstrap(token: string): Promise<DriverJob | null>;
  insertPhoto(token: string, p: NewPhoto): Promise<void>;
}

type RpcFn = (name: string, params: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
const s = (v: unknown) => (typeof v === 'string' ? v : null);

export function createSupabaseDriverClient(rpc: RpcFn = (n, p) => linkClient.rpc(n, p) as unknown as ReturnType<RpcFn>): DriverClient {
  return {
    async bootstrap(token) {
      const { data, error } = await rpc('driver_bootstrap', { p_token: token });
      if (error) throw new Error(error.message);
      if (!data) return null;
      const d = data as Record<string, unknown> & { containers?: Record<string, unknown>[] };
      return {
        needCmr: d.need_cmr === true, place: s(d.delivery_place), bookingNo: s(d.booking_no), cargoName: s(d.cargo_name), cargoQty: typeof d.cargo_qty === 'number' ? d.cargo_qty : null, cargoUnit: s(d.cargo_unit),
        containers: (d.containers ?? []).map((c) => ({ id: String(c.id), no: s(c.container_no) ?? '', cargo: Number(c.cargo) || 0, doc: Number(c.doc) || 0, cmr: Number(c.cmr) || 0 })),
      };
    },
    async insertPhoto(token, p) {
      const { error } = await rpc('driver_insert_photo', {
        p_token: token, p_container_id: p.containerId, p_slot_key: p.slotKey,
        p_display_path: p.displayPath, p_thumb_path: p.thumbPath, p_file_hash: p.fileHash,
        p_byte_size: p.byteSize, p_captured_at: p.capturedAt,
      });
      if (error) throw new Error(error.message);
    },
  };
}

export function createInMemoryDriverClient(repo: AdminRepo): DriverClient {
  return {
    async bootstrap(token) {
      const id = await repo.getDriverOrderId(token);
      const r = id ? await repo.getWorkOrderReview(id) : null;
      if (!r) return null;
      const n = (ps: { slotKey: string | null }[], k: string) => ps.filter((p) => p.slotKey === k).length;
      const o = r.order;
      return {
        needCmr: !!o.needCmr, place: o.deliveryPlace ?? null, bookingNo: o.bookingNo ?? null, cargoName: o.cargoName ?? null, cargoQty: o.cargoQty ?? null, cargoUnit: o.cargoUnit ?? null,
        containers: r.containers.map((c) => ({ id: c.container.id, no: c.container.containerNo, cargo: n(c.photos, POD.cargo), doc: n(c.photos, POD.doc), cmr: n(c.photos, POD.cmr) })),
      };
    },
    async insertPhoto(_token, p) { await repo.insertPhoto(p); },
  };
}
