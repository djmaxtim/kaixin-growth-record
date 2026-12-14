/**
 * 开心成长记录 - 阿里云 ECS / 轻量应用服务器 零依赖同步服务
 *
 * 运行方式（只需 Node.js 18+，无需 npm install，无需数据库）：
 *   PORT=3789 node server.js
 * （可选加口令：SYNC_TOKEN=你的口令 PORT=3789 node server.js）
 *
 * 手机 App 填入地址：http://你的服务器公网IP:3789/kaixinSync
 * （如配置了 Nginx HTTPS 域名，则填：https://你的域名/kaixinSync）
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 3789;
const SYNC_TOKEN = process.env.SYNC_TOKEN || '';
const DATA_DIR = path.join(__dirname, 'data');

fs.mkdirSync(DATA_DIR, { recursive: true });

function sendJson(res, statusCode, obj) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,X-Sync-Token,Authorization'
  });
  res.end(JSON.stringify(obj));
}

function getFilePath(code) {
  return path.join(DATA_DIR, `${code}.json`);
}

function readDoc(code) {
  const fp = getFilePath(code);
  if (!fs.existsSync(fp)) return null;
  return JSON.parse(fs.readFileSync(fp, 'utf8'));
}

function writeDoc(code, doc) {
  const fp = getFilePath(code);
  const tmp = fp + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(doc), 'utf8');
  fs.renameSync(tmp, fp);
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    return sendJson(res, 200, { ok: true });
  }

  let rawBody = '';
  req.on('data', (chunk) => {
    rawBody += chunk;
    if (rawBody.length > 10 * 1024 * 1024) {
      req.destroy();
    }
  });

  req.on('end', () => {
    let body = {};
    try {
      body = rawBody ? JSON.parse(rawBody) : {};
    } catch (e) {
      return sendJson(res, 400, { ok: false, message: '请求体 JSON 格式错误' });
    }

    const token = req.headers['x-sync-token'] || body.token || '';
    if (SYNC_TOKEN && token !== SYNC_TOKEN) {
      return sendJson(res, 403, { ok: false, message: '同步口令不正确' });
    }

    const action = body.action || 'ping';
    if (action === 'ping') {
      return sendJson(res, 200, {
        ok: true,
        provider: 'aliyun_ecs_node',
        serverTime: Date.now(),
        message: '阿里云自建同步服务已就绪'
      });
    }

    const familyCode = String(body.familyCode || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{4,10}$/.test(familyCode)) {
      return sendJson(res, 400, { ok: false, message: '家庭共享码格式无效' });
    }

    try {
      if (action === 'check') {
        const doc = readDoc(familyCode);
        if (!doc) return sendJson(res, 200, { ok: true, exists: false, revision: 0, updatedAt: 0, updatedBy: '' });
        return sendJson(res, 200, {
          ok: true,
          exists: true,
          revision: Number(doc.revision) || 1,
          updatedAt: Number(doc.updatedAt) || 0,
          updatedBy: doc.updatedBy || ''
        });
      }

      if (action === 'pull') {
        const doc = readDoc(familyCode);
        if (!doc) return sendJson(res, 200, { ok: true, exists: false, revision: 0, updatedAt: 0, updatedBy: '', payload: null });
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
        const existing = readDoc(familyCode);
        if (!existing && body.createIfMissing === false) {
          return sendJson(res, 404, { ok: false, message: '未找到该家庭共享码' });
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
        writeDoc(familyCode, nextDoc);
        return sendJson(res, 200, { ok: true, exists: true, revision: nextRev, updatedAt: now });
      }

      return sendJson(res, 400, { ok: false, message: `未知操作: ${action}` });
    } catch (err) {
      return sendJson(res, 500, { ok: false, message: (err && err.message) || '服务端写入异常' });
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[kaixin-sync] Aliyun sync server listening on http://0.0.0.0:${PORT}/kaixinSync`);
});
