// Password for the game repr-comdr at https://hondani.com/repr-comdr/. Vercel
// runs this before it serves any file of the website; the rest stays public.
// The password is the environment variable REPR_COMDR_PASSWORD of the Vercel
// project (a new value needs a redeploy). Without it the game stays locked.
// Test: node --test tools/middleware.test.mjs
import { createHash, timingSafeEqual } from 'node:crypto';

// No matcher on purpose: Vercel also serves the game at encoded addresses such
// as /repr%2Dcomdr/, which a matcher on the path could miss.
export const config = { runtime: 'nodejs' };

const digest = (text) => createHash('sha256').update(text).digest();

function isGame(url) {
  try {
    const path = decodeURIComponent(new URL(url).pathname);
    return path.toLowerCase().includes('repr-comdr');
  } catch {
    return true; // broken encoding: better ask for the password
  }
}

function sentPassword(request) {
  const [scheme, value] = (request.headers.get('authorization') ?? '').split(' ');
  if (scheme.toLowerCase() !== 'basic' || !value) return null;
  const login = Buffer.from(value, 'base64').toString('utf8');
  const colon = login.indexOf(':');
  return colon < 0 ? null : login.slice(colon + 1); // any user name will do
}

const refuse = (status, text, headers) =>
  new Response(text, {
    status,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });

// Returning nothing lets the request through to the file.
export default function middleware(request) {
  if (!isGame(request.url)) return;
  const password = process.env.REPR_COMDR_PASSWORD;
  if (!password) return refuse(503, 'The game is locked: REPR_COMDR_PASSWORD is not set.');
  const sent = sentPassword(request);
  if (sent !== null && timingSafeEqual(digest(sent), digest(password))) return;
  return refuse(401, 'Password required.', {
    'www-authenticate': 'Basic realm="repr-comdr", charset="UTF-8"',
  });
}
