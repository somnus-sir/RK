import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {test} from 'node:test';
import worker from '../dist/server/index.js';

const origin = 'https://study.example.test';
function database() {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of ['0000_study.sql','0001_read_credentials.sql']) {
    sqlite.exec(readFileSync(new URL('../drizzle/' + file, import.meta.url), 'utf8'));
  }
  const db = {
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      return {bind(...args) {
        return {
          all:() => ({results:statement.all(...args)}),
          first:() => statement.get(...args) ?? null,
          run:() => ({meta:statement.run(...args)})
        };
      }};
    },
    batch:statements => statements.map(statement => statement.all())
  };
  return {sqlite, db};
}

test('per-account read credentials, revocation and expiry through Worker routes', async () => {
  const {sqlite,db} = database();
  async function request(path, {method='GET', user, token, csrf=origin} = {}) {
    const headers = new Headers();
    if (user) headers.set('oai-authenticated-user-id', user);
    if (token) headers.set('authorization', 'Bearer ' + token);
    if (method !== 'GET') {
      headers.set('origin', csrf);
      headers.set('content-type','application/json');
    }
    return worker.fetch(new Request(origin + path, {method,headers}), {DB:db});
  }
  async function issue(user) {
    const response = await request('/api/read-access', {method:'POST',user});
    assert.equal(response.status,200);
    const data = await response.json();
    assert.match(data.token,/^rk_read_[a-f0-9]{64}$/);
    assert(data.expiresAt > Date.now());
    return data.token;
  }
  try {
    assert.equal((await request('/cloud-access')).status,302);
    assert.equal((await request('/api/read-access')).status,401);
    assert.equal((await request('/api/read-access',{method:'POST',user:'alice',csrf:'https://other.test'})).status,403);
    const alice = await issue('alice');
    const bob = await issue('bob');
    const status = await (await request('/api/read-access',{user:'alice'})).json();
    assert.equal(status.active,true);
    assert(!JSON.stringify(status).includes(alice));
    const stored = sqlite.prepare('SELECT token_hash FROM read_credentials WHERE user_id=?').get('alice');
    assert.match(stored.token_hash,/^[a-f0-9]{64}$/);
    assert(!stored.token_hash.includes(alice));

    const attempt = {answers:Array(15).fill(0),uncertain:[],rubric:Array(15).fill([]),submitted:'2026-12-29',minutes:10,remark:'Alice only'};
    sqlite.prepare('INSERT INTO attempts VALUES (?,?,?)').run('alice','RK-M30-002',JSON.stringify(attempt));
    const packPath = '/api/cloud/progress?pack_id=RK-M30-002';
    const alicePack = await request(packPath,{token:alice,user:'bob'});
    assert.equal(alicePack.status,200);
    assert.equal((await alicePack.json()).attempt.remark,'Alice only');
    assert.equal((await request(packPath,{token:bob})).status,404);
    assert.equal((await request('/api/cloud/progress?pack_id=RK-M30-003',{token:alice})).status,404);
    assert.equal((await request('/api/cloud/progress?pack_id=invalid',{token:alice})).status,404);
    assert.equal((await request(packPath+'|x',{token:alice})).status,404);
    const progress = await request('/api/cloud/progress',{token:alice});
    assert.equal(progress.status,200);
    assert.equal(progress.headers.get('cache-control'),'no-store');
    const data = await progress.json();
    assert.equal(data.history.at(-1).remark,'Alice only');
    assert(!JSON.stringify(data).includes(alice));
    for (const headers of [{user:'alice'},{token:'rk_read_invalid'},{}]) {
      assert.equal((await request('/api/cloud/progress',headers)).status,401);
    }
    assert.equal((await request('/api/cloud/progress?token='+alice)).status,401);
    for (const method of ['POST','DELETE','PUT','PATCH']) {
      assert.equal((await request('/api/cloud/progress',{method,token:alice})).status,405);
    }
    assert.equal((await request('/api/practice/RK-M30-002',{method:'POST',token:alice})).status,401);
    assert.equal((await request('/api/read-access',{method:'POST',token:alice})).status,401);
    const rpc = await worker.fetch(new Request(origin+'/mcp',{
      method:'POST',headers:{authorization:'Bearer '+alice,'content-type':'application/json'},
      body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'publish_study_pack',arguments:{}}})
    }),{DB:db});
    assert.equal((await rpc.json()).result.isError,true);

    const replacement = await issue('alice');
    assert.equal((await request('/api/cloud/progress',{token:alice})).status,401);
    assert.equal((await request('/api/cloud/progress',{token:replacement})).status,200);
    assert.equal((await request('/api/read-access',{method:'DELETE',user:'alice'})).status,200);
    assert.equal((await request('/api/cloud/progress',{token:replacement})).status,401);
    assert.equal((await request('/api/cloud/progress',{token:bob})).status,200);
    sqlite.prepare('UPDATE read_credentials SET expires_at=? WHERE user_id=?').run(Date.now()-1,'bob');
    assert.equal((await request('/api/cloud/progress',{token:bob})).status,401);
    assert.equal((await (await request('/api/read-access',{user:'bob'})).json()).active,false);
  } finally {
    sqlite.close();
  }
});
