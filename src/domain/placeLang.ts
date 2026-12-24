import type { DriverLang } from '../worker/driverText';

/**
 * 到着地の住所から、ドライバーに見せる言語を決める。国名、都市名、文字の種類の順に見る。
 * ロシア語が通じる国で、その国の言語を用意していないものはロシア語にする。
 */
const COUNTRY: [DriverLang, RegExp][] = [
  ['kk', /kazakh?stan|qazaqstan|казахстан|қазақстан|カザフ|카자흐|哈萨克/i],
  ['ky', /k[yi]rg[yi]z|кыргыз|киргиз|キルギス|키르기/i],
  ['ru', /russia|росси[яи]|ロシア|러시아|俄罗斯|belarus|беларус|ベラルーシ|벨라루스|u[zs]bekistan|o.?zbekiston|узбекистан|ウズベキ|우즈베|tajikistan|таджикистан|タジキ|타지키|turkmenistan|туркмен|トルクメ|투르크멘/i],
  ['ja', /japan|日本|япони|일본/i],
  ['zh', /china|中国|китай|중국|hong ?kong|香港|홍콩|taiwan|台湾|臺灣|대만/i],
  ['ko', /korea|韓国|한국|대한민국|коре[яи]/i],
  ['vi', /viet ?nam|việt nam|ベトナム|베트남|вьетнам|越南/i],
];
const CITY: [DriverLang, RegExp][] = [
  ['kk', /almaty|алматы|アルマトイ|アルマティ|알마티|阿拉木图|astana|астана|アスタナ|아스타나|nur-?sultan|shymkent|шымкент|aktau|актау|ақтау|aktobe|актобе|ақтөбе|karaganda|караганда|қарағанды|atyrau|атырау|khorgos|хоргос|қорғас|altynkol|алтынколь|алтынкөл/i],
  ['ky', /bishkek|бишкек|ビシュケク|비슈케크|비쉬켁|比什凯克|\bosh\b|(^|[\s,.])ош($|[\s,.])|jalal-?abad|джалал-?абад|жалал-?абад/i],
  ['ru', /moscow|moskva|москв|モスクワ|모스크바|莫斯科|petersburg|петербург|サンクト|vladivostok|владивосток|ウラジオ|블라디보스|novosibirsk|новосибирск|ノヴォシビルスク|ノボシビルスク|노보시비르|yekaterinburg|екатеринбург|khabarovsk|хабаровск|ハバロフスク|irkutsk|иркутск|krasnoyarsk|красноярск|kazan\b|казань|minsk|минск|ミンスク|민스크|tashkent|ташкент|タシケント|타슈켄트|samarkand|самарканд|dushanbe|душанбе/i],
  ['ja', /〒|tokyo|東京|도쿄|osaka|大阪|오사카|yokohama|横浜|요코하마|nagoya|名古屋|나고야|kobe\b|神戸|고베|fukuoka|福岡|후쿠오카|北海道|京都府|[一-龠]県/i],
  ['zh', /beijing|北京|베이징|shanghai|上海|상하이|shenzhen|深圳|guangzhou|广州|qingdao|青岛|青島|칭다오|yantai|烟台|tianjin|天津|ningbo|宁波|chongqing|重庆|충칭|xi'?an\b|西安|urumqi|乌鲁木齐|dalian|大连/i],
  ['ko', /seoul|서울|ソウル|busan|부산|釜山|incheon|인천|仁川/i],
  ['vi', /ha ?noi|hà nội|ハノイ|하노이|ho chi minh|hồ chí minh|ホーチミン|호치민|hai ?phong|hải phòng|da ?nang|đà nẵng/i],
];

export function langOfPlace(place: string): DriverLang | null {
  const p = place.trim();
  if (!p) return null;
  for (const table of [COUNTRY, CITY]) { const hit = table.find(([, re]) => re.test(p)); if (hit) return hit[0]; }
  if (/[ぁ-ゖァ-ヺ]/.test(p)) return 'ja';
  if (/[가-힣]/.test(p)) return 'ko';
  if (/[әғқұһі]/i.test(p)) return 'kk';
  if (/[а-яё]/i.test(p)) return 'ru';
  // 国を読み取れない漢字だけの住所は、決めつけない。
  return /[一-龠]/.test(p) ? null : 'en';
}
