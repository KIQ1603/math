import * as crypto from 'crypto';

// Excludes 0/O and 1/I/L so codes read back unambiguously off a whiteboard.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateClassCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ALPHABET[crypto.randomInt(ALPHABET.length)];
  }
  return code;
}
