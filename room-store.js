// Private Redis/Valkey storage. Never serialize a socket, a process handle or a
// network view here. The server stores its own full room snapshot as one value.
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const key = code => 'crack-the-code:v2:' + code;

// RESP2 subset for simple strings, integers, binary-safe bulk strings and EXEC.
// One operation at a time owns the connection, including WATCH through EXEC.
class Redis {
  constructor(url) {
    this.url = url;
    this.tail = Promise.resolve();
    this.buffer = new Uint8Array(16_384);
  }

  async read(size) {
    const bytes = new Uint8Array(size);
    for (let at = 0; at < size;) {
      if (this.pos === this.end) {
        this.end = await this.conn.read(this.buffer);
        if (!this.end) throw Error('Redis disconnected');
        this.pos = 0;
      }
      const count = Math.min(size - at, this.end - this.pos);
      bytes.set(this.buffer.subarray(this.pos, this.pos + count), at);
      this.pos += count;
      at += count;
    }
    return bytes;
  }

  async reply() {
    let line = '';
    while (!line.endsWith('\r\n')) {
      line += String.fromCharCode((await this.read(1))[0]);
      if (line.length > 1024) throw Error('Redis protocol error');
    }
    const value = line.slice(1, -2);
    if (line[0] === '+') return value;
    if (line[0] === ':') return Number(value);
    if (line[0] === '-' || !/^(-1|\d+)$/.test(value)) throw Error('Redis command failed');
    const count = Number(value);
    if (count === -1) return null;
    if (line[0] === '$' && count <= 32 * 1024 * 1024) {
      const data = await this.read(count + 2);
      return decoder.decode(data.subarray(0, count));
    }
    if (line[0] === '*' && count === 1) return [await this.reply()];
    throw Error('Redis protocol error');
  }

  async pipeline(...commands) {
    let request = '';
    for (const command of commands) {
      request += '*' + command.length + '\r\n';
      for (const arg of command) {
        request += '$' + encoder.encode(String(arg)).length + '\r\n' + arg + '\r\n';
      }
    }
    const data = encoder.encode(request);
    for (let n = 0; n < data.length;) n += await this.conn.write(data.subarray(n));
    const replies = [];
    for (let i = 0; i < commands.length; i++) replies.push(await this.reply());
    return replies;
  }

  async connect() {
    const url = new URL(this.url);
    if (!['redis:', 'rediss:'].includes(url.protocol)) throw Error('Invalid store configuration');
    const target = { hostname: url.hostname, port: Number(url.port || 6379) };
    const connect = url.protocol === 'rediss:' ? Deno.connectTls : Deno.connect;
    this.conn = await connect(target);
    this.conn.setNoDelay?.(true);
    this.pos = this.end = 0;
    if (url.password) {
      const user = url.username ? [decodeURIComponent(url.username)] : [];
      await this.pipeline(['AUTH', ...user, decodeURIComponent(url.password)]);
    }
    if (url.pathname.length > 1) await this.pipeline(['SELECT', url.pathname.slice(1)]);
  }

  run(operation) {
    const task = this.tail.then(async () => {
      const timer = setTimeout(() => this.conn?.close(), 2500);
      try {
        if (!this.conn) await this.connect();
        return await operation((...commands) => this.pipeline(...commands));
      } catch {
        try { this.conn?.close(); } catch { /* Already closed. */ }
        this.conn = null;
        throw Error('Room store unavailable');
      } finally {
        clearTimeout(timer);
      }
    });
    this.tail = task.catch(() => {});
    return task;
  }
}

export async function roomStore() {
  const permission = await Deno.permissions.query({ name: 'env', variable: 'ROOM_REDIS_URL' });
  if (permission.state !== 'granted') return null;
  const url = Deno.env.get('ROOM_REDIS_URL');
  if (!url) return null;
  const redis = new Redis(url);
  const decode = value => value && { revision: value.slice(0, 36), ...JSON.parse(value.slice(36)) };
  return {
    healthy: () => redis.run(async run => (await run(['PING']))[0] === 'PONG').catch(() => false),
    load: code => redis.run(async run => {
      const [value] = await run(['GET', key(code)]);
      return decode(value);
    }),
    // At most one daily roster, in one round trip over our existing private connection.
    loadMany: codes => redis.run(async run => (await run(...codes.map(code => ['GET', key(code)]))).map(decode)),
    // A redeploy may overlap the previous process. Give every commit a new
    // revision and reject writes or deletions from a superseded room owner.
    save: (code, revision, snapshot, ttl) => redis.run(async run => {
      const k = key(code);
      const next = crypto.randomUUID();
      const set = ['SET', k, next + JSON.stringify(snapshot), 'PX', Math.max(1, ttl)];
      if (!revision) return (await run([...set, 'NX']))[0] === 'OK' ? next : null;
      const [, current] = await run(['WATCH', k], ['GETRANGE', k, 0, 35]);
      if (current !== revision) {
        await run(['UNWATCH']);
        return null;
      }
      const [, , result] = await run(['MULTI'], snapshot ? set : ['DEL', k], ['EXEC']);
      return result ? next : null;
    }),
  };
}
