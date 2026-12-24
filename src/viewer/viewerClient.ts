import type { AdminRepo } from '../admin/repo';
import type { ViewerManifest } from '../domain/viewer';
import { linkClient } from '../lib/supabase';

export interface ViewerClient {
  bootstrap(token: string): Promise<ViewerManifest | null>;
  /** 受信したときに記録した値と受信日時。見本では使わない。 */
  verify?(token: string): Promise<Received[]>;
}
export interface Received { hash: string; receivedAt: string }

type RpcFn = (name: string, params: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;

export function createSupabaseViewerClient(rpc: RpcFn = (n, p) => linkClient.rpc(n, p) as unknown as ReturnType<RpcFn>): ViewerClient {
  return {
    async bootstrap(token) {
      const { data, error } = await rpc('viewer_bootstrap', { p_token: token });
      if (error) throw new Error(error.message);
      return (data ?? null) as ViewerManifest | null;
    },
    async verify(token) {
      const { data, error } = await rpc('viewer_verify', { p_token: token });
      if (error) throw new Error(error.message);
      return ((data ?? []) as { hash: string; received_at: string }[]).map((r) => ({ hash: r.hash, receivedAt: r.received_at }));
    },
  };
}

export function createInMemoryViewerClient(repo: AdminRepo): ViewerClient {
  return { bootstrap: (token) => repo.getViewerManifest(token) };
}
