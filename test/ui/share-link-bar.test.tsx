import { render, screen, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import { gmailHref, isMobile, lineHref, mailHref } from '../../src/ui/share';
import { ShareLinkBar } from '../../src/ui/ShareLinkBar';

const T = '【作業写真レポート】\n番号:A\nhttps://x.test/v/TOK\nMTL Japan';
test('phone uses the LINE app scheme; PC uses the official web share, since the scheme does not open there', () => {
  const m = new URL(lineHref(T, 'https://x.test/v/TOK', true));
  expect(m.origin + m.pathname).toBe('https://line.me/R/share');
  expect(m.searchParams.get('text')).toBe(T);
  const p = new URL(lineHref(T, 'https://x.test/v/TOK', false));
  expect(p.host).toBe('social-plugins.line.me');
  expect(p.searchParams.get('url')).toBe('https://x.test/v/TOK');
  expect(p.searchParams.get('text')).toBe('【作業写真レポート】\n番号:A\nMTL Japan');
});

test('a mail body too long for Windows is cut to subject and link, and full text goes to Gmail', () => {
  const long = 'あ'.repeat(400);
  expect(mailHref('a@x.test', '件名', 'short', 'https://x.test', false).short).toBe(false);
  const r = mailHref('a@x.test', '件名', long, 'https://x.test', false);
  expect(r.short).toBe(true); expect(decodeURIComponent(r.href)).toContain('https://x.test');
  expect(mailHref('', '件名', long, 'https://x.test', true).short).toBe(false);
  expect(new URL(gmailHref('a@x.test', '件名', long)).searchParams.get('body')).toBe(long);
});

test('device check treats iPad as a phone and Windows as a PC', () => {
  expect(isMobile({ userAgent: 'Mozilla/5.0 (Macintosh)', maxTouchPoints: 5 })).toBe(true);
  expect(isMobile({ userAgent: 'Mozilla/5.0 (Windows NT 10.0)', maxTouchPoints: 10 })).toBe(false);
});

test('mail link puts the url in the body', () => {
  render(<ShareLinkBar url="https://x.test/c/TOK" title="撮影のお願い" />);
  const href = screen.getByTestId('share-mail').getAttribute('href') ?? '';
  expect(href.startsWith('mailto:')).toBe(true);
  expect(decodeURIComponent(href)).toContain('https://x.test/c/TOK');
});

test('copy button writes the url to clipboard', () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.assign(navigator, { clipboard: { writeText } });
  render(<ShareLinkBar url="https://x.test/c/TOK" />);
  fireEvent.click(screen.getByTestId('share-copy'));
  expect(writeText).toHaveBeenCalledWith('https://x.test/c/TOK');
});

test('QR button toggles the code', () => {
  render(<ShareLinkBar url="https://x.test/c/TOK" />);
  expect(screen.queryByTestId('share-qr-code')).toBeNull();
  fireEvent.click(screen.getByTestId('share-qr'));
  expect(screen.getByTestId('share-qr-code')).toBeInTheDocument();
});
