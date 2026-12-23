import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import middleware from '../middleware.js';

const get = (path, login) =>
  middleware(new Request(`https://hondani.com${path}`, {
    headers: login ? { authorization: `Basic ${Buffer.from(login).toString('base64')}` } : {},
  }));

beforeEach(() => { process.env.REPR_COMDR_PASSWORD = 'žluťoučký:kůň'; });

test('the rest of the website is public', () => {
  for (const path of ['/', '/index.html', '/doom/', '/hdnsh-screenshot.png']) {
    assert.equal(get(path), undefined);
  }
});

test('the game asks for the password, also at encoded addresses', () => {
  for (const path of ['/repr-comdr', '/repr-comdr/', '/repr-comdr/index.pck', '/repr%2Dcomdr/index.pck',
    '/repr-comdr%2Findex.pck', '/repr-comdr%5Cindex.pck', '/%72epr-comdr/index.wasm', '/%ff']) {
    const response = get(path);
    assert.equal(response.status, 401, path);
    assert.match(response.headers.get('www-authenticate'), /^Basic /);
  }
});

test('only the right password opens the game', () => {
  assert.equal(get('/repr-comdr/', 'me:žluťoučký:kůň'), undefined);
  assert.equal(get('/repr-comdr/', ':žluťoučký:kůň'), undefined);
  for (const login of ['me:wrong', 'me:', 'žluťoučký', 'me']) {
    assert.equal(get('/repr-comdr/', login).status, 401, login);
  }
});

test('without a password set the game stays locked', () => {
  delete process.env.REPR_COMDR_PASSWORD;
  assert.equal(get('/repr-comdr/', 'me:').status, 503);
  assert.equal(get('/'), undefined);
});
