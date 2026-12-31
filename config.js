// GitHub Pages serves static files. On Deno the socket shares the page's origin.
export const BACKEND = location.hostname.endsWith('.github.io')
  ? 'wss://inbacklog-crack-the-code.onrender.com/ws'
  : ''
