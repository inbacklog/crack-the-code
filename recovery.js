// Only the server imports this file. Keep the PIN out of the public game,
// invite, room chat and saved snapshots. A seat can have one live PIN.
const bytes = value => new TextEncoder().encode(value);
async function pinKey(pin) {
  return await crypto.subtle.importKey('raw', bytes(pin), 'PBKDF2', false, ['deriveBits']);
}

async function verifier(pin, salt) {
  const key = await pinKey(pin);
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations: 600_000,
  }, key, 256);
  return new Uint8Array(bits);
}

export async function makePin(seat) {
  const word = new Uint32Array(1);
  do { crypto.getRandomValues(word); } while (word[0] >= 4_200_000_000);
  const pin = String(word[0] % 100_000_000).padStart(8, '0');
  const salt = crypto.randomUUID();
  const proof = await verifier(pin, salt);
  seat.recovery = { salt, proof: [...proof], expires: Date.now() + 6 * 60 * 60_000, attempts: 5 };
  return pin;
}

export async function consumePin(seat, pin) {
  const recovery = seat.recovery;
  if (!recovery || recovery.expires <= Date.now() || recovery.attempts <= 0 ||
      typeof pin !== 'string' || !/^\d{8}$/.test(pin)) return false;
  const proof = await verifier(pin, recovery.salt);
  let different = 0;
  for (let i = 0; i < proof.length; i++) different |= proof[i] ^ recovery.proof[i];
  if (different === 0 || --recovery.attempts === 0) delete seat.recovery;
  return different === 0;
}
