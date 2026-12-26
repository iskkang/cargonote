export type WorkOrderStatus = 'draft' | 'sent' | 'in_progress' | 'submitted' | 'published';

export interface RequiredPhotoSlot {
  key: string;
  label: string;
  instruction: string;
  required: boolean;
}

export interface TemplateRules {
  container_no_visible?: boolean;
  csc_exempt?: boolean;
  seal_type?: string;
  seal_position?: string;
  flow?: string;
}

export interface WorkTypeTemplate {
  id: string;
  name: string;
  carrier: string | null;
  route: string | null;
  anchorType: string;
  minCount: number;
  warningText: string | null;
  rules: TemplateRules;
  requiredPhotos: RequiredPhotoSlot[];
}

export interface Customer {
  id: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  contact: string | null;
  notes: string | null;
}
export interface WorkOrder {
  id: string; customerId: string; templateId: string; workDate: string | null;
  status: WorkOrderStatus; assigneeName: string | null; assigneeContact: string | null; assigneeEmail: string | null; shipperLabel: string | null;
  plannedContainerType: string | null; plannedContainerCount: number | null;
  bookingNo?: string | null; vessel?: string | null; cutDate?: string | null;
  /** 到着地の住所。ドライバーに見せる言語もここから決める */
  deliveryPlace?: string | null;
  /** 配達書類として CMR も回収するか */
  needCmr?: boolean;
  /** 配達書類をそろえる期限 */
  docsDue?: string | null;
  cargoName?: string | null; cargoQty?: number | null; cargoUnit?: string | null;
}
export interface Container { id: string; workOrderId: string; containerNo: string; sealNo: string | null; workerMemo: string | null; checks?: Record<string, { v: string; note?: string }>; }
export interface Photo {
  id: string; containerId: string; slotKey: string | null;
  originalPath: string | null; displayPath: string | null; thumbPath: string | null;
  fileHash: string; byteSize: number | null; capturedAt: string | null; gpsLat: number | null; gpsLng: number | null;
  status: 'uploaded' | 'soft_deleted';
  /** 受領書・CMR を事務所が目で確認したか。確認の仕組みが無い環境では undefined。 */
  confirmed?: boolean;
}
export interface ShareLink { id: string; workOrderId: string; token: string; kind: 'worker' | 'viewer'; revoked: boolean; }
