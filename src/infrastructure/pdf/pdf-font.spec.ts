import { loadNotoSans } from './pdf-font';

describe('loadNotoSans', () => {
  it('loads a TrueType font and reuses the bytes after the first read', () => {
    const first = loadNotoSans();

    expect(Buffer.from(first).readUInt32BE(0)).toBe(0x00010000);
    expect(first.length).toBeGreaterThan(0);
    expect(loadNotoSans()).toBe(first);
  });
});
