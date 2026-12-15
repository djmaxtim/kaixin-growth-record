const http = require('http');
const tcb = require('@cloudbase/node-sdk');

const PORT = Number(process.env.PORT) || 9000;
const ENV_ID = process.env.TCB_ENV || process.env.SCF_NAMESPACE || 'cloud1-d6gra09rxc3a6-d1a46a8760b';
const COLLECTION = 'kaixin_families';
const SYNC_TOKEN = process.env.SYNC_TOKEN || '';

const appOptionsBase = { env: ENV_ID };

function getDb(req) {
  const opts = Object.assign({}, appOptionsBase);
  const customId = process.env.TCB_SECRET_ID || process.env.SECRET_ID || '';
  const customKey = process.env.TCB_SECRET_KEY || process.env.SECRET_KEY || '';
  if (customId && customKey) {
    opts.secretId = customId;
    opts.secretKey = customKey;
  } else if (process.env.TENCENTCLOUD_SECRETID && process.env.TENCENTCLOUD_SECRETKEY) {
    opts.secretId = process.env.TENCENTCLOUD_SECRETID;
    opts.secretKey = process.env.TENCENTCLOUD_SECRETKEY;
    if (process.env.TENCENTCLOUD_SESSIONTOKEN) {
      opts.sessionToken = process.env.TENCENTCLOUD_SESSIONTOKEN;
    }
  } else if (req && req.headers && req.headers['x-cloudbase-credentials']) {
    try {
      const cred = JSON.parse(
        Buffer.from(req.headers['x-cloudbase-credentials'], 'base64').toString('utf8')
      );
      if (cred.tmpSecretId && cred.tmpSecretKey) {
        opts.secretId = cred.tmpSecretId;
        opts.secretKey = cred.tmpSecretKey;
        opts.sessionToken = cred.sessionToken;
      }
    } catch (e) {}
  }
  return tcb.init(opts).database();
}

function sendJson(res, statusCode, bodyObj) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,X-Sync-Token,Authorization'
  });
  res.end(JSON.stringify(bodyObj));
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    return sendJson(res, 200, { ok: true });
  }

  let raw = '';
  req.on('data', (chunk) => {
    raw += chunk;
    if (raw.length > 10 * 1024 * 1024) req.destroy();
  });

  req.on('end', async () => {
    let body = {};
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch (e) {
      return sendJson(res, 400, { ok: false, message: 'JSON 格式错误' });
    }

    const token = req.headers['x-sync-token'] || body.token || '';
    if (SYNC_TOKEN && token !== SYNC_TOKEN) {
      return sendJson(res, 403, { ok: false, message: '同步口令不正确' });
    }

    const action = body.action || 'ping';

    try {
      if (action === 'ping') {
        return sendJson(res, 200, {
          ok: true,
          provider: 'tencent_cloudbase_http',
          env: ENV_ID,
          serverTime: Date.now(),
          message: '腾讯云同步服务已就绪'
        });
      }

      const familyCode = String(body.familyCode || '').trim().toUpperCase();
      if (!familyCode || familyCode.length < 4) {
        return sendJson(res, 400, { ok: false, message: '家庭共享码无效' });
      }

      const col = getDb(req).collection(COLLECTION);

      if (action === 'check') {
        const result = await col
          .where({ familyCode })
          .field({ familyCode: true, revision: true, updatedAt: true, updatedBy: true })
          .limit(1)
          .get();
        if (!result.data || !result.data.length) {
          return sendJson(res, 200, { ok: true, exists: false, revision: 0, updatedAt: 0, updatedBy: '' });
        }
        const doc = result.data[0];
        return sendJson(res, 200, {
          ok: true,
          exists: true,
          revision: Number(doc.revision) || 1,
          updatedAt: Number(doc.updatedAt) || 0,
          updatedBy: doc.updatedBy || ''
        });
      }

      if (action === 'pull') {
        const result = await col.where({ familyCode }).limit(1).get();
        if (!result.data || !result.data.length) {
          return sendJson(res, 200, { ok: true, exists: false, revision: 0, updatedAt: 0, updatedBy: '', payload: null });
        }
        const doc = result.data[0];
        return sendJson(res, 200, {
          ok: true,
          exists: true,
          revision: Number(doc.revision) || 1,
          updatedAt: Number(doc.updatedAt) || 0,
          updatedBy: doc.updatedBy || '',
          payload: doc.payload || {}
        });
      }

      if (action === 'push') {
        const payload = body.payload || {};
        const updatedBy = String(body.updatedBy || '家人');
        const now = Date.now();
        const result = await col.where({ familyCode }).limit(1).get();

        if (result.data && result.data.length > 0) {
          const doc = result.data[0];
          const nextRev = (Number(doc.revision) || 1) + 1;
          // 使用 set 整文档替换，避免 update 深度合并遇到 null -> 对象 时报 FailedOperation.Update
          await col.doc(doc._id).set({
            familyCode,
            payload,
            revision: nextRev,
            createdAt: doc.createdAt || now,
            updatedAt: now,
            updatedBy
          });
          return sendJson(res, 200, { ok: true, exists: true, revision: nextRev, updatedAt: now });
        }

        if (body.createIfMissing === false) {
          return sendJson(res, 404, { ok: false, message: '未找到该家庭共享码' });
        }

        await col.add({
          familyCode,
          payload,
          revision: 1,
          createdAt: now,
          updatedAt: now,
          updatedBy
        });
        return sendJson(res, 200, { ok: true, exists: true, revision: 1, updatedAt: now });
      }

      return sendJson(res, 400, { ok: false, message: `未知操作: ${action}` });
    } catch (err) {
      return sendJson(res, 500, {
        ok: false,
        message: (err && err.message) || '云函数执行异常'
      });
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`kaixinSync HTTP server listening on port ${PORT}`);
});
