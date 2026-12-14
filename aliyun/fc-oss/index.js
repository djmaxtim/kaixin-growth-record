/**
 * 阿里云函数计算 FC 3.0（Node.js 20）+ 阿里云 OSS 同步后端
 *
 * 环境变量（在 FC 控制台 -> 配置 -> 环境变量 中设置）：
 * - OSS_REGION: 例如 oss-cn-hangzhou（与函数同地域会自动走内网免费流量）
 * - OSS_BUCKET: 你创建的 OSS Bucket 名称，例如 kaixin-growth-data
 * - OSS_ACCESS_KEY_ID: 阿里云 RAM 子账号 AccessKey ID（仅授予该 Bucket 读写权限）
 * - OSS_ACCESS_KEY_SECRET: 对应的 AccessKey Secret
 * - SYNC_TOKEN: （可选）自定义接口口令，留空则仅用 6 位家庭码校验
 */
const OSS = require('ali-oss');

const SYNC_TOKEN = process.env.SYNC_TOKEN || '';

let ossClient = null;
function getOssClient() {
  if (ossClient) return ossClient;
  const region = process.env.OSS_REGION || 'oss-cn-hangzhou';
  ossClient = new OSS({
    region,
    bucket: process.env.OSS_BUCKET,
    accessKeyId: process.env.OSS_ACCESS_KEY_ID,
    accessKeySecret: process.env.OSS_ACCESS_KEY_SECRET,
    internal: true, // 同地域走内网，速度快且免流量费
    secure: true
  });
  return ossClient;
}

function jsonResp(statusCode, bodyObj) {
  return {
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
  let evt = event;
  if (Buffer.isBuffer(evt)) {
    try {
      evt = JSON.parse(evt.toString('utf8'));
    } catch (e) {
      return { method: 'POST', headers: {}, body: {} };
    }
  } else if (typeof evt === 'string') {
    try {
      evt = JSON.parse(evt);
    } catch (e) {
      return { method: 'POST', headers: {}, body: {} };
    }
  }

  const method =
    (evt && evt.requestContext && evt.requestContext.http && evt.requestContext.http.method) ||
    (evt && evt.httpMethod) ||
    'POST';
  const headers = (evt && evt.headers) || {};
  let body = {};

  if (evt && typeof evt.body === 'string') {
    try {
      const raw = evt.isBase64Encoded
        ? Buffer.from(evt.body, 'base64').toString('utf8')
        : evt.body;
      body = JSON.parse(raw || '{}');
    } catch (e) {
      body = {};
    }
  } else if (evt && evt.body && typeof evt.body === 'object') {
    body = evt.body;
  } else if (evt && evt.action) {
    body = evt;
  }

  return { method, headers, body };
}

async function readFamilyDoc(familyCode) {
  const client = getOssClient();
  const key = `families/${familyCode}.json`;
  try {
    const res = await client.get(key);
    return JSON.parse(res.content.toString('utf8'));
  } catch (err) {
    if (err && (err.code === 'NoSuchKey' || err.status === 404)) {
      return null;
    }
    throw err;
  }
}

async function writeFamilyDoc(familyCode, doc) {
  const client = getOssClient();
  const key = `families/${familyCode}.json`;
  await client.put(key, Buffer.from(JSON.stringify(doc), 'utf8'), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}

exports.handler = async (event) => {
  const { method, headers, body } = parseBody(event);
  if (method === 'OPTIONS') {
    return jsonResp(200, { ok: true });
  }

  const token = headers['x-sync-token'] || headers['X-Sync-Token'] || body.token || '';
  if (SYNC_TOKEN && token !== SYNC_TOKEN) {
    return jsonResp(403, { ok: false, message: '同步口令不正确' });
  }

  const action = body.action || 'ping';

  try {
    if (action === 'ping') {
      if (!process.env.OSS_BUCKET || !process.env.OSS_ACCESS_KEY_ID) {
        return jsonResp(500, { ok: false, message: '尚未配置 OSS 环境变量' });
      }
      return jsonResp(200, {
        ok: true,
        provider: 'aliyun_fc_oss',
        serverTime: Date.now(),
        message: '阿里云同步服务已就绪'
      });
    }

    const familyCode = String(body.familyCode || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{4,10}$/.test(familyCode)) {
      return jsonResp(400, { ok: false, message: '家庭共享码格式无效' });
    }

    if (action === 'check') {
      const doc = await readFamilyDoc(familyCode);
      if (!doc) {
        return jsonResp(200, { ok: true, exists: false, revision: 0, updatedAt: 0, updatedBy: '' });
      }
      return jsonResp(200, {
        ok: true,
        exists: true,
        revision: Number(doc.revision) || 1,
        updatedAt: Number(doc.updatedAt) || 0,
        updatedBy: doc.updatedBy || ''
      });
    }

    if (action === 'pull') {
      const doc = await readFamilyDoc(familyCode);
      if (!doc) {
        return jsonResp(200, { ok: true, exists: false, revision: 0, updatedAt: 0, updatedBy: '', payload: null });
      }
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
      const existing = await readFamilyDoc(familyCode);
      if (!existing && body.createIfMissing === false) {
        return jsonResp(404, { ok: false, message: '未找到该家庭共享码' });
      }
      const now = Date.now();
      const nextRev = existing ? (Number(existing.revision) || 1) + 1 : 1;
      const nextDoc = {
        familyCode,
        revision: nextRev,
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
        updatedBy: String(body.updatedBy || '家人'),
        payload: body.payload || {}
      };
      await writeFamilyDoc(familyCode, nextDoc);
      return jsonResp(200, { ok: true, exists: true, revision: nextRev, updatedAt: now });
    }

    return jsonResp(400, { ok: false, message: `未知操作: ${action}` });
  } catch (err) {
    return jsonResp(500, {
      ok: false,
      message: (err && err.message) || '阿里云同步服务执行异常'
    });
  }
};
