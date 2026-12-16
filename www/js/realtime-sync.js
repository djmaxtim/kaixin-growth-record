(function (global) {
  const S = global.KaixinStorage;

  const state = {
    status: 'offline', // 'offline' | 'connecting' | 'online' | 'syncing' | 'error'
    pollTimer: null,
    pushDebounceTimer: null,
    isPushing: false,
    isChecking: false,
    pendingPush: false,
    listeners: new Set(),
    activeCode: '',
    lastRevision: 0,
    lastUpdatedAt: 0
  };

  function getProvider() {
    const cfg = S.getCloudConfig();
    if (!cfg.url) return 'none';
    if (cfg.url.indexOf('supabase.co') !== -1 && cfg.anonKey) return 'supabase';
    return 'http'; // 腾讯云开发 HTTP 访问服务 / 阿里云函数计算 HTTP 服务
  }

  function isConfigured() {
    const cfg = S.getCloudConfig();
    if (!cfg.url) return false;
    if (cfg.url.indexOf('supabase.co') !== -1) return !!cfg.anonKey;
    return /^https?:\/\//i.test(cfg.url);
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

  /* ==================== 腾讯云 / 阿里云 HTTP 协议 ==================== */
  async function callHttpSync(bodyObj) {
    const cfg = S.getCloudConfig();
    const payloadObj = Object.assign({}, bodyObj, cfg.syncToken ? { token: cfg.syncToken } : {});
    // 使用 text/plain 简单请求避免 WebView CORS OPTIONS 预检拦截；配合 CapacitorHttp 原生网络层彻底无跨域问题
    const resp = await fetch(cfg.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(payloadObj)
    });

    const text = await resp.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch (e) {
      throw new Error(`服务返回非 JSON (HTTP ${resp.status})`);
    }
    if (!resp.ok || (data && data.ok === false)) {
      throw new Error((data && data.message) || `请求失败 (HTTP ${resp.status})`);
    }
    return data;
  }

  async function testConnection() {
    if (!isConfigured()) {
      return { ok: false, message: '请先填写腾讯云/阿里云同步地址（以 https:// 开头）' };
    }
    try {
      const res = await callHttpSync({ action: 'ping' });
      return { ok: true, message: res.message || '连接成功！云端同步服务已就绪' };
    } catch (e) {
      return { ok: false, message: `连接失败：${e.message || '请检查地址和网络'}` };
    }
  }

  async function syncWithCloud(code, options) {
    const familyCode = (code || S.getFamilyCode() || '').trim().toUpperCase();
    const opts = options || {};
    if (!familyCode) return { ok: false, message: '请先输入或创建家庭共享码' };
    if (!isConfigured()) return { ok: false, message: '请先配置腾讯云/阿里云同步地址' };

    setStatus('syncing');

    try {
      const pullRes = await callHttpSync({ action: 'pull', familyCode });

      if (pullRes.exists && pullRes.payload) {
        let changedCount = 0;
        let finalRev = Number(pullRes.revision) || 1;
        let finalUpdatedAt = Number(pullRes.updatedAt) || Date.now();
        let updatedBy = pullRes.updatedBy || '家人';

        if (opts.isJoining) {
          // 加入已有家庭时，直接以云端家庭数据为准覆盖本机演示数据，避免把新装 App 的演示数据混入家庭组
          S.replaceAllWithRemote(pullRes.payload);
          changedCount = 1;
        } else {
          const mergeRes = S.mergeBundle(pullRes.payload, {
            preferRemoteProfile: false
          });
          changedCount = mergeRes.changedCount;
          updatedBy = pullRes.updatedBy || mergeRes.updatedBy || '家人';

          if (!opts.pullOnly) {
            const mergedPayload = S.exportAllData();
            const pushRes = await callHttpSync({
              action: 'push',
              familyCode,
              payload: mergedPayload,
              updatedBy: S.getMemberRole(),
              createIfMissing: true
            });
            finalRev = Number(pushRes.revision) || finalRev + 1;
            finalUpdatedAt = Number(pushRes.updatedAt) || Date.now();
          }
        }

        state.lastRevision = Math.max(state.lastRevision, finalRev);
        state.lastUpdatedAt = Math.max(state.lastUpdatedAt, finalUpdatedAt);
        S.setFamilyCode(familyCode);
        S.setLastSyncAt(formatSyncTime());
        setStatus('online');

        if (changedCount > 0 && !opts.isJoining) {
          emit({
            type: 'remote_update',
            changedCount,
            updatedBy
          });
        }

        return {
          ok: true,
          changedCount,
          message: opts.isJoining
            ? `已加入家庭 ${familyCode}，云端数据已同步`
            : changedCount > 0
              ? `同步成功，更新了 ${changedCount} 项记录`
              : '已是最新数据'
        };
      }

      if (opts.isJoining) {
        setStatus('offline');
        return { ok: false, message: '未找到该家庭共享码，请核对后再试' };
      }

      // 创建新家庭记录
      const payload = S.exportAllData();
      const pushRes = await callHttpSync({
        action: 'push',
        familyCode,
        payload,
        updatedBy: S.getMemberRole(),
        createIfMissing: true
      });
      state.lastRevision = Number(pushRes.revision) || 1;
      state.lastUpdatedAt = Number(pushRes.updatedAt) || Date.now();
      S.setFamilyCode(familyCode);
      S.setLastSyncAt(formatSyncTime());
      setStatus('online');
      return { ok: true, changedCount: 0, message: `家庭 ${familyCode} 已创建并开启实时同步` };
    } catch (e) {
      setStatus('error');
      return { ok: false, message: e.message || '同步失败，请检查网络' };
    }
  }

  async function checkAndPullIfNeeded(code) {
    if (state.isChecking || state.isPushing || !code || !isConfigured()) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    state.isChecking = true;
    try {
      const info = await callHttpSync({ action: 'check', familyCode: code });
      if (state.status !== 'online' && state.status !== 'syncing') {
        setStatus('online');
      }
      if (!info.exists) return;
      const remoteRev = Number(info.revision) || 0;
      const remoteTs = Number(info.updatedAt) || 0;
      if (remoteRev > state.lastRevision || remoteTs > state.lastUpdatedAt) {
        await syncWithCloud(code, { pullOnly: true });
      }
    } catch (e) {
      setStatus('error');
    } finally {
      state.isChecking = false;
    }
  }

  async function createFamily() {
    const code = S.generateFamilyCode();
    const res = await syncWithCloud(code, { isJoining: false });
    if (res.ok) startRealtime(code);
    return Object.assign({ code }, res);
  }

  async function joinFamily(code) {
    const clean = (code || '').trim().toUpperCase();
    const res = await syncWithCloud(clean, { isJoining: true });
    if (res.ok) startRealtime(clean);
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

  function startRealtime(code) {
    const familyCode = (code || S.getFamilyCode() || '').trim().toUpperCase();
    clearInterval(state.pollTimer);
    state.pollTimer = null;

    if (!familyCode || !isConfigured()) {
      state.activeCode = '';
      setStatus('offline');
      return;
    }

    state.activeCode = familyCode;
    setStatus('connecting');
    checkAndPullIfNeeded(familyCode);

    // 15 秒轻量级 revision 心跳检测（比 3 秒省 80% 云函数调用额度，切回前台与编辑时依然立即同步）
    state.pollTimer = setInterval(() => {
      checkAndPullIfNeeded(familyCode);
    }, 15000);
  }

  function stopRealtime() {
    state.activeCode = '';
    clearInterval(state.pollTimer);
    state.pollTimer = null;
    setStatus('offline');
  }

  function leaveFamily() {
    stopRealtime();
    state.lastRevision = 0;
    state.lastUpdatedAt = 0;
    S.setFamilyCode('');
    S.setLastSyncAt('');
    emit({ type: 'status', status: 'offline' });
  }

  function init() {
    const code = S.getFamilyCode();
    if (code && isConfigured()) {
      startRealtime(code);
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        const c = S.getFamilyCode();
        if (c && isConfigured()) {
          syncWithCloud(c, { isJoining: false }).catch(() => {});
        }
      });
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
          const c = S.getFamilyCode();
          if (c && isConfigured()) {
            checkAndPullIfNeeded(c);
          }
        }
      });
    }
  }

  global.KaixinSync = {
    getProvider,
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
