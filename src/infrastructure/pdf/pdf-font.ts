import { readFileSync } from 'node:fs';
import { join } from 'node:path';

let fontBytes: Uint8Array | undefined;

export function loadNotoSans(): Uint8Array {
  return (fontBytes ??= readFileSync(join(__dirname, 'fonts/NotoSans-Regular.ttf')));
}
