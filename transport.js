// One line of plain text, bounded in the same units as input maxlength.
// Permit joined emoji, but discard invisible-only messages and bidi overrides.
export function chatText(value) {
  if (typeof value !== 'string' || value.length > 240 ||
      /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u202A-\u202E\u2066-\u2069]/u.test(value) ||
      !/[\p{L}\p{N}\p{S}\p{P}]/u.test(value)) return '';
  return value.trim();
}

function endpoint(value) {
  const url = new URL(value || '/ws', globalThis.location?.href);
  if (url.protocol === 'http:') url.protocol = 'ws:';
  if (url.protocol === 'https:') url.protocol = 'wss:';
  if (url.pathname === '/') url.pathname = '/ws';
  return url.href;
}

function session(url, code, token) {
  // Browsers with storage disabled can still reconnect while the tab is open.
  try {
    const key = 'ctc:' + url + ':' + code;
    if (token === undefined) return sessionStorage.getItem(key);
    if (token) sessionStorage.setItem(key, token);
    else sessionStorage.removeItem(key);
  } catch { /* Storage is optional. */ }
}

export class Connection {
  constructor(url, onView, onStatus = () => {}, onError = () => {}) {
    this.url = endpoint(url);
    this.onView = onView;
    this.onStatus = onStatus;
    this.onError = onError;
    this.clockOffset = 0;
    this.code = '';
    this.status = 'closed';
    this.pending = new Map();
    this.wake = () => {
      if (globalThis.document?.hidden || this.status === 'closed') return;
      if (this.status === 'connected') this.probe();
      else if (!this.socket) this.connect();
    };
  }

  create(name) {
    this.begin({ op: 'create', name });
  }

  join(code, name, spectator = false) {
    this.begin({ op: 'join', code: code.trim().toUpperCase(), name, spectator });
  }

  resume(code) {
    code = code.trim().toUpperCase();
    const token = session(this.url, code);
    if (!token) return false;
    this.begin({ op: 'resume', code, token });
    return true;
  }

  begin(hello) {
    if (this.status !== 'closed') this.close();
    this.hello = hello;
    this.code = hello.code || '';
    this.attempt = 0;
    // A free Render instance may be asleep when the first friend arrives.
    const render = new URL(this.url).hostname.endsWith('.onrender.com');
    this.coldStartUntil = render ? Date.now() + 75_000 : 0;
    if (render) {
      const health = new URL('/health', this.url);
      health.protocol = 'https:';
      fetch(health, { mode: 'no-cors', credentials: 'omit', cache: 'no-store' }).catch(() => {});
    }
    this.seq = 0;
    this.view = null;
    globalThis.document?.addEventListener('visibilitychange', this.wake);
    globalThis.addEventListener?.('online', this.wake);
    this.connect();
  }

  change(status) {
    if (status === this.status) return;
    this.status = status;
    this.onStatus(status);
  }

  connect() {
    clearTimeout(this.retry);
    this.change(this.hello.token ? 'reconnecting' : 'connecting');
    let socket;
    try {
      socket = new WebSocket(this.url);
    } catch {
      return this.finish('network');
    }
    this.socket = socket;
    const remaining = this.coldStartUntil - Date.now();
    this.timeout = setTimeout(() => this.lost(socket), remaining > 0 ? Math.min(20_000, remaining) : 12_000);
    socket.onopen = () => {
      if (this.socket === socket) socket.send(JSON.stringify(this.hello));
    };
    socket.onmessage = ({ data }) => {
      if (this.socket !== socket) return;
      let packet;
      try { packet = JSON.parse(data); } catch { return this.finish('network'); }
      this.lastSeen = Date.now();
      switch (packet.op) {
        case 'welcome': {
          clearTimeout(this.timeout);
          this.attempt = 0;
          this.chatSupported = packet.chat === true;
          this.code = packet.code;
          this.hello = { op: 'resume', code: packet.code, token: packet.token };
          session(this.url, packet.code, packet.token);
          this.seq = Math.max(this.seq, packet.seq);
          for (const [seq, payload] of this.pending) {
            if (seq > packet.seq) socket.send(payload);
            else {
              this.pending.delete(seq);
              if (seq === packet.seq && packet.error) this.onError(packet.error);
            }
          }
          this.heartbeat = setInterval(() => this.probe(), 12_000);
          this.change('connected');
          break;
        }
        case 'view':
          this.view = packet.view;
          this.clockOffset = packet.view.now - Date.now();
          this.onView(packet.view);
          break;
        case 'ack':
          this.pending.delete(packet.seq);
          if (packet.error) this.onError(packet.error);
          break;
        case 'chat':
          this.onChat?.(packet.message);
          break;
        case 'chatError':
          this.onChatError?.(packet.error);
          break;
        case 'closed':
          this.finish(packet.error);
          break;
      }
    };
    socket.onclose = event => {
      if (socket !== this.socket) return;
      if (event.code === 4000) this.finish(event.reason || 'network');
      else this.lost(socket);
    };
  }

  probe() {
    const socket = this.socket;
    if (Date.now() - this.lastSeen > 30_000 || socket?.readyState !== WebSocket.OPEN) {
      return this.lost(socket);
    }
    socket.send('{"op":"ping"}');
  }

  lost(socket) {
    if (!socket || this.socket !== socket) return;
    this.stop();
    if (!this.hello.token && this.attempt >= 2 && Date.now() >= this.coldStartUntil) return this.finish('network');
    this.change('reconnecting');
    const delay = Math.min(8000, 350 * 2 ** this.attempt++) * (0.8 + Math.random() * 0.4);
    this.retry = setTimeout(() => this.connect(), delay);
  }

  // Never queue a message for replay. A stale connection must not leak a
  // previous room's conversation, or reset an in-flight game's pending input.
  chat(value) {
    const text = chatText(value);
    if (!text) {
      this.onChatError?.('badChat');
      return false;
    }
    if (!this.view || !this.chatSupported || this.status !== 'connected' ||
        this.socket?.readyState !== WebSocket.OPEN) {
      this.onChatError?.('network');
      return false;
    }
    this.socket.send(JSON.stringify({ op: 'chat', text }));
    return true;
  }

  send(action) {
    if (!this.view || this.status !== 'connected' || this.socket?.readyState !== WebSocket.OPEN) {
      this.onError('network');
      return false;
    }
    if (this.pending.size >= 16) {
      this.onError('rateLimit');
      return false;
    }
    if (action.type === 'guess') {
      const { game, round, step } = this.view;
      action = { game, round, step, ...action };
    }
    const seq = ++this.seq;
    const payload = JSON.stringify({ op: 'act', seq, action });
    this.pending.set(seq, payload);
    this.socket.send(payload);
    return true;
  }

  stop() {
    clearInterval(this.heartbeat);
    clearTimeout(this.timeout);
    clearTimeout(this.retry);
    const socket = this.socket;
    this.socket = null;
    socket?.close();
  }

  finish(error) {
    this.stop();
    globalThis.document?.removeEventListener('visibilitychange', this.wake);
    globalThis.removeEventListener?.('online', this.wake);
    if (this.hello?.token && !['network', 'rateLimit'].includes(error)) session(this.url, this.code, null);
    this.hello = null;
    this.view = null;
    this.pending.clear();
    this.change('closed');
    if (error) this.onError(error);
  }

  close() {
    if (this.socket?.readyState === WebSocket.OPEN && this.status === 'connected') {
      this.socket.send('{"op":"leave"}');
    }
    this.finish();
  }
}
