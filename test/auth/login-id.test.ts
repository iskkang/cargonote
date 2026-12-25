import { describe, it, expect } from 'vitest';
import { toLoginEmail, toDisplayId } from '../../src/auth/loginId';

describe('ログイン ID', () => {
  it('ID には宛先を付け、メールアドレスはそのまま使う', () => {
    expect(toLoginEmail('mtljapan')).toBe('mtljapan@id.mtlship.com');
    expect(toLoginEmail(' MTLJapan ')).toBe('mtljapan@id.mtlship.com');
    expect(toLoginEmail('ｍｔｌｊａｐａｎ')).toBe('mtljapan@id.mtlship.com');
    expect(toLoginEmail('a@example.com')).toBe('a@example.com');
    expect(toLoginEmail('  ')).toBe('');
  });
  it('画面には ID だけを出す', () => {
    expect(toDisplayId('mtljapan@id.mtlship.com')).toBe('mtljapan');
    expect(toDisplayId('a@example.com')).toBe('a@example.com');
    expect(toDisplayId('a@id.mtlship.com.example.com')).toBe('a@id.mtlship.com.example.com');
  });
});
