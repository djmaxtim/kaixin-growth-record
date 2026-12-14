const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();
const COLLECTION = 'kaixin_families';

// 可选：如果你希望加一层接口口令保护，可以在这里填一个字符串，并在手机 App 里填相同口令；留空则仅靠 6 位家庭码校验
const SYNC_TOKEN = '';

function jsonResp(statusCode, bodyObj) {
  return {
    isBase64Encoded: false,
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,X-Sync-Token,Authorization'
    },
    body: JSON.stringify(bodyObj)
  };
}

function parseBody(event) {
  if (!event) return {};
  if (typeof event.body === 'string') {
    try {
      const raw = event.isBase64Encoded
        ? Buffer.from(event.body, 'base64').toString('utf8')
        : event.body;
      return JSON.parse(raw || '{}');
    } catch (e) {
      return {};
    }
  }
  if (event.body && typeof event.body === 'object') return event.body;
  return event;
}

exports.main = async (event) => {
  const method = (event && event.httpMethod) || '';
  if (method === 'OPTIONS') {
    return jsonResp(200, { ok: true });
  }

  const body = parseBody(event);
  const headers = (event && event.headers) || {};
  const token = headers['x-sync-token'] || headers['X-Sync-Token'] || body.token || '';

  if (SYNC_TOKEN && token !== SYNC_TOKEN) {
    return jsonResp(403, { ok: false, message: '同步口令不正确' });
  }

  const action = body.action || (event && event.queryStringParameters && event.queryStringParameters.action) || 'ping';

  try {
    if (action === 'ping') {
      return jsonResp(200, {
        ok: true,
        provider: 'tencent_cloudbase',
        collection: COLLECTION,
        serverTime: Date.now(),
        message: '腾讯云同步服务已就绪'
      });
    }

    const familyCode = String(body.familyCode || '').trim().toUpperCase();
    if (!familyCode || familyCode.length < 4) {
      return jsonResp(400, { ok: false, message: '家庭共享码无效' });
    }

    const col = db.collection(COLLECTION);

    if (action === 'check') {
      const res = await col
        .where({ familyCode })
        .field({ familyCode: true, revision: true, updatedAt: true, updatedBy: true })
        .limit(1)
        .get();
      if (!res.data || !res.data.length) {
        return jsonResp(200, { ok: true, exists: false, revision: 0, updatedAt: 0, updatedBy: '' });
      }
      const doc = res.data[0];
      return jsonResp(200, {
        ok: true,
        exists: true,
        revision: Number(doc.revision) || 1,
        updatedAt: Number(doc.updatedAt) || 0,
        updatedBy: doc.updatedBy || ''
      });
    }

    if (action === 'pull') {
      const res = await col.where({ familyCode }).limit(1).get();
      if (!res.data || !res.data.length) {
        return jsonResp(200, { ok: true, exists: false, revision: 0, updatedAt: 0, updatedBy: '', payload: null });
      }
      const doc = res.data[0];
      return jsonResp(200, {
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
      const res = await col.where({ familyCode }).limit(1).get();

      if (res.data && res.data.length > 0) {
        const doc = res.data[0];
        const nextRev = (Number(doc.revision) || 1) + 1;
        await col.doc(doc._id).update({
          data: {
            payload,
            revision: nextRev,
            updatedAt: now,
            updatedBy
          }
        });
        return jsonResp(200, { ok: true, exists: true, revision: nextRev, updatedAt: now });
      }

      if (body.createIfMissing === false) {
        return jsonResp(404, { ok: false, message: '未找到该家庭共享码' });
      }

      await col.add({
        data: {
          familyCode,
          payload,
          revision: 1,
          createdAt: now,
          updatedAt: now,
          updatedBy
        }
      });
      return jsonResp(200, { ok: true, exists: true, revision: 1, updatedAt: now });
    }

    return jsonResp(400, { ok: false, message: `未知操作: ${action}` });
  } catch (err) {
    return jsonResp(500, {
      ok: false,
      message: (err && err.message) || '云函数执行异常'
    });
  }
};
