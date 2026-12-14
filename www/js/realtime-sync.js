(function (global) {
  const S = global.KaixinStorage;

  const state = {
    status: 'offline', // 'offline' | 'connecting' | 'online' | 'syncing' | 'error'
    ws: null,
    wsRef: 1,
    heartbeatTimer: null,
    reconnectTimer: null,
    pollTimer: null,
    pushDebounceTimer: null,
    isPushing: false,
    pendingPush: false,
    listeners: new Set(),
    activeCode: '',
    lastRevision: 0
  };

  function isConfigured() {
    const cfg = S.getCloudConfig();
    return !!(cfg.url && cfg.anonKey && cfg.tableName);
  }

  function formatSyncTime() {
    const d = new Date();
    const pad = (n) => (n < 10 ? '0' + n : '' + n);
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function emit(eventObj) {
    state.listeners.forEach((fn) => {
      try {
        fn(eventObj);
      } catch (e) {}
    });
  }

  function setStatus(next) {
    if (state.status !== next) {
      state.status = next;
      emit({ type: 'status', status: next });
    }
  }

  function subscribe(fn) {
    state.listeners.add(fn);
    return () => state.listeners.delete(fn);
  }

  function getStatus() {
    return state.status;
  }

  function isJwtKey(key) {
    return typeof key === 'string' && key.split('.').length === 3 && key.indexOf('eyJ') === 0;
  }

  function restHeaders(cfg, extra) {
    const base = {
      apikey: cfg.anonKey,
      'Content-Type': 'application/json'
    };
    if (isJwtKey(cfg.anonKey)) {
      base.Authorization = `Bearer ${cfg.anonKey}`;
    }
    return Object.assign(base, extra || {});
  }

  async function fetchRemoteRow(code) {
    const cfg = S.getCloudConfig();
    const url = `${cfg.url}/rest/v1/${encodeURIComponent(cfg.tableName)}?family_code=eq.${encodeURIComponent(code)}&select=*`;
    const resp = await fetch(url, {
      method: 'GET',
      headers: restHeaders(cfg)
    });
    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      throw new Error(`HTTP ${resp.status}: ${txt || '请求失败'}`);
    }
    const rows = await resp.json();
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  }

  async function insertRemoteRow(code, payload) {
    const cfg = S.getCloudConfig();
    const url = `${cfg.url}/rest/v1/${encodeURIComponent(cfg.tableName)}`;
    const body = {
      family_code: code,
      payload,
      revision: 1,
      updated_at: Date.now(),
      updated_by: S.getMemberRole()
    };
    const resp = await fetch(url, {
      method: 'POST',
      headers: restHeaders(cfg, { Prefer: 'return=representation' }),
      body: JSON.stringify(body)
    });
    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      throw new Error(`创建失败 (${resp.status}): ${txt}`);
    }
    const rows = await resp.json();
    const row = Array.isArray(rows) ? rows[0] : rows;
    state.lastRevision = (row && row.revision) || 1;
    return row;
  }

  async function updateRemoteRow(code, payload, nextRevision) {
    const cfg = S.getCloudConfig();
    const url = `${cfg.url}/rest/v1/${encodeURIComponent(cfg.tableName)}?family_code=eq.${encodeURIComponent(code)}`;
    const body = {
      payload,
      revision: nextRevision,
      updated_at: Date.now(),
      updated_by: S.getMemberRole()
    };
    const resp = await fetch(url, {
      method: 'PATCH',
      headers: restHeaders(cfg, { Prefer: 'return=representation' }),
      body: JSON.stringify(body)
    });
    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      throw new Error(`更新失败 (${resp.status}): ${txt}`);
    }
    const rows = await resp.json();
    const row = Array.isArray(rows) ? rows[0] : rows;
    state.lastRevision = (row && row.revision) || nextRevision;
    return row;
  }

  async function testConnection() {
    if (!isConfigured()) {
      return { ok: false, message: '请先填写 Supabase Project URL 和 anon key' };
    }
    try {
      const cfg = S.getCloudConfig();
      const url = `${cfg.url}/rest/v1/${encodeURIComponent(cfg.tableName)}?select=family_code&limit=1`;
      const resp = await fetch(url, { method: 'GET', headers: restHeaders(cfg) });
      if (!resp.ok) {
        return { ok: false, message: `连接失败 (HTTP ${resp.status})，请检查 URL、Key 或是否已执行建表 SQL` };
      }
      return { ok: true, message: '连接成功！云端数据库已就绪' };
    } catch (e) {
      return { ok: false, message: `网络请求失败：${e.message || '请检查网络'}` };
    }
  }

  async function syncWithCloud(code, options) {
    const familyCode = (code || S.getFamilyCode() || '').trim().toUpperCase();
    const opts = options || {};
    if (!familyCode) return { ok: false, message: '请先输入或创建家庭共享码' };
    if (!isConfigured()) return { ok: false, message: '请先在下方配置 Supabase 云端连接' };

    const prevStatus = state.status;
    setStatus('syncing');

    try {
      const remoteRow = await fetchRemoteRow(familyCode);

      if (remoteRow) {
        const mergeRes = S.mergeBundle(remoteRow.payload, {
          preferRemoteProfile: !!opts.isJoining
        });
        const mergedPayload = S.exportAllData();
        const nextRev = (Number(remoteRow.revision) || 1) + 1;

        if (!opts.pullOnly) {
          await updateRemoteRow(familyCode, mergedPayload, nextRev);
        } else {
          state.lastRevision = Number(remoteRow.revision) || state.lastRevision;
        }

        S.setFamilyCode(familyCode);
        S.setLastSyncAt(formatSyncTime());
        setStatus(state.ws && state.ws.readyState === 1 ? 'online' : prevStatus === 'online' ? 'online' : 'online');

        if (mergeRes.changedCount > 0) {
          emit({
            type: 'remote_update',
            changedCount: mergeRes.changedCount,
            updatedBy: remoteRow.updated_by || mergeRes.updatedBy || '家人'
          });
        }

        return {
          ok: true,
          changedCount: mergeRes.changedCount,
          message: mergeRes.changedCount > 0 ? `同步成功，更新了 ${mergeRes.changedCount} 项记录` : '已是最新数据'
        };
      }

      if (opts.isJoining) {
        setStatus('offline');
        return { ok: false, message: '未找到该家庭共享码，请核对后再试' };
      }

      // 创建新家庭记录
      const payload = S.exportAllData();
      await insertRemoteRow(familyCode, payload);
      S.setFamilyCode(familyCode);
      S.setLastSyncAt(formatSyncTime());
      setStatus('online');
      return { ok: true, changedCount: 0, message: `家庭 ${familyCode} 已创建并开启实时同步` };
    } catch (e) {
      setStatus('error');
      return { ok: false, message: e.message || '同步失败，请检查网络' };
    }
  }

  async function createFamily() {
    const code = S.generateFamilyCode();
    const res = await syncWithCloud(code, { isJoining: false });
    if (res.ok) {
      startRealtime(code);
    }
    return Object.assign({ code }, res);
  }

  async function joinFamily(code) {
    const clean = (code || '').trim().toUpperCase();
    const res = await syncWithCloud(clean, { isJoining: true });
    if (res.ok) {
      startRealtime(clean);
    }
    return Object.assign({ code: clean }, res);
  }

  function pushLocalChanges() {
    const code = S.getFamilyCode();
    if (!code || !isConfigured()) return;

    clearTimeout(state.pushDebounceTimer);
    state.pushDebounceTimer = setTimeout(async () => {
      if (state.isPushing) {
        state.pendingPush = true;
        return;
      }
      state.isPushing = true;
      try {
        await syncWithCloud(code, { isJoining: false });
      } finally {
        state.isPushing = false;
        if (state.pendingPush) {
          state.pendingPush = false;
          pushLocalChanges();
        }
      }
    }, 300);
  }

  function cleanupSocket() {
    clearInterval(state.heartbeatTimer);
    clearTimeout(state.reconnectTimer);
    state.heartbeatTimer = null;
    state.reconnectTimer = null;
    if (state.ws) {
      try {
        state.ws.onopen = null;
        state.ws.onmessage = null;
        state.ws.onerror = null;
        state.ws.onclose = null;
        state.ws.close();
      } catch (e) {}
      state.ws = null;
    }
  }

  function startFallbackPolling(code) {
    clearInterval(state.pollTimer);
    state.pollTimer = setInterval(() => {
      if (!state.activeCode || document.hidden) return;
      if (state.ws && state.ws.readyState === 1) return;
      syncWithCloud(code, { pullOnly: true }).catch(() => {});
    }, 6000);
  }

  function connectWebSocket(code) {
    cleanupSocket();
    if (!code || !isConfigured()) {
      setStatus('offline');
      return;
    }

    const cfg = S.getCloudConfig();
    const wsBase = cfg.url.replace(/^http:\/\//i, 'ws://').replace(/^https:\/\//i, 'wss://');
    const wsUrl = `${wsBase}/realtime/v1/websocket?apikey=${encodeURIComponent(cfg.anonKey)}&vsn=1.0.0`;

    setStatus('connecting');
    let ws = null;
    try {
      ws = new WebSocket(wsUrl);
    } catch (e) {
      setStatus('error');
      startFallbackPolling(code);
      return;
    }

    state.ws = ws;
    const topic = `realtime:public:${cfg.tableName}`;

    ws.onopen = () => {
      if (state.ws !== ws) return;
      const joinPayload = {
        config: {
          broadcast: { self: false },
          presence: { key: '' },
          postgres_changes: [
            {
              event: '*',
              schema: 'public',
              table: cfg.tableName,
              filter: `family_code=eq.${code}`
            }
          ]
        }
      };
      if (isJwtKey(cfg.anonKey)) {
        joinPayload.access_token = cfg.anonKey;
      }
      const joinMsg = {
        topic,
        event: 'phx_join',
        payload: joinPayload,
        ref: String(state.wsRef++)
      };
      ws.send(JSON.stringify(joinMsg));
      setStatus('online');

      state.heartbeatTimer = setInterval(() => {
        if (ws.readyState === 1) {
          ws.send(
            JSON.stringify({
              topic: 'phoenix',
              event: 'heartbeat',
              payload: {},
              ref: String(state.wsRef++)
            })
          );
        }
      }, 25000);
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.event === 'postgres_changes' && msg.payload) {
          const data = msg.payload.data || msg.payload;
          const rec = data.record || data.new;
          if (!rec || rec.family_code !== code || !rec.payload) return;
          const rev = Number(rec.revision) || 0;
          if (rev > 0 && rev <= state.lastRevision) return;
          state.lastRevision = Math.max(state.lastRevision, rev);

          const mergeRes = S.mergeBundle(rec.payload, { preferRemoteProfile: false });
          S.setLastSyncAt(formatSyncTime());
          if (mergeRes.changedCount > 0) {
            emit({
              type: 'remote_update',
              changedCount: mergeRes.changedCount,
              updatedBy: rec.updated_by || mergeRes.updatedBy || '家人'
            });
          }
        }
      } catch (e) {}
    };

    ws.onerror = () => {
      setStatus('error');
    };

    ws.onclose = () => {
      if (state.ws !== ws) return;
      clearInterval(state.heartbeatTimer);
      state.heartbeatTimer = null;
      if (state.activeCode === code) {
        setStatus('connecting');
        startFallbackPolling(code);
        state.reconnectTimer = setTimeout(() => {
          if (state.activeCode === code) connectWebSocket(code);
        }, 4000);
      }
    };
  }

  function startRealtime(code) {
    const familyCode = (code || S.getFamilyCode() || '').trim().toUpperCase();
    if (!familyCode || !isConfigured()) {
      stopRealtime();
      return;
    }
    state.activeCode = familyCode;
    connectWebSocket(familyCode);
    startFallbackPolling(familyCode);
  }

  function stopRealtime() {
    state.activeCode = '';
    clearInterval(state.pollTimer);
    state.pollTimer = null;
    cleanupSocket();
    setStatus('offline');
  }

  function leaveFamily() {
    stopRealtime();
    S.setFamilyCode('');
    S.setLastSyncAt('');
    emit({ type: 'status', status: 'offline' });
  }

  function init() {
    const code = S.getFamilyCode();
    if (code && isConfigured()) {
      startRealtime(code);
      syncWithCloud(code, { pullOnly: true }).catch(() => {});
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        const c = S.getFamilyCode();
        if (c && isConfigured()) {
          connectWebSocket(c);
          syncWithCloud(c, { isJoining: false }).catch(() => {});
        }
      });
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
          const c = S.getFamilyCode();
          if (c && isConfigured()) {
            if (!state.ws || state.ws.readyState !== 1) connectWebSocket(c);
            syncWithCloud(c, { pullOnly: true }).catch(() => {});
          }
        }
      });
    }
  }

  global.KaixinSync = {
    isConfigured,
    getStatus,
    subscribe,
    testConnection,
    createFamily,
    joinFamily,
    syncWithCloud,
    pushLocalChanges,
    startRealtime,
    stopRealtime,
    leaveFamily,
    init
  };
})(window);
