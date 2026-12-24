// 白地に細い罫線、色は意味のあるところだけに使う。影とグラデーションは使わない。
export const C = {
  teal: '#017A80', tealStrong: '#01666B', tealHeavy: '#014F54', tealBright: '#01888F', tealTint: '#E4F1F1',
  navy: '#17212B', brandNavy: '#0B2247', blue50: '#16334B', blue45: '#1B3E5C', blue55: '#22507A',
  page1: '#F1F3F5', page2: '#F1F3F5',
  onDark: '#FFFFFF', onDarkDim: '#C6D0D9',
  text: '#4A5866', textStrong: '#17212B', muted: '#66737F',
  line: '#D5DBE0', lineStrong: '#AEB8C1', white: '#fff', surfaceAlt: '#EDF0F2',
  positive: '#1B7A3E', positiveTint: '#E5F3EA',
  caution: '#8A5A00', cautionTint: '#FCF1D2',
  negative: '#B9281C', negativeTint: '#FBE9E7',
} as const;
export const R = { sm: 3, md: 4, lg: 6, xl: 6, pill: 3 } as const;
export const SH = {
  card: 'none',
  hover: '0 6px 18px -8px rgba(23,33,43,.35)',
  dark: '0 14px 30px -16px rgba(23,33,43,.5)',
  primary: 'none',
} as const;
export const FONT = {
  sans: '"BIZ UDPGothic", "Hiragino Sans", "Yu Gothic UI", Meiryo, sans-serif',
} as const;
