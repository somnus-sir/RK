const tokenPattern = /^rk_read_[a-f0-9]{64}$/;
const tokenLifetime = 30 * 86400000;

async function tokenHash(token) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function manageReadAccess(request, db, user, origin) {
  if (!user) return json({error:'请先登录复习应用。'}, 401);
  if (request.method === 'GET') {
    const row = await db.prepare('SELECT expires_at FROM read_credentials WHERE user_id=?').bind(user).first();
    return json({active: Boolean(row && row.expires_at > Date.now()), expiresAt: row?.expires_at ?? null});
  }
  if (!['POST', 'DELETE'].includes(request.method)) return json({error:'不支持此请求。'}, 405);
  if (request.headers.get('origin') !== origin ||
      !(request.headers.get('content-type') ?? '').startsWith('application/json')) {
    return json({error:'请从复习页面管理凭据。'}, 403);
  }
  if (request.method === 'DELETE') {
    await db.prepare('DELETE FROM read_credentials WHERE user_id=?').bind(user).run();
    return json({active:false});
  }
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = 'rk_read_' + Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  const expiresAt = Date.now() + tokenLifetime;
  await db.prepare('INSERT INTO read_credentials (user_id,token_hash,expires_at) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET token_hash=excluded.token_hash,expires_at=excluded.expires_at')
    .bind(user, await tokenHash(token), expiresAt).run();
  return json({token, expiresAt});
}

export async function readCredentialUser(request, db) {
  const authorization = request.headers.get('authorization') ?? '';
  const match = /^Bearer (rk_read_[a-f0-9]{64})$/i.exec(authorization);
  if (!match || !tokenPattern.test(match[1])) return null;
  const row = await db.prepare('SELECT user_id FROM read_credentials WHERE token_hash=? AND expires_at>?')
    .bind(await tokenHash(match[1]), Date.now()).first();
  return row?.user_id ?? null;
}
