/**
 * 撮影スロットの表示文(日本語)。
 *
 * ■ なぜ保存された文字列を使わないのか
 * 写真とテンプレートには、撮影した時点の label / instruction が文字列として
 * 保存されている。テンプレートを日本語に直しても、それ以前に作られた作業と
 * 写真は韓国語の文字列を抱えたままである。実際、2026-08 の検品画面に
 * 「빈 컨테이너」「씰 근접」がそのまま出ていた。
 *
 * そこで表示は必ず key から引く。key は写真と紐づく識別子なので変わらない。
 * 見つからない key(将来テンプレートが増えた場合)だけ、保存された文字列に戻す。
 */
const TEXT: Record<string, { label: string; instruction: string }> = {
  free: { label: '作業写真', instruction: '' },
  empty: { label: '空コンテナ', instruction: '番号が見えるように' },
  half: { label: '半積み', instruction: '番号が見えるように' },
  full: { label: '満載', instruction: '番号が見えるように' },
  shoring: { label: 'ショアリング・固縛後', instruction: '角材・ラッシングが分かるように' },
  one_door: { label: '片扉閉鎖', instruction: '番号全体が見えるように' },
  sealed: { label: '封印完了(両扉)', instruction: '両扉とシールの位置が分かるように' },
  seal: { label: 'シール接写', instruction: 'シール番号が読み取れるように' },
  csc: { label: 'CSC プレート', instruction: 'プレートの文字が読めるように' },
  dv_closed: { label: '到着時の扉', instruction: '番号と両扉が見えるように' },
  dv_seal: { label: '到着時のシール', instruction: '切る前に番号が読めるように' },
  dv_open: { label: '開扉直後', instruction: '荷物に触る前の状態' },
  dv_empty: { label: '取り出し後の庫内', instruction: '残荷がなく、床と壁が見えるように' },
  wh_arrival: { label: '貨物の外装', instruction: '二面以上が見えるように' },
  wh_quantity: { label: '荷姿・個数', instruction: '全体の個数が数えられるように' },
  wh_label: { label: 'ラベル・ケースマーク', instruction: '文字が読み取れるように接写' },
  wh_stored: { label: '保管状態', instruction: '置き場と積み重ねが分かるように' },
  wh_out: { label: '出荷時の荷姿', instruction: 'ラップ・バンド掛けが分かるように' },
  wh_loaded: { label: 'トラック積込後', instruction: '荷台全体と固縛が見えるように' },
  pod_cargo: { label: '引き渡した荷物', instruction: '届け先に置いた状態で全体が見えるように' },
  pod_doc: { label: 'サイン済みの受領書', instruction: '書類全体とサインが読めるように' },
  pod_cmr: { label: 'サイン済みの CMR', instruction: '書類全体と荷受人のサインか印が読めるように' },
  pod_ng: { label: '配達時の傷・数量違い', instruction: '指摘された箇所が分かるように' },
  damage: { label: '損傷', instruction: '損傷箇所が分かるように' },
};

/** key に対応する表示名。無ければ保存されていた文字列。 */
export function slotLabel(key: string | null | undefined, fallback = ''): string {
  return (key && TEXT[key]?.label) || fallback;
}

/** key に対応する撮影指示。無ければ保存されていた文字列。 */
export function slotInstruction(key: string | null | undefined, fallback = ''): string {
  return (key && TEXT[key]?.instruction) || fallback;
}
