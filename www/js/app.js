(function () {
  const D = window.KaixinDate;
  const L = window.KaixinLunar;
  const S = window.KaixinStorage;
  const W = window.KaixinWeather;
  const TW = window.KaixinTimeWheel;
  const P = window.KaixinPoster;
  const Sync = window.KaixinSync;

  S.initStorageIfNeeded();

  const state = {
    tab: 'daily', // 'daily' | 'health' | 'stats'
    currentDate: D.getTodayStr(),
    lastKnownToday: D.getTodayStr(),
    healthTab: 'fever', // 'fever' | 'vaccine'
    vaccineTab: 'records', // 'records' | 'presets'
    statsMode: 'week', // 'week' | 'month' | 'timeline'
    timelineFilter: 'all',
    weekAnchor: D.getTodayStr(),
    monthAnchor: D.getYearMonthStr(D.getTodayStr()),
    onlyRecorded: true,
    elderMoreOpen: false,
    lastPosterUrl: '',
    pendingRemoteRefresh: false
  };

  const mainEl = document.getElementById('mainContent');
  const modalOverlay = document.getElementById('modalOverlay');
  const modalSheet = document.getElementById('modalSheet');
  const posterOverlay = document.getElementById('posterOverlay');
  const posterImg = document.getElementById('posterImg');
  const posterTitle = document.getElementById('posterTitle');
  const avatarInput = document.getElementById('avatarFileInput');
  const photoCameraInput = document.getElementById('photoCameraInput');
  const photoAlbumInput = document.getElementById('photoAlbumInput');
  const photoLightbox = document.getElementById('photoLightbox');
  const backToTopBtn = document.getElementById('backToTopBtn');
  const toastEl = document.getElementById('toast');

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 1800);
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function avatarHtml(profile, extraClass) {
    const cls = profile.gender === '女宝宝' ? 'avatar-girl' : 'avatar-boy';
    const inner = profile.avatarUrl
      ? `<img src="${esc(profile.avatarUrl)}" alt="宝宝头像" />`
      : `<span>${esc(profile.avatarEmoji || (profile.gender === '女宝宝' ? '👧' : '👶'))}</span>`;
    return `<div class="baby-avatar ${cls} ${extraClass || ''}">${inner}</div>`;
  }

  function openSheet(html) {
    modalSheet.innerHTML = html;
    modalOverlay.classList.remove('hidden');
  }

  function renderTimeField(id, val) {
    const safe = esc(val || D.getNowTimeStr());
    return `
      <input id="${id}" type="hidden" value="${safe}" />
      <button type="button" class="time-trigger" data-tw-target="${id}">
        <span data-tw-display="${id}">${safe}</span>
        <span class="time-trigger-hint">滑动选择 ›</span>
      </button>
    `;
  }

  function setTimeFieldValue(id, val) {
    const input = document.getElementById(id);
    if (input) input.value = val;
    const disp = modalSheet.querySelector(`[data-tw-display="${id}"]`);
    if (disp) disp.textContent = val;
  }

  function bindTimeWheels(onChanged) {
    modalSheet.querySelectorAll('[data-tw-target]').forEach((btn) => {
      btn.onclick = () => {
        const targetId = btn.dataset.twTarget;
        const input = document.getElementById(targetId);
        const curVal = (input && input.value) || D.getNowTimeStr();
        TW.open(curVal, (picked) => {
          setTimeFieldValue(targetId, picked);
          if (onChanged) onChanged(targetId, picked);
        });
      };
    });
  }

  function closeSheet() {
    modalOverlay.classList.add('hidden');
    modalSheet.innerHTML = '';
    if (state.pendingRemoteRefresh) {
      state.pendingRemoteRefresh = false;
      render();
    }
  }

  function getSyncBarMeta() {
    const code = S.getFamilyCode();
    const role = S.getMemberRole();
    const st = Sync.getStatus();
    if (!code) {
      return { dot: 'offline', text: `本地模式 · 记录人：${role}`, action: '开启家庭实时协作 ›' };
    }
    if (st === 'online') {
      return { dot: 'online', text: `实时同步中 · 家庭码 ${code} · ${role}`, action: '管理 ›' };
    }
    if (st === 'syncing') {
      return { dot: 'syncing', text: `正在同步 · 家庭码 ${code}`, action: '查看 ›' };
    }
    if (st === 'connecting') {
      return { dot: 'connecting', text: `连接云端中 · 家庭码 ${code}`, action: '查看 ›' };
    }
    return { dot: 'error', text: `离线/待重试 · 家庭码 ${code}`, action: '重试 ›' };
  }

  function updateSyncBarDom() {
    const bar = document.getElementById('syncStatusBar');
    if (!bar) return;
    const meta = getSyncBarMeta();
    bar.innerHTML = `
      <div class="sync-bar-left">
        <span class="sync-dot ${meta.dot}"></span>
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(meta.text)}</span>
      </div>
      <span style="flex-shrink:0;margin-left:8px">${esc(meta.action)}</span>
    `;
  }

  Sync.subscribe((evt) => {
    if (evt.type === 'status') {
      updateSyncBarDom();
    } else if (evt.type === 'remote_update') {
      const modalOpen = !modalOverlay.classList.contains('hidden');
      showToast(`${evt.updatedBy || '家人'}刚刚更新了记录`);
      if (modalOpen) {
        state.pendingRemoteRefresh = true;
      } else {
        render();
      }
    }
  });

  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeSheet();
  });

  document.getElementById('closePosterBtn').addEventListener('click', () => {
    posterOverlay.classList.add('hidden');
  });

  posterOverlay.addEventListener('click', (e) => {
    if (e.target === posterOverlay) posterOverlay.classList.add('hidden');
  });

  document.getElementById('closeLightboxBtn').addEventListener('click', () => {
    photoLightbox.classList.add('hidden');
  });
  photoLightbox.addEventListener('click', (e) => {
    if (e.target === photoLightbox) photoLightbox.classList.add('hidden');
  });

  function compressPhotoFile(file, maxSide, quality) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('读取图片失败'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('解析图片失败'));
        img.onload = () => {
          const limit = maxSide || 720;
          let w = img.width;
          let h = img.height;
          if (w > limit || h > limit) {
            if (w >= h) {
              h = Math.round((h * limit) / w);
              w = limit;
            } else {
              w = Math.round((w * limit) / h);
              h = limit;
            }
          }
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL('image/jpeg', quality || 0.68));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function openPhotoLightbox(photo, dateStr, onDeleted) {
    if (!photo || !photo.dataUrl) return;
    const li = L ? L.getLunarInfo(dateStr) : { lunarText: '' };
    const meta = `${dateStr}${li.lunarText ? ' · ' + li.lunarText : ''} ${photo.time || ''}`;
    document.getElementById('lightboxMeta').textContent = meta;
    document.getElementById('lightboxImg').src = photo.dataUrl;
    const capText = [photo.caption, photo.updatedBy || photo.recordedBy ? `（${photo.updatedBy || photo.recordedBy}记录）` : ''].filter(Boolean).join(' ');
    const capEl = document.getElementById('lightboxCaption');
    capEl.textContent = capText || '宝宝的成长瞬间';

    document.getElementById('saveLightboxBtn').onclick = () => {
      const a = document.createElement('a');
      a.href = photo.dataUrl;
      a.download = `开心成长照片_${dateStr}_${photo.time ? photo.time.replace(':', '') : '0000'}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('照片已保存');
    };

    document.getElementById('delLightboxBtn').onclick = () => {
      if (!confirm('确定要删除这张成长照片吗？')) return;
      const rec = S.getDailyRecord(dateStr);
      rec.photos = S.markItemDeleted(rec.photos, photo.id);
      S.saveDailyRecord(dateStr, rec);
      Sync.pushLocalChanges();
      photoLightbox.classList.add('hidden');
      if (onDeleted) onDeleted();
      showToast('照片已删除');
    };

    photoLightbox.classList.remove('hidden');
  }

  const TAB_ORDER = ['daily', 'health', 'stats'];
  let tabAnimTimer = null;

  function updateBackToTopVisibility() {
    if (!backToTopBtn) return;
    backToTopBtn.classList.toggle('hidden', (mainEl.scrollTop || 0) <= 220);
  }

  function resetMainTransform() {
    clearTimeout(tabAnimTimer);
    mainEl.classList.remove('tab-animating');
    mainEl.style.transition = '';
    mainEl.style.transform = '';
    mainEl.style.opacity = '';
  }

  function animateIncomingTab(direction) {
    // direction: 1 (从右向左滑入), -1 (从左向右滑入)
    if (!direction) return;
    clearTimeout(tabAnimTimer);
    mainEl.classList.add('tab-animating');
    mainEl.style.transition = 'none';
    mainEl.style.transform = `translate3d(${direction > 0 ? '22%' : '-22%'}, 0, 0)`;
    mainEl.style.opacity = '0.35';

    const run = () => {
      mainEl.style.transition = 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease-out';
      mainEl.style.transform = 'translate3d(0, 0, 0)';
      mainEl.style.opacity = '1';
      tabAnimTimer = setTimeout(resetMainTransform, 260);
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => requestAnimationFrame(run));
    } else {
      run();
    }
  }

  function switchTab(nextTab, slideDir) {
    if (TAB_ORDER.indexOf(nextTab) === -1) return;
    const prevTab = state.tab === 'vaccine' ? 'health' : state.tab;
    const prevIdx = TAB_ORDER.indexOf(prevTab);
    const nextIdx = TAB_ORDER.indexOf(nextTab);
    const dir = slideDir !== undefined ? slideDir : (prevIdx >= 0 && nextIdx !== prevIdx ? (nextIdx > prevIdx ? 1 : -1) : 0);

    state.tab = nextTab;
    document.querySelectorAll('.nav-item').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === nextTab);
    });
    render();
    mainEl.scrollTop = 0;
    updateBackToTopVisibility();
    if (dir !== 0) {
      animateIncomingTab(dir);
    } else {
      resetMainTransform();
    }
  }

  /* 底部导航切换 */
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchTab(btn.dataset.tab);
    });
  });

  /* 右下角回到顶部悬浮按钮 */
  if (mainEl && mainEl.addEventListener) {
    mainEl.addEventListener('scroll', updateBackToTopVisibility, { passive: true });
  }
  if (backToTopBtn) {
    backToTopBtn.onclick = () => {
      if (mainEl.scrollTo) {
        mainEl.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        mainEl.scrollTop = 0;
      }
    };
  }

  /* 左右滑动切换底部 3 大页面（支持跟手拖拽 + 边缘回弹 + 丝滑滑入滑出） */
  (function bindTabSwipeGesture() {
    if (!mainEl || !mainEl.addEventListener) return;
    let startX = 0;
    let startY = 0;
    let lastDx = 0;
    let startTime = 0;
    let tracking = false;
    let axisLocked = ''; // '' | 'x' | 'y'

    const isAnyOverlayOpen = () => {
      if (!modalOverlay.classList.contains('hidden')) return true;
      if (!posterOverlay.classList.contains('hidden')) return true;
      if (!photoLightbox.classList.contains('hidden')) return true;
      const twEl = document.getElementById('timeWheelOverlay');
      if (twEl && !twEl.classList.contains('hidden')) return true;
      return false;
    };

    const isInsideHorizontalScroller = (target) => {
      let node = target;
      while (node && node !== mainEl && node !== document.body) {
        if (node.tagName === 'INPUT' || node.tagName === 'TEXTAREA' || node.tagName === 'SELECT') return true;
        if (node.classList && (node.classList.contains('temp-chart-wrap') || node.classList.contains('wheel-col'))) return true;
        node = node.parentElement;
      }
      return false;
    };

    const snapBack = () => {
      mainEl.classList.add('tab-animating');
      mainEl.style.transition = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease';
      mainEl.style.transform = 'translate3d(0, 0, 0)';
      mainEl.style.opacity = '1';
      clearTimeout(tabAnimTimer);
      tabAnimTimer = setTimeout(resetMainTransform, 240);
    };

    mainEl.addEventListener('touchstart', (e) => {
      if (!e.touches || e.touches.length !== 1 || isAnyOverlayOpen() || isInsideHorizontalScroller(e.target)) {
        tracking = false;
        axisLocked = '';
        return;
      }
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      lastDx = 0;
      startTime = Date.now();
      tracking = true;
      axisLocked = '';
    }, { passive: true });

    mainEl.addEventListener('touchmove', (e) => {
      if (!tracking || !e.touches || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (!axisLocked) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.25) {
          axisLocked = 'x';
          clearTimeout(tabAnimTimer);
          mainEl.classList.add('tab-animating');
          mainEl.style.transition = 'none';
        } else {
          axisLocked = 'y';
          tracking = false;
          return;
        }
      }

      if (axisLocked !== 'x') return;
      lastDx = dx;
      const curIdx = TAB_ORDER.indexOf(state.tab === 'vaccine' ? 'health' : state.tab);
      const hitLeftEdge = dx > 0 && curIdx <= 0;
      const hitRightEdge = dx < 0 && curIdx >= TAB_ORDER.length - 1;
      // 边缘增加阻尼回弹感，正常切换跟手平移
      const offset = (hitLeftEdge || hitRightEdge)
        ? Math.max(-44, Math.min(44, dx * 0.24))
        : Math.max(-140, Math.min(140, dx * 0.65));
      const fade = (hitLeftEdge || hitRightEdge) ? 1 : Math.max(0.72, 1 - Math.abs(offset) / 380);
      mainEl.style.transform = `translate3d(${offset.toFixed(1)}px, 0, 0)`;
      mainEl.style.opacity = fade.toFixed(2);
    }, { passive: true });

    const finishTouch = (e) => {
      if (!tracking) return;
      tracking = false;
      const wasHorizontal = axisLocked === 'x';
      axisLocked = '';
      if (!e.changedTouches || !e.changedTouches.length) {
        if (wasHorizontal) snapBack();
        return;
      }

      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;
      const dt = Date.now() - startTime;
      const curIdx = TAB_ORDER.indexOf(state.tab === 'vaccine' ? 'health' : state.tab);
      const isValidSwipe =
        curIdx >= 0 &&
        dt <= 700 &&
        Math.abs(dy) <= 95 &&
        Math.abs(dx) >= Math.abs(dy) * 1.35 &&
        (Math.abs(dx) >= 58 || (Math.abs(dx) >= 34 && dt < 260));

      if (isValidSwipe && dx < 0 && curIdx < TAB_ORDER.length - 1) {
        const targetTab = TAB_ORDER[curIdx + 1];
        mainEl.style.transition = 'transform 120ms cubic-bezier(0.4, 0, 1, 1), opacity 110ms ease-in';
        mainEl.style.transform = 'translate3d(-26%, 0, 0)';
        mainEl.style.opacity = '0';
        clearTimeout(tabAnimTimer);
        tabAnimTimer = setTimeout(() => switchTab(targetTab, 1), 115);
      } else if (isValidSwipe && dx > 0 && curIdx > 0) {
        const targetTab = TAB_ORDER[curIdx - 1];
        mainEl.style.transition = 'transform 120ms cubic-bezier(0.4, 0, 1, 1), opacity 110ms ease-in';
        mainEl.style.transform = 'translate3d(26%, 0, 0)';
        mainEl.style.opacity = '0';
        clearTimeout(tabAnimTimer);
        tabAnimTimer = setTimeout(() => switchTab(targetTab, -1), 115);
      } else if (wasHorizontal || Math.abs(lastDx) > 0) {
        snapBack();
      }
    };

    mainEl.addEventListener('touchend', finishTouch, { passive: true });
    mainEl.addEventListener('touchcancel', () => {
      if (tracking || axisLocked === 'x') {
        tracking = false;
        axisLocked = '';
        snapBack();
      }
    }, { passive: true });
  })();

  function applyElderModeClass() {
    if (document.body && S.getElderMode) {
      document.body.classList.toggle('elder-mode', S.getElderMode());
    }
  }

  /* 渲染入口 */
  function render() {
    applyElderModeClass();
    if (state.tab === 'daily') renderDaily();
    else if (state.tab === 'health' || state.tab === 'vaccine') renderHealth();
    else renderStats();
  }

  /* ==================== 1. 今日记录页 ==================== */
  function descTimeSort(a, b) {
    const cmp = (b.time || b.startTime || '').localeCompare(a.time || a.startTime || '');
    if (cmp !== 0) return cmp;
    return (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0);
  }

  function descSleepSort(a, b) {
    const cmp = (b.endTime || b.startTime || '').localeCompare(a.endTime || a.startTime || '');
    if (cmp !== 0) return cmp;
    return (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0);
  }

  function isOvernightSleep(startTime, endTime) {
    if (!startTime || !endTime) return false;
    return endTime < startTime;
  }

  function formatSleepRange(startTime, endTime) {
    if (isOvernightSleep(startTime, endTime)) {
      return `昨${startTime}-${endTime}`;
    }
    return `${startTime}-${endTime}`;
  }

  function getElapsedSinceLatest(field) {
    const today = D.getTodayStr();
    const yesterday = D.shiftDate(today, -1);
    const candidates = [];
    [today, yesterday].forEach((dStr) => {
      const rec = S.getDailyRecord(dStr);
      S.getActiveItems(rec[field]).forEach((item) => {
        if (!item.time) return;
        const ts = new Date(`${dStr}T${item.time}:00`).getTime();
        if (!isNaN(ts) && ts <= Date.now() + 60000) {
          candidates.push(ts);
        }
      });
    });
    if (!candidates.length) return '';
    const latestTs = Math.max(...candidates);
    const mins = Math.max(0, Math.floor((Date.now() - latestTs) / 60000));
    if (mins < 1) return '刚刚';
    return D.formatMinutes(mins);
  }

  function jumpToSection(secId) {
    const el = document.getElementById(secId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('card-flash');
    void el.offsetWidth;
    el.classList.add('card-flash');
  }

  function formatCompactSleep(totalMinutes) {
    const mins = Math.max(0, Math.round(totalMinutes || 0));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 0 && m > 0) return `${h}时${m}分`;
    if (h > 0) return `${h}小时`;
    return `${m}分`;
  }

  function renderDaily() {
    const profile = S.getProfile();
    const record = S.getDailyRecord(state.currentDate);
    const activeFeedings = S.getActiveItems(record.feedings).sort(descTimeSort);
    const activeDiapers = S.getActiveItems(record.diapers).sort(descTimeSort);
    const activeSupplements = S.getActiveItems(record.supplements);
    const activeSleeps = S.getActiveItems(record.sleeps).map((s) => {
      const mins = s.duration != null ? s.duration : D.calcSleepMinutes(s.startTime, s.endTime);
      const overnight = isOvernightSleep(s.startTime, s.endTime);
      return Object.assign({}, s, {
        duration: mins,
        durationText: D.formatMinutes(mins),
        overnight,
        rangeText: formatSleepRange(s.startTime, s.endTime)
      });
    }).sort(descSleepSort);
    const activeExercises = S.getActiveItems(record.exercises);
    const activeCares = S.getActiveItems(record.cares);
    const activePhotos = S.getActiveItems(record.photos);
    const activeSleepTimer = S.getActiveSleep();
    const summary = S.summarizeDay(record);
    const syncMeta = getSyncBarMeta();
    const daysSinceBirth = D.calcDaysSinceBirth(profile.birthDate, state.currentDate);
    const ageDetail = D.formatAgeDetail(profile.birthDate, state.currentDate);
    const isToday = state.currentDate === D.getTodayStr();
    const isElder = S.getElderMode();
    const sinceFeed = isToday ? getElapsedSinceLatest('feedings') : '';
    const sinceDiaper = isToday ? getElapsedSinceLatest('diapers') : '';
    const lunarInfo = L ? L.getLunarInfo(state.currentDate) : { lunarText: '', solarTerm: '' };
    const weatherObj = S.WEATHER_OPTIONS.find((w) => w.label === record.weather)
      || (record.weather === '小雨' ? { label: '小雨', icon: '🌧️' } : S.WEATHER_OPTIONS[0]);
    const moodObj = S.MOOD_OPTIONS.find((m) => m.label === record.mood) || S.MOOD_OPTIONS[0];
    const tVal = parseFloat(record.temperature);
    const tempCls = !isNaN(tVal) && tVal >= 38 ? 'temp-high' : !isNaN(tVal) && tVal >= 37.3 ? 'temp-warn' : 'temp-normal';

    const allWeights = S.getWeights();
    const latestW = S.getLatestWeight(state.currentDate);
    const todayWeights = allWeights.filter((w) => w.date === state.currentDate);
    let weightDelta = '';
    if (latestW) {
      const idx = allWeights.findIndex((w) => w.id === latestW.id);
      const prev = idx >= 0 ? allWeights[idx + 1] : null;
      if (prev) {
        const diff = +(latestW.weight - prev.weight).toFixed(2);
        weightDelta = diff > 0 ? `较上次 +${diff}kg` : diff < 0 ? `较上次 ${diff}kg` : '与上次持平';
      }
    }

    const exerciseCardHtml = renderDailyCard('🤸', '#FFF7E4', '早教与锻炼', summary.exerciseCount ? `${summary.exerciseCount} 项` : '暂无记录', 'exercise', '+ 记早教', activeExercises, (it) => `
          <div class="record-time">${esc(it.time)}</div>
          <div class="record-main">
            <div class="record-top">
              <span class="tag tag-amber">${esc(it.category)}</span>
              ${it.duration ? `<span class="record-sub">${it.duration} 分钟</span>` : ''}
              ${(it.updatedBy || it.recordedBy) ? `<span class="recorder-pill">${esc(it.updatedBy || it.recordedBy)}记</span>` : ''}
            </div>
            ${it.note ? `<div class="record-note">${esc(it.note)}</div>` : ''}
          </div>
          <div class="record-actions">
            <button type="button" class="record-edit-btn" data-edit="exercise" data-id="${it.id}" aria-label="修改">✎</button>
            <button type="button" class="record-del" data-del="exercises" data-id="${it.id}" aria-label="删除">×</button>
          </div>
        `, true);

    const careCardHtml = renderDailyCard('🛁', '#FFF0F5', '当日护理', summary.careCount ? `${summary.careCount} 项` : '暂无记录', 'care', '+ 记护理', activeCares, (it) => `
          <div class="record-time">${esc(it.time)}</div>
          <div class="record-main">
            <div class="record-top">
              <span class="tag tag-pink">${esc(it.category)}</span>
              ${(it.updatedBy || it.recordedBy) ? `<span class="recorder-pill">${esc(it.updatedBy || it.recordedBy)}记</span>` : ''}
            </div>
            ${it.note ? `<div class="record-note">${esc(it.note)}</div>` : ''}
          </div>
          <div class="record-actions">
            <button type="button" class="record-edit-btn" data-edit="care" data-id="${it.id}" aria-label="修改">✎</button>
            <button type="button" class="record-del" data-del="cares" data-id="${it.id}" aria-label="删除">×</button>
          </div>
        `, true);

    const photoCardHtml = `
        <!-- 每日成长照片（拍照 / 上传） -->
        <div class="card ${!activePhotos.length ? 'card-compact' : ''}" id="sec-photo">
          <div class="card-header">
            <div class="card-title-wrap">
              <div class="card-icon" style="background:#FFF0EB">📷</div>
              <span class="card-title">每日成长照片</span>
              <span class="card-subtitle">${activePhotos.length ? activePhotos.length + ' 张' : '暂无照片'}</span>
            </div>
            <button class="add-btn" id="addPhotoBtn">+ 拍/传照片</button>
          </div>
          ${activePhotos.length ? `
              <div class="photo-grid">
                ${activePhotos.map((ph) => `
                  <div class="photo-tile" data-view-photo="${ph.id}">
                    <img src="${esc(ph.dataUrl)}" alt="成长照片" />
                    <span class="photo-badge">${esc(ph.caption || ph.time || '')}</span>
                  </div>
                `).join('')}
              </div>
            ` : ''}
        </div>
    `;

    const weightCardHtml = `
        <!-- 体重记录（非每日必填） -->
        <div class="card">
          <div class="card-header">
            <div class="card-title-wrap">
              <div class="card-icon" style="background:#E9FAF3">⚖️</div>
              <span class="card-title">体重记录</span>
              ${latestW ? `<span class="card-subtitle">最新 ${latestW.weight} kg</span>` : ''}
            </div>
            <button class="add-btn" data-add="weight">+ 记体重</button>
          </div>
          ${latestW ? `
            <div class="weight-bar">
              <div>
                <div style="font-size:13px;font-weight:700;color:#2B7A5D">最近一次测量</div>
                <div style="font-size:11.5px;color:#7D998E;margin-top:2px">${esc(latestW.date)}${latestW.note ? ' · ' + esc(latestW.note) : ''}</div>
              </div>
              <div style="text-align:right">
                <div class="weight-val">${latestW.weight} <span style="font-size:12px">kg</span></div>
                ${weightDelta ? `<span class="tag tag-mint" style="margin-top:3px">${weightDelta}</span>` : ''}
              </div>
            </div>
          ` : '<div class="empty-tip">暂无体重记录（称重时随时记录即可）</div>'}
          ${todayWeights.length ? `
            <div class="record-list" style="margin-top:10px">
              ${todayWeights.map((w) => `
                <div class="record-item" data-edit="weight" data-id="${w.id}">
                  <div class="record-time">当日</div>
                  <div class="record-main">
                    <div class="record-top"><span class="record-strong">${w.weight} kg</span><span class="tag tag-mint">已记录</span></div>
                    ${w.note ? `<div class="record-note">${esc(w.note)}</div>` : ''}
                  </div>
                  <div class="record-actions">
                    <button type="button" class="record-edit-btn" data-edit="weight" data-id="${w.id}" aria-label="修改">✎</button>
                    <button type="button" class="record-del" data-del="weights" data-id="${w.id}" aria-label="删除">×</button>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>
    `;

    mainEl.innerHTML = `
      <div class="hero-bg">
        <div class="baby-card" id="openProfileBtn">
          <div class="baby-left">
            ${avatarHtml(profile)}
            <div style="min-width:0">
              <div class="baby-name-row">
                <span class="baby-name">${esc(profile.name || '开心')}</span>
                <span class="gender-badge ${profile.gender === '女宝宝' ? 'badge-girl' : 'badge-boy'}">${profile.gender === '女宝宝' ? '♀ 女宝宝' : '♂ 男宝宝'}</span>
              </div>
              <div class="baby-meta">出生：${esc(profile.birthDate || '点击设置')} · ${esc(ageDetail)}</div>
            </div>
          </div>
          <div class="days-box">
            <span class="days-label">出生第</span>
            <div><span class="days-num">${daysSinceBirth}</span><span class="days-unit">天</span></div>
          </div>
        </div>

        <div class="sync-bar" id="syncStatusBar">
          <div class="sync-bar-left">
            <span class="sync-dot ${syncMeta.dot}"></span>
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(syncMeta.text)}</span>
          </div>
          <span style="flex-shrink:0;margin-left:8px">${esc(syncMeta.action)}</span>
        </div>

        <div class="date-bar">
          <button class="date-arrow" id="prevDayBtn">‹ 前一天</button>
          <div class="date-center">
            <span class="date-text">${state.currentDate}</span>
            <span class="date-sub">${D.getWeekdayLabel(state.currentDate)}</span>
            ${lunarInfo.lunarText ? `
              <div class="date-lunar-row">
                <span class="date-lunar">${esc(lunarInfo.lunarText)}</span>
                ${lunarInfo.solarTerm ? `<span class="solar-term-badge">🌿 ${esc(lunarInfo.solarTerm)}</span>` : ''}
              </div>
            ` : ''}
            <input type="date" class="date-native-input" id="dailyDateInput" value="${state.currentDate}" />
          </div>
          <div class="date-right-group">
            ${!isToday ? '<button class="today-dot" id="backTodayBtn">今</button>' : ''}
            <button class="date-arrow" id="nextDayBtn">后一天 ›</button>
          </div>
        </div>
      </div>

      <div class="container">
        <div class="card">
          <div class="card-header">
            <div class="card-title-wrap">
              <div class="card-icon" style="background:#FFF4E0">🌤️</div>
              <span class="card-title">当日状态</span>
            </div>
            <div style="display:flex;align-items:center;gap:8px">
              ${isToday ? '<button class="add-btn" id="autoWeatherQuickBtn">🔄 更新天气</button>' : ''}
              <span class="card-subtitle">点击修改</span>
            </div>
          </div>
          <div class="status-grid" id="openStatusBtn">
            <div class="status-item">
              <span class="status-label">当日天气</span>
              <span class="status-val">${weatherObj.icon} ${esc(record.weather)}</span>
              ${record.weatherTemp ? `<span class="status-temp-sub">${esc(record.weatherTemp)}°C</span>` : ''}
            </div>
            <div class="status-divider"></div>
            <div class="status-item">
              <span class="status-label">精神状态</span>
              <span class="status-val">${moodObj.icon} ${esc(record.mood)}</span>
            </div>
            <div class="status-divider"></div>
            <div class="status-item">
              <span class="status-label">当日体温</span>
              <span class="status-val ${tempCls}">${esc(record.temperature || '36.6')}°C</span>
            </div>
          </div>
        </div>

        <div class="summary-strip">
          <div class="summary-tile tile-peach" data-jump-sec="sec-feeding"><span class="tile-val">${summary.totalMilk}ml</span><span class="tile-label">总奶量(${summary.feedingCount}次)</span></div>
          <div class="summary-tile tile-blue" data-jump-sec="sec-diaper"><span class="tile-val">${summary.peeCount}/${summary.poopCount}</span><span class="tile-label">小便/大便</span></div>
          <div class="summary-tile tile-purple" data-jump-sec="sec-sleep"><span class="tile-val">${formatCompactSleep(summary.totalSleepMin)}</span><span class="tile-label">总睡眠</span></div>
          <div class="summary-tile tile-mint" data-jump-sec="sec-supplement"><span class="tile-val">${summary.supplementCount}项</span><span class="tile-label">今日补剂</span></div>
        </div>

        ${isToday && (sinceFeed || sinceDiaper) ? `
          <div class="since-strip">
            <div class="since-pill" data-jump-sec="sec-feeding" id="sinceFeedPill">🍼 距上次喝奶 <b>${sinceFeed || '暂无'}</b></div>
            <div class="since-pill" data-jump-sec="sec-diaper" id="sinceDiaperPill">🧷 距上次尿裤 <b>${sinceDiaper || '暂无'}</b></div>
          </div>
        ` : ''}

        ${isElder ? `
          <div class="elder-quick-grid">
            <button class="elder-quick-btn eq-milk" id="eqMilkBtn">🍼 记喝奶</button>
            <button class="elder-quick-btn eq-pee" id="eqPeeBtn">💧 换小便</button>
            <button class="elder-quick-btn eq-poop" id="eqPoopBtn">💩 换大便</button>
            <button class="elder-quick-btn eq-sleep ${activeSleepTimer ? 'sleeping' : ''}" id="eqSleepBtn">${activeSleepTimer ? '☀️ 醒来结束' : '🌙 开始睡觉'}</button>
          </div>
        ` : ''}

        ${renderDailyCard('🍼', '#FFF0EB', '喝奶记录', `共 ${summary.totalMilk} ml`, 'feeding', '+ 记喝奶', activeFeedings, (it) => `
          <div class="record-time">${esc(it.time)}</div>
          <div class="record-main">
            <div class="record-top">
              <span class="record-strong">${it.amount} ml</span>
              <span class="tag tag-peach">${esc(it.type)}</span>
              ${(it.updatedBy || it.recordedBy) ? `<span class="recorder-pill">${esc(it.updatedBy || it.recordedBy)}记</span>` : ''}
            </div>
            ${it.note ? `<div class="record-note">${esc(it.note)}</div>` : ''}
          </div>
          <div class="record-actions">
            <button type="button" class="record-edit-btn" data-edit="feeding" data-id="${it.id}" aria-label="修改">✎</button>
            <button type="button" class="record-del" data-del="feedings" data-id="${it.id}" aria-label="删除">×</button>
          </div>
        `, false)}

        ${renderDailyCard('🧷', '#ECF6FF', '纸尿裤记录', `小便${summary.peeCount} · 大便${summary.poopCount}`, 'diaper', '+ 换尿裤', activeDiapers, (it) => `
          <div class="record-time">${esc(it.time)}</div>
          <div class="record-main">
            <div class="record-top">
              <span class="tag ${it.type === 'poop' ? 'tag-amber' : it.type === 'both' ? 'tag-pink' : 'tag-blue'}">${it.type === 'poop' ? '💩 大便' : it.type === 'both' ? '🧷 大小便' : '💧 小便'}</span>
              ${(it.updatedBy || it.recordedBy) ? `<span class="recorder-pill">${esc(it.updatedBy || it.recordedBy)}记</span>` : ''}
            </div>
            ${it.note ? `<div class="record-note">${esc(it.note)}</div>` : ''}
          </div>
          <div class="record-actions">
            <button type="button" class="record-edit-btn" data-edit="diaper" data-id="${it.id}" aria-label="修改">✎</button>
            <button type="button" class="record-del" data-del="diapers" data-id="${it.id}" aria-label="删除">×</button>
          </div>
        `, false)}

        <!-- 睡眠时间（支持一键开始/结束计时 + 手动填写） -->
        <div class="card" id="sec-sleep">
          <div class="card-header">
            <div class="card-title-wrap">
              <div class="card-icon" style="background:#F3F0FF">😴</div>
              <span class="card-title">睡眠时间</span>
              <span class="card-subtitle">共 ${summary.totalSleepText}</span>
            </div>
            <button class="add-btn" data-add="sleep">+ 手动记</button>
          </div>

          ${activeSleepTimer ? `
            <div class="sleep-timer-bar sleeping">
              <div class="sleep-timer-info">
                <div class="sleep-timer-title">😴 宝宝正在睡觉中${activeSleepTimer.startedBy ? '（' + esc(activeSleepTimer.startedBy) + '开启）' : ''}</div>
                <div class="sleep-timer-sub" id="sleepElapsedText">${activeSleepTimer.startDate && activeSleepTimer.startDate !== D.getTodayStr() ? '昨 ' : ''}入睡 ${esc(activeSleepTimer.startTime)} · 已睡 ${D.formatMinutes(Math.max(1, Math.round((Date.now() - activeSleepTimer.startTs) / 60000)))}</div>
              </div>
              <div class="sleep-timer-btns">
                <button class="btn-sleep-end" id="endSleepBtn">☀️ 结束</button>
                <button class="btn-sleep-cancel" id="cancelSleepBtn">取消</button>
              </div>
            </div>
          ` : `
            <div class="sleep-timer-bar">
              <div class="sleep-timer-info">
                <div class="sleep-timer-title">快捷睡眠计时（支持家人接力）</div>
                <div class="sleep-timer-sub">点「开始」自动记入睡，醒来任意家人点「结束」</div>
              </div>
              <div class="sleep-timer-btns">
                <button class="btn-sleep-start" id="startSleepBtn">🌙 开始</button>
              </div>
            </div>
          `}

          ${!activeSleeps.length
            ? '<div class="empty-tip">暂无睡眠记录，可点上方「开始」或右上角「+ 手动记」</div>'
            : `<div class="record-list">${activeSleeps.map((it) => `
              <div class="record-item" data-edit="sleep" data-id="${it.id}">
                <div class="record-time wide">${esc(it.rangeText)}</div>
                <div class="record-main">
                  <div class="record-top">
                    <span class="record-strong">${esc(it.durationText)}</span>
                    <span class="tag tag-purple">${esc(it.type || '小睡')}</span>
                    ${(it.overnight || it.splitCrossDay) ? '<span class="tag tag-blue">跨日</span>' : ''}
                    ${(it.updatedBy || it.recordedBy) ? `<span class="recorder-pill">${esc(it.updatedBy || it.recordedBy)}记</span>` : ''}
                  </div>
                  ${it.note ? `<div class="record-note">${esc(it.note)}</div>` : ''}
                </div>
                <div class="record-actions">
                  <button type="button" class="record-edit-btn" data-edit="sleep" data-id="${it.id}" aria-label="修改">✎</button>
                  <button type="button" class="record-del" data-del="sleeps" data-id="${it.id}" aria-label="删除">×</button>
                </div>
              </div>
            `).join('')}</div>`}
        </div>

        ${renderDailyCard('💊', '#E9FAF3', '每日补剂', summary.supplementCount ? `已记录 ${summary.supplementCount} 项` : '暂无记录', 'supplement', '+ 记补剂', activeSupplements, (it) => `
          <div class="record-time">${esc(it.time)}</div>
          <div class="record-main">
            <div class="record-top">
              <span class="tag tag-mint">${esc(it.category)}</span>
              ${it.dose ? `<span class="record-sub">${esc(it.dose)}</span>` : ''}
              ${(it.updatedBy || it.recordedBy) ? `<span class="recorder-pill">${esc(it.updatedBy || it.recordedBy)}记</span>` : ''}
            </div>
            ${it.note ? `<div class="record-note">${esc(it.note)}</div>` : ''}
          </div>
          <div class="record-actions">
            <button type="button" class="record-edit-btn" data-edit="supplement" data-id="${it.id}" aria-label="修改">✎</button>
            <button type="button" class="record-del" data-del="supplements" data-id="${it.id}" aria-label="删除">×</button>
          </div>
        `, true)}

        ${isElder ? `
          ${photoCardHtml}
          <button class="elder-more-toggle" id="elderMoreToggleBtn">${state.elderMoreOpen ? '收起更多记录（早教 / 护理 / 体重） ▲' : '展开更多记录（早教 / 护理 / 体重） ▼'}</button>
          ${state.elderMoreOpen ? `${exerciseCardHtml}${careCardHtml}${weightCardHtml}` : ''}
        ` : `
          ${exerciseCardHtml}
          ${careCardHtml}
          ${photoCardHtml}
          ${weightCardHtml}
        `}
      </div>
    `;

    bindDailyEvents();
  }

  function renderDailyCard(icon, iconBg, title, sub, type, btnText, list, itemFn, autoCompact) {
    const compact = !!(autoCompact && !list.length);
    return `
      <div class="card ${compact ? 'card-compact' : ''}" id="sec-${type}">
        <div class="card-header">
          <div class="card-title-wrap">
            <div class="card-icon" style="background:${iconBg}">${icon}</div>
            <span class="card-title">${title}</span>
            <span class="card-subtitle">${sub}</span>
          </div>
          <button class="add-btn" data-add="${type}">${btnText}</button>
        </div>
        ${compact
          ? ''
          : (!list.length
            ? '<div class="empty-tip">暂无记录，点击右上角添加</div>'
            : `<div class="record-list">${list.map((it) => `<div class="record-item" data-edit="${type}" data-id="${it.id}">${itemFn(it)}</div>`).join('')}</div>`)}
      </div>
    `;
  }

  function bindDailyEvents() {
    document.getElementById('openProfileBtn').onclick = openProfileModal;
    document.getElementById('syncStatusBar').onclick = openFamilySyncModal;
    document.getElementById('openStatusBtn').onclick = openStatusModal;
    mainEl.querySelectorAll('[data-jump-sec]').forEach((el) => {
      el.onclick = () => jumpToSection(el.dataset.jumpSec);
    });
    const autoWBtn = document.getElementById('autoWeatherQuickBtn');
    if (autoWBtn) {
      autoWBtn.onclick = () => autoUpdateTodayWeather(true, true);
    }
    const saveSleepSegments = (segments, meta, editCtx) => {
      const role = S.getMemberRole();
      let reusedEditId = false;
      segments.forEach((seg) => {
        const rec = S.getDailyRecord(seg.date);
        const list = (rec.sleeps || []).slice();
        const canReuse = !!(editCtx && editCtx.editId && !reusedEditId && seg.date === editCtx.originDate);
        const id = canReuse ? editCtx.editId : S.genId('sleep');
        if (canReuse) reusedEditId = true;
        const stamped = S.markItemUpdated({
          id,
          startTime: seg.startTime,
          endTime: seg.endTime,
          duration: seg.duration,
          type: meta.type,
          note: meta.note,
          splitCrossDay: !!seg.isSplit,
          recordedBy: (editCtx && editCtx.recordedBy) || role
        }, role);
        const idx = list.findIndex((x) => x.id === id);
        if (idx >= 0) list[idx] = stamped; else list.push(stamped);
        list.sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
        rec.sleeps = list;
        S.saveDailyRecord(seg.date, rec);
      });
      if (editCtx && editCtx.editId && !reusedEditId && editCtx.originDate) {
        const origRec = S.getDailyRecord(editCtx.originDate);
        origRec.sleeps = S.markItemDeleted(origRec.sleeps, editCtx.editId);
        S.saveDailyRecord(editCtx.originDate, origRec);
      }
    };

    const doStartSleep = () => {
      const nowStr = D.getNowTimeStr();
      const today = D.getTodayStr();
      S.setActiveSleep({ startTime: nowStr, startDate: today, startTs: Date.now(), startedBy: S.getMemberRole() });
      Sync.pushLocalChanges();
      renderDaily();
      showToast(`已记录开始睡觉（${nowStr}）`);
    };
    const doEndSleep = () => {
      const timer = S.getActiveSleep();
      if (!timer) return;
      const endTime = D.getNowTimeStr();
      const targetDate = D.getTodayStr();
      const startDate = timer.startDate || (endTime < timer.startTime ? D.shiftDate(targetDate, -1) : targetDate);
      const startHour = parseInt((timer.startTime || '12:00').split(':')[0], 10);
      const sleepType = (startHour >= 20 || startHour < 6 || startDate < targetDate)
        ? '夜睡'
        : (startHour >= 12 && startHour < 15 ? '午睡' : '小睡');

      let segments = D.splitOvernightSleep(startDate, timer.startTime, targetDate, endTime);
      if (!segments.length) {
        // 不足1分钟时至少记录1分钟
        segments = [{ date: targetDate, startTime: timer.startTime, endTime, duration: 1, isSplit: false }];
      }
      saveSleepSegments(segments, { type: sleepType, note: '一键计时记录' }, null);
      S.setActiveSleep(null);
      Sync.pushLocalChanges();
      state.currentDate = targetDate;
      renderDaily();
      if (segments.length > 1) {
        const summaryStr = segments.map((s) => `${s.date.slice(5)}(${D.formatMinutes(s.duration)})`).join(' + ');
        showToast(`跨日睡眠已拆分：${summaryStr}`);
      } else {
        showToast(`已记录睡眠：${D.formatMinutes(segments[0].duration)}`);
      }
    };
    const doQuickDiaper = (diaperType) => {
      const nowStr = D.getNowTimeStr();
      const targetDate = state.currentDate;
      const rec = S.getDailyRecord(targetDate);
      const role = S.getMemberRole();
      const list = (rec.diapers || []).slice();
      list.push(S.markItemUpdated({
        id: S.genId('diaper'),
        time: nowStr,
        type: diaperType,
        note: '',
        recordedBy: role
      }, role));
      list.sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      rec.diapers = list;
      S.saveDailyRecord(targetDate, rec);
      Sync.pushLocalChanges();
      renderDaily();
      showToast(`已记一笔${diaperType === 'poop' ? '大便' : '小便'}（${nowStr}）`);
    };

    const startSleepBtn = document.getElementById('startSleepBtn');
    if (startSleepBtn) startSleepBtn.onclick = doStartSleep;
    const endSleepBtn = document.getElementById('endSleepBtn');
    if (endSleepBtn) endSleepBtn.onclick = doEndSleep;

    const eqMilkBtn = document.getElementById('eqMilkBtn');
    if (eqMilkBtn) eqMilkBtn.onclick = () => openRecordModal('feeding', '');
    const eqPeeBtn = document.getElementById('eqPeeBtn');
    if (eqPeeBtn) eqPeeBtn.onclick = () => doQuickDiaper('pee');
    const eqPoopBtn = document.getElementById('eqPoopBtn');
    if (eqPoopBtn) eqPoopBtn.onclick = () => doQuickDiaper('poop');
    const eqSleepBtn = document.getElementById('eqSleepBtn');
    if (eqSleepBtn) eqSleepBtn.onclick = () => (S.getActiveSleep() ? doEndSleep() : doStartSleep());
    const elderMoreBtn = document.getElementById('elderMoreToggleBtn');
    if (elderMoreBtn) {
      elderMoreBtn.onclick = () => {
        state.elderMoreOpen = !state.elderMoreOpen;
        renderDaily();
      };
    }
    const cancelSleepBtn = document.getElementById('cancelSleepBtn');
    if (cancelSleepBtn) {
      cancelSleepBtn.onclick = () => {
        if (!confirm('确定取消本次睡眠计时吗？')) return;
        S.setActiveSleep(null);
        Sync.pushLocalChanges();
        renderDaily();
        showToast('已取消计时');
      };
    }
    document.getElementById('addPhotoBtn').onclick = openPhotoModal;
    mainEl.querySelectorAll('[data-view-photo]').forEach((el) => {
      el.onclick = () => {
        const rec = S.getDailyRecord(state.currentDate);
        const ph = S.getActiveItems(rec.photos).find((p) => p.id === el.dataset.viewPhoto);
        if (ph) openPhotoLightbox(ph, state.currentDate, renderDaily);
      };
    });
    document.getElementById('prevDayBtn').onclick = () => {
      state.currentDate = D.shiftDate(state.currentDate, -1);
      renderDaily();
    };
    document.getElementById('nextDayBtn').onclick = () => {
      state.currentDate = D.shiftDate(state.currentDate, 1);
      renderDaily();
    };
    const backBtn = document.getElementById('backTodayBtn');
    if (backBtn) backBtn.onclick = () => { state.currentDate = D.getTodayStr(); renderDaily(); };
    document.getElementById('dailyDateInput').onchange = (e) => {
      if (e.target.value) { state.currentDate = e.target.value; renderDaily(); }
    };

    mainEl.querySelectorAll('[data-add]').forEach((btn) => {
      btn.onclick = () => openRecordModal(btn.dataset.add, '');
    });
    mainEl.querySelectorAll('[data-edit]').forEach((el) => {
      el.onclick = (e) => {
        if (e && e.target && e.target.closest && e.target.closest('[data-del]')) return;
        if (e && e.stopPropagation) e.stopPropagation();
        openRecordModal(el.dataset.edit, el.dataset.id);
      };
    });
    mainEl.querySelectorAll('[data-del]').forEach((btn) => {
      btn.onclick = (e) => {
        if (e && e.stopPropagation) e.stopPropagation();
        if (!confirm('确定要删除这条记录吗？')) return;
        const field = btn.dataset.del;
        const id = btn.dataset.id;
        if (field === 'weights') {
          S.saveWeights(S.markItemDeleted(S.getRawWeights(), id));
        } else {
          const rec = S.getDailyRecord(state.currentDate);
          rec[field] = S.markItemDeleted(rec[field], id);
          S.saveDailyRecord(state.currentDate, rec);
        }
        Sync.pushLocalChanges();
        renderDaily();
        showToast('已删除');
      };
    });
  }

  /* ==================== 2. 健康档案页（发烧与用药 + 疫苗记录） ==================== */
  function buildTempCurveSvg(logs) {
    const pts = logs.slice(0, 10).reverse();
    if (!pts.length) return '';
    const W = Math.max(320, pts.length * 56 + 44);
    const H = 176;
    const padL = 38;
    const padR = 18;
    const padT = 22;
    const padB = 34;
    const minT = 35.5;
    const maxT = 40.5;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const toY = (t) => {
      const clamped = Math.max(minT, Math.min(maxT, Number(t) || 36.6));
      return padT + ((maxT - clamped) / (maxT - minT)) * plotH;
    };
    const toX = (idx) => (pts.length === 1 ? padL + plotW / 2 : padL + (idx / (pts.length - 1)) * plotW);

    const y373 = toY(37.3).toFixed(1);
    const y385 = toY(38.5).toFixed(1);
    const polyPts = pts.map((p, i) => `${toX(i).toFixed(1)},${toY(p.temp).toFixed(1)}`).join(' ');

    return `
      <div class="temp-chart-wrap">
        <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block;margin:0 auto">
          <line x1="${padL}" y1="${y385}" x2="${W - padR}" y2="${y385}" stroke="#FF6B6B" stroke-width="1.2" stroke-dasharray="4,3" />
          <text x="${padL - 4}" y="${Number(y385) + 3}" text-anchor="end" font-size="9" fill="#E04747">38.5</text>
          <line x1="${padL}" y1="${y373}" x2="${W - padR}" y2="${y373}" stroke="#F5A623" stroke-width="1.2" stroke-dasharray="4,3" />
          <text x="${padL - 4}" y="${Number(y373) + 3}" text-anchor="end" font-size="9" fill="#D48806">37.3</text>
          ${pts.length > 1 ? `<polyline fill="none" stroke="#FF7452" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" points="${polyPts}" />` : ''}
          ${pts.map((p, i) => {
            const cx = toX(i).toFixed(1);
            const cy = toY(p.temp).toFixed(1);
            const tv = Number(p.temp);
            const col = tv >= 38.5 ? '#E04747' : tv >= 37.3 ? '#E68A00' : '#2B9D74';
            return `
              <circle cx="${cx}" cy="${cy}" r="4.5" fill="${col}" stroke="#FFFFFF" stroke-width="1.5" />
              <text x="${cx}" y="${Number(cy) - 8}" text-anchor="middle" font-size="10" font-weight="700" fill="${col}">${p.temp}°</text>
              <text x="${cx}" y="${H - 16}" text-anchor="middle" font-size="9" fill="#8C7D75">${esc((p.time || '').slice(0, 5))}</text>
              <text x="${cx}" y="${H - 5}" text-anchor="middle" font-size="8.5" fill="#B4A7A0">${esc((p.date || '').slice(5))}</text>
            `;
          }).join('')}
        </svg>
        <div class="temp-legend">
          <span><b style="color:#2B9D74">●</b> 正常(&lt;37.3°C)</span>
          <span><b style="color:#E68A00">●</b> 低热(37.3-38.4°C)</span>
          <span><b style="color:#E04747">●</b> 高热(≥38.5°C)</span>
        </div>
      </div>
    `;
  }

  function calcMedIntervalBanner(medLogs) {
    const latestWithInterval = medLogs.find((m) => Number(m.intervalHours) > 0);
    if (!latestWithInterval) return '';
    const dtStr = `${latestWithInterval.date}T${latestWithInterval.time || '00:00'}:00`;
    const ts = new Date(dtStr).getTime();
    if (isNaN(ts)) return '';
    const elapsedMins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
    const needMins = Number(latestWithInterval.intervalHours) * 60;
    if (elapsedMins < needMins) {
      const remain = needMins - elapsedMins;
      return `
        <div class="med-alert-banner med-alert-warn">
          ⚠️ 距上次服用「${esc(latestWithInterval.name)}」（${esc(latestWithInterval.date.slice(5))} ${esc(latestWithInterval.time)}）已过 <b>${D.formatMinutes(elapsedMins)}</b>，建议间隔 ${latestWithInterval.intervalHours} 小时（还需等待 <b>${D.formatMinutes(remain)}</b>，请勿重复喂药）
        </div>
      `;
    }
    return `
      <div class="med-alert-banner med-alert-safe">
        ✅ 距上次服用「${esc(latestWithInterval.name)}」（${esc(latestWithInterval.date.slice(5))} ${esc(latestWithInterval.time)}）已过 ${D.formatMinutes(elapsedMins)}，已满 ${latestWithInterval.intervalHours} 小时安全间隔
      </div>
    `;
  }

  function renderHealth() {
    const vaccines = S.getVaccines();
    const tempLogs = S.getTempLogs();
    const medLogs = S.getMedLogs();
    const symptomLogs = S.getSymptomLogs();
    const clinicVisits = S.getClinicVisits();
    const latestTemp = tempLogs[0];
    const isFever = state.healthTab === 'fever';

    const presets = S.VACCINE_SCHEDULE_PRESETS.map((p) =>
      Object.assign({}, p, { done: vaccines.some((v) => v.name === p.name && v.dose === p.dose) })
    );

    mainEl.innerHTML = `
      <div class="container">
        <div class="banner-green" style="gap:12px">
          <div style="min-width:0;flex:1">
            <div style="font-size:17px;font-weight:800;white-space:nowrap">🩺 宝宝健康档案</div>
            <div style="font-size:11.5px;opacity:0.92;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">发烧曲线 · 用药间隔 · 就医 · 疫苗</div>
          </div>
          <div style="flex-shrink:0;min-width:74px;text-align:center;background:rgba(255,255,255,0.2);border-radius:12px;padding:8px 12px;white-space:nowrap">
            <div style="font-size:18px;font-weight:800;line-height:1.15;font-variant-numeric:tabular-nums">${latestTemp ? latestTemp.temp + '°C' : vaccines.length + '剂'}</div>
            <div style="font-size:10.5px;margin-top:2px;opacity:0.95">${latestTemp ? '最新体温' : '已种疫苗'}</div>
          </div>
        </div>

        <div class="mode-switch" style="margin-bottom:13px">
          <button class="mode-tab ${isFever ? 'active' : ''}" data-htab="fever">🌡️ 发烧与用药</button>
          <button class="mode-tab ${!isFever ? 'active' : ''}" data-htab="vaccine">💉 疫苗记录 (${vaccines.length})</button>
        </div>

        ${isFever ? `
          <!-- 1. 多次体温与退烧曲线 -->
          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <div class="card-icon" style="background:#FFF0EB">🌡️</div>
                <span class="card-title">体温监测与曲线</span>
                <span class="card-subtitle">${tempLogs.length} 次</span>
              </div>
              <button class="add-btn" id="addTempLogBtn">+ 记体温</button>
            </div>

            ${tempLogs.length ? buildTempCurveSvg(tempLogs) : ''}

            ${!tempLogs.length
              ? '<div class="empty-tip">宝宝发烧时可一天记录多次体温，自动生成退烧折线图</div>'
              : `<div class="record-list">${tempLogs.slice(0, 12).map((t) => {
                const tv = Number(t.temp);
                const cls = tv >= 38.5 ? 'temp-high' : tv >= 37.3 ? 'temp-warn' : 'temp-normal';
                return `
                  <div class="record-item">
                    <div class="record-time wide"><div>${esc(t.time)}</div><div style="font-size:10px;color:#9B8E87;font-weight:400">${esc(t.date.slice(5))}</div></div>
                    <div class="record-main" data-edit-temp="${t.id}">
                      <div class="record-top">
                        <span class="record-strong ${cls}">${esc(t.temp)}°C</span>
                        <span class="tag tag-peach">${esc(t.site || '耳温')}</span>
                        ${(t.updatedBy || t.recordedBy) ? `<span class="recorder-pill">${esc(t.updatedBy || t.recordedBy)}记</span>` : ''}
                      </div>
                      ${t.note ? `<div class="record-note">${esc(t.note)}</div>` : ''}
                    </div>
                    <button class="record-del" data-del-temp="${t.id}">×</button>
                  </div>
                `;
              }).join('')}</div>`}
          </div>

          <!-- 2. 用药记录与安全间隔 -->
          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <div class="card-icon" style="background:#E9FAF3">💊</div>
                <span class="card-title">用药与降温记录</span>
                <span class="card-subtitle">${medLogs.length} 次</span>
              </div>
              <button class="add-btn" id="addMedLogBtn">+ 记用药</button>
            </div>

            ${calcMedIntervalBanner(medLogs)}

            ${!medLogs.length
              ? '<div class="empty-tip">记录退烧药/降温处理，自动计算距上次用药时间间隔，防止误重复喂药</div>'
              : `<div class="record-list">${medLogs.slice(0, 12).map((m) => `
                <div class="record-item">
                  <div class="record-time wide"><div>${esc(m.time)}</div><div style="font-size:10px;color:#9B8E87;font-weight:400">${esc(m.date.slice(5))}</div></div>
                  <div class="record-main" data-edit-med="${m.id}">
                    <div class="record-top">
                      <span class="tag tag-mint">${esc(m.name)}</span>
                      ${m.dose ? `<span class="record-sub">${esc(m.dose)}</span>` : ''}
                      ${Number(m.intervalHours) > 0 ? `<span class="tag tag-amber">间隔${m.intervalHours}h</span>` : ''}
                      ${(m.updatedBy || m.recordedBy) ? `<span class="recorder-pill">${esc(m.updatedBy || m.recordedBy)}记</span>` : ''}
                    </div>
                    ${m.note ? `<div class="record-note">${esc(m.note)}</div>` : ''}
                  </div>
                  <button class="record-del" data-del-med="${m.id}">×</button>
                </div>
              `).join('')}</div>`}
          </div>

          <!-- 3. 症状记录 -->
          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <div class="card-icon" style="background:#FFF7E4">🤒</div>
                <span class="card-title">症状记录</span>
                <span class="card-subtitle">${symptomLogs.length} 条</span>
              </div>
              <button class="add-btn" id="addSymLogBtn">+ 记症状</button>
            </div>

            ${!symptomLogs.length
              ? '<div class="empty-tip">记录流鼻涕、咳嗽、呕吐、皮疹等症状，看医生时一目了然</div>'
              : `<div class="record-list">${symptomLogs.slice(0, 10).map((s) => `
                <div class="record-item">
                  <div class="record-time wide"><div>${esc(s.time)}</div><div style="font-size:10px;color:#9B8E87;font-weight:400">${esc(s.date.slice(5))}</div></div>
                  <div class="record-main" data-edit-sym="${s.id}">
                    <div class="record-top">
                      ${(s.symptoms || []).map((tag) => `<span class="tag tag-amber">${esc(tag)}</span>`).join('')}
                      ${s.severity ? `<span class="tag tag-pink">${esc(s.severity)}</span>` : ''}
                    </div>
                    ${s.note ? `<div class="record-note">${esc(s.note)}</div>` : ''}
                  </div>
                  <button class="record-del" data-del-sym="${s.id}">×</button>
                </div>
              `).join('')}</div>`}
          </div>

          <!-- 4. 就医与化验单/处方拍照 -->
          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <div class="card-icon" style="background:#ECF6FF">🏥</div>
                <span class="card-title">就医与病历拍照</span>
                <span class="card-subtitle">${clinicVisits.length} 次</span>
              </div>
              <button class="add-btn" id="addClinicBtn">+ 记就医</button>
            </div>

            ${!clinicVisits.length
              ? '<div class="empty-tip">记录医院、诊断结果与医嘱，支持拍摄化验单/处方存档</div>'
              : `<div class="record-list">${clinicVisits.map((c) => `
                <div class="record-item" style="align-items:flex-start">
                  <div class="record-main" data-edit-clinic="${c.id}">
                    <div class="record-top" style="margin-bottom:4px">
                      <span class="record-strong" style="font-size:14.5px">${esc(c.date)} · ${esc(c.hospital || '儿科就医')}</span>
                      ${c.diagnosis ? `<span class="tag tag-blue">${esc(c.diagnosis)}</span>` : ''}
                    </div>
                    ${c.advice ? `<div class="record-note" style="color:#5A4B44;white-space:pre-wrap">医嘱：${esc(c.advice)}</div>` : ''}
                    ${c.photoDataUrl ? `<img src="${esc(c.photoDataUrl)}" class="clinic-photo-thumb" data-view-clinic-photo="${c.id}" alt="病历化验单" />` : ''}
                  </div>
                  <button class="record-del" data-del-clinic="${c.id}">×</button>
                </div>
              `).join('')}</div>`}
          </div>
        ` : `
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
            <div class="mode-switch" style="margin:0;width:210px">
              <button class="mode-tab ${state.vaccineTab === 'records' ? 'active' : ''}" data-vtab="records">已接种记录</button>
              <button class="mode-tab ${state.vaccineTab === 'presets' ? 'active' : ''}" data-vtab="presets">常见参考</button>
            </div>
            <button class="add-btn" id="addVacBtn">+ 记一针</button>
          </div>

          ${state.vaccineTab === 'records' ? (
            !vaccines.length
              ? '<div class="card"><div class="empty-tip">暂无疫苗记录，点击右上角「+ 记一针」添加</div></div>'
              : vaccines.map((v) => `
                <div class="card">
                  <div class="card-header" style="margin-bottom:8px">
                    <div class="card-title-wrap" data-edit-vac="${v.id}" style="cursor:pointer">
                      <span class="card-title">${esc(v.name)}</span>
                      <span class="tag tag-mint">${esc(v.dose || '第1剂')}${v.totalDoses ? ' / 共' + v.totalDoses + '针' : ''}</span>
                    </div>
                    <button class="record-del" data-del-vac="${v.id}">×</button>
                  </div>
                  <div style="background:#FCF9F7;border-radius:11px;padding:10px 12px;font-size:12.5px;color:#5A4B44;line-height:1.8" data-edit-vac="${v.id}">
                    <div>接种日期：<b>${esc(v.date)}</b></div>
                    ${v.nextDate ? `<div>下次提醒：<b style="color:#FF7452">${esc(v.nextDate)}</b></div>` : ''}
                    ${v.location ? `<div>接种地点：${esc(v.location)}</div>` : ''}
                    ${v.reaction ? `<div>反应备注：${esc(v.reaction)}</div>` : ''}
                  </div>
                </div>
              `).join('')
          ) : `
            <div class="card">
              <div style="font-size:12px;color:#9B8E87;margin-bottom:12px">常见婴幼儿疫苗参考（以社区接种本为准），点击右侧可一键录入：</div>
              <div class="record-list">
                ${presets.map((p, idx) => `
                  <div class="record-item" style="justify-content:space-between">
                    <div>
                      <div class="record-top"><span class="record-strong" style="font-size:14px">${esc(p.name)}</span><span class="tag tag-blue">${esc(p.dose)}</span></div>
                      <div class="record-note">参考月龄：${esc(p.ageTip)}</div>
                    </div>
                    ${p.done ? '<span class="tag tag-mint">✓ 已记录</span>' : `<button class="add-btn" data-preset-vac="${idx}">+ 记录</button>`}
                  </div>
                `).join('')}
              </div>
            </div>
          `}
        `}
      </div>
    `;

    mainEl.querySelectorAll('[data-htab]').forEach((b) => {
      b.onclick = () => { state.healthTab = b.dataset.htab; renderHealth(); };
    });

    if (isFever) {
      document.getElementById('addTempLogBtn').onclick = () => openTempLogModal(null);
      document.getElementById('addMedLogBtn').onclick = () => openMedLogModal(null);
      document.getElementById('addSymLogBtn').onclick = () => openSymptomModal(null);
      document.getElementById('addClinicBtn').onclick = () => openClinicModal(null);

      mainEl.querySelectorAll('[data-edit-temp]').forEach((el) => {
        el.onclick = () => {
          const t = S.getTempLogs().find((x) => x.id === el.dataset.editTemp);
          if (t) openTempLogModal(t);
        };
      });
      mainEl.querySelectorAll('[data-del-temp]').forEach((btn) => {
        btn.onclick = () => {
          if (!confirm('确定删除这条体温记录吗？')) return;
          S.saveTempLogs(S.markItemDeleted(S.getRawTempLogs(), btn.dataset.delTemp));
          Sync.pushLocalChanges();
          renderHealth();
          showToast('已删除');
        };
      });

      mainEl.querySelectorAll('[data-edit-med]').forEach((el) => {
        el.onclick = () => {
          const m = S.getMedLogs().find((x) => x.id === el.dataset.editMed);
          if (m) openMedLogModal(m);
        };
      });
      mainEl.querySelectorAll('[data-del-med]').forEach((btn) => {
        btn.onclick = () => {
          if (!confirm('确定删除这条用药记录吗？')) return;
          S.saveMedLogs(S.markItemDeleted(S.getRawMedLogs(), btn.dataset.delMed));
          Sync.pushLocalChanges();
          renderHealth();
          showToast('已删除');
        };
      });

      mainEl.querySelectorAll('[data-edit-sym]').forEach((el) => {
        el.onclick = () => {
          const s = S.getSymptomLogs().find((x) => x.id === el.dataset.editSym);
          if (s) openSymptomModal(s);
        };
      });
      mainEl.querySelectorAll('[data-del-sym]').forEach((btn) => {
        btn.onclick = () => {
          if (!confirm('确定删除这条症状记录吗？')) return;
          S.saveSymptomLogs(S.markItemDeleted(S.getRawSymptomLogs(), btn.dataset.delSym));
          Sync.pushLocalChanges();
          renderHealth();
          showToast('已删除');
        };
      });

      mainEl.querySelectorAll('[data-edit-clinic]').forEach((el) => {
        el.onclick = (e) => {
          if (e.target.dataset && e.target.dataset.viewClinicPhoto) return;
          const c = S.getClinicVisits().find((x) => x.id === el.dataset.editClinic);
          if (c) openClinicModal(c);
        };
      });
      mainEl.querySelectorAll('[data-view-clinic-photo]').forEach((img) => {
        img.onclick = (e) => {
          e.stopPropagation();
          const c = S.getClinicVisits().find((x) => x.id === img.dataset.viewClinicPhoto);
          if (c && c.photoDataUrl) {
            openSimpleImageLightbox(c.photoDataUrl, `${c.date} · ${c.hospital || '病历化验单'}`, c.diagnosis || c.advice || '');
          }
        };
      });
      mainEl.querySelectorAll('[data-del-clinic]').forEach((btn) => {
        btn.onclick = () => {
          if (!confirm('确定删除这条就医记录吗？')) return;
          S.saveClinicVisits(S.markItemDeleted(S.getRawClinicVisits(), btn.dataset.delClinic));
          Sync.pushLocalChanges();
          renderHealth();
          showToast('已删除');
        };
      });
    } else {
      mainEl.querySelectorAll('[data-vtab]').forEach((b) => {
        b.onclick = () => { state.vaccineTab = b.dataset.vtab; renderHealth(); };
      });
      document.getElementById('addVacBtn').onclick = () => openVaccineModal(null);
      mainEl.querySelectorAll('[data-edit-vac]').forEach((el) => {
        el.onclick = () => {
          const target = S.getVaccines().find((x) => x.id === el.dataset.editVac);
          if (target) openVaccineModal(target);
        };
      });
      mainEl.querySelectorAll('[data-preset-vac]').forEach((btn) => {
        btn.onclick = () => {
          const p = S.VACCINE_SCHEDULE_PRESETS[Number(btn.dataset.presetVac)];
          if (p) openVaccineModal({ name: p.name, dose: p.dose, date: D.getTodayStr(), reaction: '无异常' });
        };
      });
      mainEl.querySelectorAll('[data-del-vac]').forEach((btn) => {
        btn.onclick = () => {
          if (!confirm('确定要删除这条疫苗记录吗？')) return;
          S.saveVaccines(S.markItemDeleted(S.getRawVaccines(), btn.dataset.delVac));
          Sync.pushLocalChanges();
          renderHealth();
          showToast('已删除');
        };
      });
    }
  }

  /* ==================== 3. 成长汇总页 ==================== */
  function renderStats() {
    const profile = S.getProfile();
    const dailyMap = S.getDailyMap();
    const vaccines = S.getVaccines();
    const today = D.getTodayStr();
    const daysSinceBirth = D.calcDaysSinceBirth(profile.birthDate, today);

    const periodInfo = state.statsMode === 'week'
      ? D.getWeekDates(state.weekAnchor)
      : D.getMonthDates(state.monthAnchor);
    const ps = S.summarizePeriod(periodInfo.dates, dailyMap, vaccines);
    const isCurrent = state.statsMode === 'week' ? periodInfo.isCurrentWeek : periodInfo.isCurrentMonth;
    const revDays = ps.days.slice().reverse();
    const displayDays = state.onlyRecorded ? revDays.filter((d) => d.hasRecord) : revDays;

    const rawWeights = S.getWeights();
    const weightList = rawWeights.map((item, idx) => {
      const prev = rawWeights[idx + 1];
      let deltaText = '';
      if (prev) {
        const diff = +(item.weight - prev.weight).toFixed(2);
        deltaText = diff > 0 ? `+${diff}kg` : diff < 0 ? `${diff}kg` : '持平';
      }
      return Object.assign({}, item, {
        ageText: profile.birthDate ? D.formatAgeDetail(profile.birthDate, item.date) : '',
        deltaText
      });
    });
    const latestW = rawWeights.length ? String(rawWeights[0].weight) : '';
    const birthW = parseFloat(profile.birthWeight);
    const gainFromBirth = latestW && !isNaN(birthW) && birthW > 0
      ? ((+(latestW - birthW).toFixed(2)) >= 0 ? `+${+(latestW - birthW).toFixed(2)}kg` : `${+(latestW - birthW).toFixed(2)}kg`)
      : '';

    const isMonth = state.statsMode === 'month';
    const isTimeline = state.statsMode === 'timeline';
    const timelineItems = isTimeline ? S.buildGrowthTimeline(state.timelineFilter) : [];
    const monthlySummary = isMonth ? S.getMonthlySummary(state.monthAnchor) : null;
    const monthVacNames = (ps.periodVaccines || []).map((v) => `${v.name}(${v.dose || '第1剂'})`).join('、');
    const hasWrittenSummary = !!(
      monthlySummary &&
      ((monthlySummary.milestones && monthlySummary.milestones.length) ||
        (monthlySummary.highlights && monthlySummary.highlights.trim()) ||
        (monthlySummary.nextGoal && monthlySummary.nextGoal.trim()))
    );

    mainEl.innerHTML = `
      <div class="container">
        <div class="banner-peach" id="statsProfileBtn">
          <div style="display:flex;align-items:center;gap:11px">
            ${avatarHtml(profile)}
            <div>
              <div style="font-size:17px;font-weight:800">${esc(profile.name || '开心')}的成长汇总</div>
              <div style="font-size:12px;opacity:0.92;margin-top:3px">已陪伴 ${daysSinceBirth} 天 · 累计记录 ${Object.keys(dailyMap).length} 天</div>
            </div>
          </div>
          <span class="tag" style="background:rgba(255,255,255,0.24);color:#FFF">档案 ›</span>
        </div>

        <div class="card" style="padding:12px 13px">
          <div class="mode-switch" style="${isTimeline ? 'margin-bottom:0' : ''}">
            <button class="mode-tab ${state.statsMode === 'week' ? 'active' : ''}" data-smode="week">每周汇总</button>
            <button class="mode-tab ${isMonth ? 'active' : ''}" data-smode="month">每月汇总</button>
            <button class="mode-tab ${isTimeline ? 'active' : ''}" data-smode="timeline">成长时间轴</button>
          </div>
          ${!isTimeline ? `
          <div class="period-nav">
            <button class="date-arrow" id="prevPeriodBtn">‹ ${isMonth ? '上个月' : '上一周'}</button>
            <div class="date-center">
              <span class="date-text">${periodInfo.label}</span>
              ${isCurrent ? `<span class="tag tag-peach" style="height:19px;font-size:10px;margin-top:2px">${isMonth ? '本月' : '本周'}</span>` : ''}
              ${isMonth ? `<input type="month" class="date-native-input" id="monthPickerInput" value="${state.monthAnchor}" />` : ''}
            </div>
            <div class="date-right-group">
              ${!isCurrent ? '<button class="today-dot" id="backPeriodBtn">今</button>' : ''}
              <button class="date-arrow" id="nextPeriodBtn">${isMonth ? '下个月' : '下一周'} ›</button>
            </div>
          </div>
          ` : ''}
        </div>

        ${isTimeline ? `
          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <div class="card-icon" style="background:#FFF0EB">🌟</div>
                <span class="card-title">成长时间轴与纪念册</span>
                <span class="card-subtitle">${timelineItems.length} 条</span>
              </div>
              <button class="share-pill-btn" id="genTimelinePosterBtn">🖼️ 纪念长图</button>
            </div>
            <div class="chip-list" style="margin-bottom:14px">
              ${[
                ['all', '全部'],
                ['photo', '📷 照片'],
                ['milestone', '🌟 里程碑/总结'],
                ['weight', '⚖️ 体重'],
                ['vaccine', '💉 疫苗']
              ].map(([k, lbl]) => `<span class="chip ${state.timelineFilter === k ? 'active' : ''}" data-tfilter="${k}">${lbl}</span>`).join('')}
            </div>

            ${!timelineItems.length
              ? '<div class="empty-tip">暂无成长时间轴记录，去首页拍一张成长照片或写一篇月度总结吧</div>'
              : `
                <div class="timeline-list">
                  ${timelineItems.map((it, idx) => {
                    const li = L ? L.getLunarInfo(it.date) : { lunarText: '' };
                    const dotCls = it.type === 'milestone' ? 'dot-milestone' : it.type === 'weight' ? 'dot-weight' : it.type === 'vaccine' ? 'dot-vaccine' : '';
                    return `
                      <div class="timeline-item">
                        <div class="timeline-dot ${dotCls}"></div>
                        <div class="timeline-card">
                          <div class="timeline-meta">
                            <span>${esc(it.date)}${li.lunarText ? ' · ' + esc(li.lunarText) : ''}</span>
                            <span>${it.daysSinceBirth ? '第' + it.daysSinceBirth + '天 · ' : ''}${esc(it.ageText)}</span>
                          </div>
                          <div class="timeline-title">${esc(it.title)}</div>
                          ${it.badges && it.badges.length ? `<div class="chip-list" style="margin-bottom:6px;gap:6px">${it.badges.map((b) => `<span class="tag ${it.type === 'milestone' ? 'tag-amber' : it.type === 'weight' ? 'tag-mint' : 'tag-blue'}">${esc(b)}</span>`).join('')}</div>` : ''}
                          ${it.body ? `<div class="timeline-body">${esc(it.body)}</div>` : ''}
                          ${it.nextGoal ? `<div class="monthly-goal-box" style="margin-top:6px">🎯 下月小目标：${esc(it.nextGoal)}</div>` : ''}
                          ${it.imageUrl ? `<img src="${esc(it.imageUrl)}" class="timeline-photo" data-tl-photo="${idx}" alt="成长照片" />` : ''}
                          ${it.subtitle ? `<div style="font-size:11px;color:#B4A7A0;margin-top:6px;text-align:right">${esc(it.subtitle)}</div>` : ''}
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              `}
          </div>
        ` : `

        <div class="card">
          <div class="card-header">
            <div class="card-title-wrap">
              <div class="card-icon" style="background:#FFF4E0">📊</div>
              <span class="card-title">${isMonth ? '本月' : '本周'}数据总览</span>
            </div>
            <button class="share-pill-btn" id="genPosterTopBtn">🖼️ 生成分享图</button>
          </div>
          <div style="font-size:12px;color:#9B8E87;margin:-5px 0 10px">已记录 ${ps.recordedDays} / ${ps.totalDays} 天</div>

          <div class="kpi-grid">
            <div class="kpi-box tile-peach"><span class="kpi-num">${ps.totalMilk} ml</span><span class="kpi-label">总奶量 (${ps.totalFeedingCount}次)</span><span class="kpi-sub">日均 ${ps.avgMilk} ml</span></div>
            <div class="kpi-box tile-purple"><span class="kpi-num">${ps.totalSleepText}</span><span class="kpi-label">总睡眠时长</span><span class="kpi-sub">日均 ${ps.avgSleepHours} 小时</span></div>
            <div class="kpi-box tile-blue"><span class="kpi-num">${ps.totalPee} / ${ps.totalPoop}</span><span class="kpi-label">纸尿裤 (小便/大便)</span><span class="kpi-sub">共 ${ps.totalPee + ps.totalPoop} 次</span></div>
            <div class="kpi-box tile-mint"><span class="kpi-num">${ps.totalSupplements} 次</span><span class="kpi-label">每日补剂</span><span class="kpi-sub">早教 ${ps.totalExercises}次 · 护理 ${ps.totalCares}次</span></div>
          </div>
        </div>

        ${isMonth ? `
          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <div class="card-icon" style="background:#FFF0EB">📝</div>
                <span class="card-title">${periodInfo.label}月度总结</span>
                ${monthlySummary.updatedBy ? `<span class="recorder-pill">${esc(monthlySummary.updatedBy)}更新</span>` : ''}
              </div>
              <button class="add-btn" id="editMonthlySummaryBtn">${hasWrittenSummary ? '✏️ 编辑总结' : '+ 写月度总结'}</button>
            </div>

            <div class="monthly-auto-box">
              <div>✨ <b>本月数据亮点</b>：累计记录 <b>${ps.recordedDays}</b> 天，共喝奶 <b>${ps.totalMilk} ml</b>（日均 ${ps.avgMilk} ml），日均睡眠 <b>${ps.avgSleepHours} 小时</b>，早教锻炼 <b>${ps.totalExercises} 次</b>（共 ${ps.totalExerciseMin} 分钟）。</div>
              ${monthVacNames ? `<div style="margin-top:4px">💉 <b>本月接种疫苗</b>：${esc(monthVacNames)}</div>` : ''}
              ${latestW ? `<div style="margin-top:4px">⚖️ <b>当前体重</b>：${latestW} kg${gainFromBirth ? '（较出生 ' + gainFromBirth + '）' : ''}</div>` : ''}
            </div>

            ${monthlySummary.milestones && monthlySummary.milestones.length ? `
              <div class="chip-list" style="margin-bottom:10px;gap:6px">
                ${monthlySummary.milestones.map((m) => `<span class="tag tag-amber">🌟 ${esc(m)}</span>`).join('')}
              </div>
            ` : ''}

            ${monthlySummary.highlights ? `<div class="monthly-note-box">${esc(monthlySummary.highlights)}</div>` : (!hasWrittenSummary ? '<div class="empty-tip" style="padding:8px 0 4px">还没有写本月总结，点击右上角记录宝宝这个月的成长瞬间与里程碑吧</div>' : '')}
            ${monthlySummary.nextGoal ? `<div class="monthly-goal-box">🎯 <b>下月小目标</b>：${esc(monthlySummary.nextGoal)}</div>` : ''}
          </div>
        ` : ''}

        <div class="card">
          <div class="card-header">
            <div class="card-title-wrap"><div class="card-icon" style="background:#FFF0EB">🍼</div><span class="card-title">${isMonth ? '本月' : '本周'}每日奶量 (ml)</span></div>
            <span class="card-subtitle">日均 ${ps.avgMilk} ml</span>
          </div>
          <div class="chart-scroll">
            <div class="chart-box ${isMonth ? 'month' : ''}">
              ${ps.days.map((d) => `
                <div class="bar-col ${isMonth ? 'month' : ''}" data-jump-date="${d.date}">
                  <span class="bar-val">${d.summary.totalMilk > 0 ? d.summary.totalMilk : ''}</span>
                  <div class="bar-track ${isMonth ? 'month' : ''}"><div class="bar-fill fill-peach" style="height:${d.milkPct}%"></div></div>
                  <span class="bar-label">${isMonth ? d.dayNum : d.shortLabel}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title-wrap"><div class="card-icon" style="background:#F3F0FF">😴</div><span class="card-title">${isMonth ? '本月' : '本周'}每日睡眠 (小时)</span></div>
            <span class="card-subtitle">日均 ${ps.avgSleepHours} 小时</span>
          </div>
          <div class="chart-scroll">
            <div class="chart-box ${isMonth ? 'month' : ''}">
              ${ps.days.map((d) => `
                <div class="bar-col ${isMonth ? 'month' : ''}" data-jump-date="${d.date}">
                  <span class="bar-val">${d.sleepHours > 0 ? d.sleepHours : ''}</span>
                  <div class="bar-track ${isMonth ? 'month' : ''}"><div class="bar-fill fill-purple" style="height:${d.sleepPct}%"></div></div>
                  <span class="bar-label">${isMonth ? d.dayNum : d.shortLabel}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title-wrap"><div class="card-icon" style="background:#E9FAF3">⚖️</div><span class="card-title">体重成长记录</span></div>
            <button class="add-btn" id="statsAddWeightBtn">+ 记体重</button>
          </div>
          ${latestW ? `
            <div class="status-grid" style="background:#F4FBF8;margin-bottom:10px">
              <div class="status-item"><span class="status-label">最新体重</span><span class="status-val" style="color:#22916A">${latestW} kg</span></div>
              <div class="status-divider"></div>
              <div class="status-item"><span class="status-label">较出生增长</span><span class="status-val" style="color:#FF7452">${gainFromBirth || '--'}</span></div>
              <div class="status-divider"></div>
              <div class="status-item"><span class="status-label">累计测量</span><span class="status-val">${weightList.length} 次</span></div>
            </div>
          ` : ''}
          ${!weightList.length ? '<div class="empty-tip">暂无体重记录</div>' : `
            <div class="record-list">
              ${weightList.map((w) => `
                <div class="record-item">
                  <div class="record-time wide"><div>${esc(w.date)}</div><div style="font-size:10px;color:#9B8E87;font-weight:400">${esc(w.ageText)}</div></div>
                  <div class="record-main" data-edit-w="${w.id}">
                    <div class="record-top"><span class="record-strong">${w.weight} kg</span>${w.deltaText ? `<span class="tag tag-mint">${w.deltaText}</span>` : ''}</div>
                    ${w.note ? `<div class="record-note">${esc(w.note)}</div>` : ''}
                  </div>
                  <button class="record-del" data-del-w="${w.id}">×</button>
                </div>
              `).join('')}
            </div>
          `}
        </div>

        ${ps.periodPhotos && ps.periodPhotos.length ? `
          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap"><div class="card-icon" style="background:#FFF0EB">📷</div><span class="card-title">${isMonth ? '本月' : '本周'}成长照片墙</span></div>
              <span class="card-subtitle">共 ${ps.periodPhotos.length} 张</span>
            </div>
            <div class="photo-grid">
              ${ps.periodPhotos.map((ph, idx) => `
                <div class="photo-tile" data-wall-idx="${idx}">
                  <img src="${esc(ph.dataUrl)}" alt="成长照片" />
                  <span class="photo-badge">${esc(ph.mmdd)}${ph.caption ? ' · ' + esc(ph.caption) : ''}</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div class="card">
          <div class="card-header">
            <div class="card-title-wrap"><div class="card-icon" style="background:#ECF6FF">📅</div><span class="card-title">${isMonth ? '本月' : '本周'}每日明细</span></div>
            <button class="add-btn" id="toggleOnlyRecBtn">${state.onlyRecorded ? '仅看有记录' : '显示全部'}</button>
          </div>
          ${!displayDays.length ? '<div class="empty-tip">本周期暂无记录</div>' : `
            <div class="record-list">
              ${displayDays.map((d) => {
                const li = L ? L.getLunarInfo(d.date) : { lunarText: '', solarTerm: '' };
                return `
                <div class="record-item" style="display:block;cursor:pointer;${!d.hasRecord ? 'opacity:0.65;border-style:dashed' : ''}" data-jump-date="${d.date}">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;flex-wrap:wrap">
                    <span style="font-weight:700;font-size:13.5px">${d.date} · ${d.weekday}${li.lunarText ? ` <span style="font-weight:500;font-size:11.5px;color:#9B8E87">${esc(li.lunarText)}</span>` : ''}${li.solarTerm ? ` <span class="solar-term-badge">🌿 ${esc(li.solarTerm)}</span>` : ''}</span>
                    <span style="font-size:11.5px;color:#8C7D75">${d.hasRecord ? `${esc(d.weather)}${d.weatherTemp ? ' ' + esc(d.weatherTemp) + '°C' : ''} · ${esc(d.mood)} · 体温${esc(d.temperature)}°C` : '点击补记 ›'}</span>
                  </div>
                  ${d.hasRecord ? `
                    <div class="chip-list" style="gap:6px">
                      <span class="tag tag-peach">奶 ${d.summary.totalMilk}ml</span>
                      <span class="tag tag-blue">尿裤 小${d.summary.peeCount}/大${d.summary.poopCount}</span>
                      <span class="tag tag-purple">睡 ${d.summary.totalSleepText}</span>
                      ${d.summary.supplementCount ? `<span class="tag tag-mint">补剂 ${esc(d.summary.supplementText)}</span>` : ''}
                      ${d.summary.exerciseCount ? `<span class="tag tag-amber">早教 ${d.summary.exerciseCount}项</span>` : ''}
                      ${d.summary.careCount ? `<span class="tag tag-pink">护理 ${d.summary.careCount}项</span>` : ''}
                      ${d.summary.photoCount ? `<span class="tag tag-peach">📷 ${d.summary.photoCount}张</span>` : ''}
                    </div>
                  ` : ''}
                </div>
              `;
              }).join('')}
            </div>
          `}
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title-wrap"><div class="card-icon" style="background:#E9FAF3">📦</div><span class="card-title">分享与家庭协作</span></div>
          </div>
          <button class="btn-primary" id="genPosterBotBtn">🖼️ 生成${isMonth ? '本月' : '本周'}汇总分享图</button>
          <button class="btn-secondary" id="openFamilyFromStatsBtn">👨‍👩‍👧 家庭多人实时同步设置</button>
          <button class="btn-secondary" id="copyReportBtn">复制${isMonth ? '本月' : '本周'}文字汇总</button>
          <button class="btn-secondary" id="exportJsonBtn">复制全部数据备份（发给家人合并）</button>
          <button class="btn-secondary" id="openMergeBtn">导入并智能合并家人数据</button>
        </div>
        `}
      </div>
    `;

    // Bind stats events
    document.getElementById('statsProfileBtn').onclick = openProfileModal;
    mainEl.querySelectorAll('[data-smode]').forEach((b) => {
      b.onclick = () => { state.statsMode = b.dataset.smode; renderStats(); };
    });

    if (isTimeline) {
      mainEl.querySelectorAll('[data-tfilter]').forEach((el) => {
        el.onclick = () => { state.timelineFilter = el.dataset.tfilter; renderStats(); };
      });
      mainEl.querySelectorAll('[data-tl-photo]').forEach((img) => {
        img.onclick = () => {
          const it = timelineItems[Number(img.dataset.tlPhoto)];
          if (it && it.photoObj) openPhotoLightbox(it.photoObj, it.date, renderStats);
        };
      });
      const genTlBtn = document.getElementById('genTimelinePosterBtn');
      if (genTlBtn) {
        genTlBtn.onclick = async () => {
          showToast('正在生成成长纪念长图...');
          const url = await P.generateTimelinePosterDataUrl({
            profile,
            daysSinceBirth,
            ageDetail: D.formatAgeDetail(profile.birthDate, today),
            items: timelineItems
          });
          state.lastPosterUrl = url;
          posterTitle.textContent = `${profile.name || '开心'}的成长纪念长图`;
          posterImg.src = url;
          posterOverlay.classList.remove('hidden');
        };
      }
      return;
    }
    document.getElementById('prevPeriodBtn').onclick = () => {
      if (state.statsMode === 'week') state.weekAnchor = D.shiftDate(state.weekAnchor, -7);
      else state.monthAnchor = D.shiftMonth(state.monthAnchor, -1);
      renderStats();
    };
    document.getElementById('nextPeriodBtn').onclick = () => {
      if (state.statsMode === 'week') state.weekAnchor = D.shiftDate(state.weekAnchor, 7);
      else state.monthAnchor = D.shiftMonth(state.monthAnchor, 1);
      renderStats();
    };
    const backP = document.getElementById('backPeriodBtn');
    if (backP) backP.onclick = () => {
      const t = D.getTodayStr();
      if (state.statsMode === 'week') state.weekAnchor = t;
      else state.monthAnchor = D.getYearMonthStr(t);
      renderStats();
    };
    const mPick = document.getElementById('monthPickerInput');
    if (mPick) mPick.onchange = (e) => { if (e.target.value) { state.monthAnchor = e.target.value; renderStats(); } };

    document.getElementById('toggleOnlyRecBtn').onclick = () => {
      state.onlyRecorded = !state.onlyRecorded;
      renderStats();
    };
    mainEl.querySelectorAll('[data-jump-date]').forEach((el) => {
      el.onclick = () => {
        state.currentDate = el.dataset.jumpDate;
        state.tab = 'daily';
        document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.tab === 'daily'));
        render();
        mainEl.scrollTop = 0;
      };
    });

    document.getElementById('statsAddWeightBtn').onclick = () => openRecordModal('weight', '');
    mainEl.querySelectorAll('[data-wall-idx]').forEach((el) => {
      el.onclick = () => {
        const ph = ps.periodPhotos[Number(el.dataset.wallIdx)];
        if (ph) openPhotoLightbox(ph, ph.date, renderStats);
      };
    });
    mainEl.querySelectorAll('[data-edit-w]').forEach((el) => {
      el.onclick = () => openRecordModal('weight', el.dataset.editW);
    });
    mainEl.querySelectorAll('[data-del-w]').forEach((btn) => {
      btn.onclick = () => {
        if (!confirm('确定要删除这条体重记录吗？')) return;
        S.saveWeights(S.markItemDeleted(S.getRawWeights(), btn.dataset.delW));
        Sync.pushLocalChanges();
        renderStats();
        showToast('已删除');
      };
    });

    const handleGenPoster = async () => {
      showToast('正在生成高清分享图...');
      const url = await P.generatePosterDataUrl({
        mode: state.statsMode,
        periodLabel: periodInfo.label,
        profile,
        daysSinceBirth,
        ageDetail: D.formatAgeDetail(profile.birthDate, today),
        periodStats: ps,
        weightSummary: { latest: latestW, gainFromBirth },
        monthlySummary: isMonth ? monthlySummary : null
      });
      state.lastPosterUrl = url;
      posterTitle.textContent = `${isMonth ? '本月' : '本周'}汇总分享图`;
      posterImg.src = url;
      posterOverlay.classList.remove('hidden');
    };
    document.getElementById('genPosterTopBtn').onclick = handleGenPoster;
    document.getElementById('genPosterBotBtn').onclick = handleGenPoster;

    const editMSBtn = document.getElementById('editMonthlySummaryBtn');
    if (editMSBtn) {
      editMSBtn.onclick = () => openMonthlySummaryModal(state.monthAnchor, periodInfo.label);
    }

    document.getElementById('copyReportBtn').onclick = () => {
      const lines = [
        `【开心成长记录 · ${profile.name || '开心'}${isMonth ? '月报' : '周报'}】`,
        `统计周期：${periodInfo.label}（已记 ${ps.recordedDays}/${ps.totalDays} 天）`,
        `🍼 喝奶：总计 ${ps.totalMilk}ml（${ps.totalFeedingCount}次），日均 ${ps.avgMilk}ml`,
        `😴 睡眠：总计 ${ps.totalSleepText}，日均 ${ps.avgSleepHours}小时`,
        `🧷 纸尿裤：小便 ${ps.totalPee}次 / 大便 ${ps.totalPoop}次`,
        `💊 补剂：${ps.totalSupplements}次 | 🤸 早教：${ps.totalExercises}次 | 🛁 护理：${ps.totalCares}次`,
        latestW ? `⚖️ 最新体重：${latestW}kg${gainFromBirth ? '（较出生 ' + gainFromBirth + '）' : ''}` : '',
        isMonth && monthlySummary.milestones && monthlySummary.milestones.length ? `🌟 本月里程碑：${monthlySummary.milestones.join('、')}` : '',
        isMonth && monthlySummary.highlights ? `📝 月度总结：${monthlySummary.highlights}` : '',
        isMonth && monthlySummary.nextGoal ? `🎯 下月小目标：${monthlySummary.nextGoal}` : ''
      ].filter(Boolean);
      copyText(lines.join('\n'), '文字汇总已复制');
    };

    document.getElementById('exportJsonBtn').onclick = () => {
      copyText(JSON.stringify(S.exportAllData()), '数据备份已复制');
    };

    document.getElementById('openMergeBtn').onclick = openMergeModal;
    document.getElementById('openFamilyFromStatsBtn').onclick = openFamilySyncModal;
  }

  /* 分享图保存与系统原生分享（OPPO Android 原生分享面板） */
  function dataUrlToBlob(dataUrl) {
    const arr = dataUrl.split(',');
    const mime = arr[0].match(/:(.*?);/)[1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) u8arr[n] = bstr.charCodeAt(n);
    return new Blob([u8arr], { type: mime });
  }

  document.getElementById('downloadPosterBtn').onclick = () => {
    if (!state.lastPosterUrl) return;
    const a = document.createElement('a');
    a.href = state.lastPosterUrl;
    a.download = `开心成长记录_${state.statsMode === 'week' ? '周报' : '月报'}_${D.getTodayStr()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('图片已保存');
  };

  document.getElementById('sharePosterBtn').onclick = async () => {
    if (!state.lastPosterUrl) return;
    try {
      const blob = dataUrlToBlob(state.lastPosterUrl);
      const file = new File([blob], `kaixin_report_${D.getTodayStr()}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: '开心成长记录汇总',
          text: '分享宝宝的成长汇总图',
          files: [file]
        });
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
    document.getElementById('downloadPosterBtn').click();
    showToast('已下载图片，可在相册发送给微信好友');
  };

  function copyText(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(okMsg)).catch(() => fallbackCopy(text, okMsg));
    } else {
      fallbackCopy(text, okMsg);
    }
  }

  function fallbackCopy(text, okMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast(okMsg);
  }

  /* ==================== 弹窗：宝宝档案与头像 ==================== */
  function openProfileModal() {
    const p = Object.assign({}, S.getProfile());
    let role = S.getMemberRole();
    let elderEnabled = S.getElderMode();

    function draw() {
      openSheet(`
        <div class="modal-header">
          <span class="modal-title">宝宝档案与头像</span>
          <button class="icon-close-btn" id="closeSheetBtn">×</button>
        </div>
        <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px">
          ${avatarHtml(p)}
          <div style="flex:1">
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="add-btn" id="pickAvatarBtn">📷 相册/拍照换头像</button>
              ${(p.avatarUrl || p.avatarEmoji) ? '<button class="add-btn" style="background:#F6F1EE;color:#7D6E66" id="resetAvatarBtn">恢复默认</button>' : ''}
            </div>
            <div class="chip-list" style="margin-top:8px;gap:6px">
              ${S.AVATAR_EMOJIS.map((em) => `<span class="chip ${!p.avatarUrl && p.avatarEmoji === em ? 'active' : ''}" style="padding:0 9px;height:28px;font-size:15px" data-em="${em}">${em}</span>`).join('')}
            </div>
          </div>
        </div>
        <div class="form-group"><label class="form-label">宝宝小名</label><input id="pfName" class="form-input" value="${esc(p.name)}" /></div>
        <div class="form-group">
          <label class="form-label">宝宝性别</label>
          <div class="chip-list">
            <span class="chip ${p.gender === '男宝宝' ? 'active' : ''}" data-gender="男宝宝">👶 男宝宝</span>
            <span class="chip ${p.gender === '女宝宝' ? 'active' : ''}" data-gender="女宝宝">👧 女宝宝</span>
          </div>
        </div>
        <div class="form-group"><label class="form-label">出生日期</label><input id="pfBirth" type="date" class="form-input" value="${esc(p.birthDate)}" /></div>
        <div class="form-row-2">
          <div class="form-group flex-1"><label class="form-label">出生体重 (kg)</label><input id="pfBW" type="number" step="0.01" class="form-input" value="${esc(p.birthWeight)}" /></div>
          <div class="form-group flex-1"><label class="form-label">出生身长 (cm)</label><input id="pfBH" type="number" step="0.1" class="form-input" value="${esc(p.birthHeight)}" /></div>
        </div>
        <div class="form-group">
          <label class="form-label">当前记录人身份</label>
          <div class="chip-list">
            ${S.ROLE_PRESETS.map((r) => `<span class="chip ${role === r ? 'active' : ''}" data-role="${r}">${r}</span>`).join('')}
          </div>
        </div>
        ${S.isElderRole(role) ? `
          <div class="elder-mode-box">
            <label class="form-label" style="margin-bottom:8px">👵 长辈界面模式（仅本机生效，不影响爸妈手机）</label>
            <div class="chip-list">
              <span class="chip ${!elderEnabled ? 'active' : ''}" data-pelder="0">标准模式</span>
              <span class="chip ${elderEnabled ? 'active' : ''}" data-pelder="1">👵 长辈大字模式</span>
            </div>
          </div>
        ` : ''}
        <button class="btn-primary" id="saveProfileBtn">保存宝宝档案</button>
        <button class="btn-secondary" style="color:#D95B3B;background:#FFF2ED" id="resetFreshBtn">清空演示数据，新建我的宝宝</button>
      `);

      document.getElementById('closeSheetBtn').onclick = closeSheet;
      document.getElementById('pickAvatarBtn').onclick = () => { avatarInput.value = ''; avatarInput.click(); };
      const resetAv = document.getElementById('resetAvatarBtn');
      if (resetAv) resetAv.onclick = () => { p.avatarUrl = ''; p.avatarEmoji = ''; draw(); };
      modalSheet.querySelectorAll('[data-em]').forEach((el) => {
        el.onclick = () => { p.avatarUrl = ''; p.avatarEmoji = el.dataset.em; draw(); };
      });
      modalSheet.querySelectorAll('[data-gender]').forEach((el) => {
        el.onclick = () => { p.gender = el.dataset.gender; draw(); };
      });
      const syncProfileDraft = () => {
        const nEl = document.getElementById('pfName');
        const bEl = document.getElementById('pfBirth');
        const bwEl = document.getElementById('pfBW');
        const bhEl = document.getElementById('pfBH');
        if (nEl) p.name = nEl.value;
        if (bEl) p.birthDate = bEl.value;
        if (bwEl) p.birthWeight = bwEl.value;
        if (bhEl) p.birthHeight = bhEl.value;
      };
      modalSheet.querySelectorAll('[data-role]').forEach((el) => {
        el.onclick = () => {
          syncProfileDraft();
          role = el.dataset.role;
          if (!S.isElderRole(role)) elderEnabled = false;
          draw();
        };
      });
      modalSheet.querySelectorAll('[data-pelder]').forEach((el) => {
        el.onclick = () => {
          syncProfileDraft();
          elderEnabled = el.dataset.pelder === '1';
          draw();
        };
      });
      document.getElementById('saveProfileBtn').onclick = () => {
        p.name = (document.getElementById('pfName').value || '').trim() || '开心';
        p.birthDate = document.getElementById('pfBirth').value || D.getTodayStr();
        p.birthWeight = (document.getElementById('pfBW').value || '').trim();
        p.birthHeight = (document.getElementById('pfBH').value || '').trim();
        S.saveProfile(p);
        S.setMemberRole(role);
        if (S.isElderRole(role)) S.setElderMode(elderEnabled);
        applyElderModeClass();
        Sync.pushLocalChanges();
        closeSheet();
        render();
        showToast('宝宝档案已保存');
      };
      document.getElementById('resetFreshBtn').onclick = () => {
        if (!confirm('将清空所有演示/历史数据，重新记录你的宝宝，确定吗？')) return;
        Sync.stopRealtime();
        S.resetToFreshBaby();
        closeSheet();
        render();
        showToast('已重置为空白记录');
      };
    }

    avatarInput.onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const size = 256;
          const c = document.createElement('canvas');
          c.width = size;
          c.height = size;
          const ctx = c.getContext('2d');
          const scale = Math.max(size / img.width, size / img.height);
          const dw = img.width * scale;
          const dh = img.height * scale;
          ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);
          p.avatarUrl = c.toDataURL('image/jpeg', 0.85);
          p.avatarEmoji = '';
          draw();
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    };

    draw();
  }

  /* ==================== 弹窗：拍照 / 上传每日成长照片 ==================== */
  function openPhotoModal() {
    let photoDataUrl = '';
    let timeVal = D.getNowTimeStr();
    let captionVal = '';

    function draw() {
      openSheet(`
        <div class="modal-header">
          <span class="modal-title">📷 添加每日成长照片 (${state.currentDate})</span>
          <button class="icon-close-btn" id="closeSheetBtn">×</button>
        </div>

        ${photoDataUrl
          ? `<img src="${esc(photoDataUrl)}" class="photo-upload-preview" alt="预览照片" />`
          : '<div class="empty-tip" style="background:#FAF5F2;border-radius:14px;padding:24px 12px;margin-bottom:12px">点击下方按钮直接拍照或从手机相册选择</div>'}

        <div class="form-row-2" style="margin-bottom:13px">
          <button class="btn-soft flex-1" id="pickCameraBtn">📷 直接拍照</button>
          <button class="btn-soft flex-1" id="pickAlbumBtn">🖼️ 从相册上传</button>
        </div>

        <div class="form-group">
          <label class="form-label">拍摄时间</label>
          ${renderTimeField('pTime', timeVal)}
        </div>

        <div class="form-group">
          <label class="form-label">记录这一刻的变化（选填）</label>
          <input id="pCaption" class="form-input" value="${esc(captionVal)}" placeholder="例如：今天学会抬头啦、笑得超开心" />
        </div>

        <button class="btn-primary" id="savePhotoBtn">保存成长照片</button>
      `);

      document.getElementById('closeSheetBtn').onclick = closeSheet;
      bindTimeWheels((_, val) => { timeVal = val; });
      const syncDraft = () => {
        timeVal = document.getElementById('pTime').value || timeVal;
        captionVal = document.getElementById('pCaption').value;
      };
      document.getElementById('pickCameraBtn').onclick = () => {
        syncDraft();
        photoCameraInput.value = '';
        photoCameraInput.click();
      };
      document.getElementById('pickAlbumBtn').onclick = () => {
        syncDraft();
        photoAlbumInput.value = '';
        photoAlbumInput.click();
      };
      document.getElementById('savePhotoBtn').onclick = () => {
        syncDraft();
        if (!photoDataUrl) return showToast('请先拍照或选择一张照片');
        const rec = S.getDailyRecord(state.currentDate);
        const list = (rec.photos || []).slice();
        const role = S.getMemberRole();
        list.push(
          S.markItemUpdated(
            {
              id: S.genId('photo'),
              time: timeVal || D.getNowTimeStr(),
              dataUrl: photoDataUrl,
              caption: captionVal.trim(),
              recordedBy: role
            },
            role
          )
        );
        list.sort((a, b) => (a.time || '').localeCompare(b.time || ''));
        rec.photos = list;
        try {
          S.saveDailyRecord(state.currentDate, rec);
        } catch (err) {
          return showToast('本地存储空间不足，请先清理部分旧照片');
        }
        Sync.pushLocalChanges();
        closeSheet();
        renderDaily();
        showToast('成长照片已保存并同步');
      };
    }

    const handlePicked = async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      showToast('正在压缩处理照片...');
      try {
        photoDataUrl = await compressPhotoFile(file, 720, 0.68);
        draw();
      } catch (err) {
        showToast('照片处理失败，请重试');
      }
    };

    photoCameraInput.onchange = handlePicked;
    photoAlbumInput.onchange = handlePicked;
    draw();
  }

  /* ==================== 弹窗：当日天气/精神状态/体温 ==================== */
  function openStatusModal() {
    const rec = S.getDailyRecord(state.currentDate);
    let weather = rec.weather || '晴';
    const rawRange = rec.weatherTemp != null ? String(rec.weatherTemp).replace(/°C$/i, '') : '';
    const rangeParts = rawRange.split(/[~～]/);
    let minTempVal = rangeParts.length >= 2 ? rangeParts[0].trim() : rawRange.trim();
    let maxTempVal = rangeParts.length >= 2 ? rangeParts[1].trim() : '';
    let mood = rec.mood || '开心活跃';
    let temp = rec.temperature || '36.6';

    function draw() {
      openSheet(`
        <div class="modal-header"><span class="modal-title">编辑当日状态 (${state.currentDate})</span><button class="icon-close-btn" id="closeSheetBtn">×</button></div>
        <div class="form-group">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
            <label class="form-label" style="margin-bottom:0">当日天气</label>
            <button type="button" class="time-now-link" id="modalAutoWeatherBtn">🔄 自动获取实时天气</button>
          </div>
          <div class="chip-list">${S.WEATHER_OPTIONS.map((w) => `<span class="chip ${weather === w.label ? 'active' : ''}" data-w="${w.label}">${w.icon} ${w.label}</span>`).join('')}</div>
          <div style="display:flex;align-items:center;gap:8px;margin-top:9px">
            <span style="font-size:12.5px;color:#6E5E56;font-weight:600;flex-shrink:0">当日气温</span>
            <input id="weatherMinInput" type="number" class="form-input" style="height:38px;text-align:center" value="${esc(minTempVal)}" placeholder="最低温" />
            <span style="font-weight:700;color:#9B8E87">~</span>
            <input id="weatherMaxInput" type="number" class="form-input" style="height:38px;text-align:center" value="${esc(maxTempVal)}" placeholder="最高温" />
            <span style="font-size:12.5px;color:#6E5E56;flex-shrink:0">°C</span>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">精神状态</label>
          <div class="chip-list">${S.MOOD_OPTIONS.map((m) => `<span class="chip ${mood === m.label ? 'active' : ''}" data-m="${m.label}">${m.icon} ${m.label}</span>`).join('')}</div>
        </div>
        <div class="form-group">
          <label class="form-label">宝宝体温 (°C)</label>
          <div class="temp-row">
            <button class="temp-step" id="tempMinus">-0.1</button>
            <input id="tempInput" type="number" step="0.1" class="form-input" style="text-align:center;font-weight:700" value="${esc(temp)}" />
            <button class="temp-step" id="tempPlus">+0.1</button>
          </div>
        </div>
        <button class="btn-primary" id="saveStatusBtn">保存当日状态</button>
      `);
      document.getElementById('closeSheetBtn').onclick = closeSheet;
      const syncStatusDraft = () => {
        const minEl = document.getElementById('weatherMinInput');
        const maxEl = document.getElementById('weatherMaxInput');
        if (minEl) minTempVal = minEl.value.trim();
        if (maxEl) maxTempVal = maxEl.value.trim();
        const btEl = document.getElementById('tempInput');
        if (btEl) temp = btEl.value;
      };
      document.getElementById('modalAutoWeatherBtn').onclick = async () => {
        if (!W) return;
        syncStatusDraft();
        showToast('正在获取实时天气...');
        try {
          const res = await W.fetchCurrentWeather(true);
          if (res && res.ok && res.weather) {
            weather = res.weather;
            const tr = res.tempRange || res.temp || '';
            if (tr) {
              const p = String(tr).split('~');
              minTempVal = p[0] || '';
              maxTempVal = p[1] || '';
            }
            draw();
            showToast(`已获取实时天气：${res.weather}${tr ? ' ' + tr + '°C' : ''}`);
          }
        } catch (err) {
          showToast('获取天气失败，请手动选择');
        }
      };
      modalSheet.querySelectorAll('[data-w]').forEach((el) => { el.onclick = () => { syncStatusDraft(); weather = el.dataset.w; draw(); }; });
      modalSheet.querySelectorAll('[data-m]').forEach((el) => { el.onclick = () => { syncStatusDraft(); mood = el.dataset.m; draw(); }; });
      const step = (d) => {
        const cur = parseFloat(document.getElementById('tempInput').value) || 36.6;
        temp = Math.min(42, Math.max(34, +(cur + d).toFixed(1))).toFixed(1);
        document.getElementById('tempInput').value = temp;
      };
      document.getElementById('tempMinus').onclick = () => step(-0.1);
      document.getElementById('tempPlus').onclick = () => step(0.1);
      document.getElementById('saveStatusBtn').onclick = () => {
        syncStatusDraft();
        let rangeStr = '';
        if (minTempVal !== '' && maxTempVal !== '') rangeStr = `${minTempVal}~${maxTempVal}`;
        else if (minTempVal !== '') rangeStr = minTempVal;
        else if (maxTempVal !== '') rangeStr = maxTempVal;

        rec.weather = weather;
        rec.weatherTemp = rangeStr;
        rec.weatherAuto = false;
        rec.mood = mood;
        rec.temperature = (document.getElementById('tempInput').value || '36.6').trim();
        rec.statusUpdatedAt = Date.now();
        rec.statusUpdatedBy = S.getMemberRole();
        S.saveDailyRecord(state.currentDate, rec);
        Sync.pushLocalChanges();
        closeSheet();
        renderDaily();
        showToast('已更新当日状态');
      };
    }
    draw();
  }

  /* ==================== 弹窗：各项日常/体重记录 ==================== */
  function openRecordModal(type, editId) {
    const rec = S.getDailyRecord(state.currentDate);
    const nowTime = D.getNowTimeStr();
    const fieldMap = { feeding: 'feedings', diaper: 'diapers', supplement: 'supplements', sleep: 'sleeps', exercise: 'exercises', care: 'cares' };
    let target = null;
    if (editId) {
      target = type === 'weight'
        ? S.getWeights().find((w) => w.id === editId)
        : (rec[fieldMap[type]] || []).find((x) => x.id === editId);
    }

    if (type === 'weight') {
      const latest = S.getLatestWeight(state.currentDate);
      const dateVal = target ? target.date : state.currentDate;
      const wVal = target ? target.weight : (latest ? latest.weight : '');
      const noteVal = target ? target.note : '';
      openSheet(`
        <div class="modal-header"><span class="modal-title">${editId ? '编辑体重记录' : '新增体重记录'}</span><button class="icon-close-btn" id="closeSheetBtn">×</button></div>
        <div class="form-group"><label class="form-label">测量日期</label><input id="fDate" type="date" class="form-input" value="${esc(dateVal)}" /></div>
        <div class="form-group"><label class="form-label">体重 (kg)</label><input id="fWeight" type="number" step="0.01" class="form-input" value="${esc(wVal)}" placeholder="例如 6.25" /></div>
        <div class="form-group"><label class="form-label">备注（选填）</label><input id="fNote" class="form-input" value="${esc(noteVal)}" placeholder="例如：晨起空腹称重" /></div>
        <button class="btn-primary" id="saveBtn">保存体重记录</button>
      `);
      document.getElementById('closeSheetBtn').onclick = closeSheet;
      document.getElementById('saveBtn').onclick = () => {
        const w = parseFloat(document.getElementById('fWeight').value);
        if (isNaN(w) || w <= 0 || w > 50) return showToast('请输入有效体重');
        const list = S.getRawWeights().slice();
        const item = S.markItemUpdated({
          id: editId || S.genId('weight'),
          date: document.getElementById('fDate').value || state.currentDate,
          weight: +w.toFixed(2),
          note: document.getElementById('fNote').value.trim(),
          recordedBy: (target && target.recordedBy) || S.getMemberRole()
        });
        const idx = list.findIndex((x) => x.id === editId);
        if (idx >= 0) list[idx] = item; else list.push(item);
        S.saveWeights(list);
        Sync.pushLocalChanges();
        closeSheet();
        render();
        showToast('已保存体重');
      };
      return;
    }

    let selChip = '';
    let crossDayDir = 'prev_to_cur'; // 'prev_to_cur' (昨晚→当日) | 'cur_to_next' (当日→次日)
    if (type === 'feeding') selChip = target ? target.type : '配方奶';
    if (type === 'diaper') selChip = target ? target.type : 'pee';
    if (type === 'supplement') selChip = target ? target.category : S.getSupplementOptions()[0];
    if (type === 'sleep') selChip = target ? (target.type || '小睡') : '小睡';
    if (type === 'exercise') selChip = target ? target.category : S.EXERCISE_PRESETS[0];
    if (type === 'care') selChip = target ? target.category : S.CARE_PRESETS[0];

    const titles = { feeding: '喝奶记录', diaper: '纸尿裤记录', supplement: '每日补剂', sleep: '睡眠时间', exercise: '早教与锻炼', care: '当日护理' };

    function draw() {
      let body = '';
      if (type === 'feeding') {
        body = `
          <div class="form-group"><label class="form-label">喝奶时间</label>${renderTimeField('fTime', target ? target.time : nowTime)}</div>
          <div class="form-group">
            <label class="form-label">喝奶量 (ml)</label>
            <input id="fAmount" type="number" class="form-input" value="${esc(target ? target.amount : 120)}" />
            <div class="chip-list" style="margin-top:8px">${[60, 90, 120, 150, 180, 210].map((v) => `<span class="chip" data-qamt="${v}">${v}ml</span>`).join('')}</div>
          </div>
          <div class="form-group"><label class="form-label">喂养方式</label><div class="chip-list">${S.FEEDING_TYPES.map((t) => `<span class="chip ${selChip === t ? 'active' : ''}" data-chip="${t}">${t}</span>`).join('')}</div></div>
          <div class="form-group"><label class="form-label">备注（选填）</label><input id="fNote" class="form-input" value="${esc(target ? target.note : '')}" placeholder="如：拍嗝顺利" /></div>
        `;
      } else if (type === 'diaper') {
        body = `
          <div class="form-group"><label class="form-label">更换时间</label>${renderTimeField('fTime', target ? target.time : nowTime)}</div>
          <div class="form-group"><label class="form-label">排泄类型</label><div class="chip-list">${S.DIAPER_TYPES.map((d) => `<span class="chip ${selChip === d.value ? 'active' : ''}" data-chip="${d.value}">${d.icon} ${d.label}</span>`).join('')}</div></div>
          <div class="form-group"><label class="form-label">性状/备注（选填）</label><input id="fNote" class="form-input" value="${esc(target ? target.note : '')}" placeholder="如：金黄色软便" /></div>
        `;
      } else if (type === 'supplement') {
        const suppOpts = S.getSupplementOptions();
        const customSuppVal = (target && target.category && suppOpts.indexOf(target.category) === -1) ? target.category : '';
        body = `
          <div class="form-group">
            <label class="form-label">补剂类别</label>
            <div class="chip-list">${suppOpts.map((c) => `<span class="chip ${selChip === c ? 'active' : ''}" data-chip="${c}">${c}</span>`).join('')}</div>
            <input id="fCustom" class="form-input" style="margin-top:8px" value="${esc(customSuppVal)}" placeholder="或输入自定义补剂类别" />
          </div>
          <div class="form-row-2">
            <div class="form-group flex-1"><label class="form-label">服用时间</label>${renderTimeField('fTime', target ? target.time : nowTime)}</div>
            <div class="form-group flex-1"><label class="form-label">剂量</label><input id="fDose" class="form-input" value="${esc(target ? target.dose : '1粒')}" /></div>
          </div>
          <div class="form-group"><label class="form-label">备注（选填）</label><input id="fNote" class="form-input" value="${esc(target ? target.note : '')}" /></div>
        `;
      } else if (type === 'sleep') {
        const [h, m] = nowTime.split(':').map(Number);
        const defEnd = `${String((h + 1) % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
        const stVal = target ? target.startTime : nowTime;
        const etVal = target ? target.endTime : defEnd;
        const durText = D.formatMinutes(D.calcSleepMinutes(stVal, etVal));
        const prevDate = D.shiftDate(state.currentDate, -1);
        const nextDate = D.shiftDate(state.currentDate, 1);
        body = `
          <div class="form-row-2">
            <div class="form-group flex-1">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
                <label class="form-label" style="margin-bottom:0">入睡时间</label>
                <button type="button" class="time-now-link" id="setStartNowBtn">现在</button>
              </div>
              ${renderTimeField('fStart', stVal)}
            </div>
            <div class="form-group flex-1">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
                <label class="form-label" style="margin-bottom:0">醒来时间</label>
                <button type="button" class="time-now-link" id="setEndNowBtn">现在</button>
              </div>
              ${renderTimeField('fEnd', etVal)}
            </div>
          </div>
          <div id="sleepDurPreview" style="background:#F3F0FF;color:#6B52DE;padding:9px 12px;border-radius:10px;font-size:12.5px;font-weight:600;text-align:center;margin-bottom:10px;line-height:1.55">预计睡眠时长：${durText}</div>
          <div id="sleepCrossDirBox" class="form-group hidden">
            <label class="form-label">跨日归属（将按 00:00 自动拆分计入两天）</label>
            <div class="chip-list">
              <span class="chip ${crossDayDir === 'prev_to_cur' ? 'active' : ''}" data-cdir="prev_to_cur">昨晚(${prevDate.slice(5)}) → 当日(${state.currentDate.slice(5)})</span>
              <span class="chip ${crossDayDir === 'cur_to_next' ? 'active' : ''}" data-cdir="cur_to_next">当日(${state.currentDate.slice(5)}) → 次日(${nextDate.slice(5)})</span>
            </div>
          </div>
          <div class="form-group"><label class="form-label">睡眠类型</label><div class="chip-list">${['小睡', '午睡', '夜睡'].map((s) => `<span class="chip ${selChip === s ? 'active' : ''}" data-chip="${s}">${s}</span>`).join('')}</div></div>
          <div class="form-group"><label class="form-label">备注（选填）</label><input id="fNote" class="form-input" value="${esc(target ? target.note : '')}" /></div>
        `;
      } else if (type === 'exercise') {
        const customExVal = (target && target.category && S.EXERCISE_PRESETS.indexOf(target.category) === -1) ? target.category : '';
        body = `
          <div class="form-group">
            <label class="form-label">早教/锻炼项目</label>
            <div class="chip-list">${S.EXERCISE_PRESETS.map((c) => `<span class="chip ${selChip === c ? 'active' : ''}" data-chip="${c}">${c}</span>`).join('')}</div>
            <input id="fCustom" class="form-input" style="margin-top:8px" value="${esc(customExVal)}" placeholder="或输入自定义项目" />
          </div>
          <div class="form-row-2">
            <div class="form-group flex-1"><label class="form-label">时间</label>${renderTimeField('fTime', target ? target.time : nowTime)}</div>
            <div class="form-group flex-1"><label class="form-label">时长 (分钟)</label><input id="fDur" type="number" class="form-input" value="${esc(target ? target.duration : 15)}" /></div>
          </div>
          <div class="form-group"><label class="form-label">备注（选填）</label><input id="fNote" class="form-input" value="${esc(target ? target.note : '')}" /></div>
        `;
      } else if (type === 'care') {
        const customCareVal = (target && target.category && S.CARE_PRESETS.indexOf(target.category) === -1) ? target.category : '';
        body = `
          <div class="form-group">
            <label class="form-label">护理项目</label>
            <div class="chip-list">${S.CARE_PRESETS.map((c) => `<span class="chip ${selChip === c ? 'active' : ''}" data-chip="${c}">${c}</span>`).join('')}</div>
            <input id="fCustom" class="form-input" style="margin-top:8px" value="${esc(customCareVal)}" placeholder="或输入自定义护理项" />
          </div>
          <div class="form-group"><label class="form-label">护理时间</label>${renderTimeField('fTime', target ? target.time : nowTime)}</div>
          <div class="form-group"><label class="form-label">详细说明（选填）</label><input id="fNote" class="form-input" value="${esc(target ? target.note : '')}" /></div>
        `;
      }

      openSheet(`
        <div class="modal-header"><span class="modal-title">${editId ? '编辑' : '新增'}${titles[type]}</span><button class="icon-close-btn" id="closeSheetBtn">×</button></div>
        ${body}
        <button class="btn-primary" id="saveBtn">保存记录</button>
      `);

      document.getElementById('closeSheetBtn').onclick = closeSheet;
      const updateDurPreview = () => {
        if (type !== 'sleep') return;
        const st = document.getElementById('fStart').value;
        const et = document.getElementById('fEnd').value;
        const el = document.getElementById('sleepDurPreview');
        const dirBox = document.getElementById('sleepCrossDirBox');
        const isCross = D.toMinutes(et) < D.toMinutes(st);
        if (dirBox) dirBox.classList.toggle('hidden', !isCross);
        if (!el) return;
        if (isCross) {
          const sDate = crossDayDir === 'prev_to_cur' ? D.shiftDate(state.currentDate, -1) : state.currentDate;
          const eDate = crossDayDir === 'prev_to_cur' ? state.currentDate : D.shiftDate(state.currentDate, 1);
          const segs = D.splitOvernightSleep(sDate, st, eDate, et);
          const totalMin = segs.reduce((acc, s) => acc + s.duration, 0);
          const detail = segs.map((s) => `${s.date.slice(5)} ${s.startTime}-${s.endTime}(${D.formatMinutes(s.duration)})`).join(' + ');
          el.textContent = `跨日睡眠共 ${D.formatMinutes(totalMin)}，保存自动拆分：${detail}`;
        } else {
          el.textContent = `预计睡眠时长：${D.formatMinutes(D.calcSleepMinutes(st, et))}`;
        }
      };
      bindTimeWheels(updateDurPreview);
      if (type === 'sleep') {
        updateDurPreview();
        modalSheet.querySelectorAll('[data-cdir]').forEach((el) => {
          el.onclick = () => {
            crossDayDir = el.dataset.cdir;
            modalSheet.querySelectorAll('[data-cdir]').forEach((x) => x.classList.toggle('active', x === el));
            updateDurPreview();
          };
        });
        document.getElementById('setStartNowBtn').onclick = () => {
          setTimeFieldValue('fStart', D.getNowTimeStr());
          updateDurPreview();
        };
        document.getElementById('setEndNowBtn').onclick = () => {
          setTimeFieldValue('fEnd', D.getNowTimeStr());
          updateDurPreview();
        };
      }
      modalSheet.querySelectorAll('[data-chip]').forEach((el) => {
        el.onclick = () => {
          selChip = el.dataset.chip;
          modalSheet.querySelectorAll('[data-chip]').forEach((x) => x.classList.toggle('active', x === el));
        };
      });
      modalSheet.querySelectorAll('[data-qamt]').forEach((el) => {
        el.onclick = () => { document.getElementById('fAmount').value = el.dataset.qamt; };
      });
      document.getElementById('saveBtn').onclick = () => {
        const field = fieldMap[type];
        let item = null;
        const note = (document.getElementById('fNote')?.value || '').trim();
        const role = S.getMemberRole();

        if (type === 'feeding') {
          const amt = parseInt(document.getElementById('fAmount').value, 10);
          if (!amt || amt <= 0) return showToast('请输入有效奶量');
          item = { id: editId || S.genId('feed'), time: document.getElementById('fTime').value || nowTime, amount: amt, type: selChip, note, recordedBy: role };
        } else if (type === 'diaper') {
          item = { id: editId || S.genId('diaper'), time: document.getElementById('fTime').value || nowTime, type: selChip, note, recordedBy: role };
        } else if (type === 'supplement') {
          const custom = document.getElementById('fCustom').value.trim();
          const cat = custom || selChip;
          if (!cat) return showToast('请选择补剂类别');
          if (custom) S.addCustomSupplement(custom);
          item = { id: editId || S.genId('supp'), category: cat, time: document.getElementById('fTime').value || nowTime, dose: document.getElementById('fDose').value.trim(), note, recordedBy: role };
        } else if (type === 'sleep') {
          const st = document.getElementById('fStart').value;
          const et = document.getElementById('fEnd').value;
          const mins = D.calcSleepMinutes(st, et);
          if (mins <= 0) return showToast('睡眠时长需大于0分钟');
          const isCross = D.toMinutes(et) < D.toMinutes(st);
          if (isCross) {
            const sDate = crossDayDir === 'prev_to_cur' ? D.shiftDate(state.currentDate, -1) : state.currentDate;
            const eDate = crossDayDir === 'prev_to_cur' ? state.currentDate : D.shiftDate(state.currentDate, 1);
            const segs = D.splitOvernightSleep(sDate, st, eDate, et);
            let reusedEditId = false;
            segs.forEach((seg) => {
              const dRec = S.getDailyRecord(seg.date);
              const dList = (dRec.sleeps || []).slice();
              const canReuse = !!(editId && !reusedEditId && seg.date === state.currentDate);
              const sid = canReuse ? editId : S.genId('sleep');
              if (canReuse) reusedEditId = true;
              const stampedSeg = S.markItemUpdated({
                id: sid,
                startTime: seg.startTime,
                endTime: seg.endTime,
                duration: seg.duration,
                type: selChip,
                note,
                splitCrossDay: true,
                recordedBy: (target && target.recordedBy) || role
              }, role);
              const sIdx = dList.findIndex((x) => x.id === sid);
              if (sIdx >= 0) dList[sIdx] = stampedSeg; else dList.push(stampedSeg);
              dList.sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
              dRec.sleeps = dList;
              S.saveDailyRecord(seg.date, dRec);
            });
            if (editId && !reusedEditId) {
              const origRec = S.getDailyRecord(state.currentDate);
              origRec.sleeps = S.markItemDeleted(origRec.sleeps, editId);
              S.saveDailyRecord(state.currentDate, origRec);
            }
            Sync.pushLocalChanges();
            closeSheet();
            renderDaily();
            const msg = segs.map((s) => `${s.date.slice(5)}(${D.formatMinutes(s.duration)})`).join(' + ');
            showToast(`跨日睡眠已拆分：${msg}`);
            return;
          }
          item = { id: editId || S.genId('sleep'), startTime: st, endTime: et, duration: mins, type: selChip, note, recordedBy: role };
        } else if (type === 'exercise') {
          const cat = document.getElementById('fCustom').value.trim() || selChip;
          item = { id: editId || S.genId('ex'), category: cat, time: document.getElementById('fTime').value || nowTime, duration: parseInt(document.getElementById('fDur').value, 10) || 0, note, recordedBy: role };
        } else if (type === 'care') {
          const cat = document.getElementById('fCustom').value.trim() || selChip;
          item = { id: editId || S.genId('care'), category: cat, time: document.getElementById('fTime').value || nowTime, note, recordedBy: role };
        }

        const stamped = S.markItemUpdated(
          Object.assign({}, item, { recordedBy: (target && target.recordedBy) || role }),
          role
        );
        const list = (rec[field] || []).slice();
        const idx = list.findIndex((x) => x.id === editId);
        if (idx >= 0) list[idx] = stamped; else list.push(stamped);
        list.sort((a, b) => (a.time || a.startTime || '').localeCompare(b.time || b.startTime || ''));
        rec[field] = list;
        S.saveDailyRecord(state.currentDate, rec);
        Sync.pushLocalChanges();
        closeSheet();
        renderDaily();
        showToast('已保存');
      };
    }

    draw();
  }

  /* ==================== 弹窗：疫苗记录 ==================== */
  function openVaccineModal(target) {
    let dose = (target && target.dose) || '第1剂';
    let totalDoses = (target && target.totalDoses) ? Number(target.totalDoses) : 0;
    const editId = target && target.id ? target.id : '';
    openSheet(`
      <div class="modal-header"><span class="modal-title">${editId ? '编辑疫苗记录' : '新增疫苗记录'}</span><button class="icon-close-btn" id="closeSheetBtn">×</button></div>
      <div class="form-group"><label class="form-label">疫苗名称</label><input id="vName" class="form-input" value="${esc(target ? target.name : '')}" placeholder="如：乙肝疫苗、百白破、五联疫苗" /></div>
      <div class="form-group"><label class="form-label">当前剂次（支持最多 6 针及加强针）</label><div class="chip-list">${S.VACCINE_DOSES.map((d) => `<span class="chip ${dose === d ? 'active' : ''}" data-dose="${d}">${d}</span>`).join('')}</div></div>
      <div class="form-group">
        <label class="form-label">计划总针数（选填，方便查看接种进度）</label>
        <div class="chip-list">
          <span class="chip ${!totalDoses ? 'active' : ''}" data-total="0">不填</span>
          ${S.VACCINE_TOTAL_OPTIONS.map((n) => `<span class="chip ${totalDoses === n ? 'active' : ''}" data-total="${n}">共${n}针</span>`).join('')}
        </div>
      </div>
      <div class="form-row-2">
        <div class="form-group flex-1"><label class="form-label">接种日期</label><input id="vDate" type="date" class="form-input" value="${esc(target && target.date ? target.date : D.getTodayStr())}" /></div>
        <div class="form-group flex-1"><label class="form-label">下次提醒</label><input id="vNext" type="date" class="form-input" value="${esc(target ? target.nextDate || '' : '')}" /></div>
      </div>
      <div class="form-group"><label class="form-label">接种机构/部位</label><input id="vLoc" class="form-input" value="${esc(target ? target.location || '' : '')}" /></div>
      <div class="form-group"><label class="form-label">反应备注</label><input id="vReact" class="form-input" value="${esc(target ? target.reaction || '' : '无异常')}" /></div>
      <button class="btn-primary" id="saveVacBtn">保存疫苗记录</button>
    `);
    document.getElementById('closeSheetBtn').onclick = closeSheet;
    modalSheet.querySelectorAll('[data-dose]').forEach((el) => {
      el.onclick = () => {
        dose = el.dataset.dose;
        modalSheet.querySelectorAll('[data-dose]').forEach((x) => x.classList.toggle('active', x === el));
      };
    });
    modalSheet.querySelectorAll('[data-total]').forEach((el) => {
      el.onclick = () => {
        totalDoses = Number(el.dataset.total) || 0;
        modalSheet.querySelectorAll('[data-total]').forEach((x) => x.classList.toggle('active', x === el));
      };
    });
    document.getElementById('saveVacBtn').onclick = () => {
      const name = document.getElementById('vName').value.trim();
      if (!name) return showToast('请输入疫苗名称');
      const list = S.getRawVaccines().slice();
      const item = S.markItemUpdated({
        id: editId || S.genId('vac'),
        name,
        dose,
        totalDoses: totalDoses || '',
        date: document.getElementById('vDate').value || D.getTodayStr(),
        nextDate: document.getElementById('vNext').value || '',
        location: document.getElementById('vLoc').value.trim(),
        reaction: document.getElementById('vReact').value.trim(),
        recordedBy: (target && target.recordedBy) || S.getMemberRole()
      });
      const idx = list.findIndex((x) => x.id === editId);
      if (idx >= 0) list[idx] = item; else list.push(item);
      S.saveVaccines(list);
      Sync.pushLocalChanges();
      closeSheet();
      renderHealth();
      showToast('已保存疫苗记录');
    };
  }

  /* ==================== 弹窗：健康档案（多次体温 / 用药 / 症状 / 就医拍照） ==================== */
  function openSimpleImageLightbox(dataUrl, title, caption) {
    document.getElementById('lightboxMeta').textContent = title || '照片预览';
    document.getElementById('lightboxImg').src = dataUrl;
    document.getElementById('lightboxCaption').textContent = caption || '';
    document.getElementById('saveLightboxBtn').onclick = () => {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `开心病历记录_${D.getTodayStr()}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('图片已保存');
    };
    const delBtn = document.getElementById('delLightboxBtn');
    delBtn.style.display = 'none';
    photoLightbox.classList.remove('hidden');
    const restore = () => { delBtn.style.display = ''; };
    document.getElementById('closeLightboxBtn').addEventListener('click', restore, { once: true });
    photoLightbox.addEventListener('click', (e) => { if (e.target === photoLightbox) restore(); }, { once: true });
  }

  function openTempLogModal(target) {
    const editId = target ? target.id : '';
    let dateVal = target ? target.date : D.getTodayStr();
    let timeVal = target ? target.time : D.getNowTimeStr();
    let tempVal = target ? String(target.temp) : '37.5';
    let siteVal = target ? (target.site || '耳温') : '耳温';
    let noteVal = target ? (target.note || '') : '';

    function draw() {
      openSheet(`
        <div class="modal-header"><span class="modal-title">${editId ? '编辑体温记录' : '新增体温记录'}</span><button class="icon-close-btn" id="closeSheetBtn">×</button></div>
        <div class="form-row-2">
          <div class="form-group flex-1"><label class="form-label">测量日期</label><input id="tDate" type="date" class="form-input" value="${esc(dateVal)}" /></div>
          <div class="form-group flex-1"><label class="form-label">测量时间</label>${renderTimeField('tTime', timeVal)}</div>
        </div>
        <div class="form-group">
          <label class="form-label">体温 (°C)</label>
          <div class="temp-row">
            <button type="button" class="temp-step" id="tlMinus">-0.1</button>
            <input id="tlTemp" type="number" step="0.1" class="form-input" style="text-align:center;font-weight:700;font-size:17px" value="${esc(tempVal)}" />
            <button type="button" class="temp-step" id="tlPlus">+0.1</button>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">测量部位</label>
          <div class="chip-list">${S.TEMP_SITES.map((s) => `<span class="chip ${siteVal === s ? 'active' : ''}" data-tsite="${s}">${s}</span>`).join('')}</div>
        </div>
        <div class="form-group"><label class="form-label">备注（选填）</label><input id="tlNote" class="form-input" value="${esc(noteVal)}" placeholder="如：睡前测量、物理降温后复测" /></div>
        <button class="btn-primary" id="saveTempLogBtn">保存体温记录</button>
      `);
      document.getElementById('closeSheetBtn').onclick = closeSheet;
      bindTimeWheels((_, v) => { timeVal = v; });
      const step = (d) => {
        const cur = parseFloat(document.getElementById('tlTemp').value) || 37.5;
        tempVal = Math.min(42.5, Math.max(34.0, +(cur + d).toFixed(1))).toFixed(1);
        document.getElementById('tlTemp').value = tempVal;
      };
      document.getElementById('tlMinus').onclick = () => step(-0.1);
      document.getElementById('tlPlus').onclick = () => step(0.1);
      modalSheet.querySelectorAll('[data-tsite]').forEach((el) => {
        el.onclick = () => {
          dateVal = document.getElementById('tDate').value || dateVal;
          tempVal = document.getElementById('tlTemp').value || tempVal;
          noteVal = document.getElementById('tlNote').value;
          siteVal = el.dataset.tsite;
          draw();
        };
      });
      document.getElementById('saveTempLogBtn').onclick = () => {
        const tv = parseFloat(document.getElementById('tlTemp').value);
        if (isNaN(tv) || tv < 34 || tv > 43) return showToast('请输入有效体温');
        const dStr = document.getElementById('tDate').value || D.getTodayStr();
        const tStr = document.getElementById('tTime').value || D.getNowTimeStr();
        const list = S.getRawTempLogs().slice();
        const item = S.markItemUpdated({
          id: editId || S.genId('temp'),
          date: dStr,
          time: tStr,
          temp: tv.toFixed(1),
          site: siteVal,
          note: document.getElementById('tlNote').value.trim(),
          recordedBy: (target && target.recordedBy) || S.getMemberRole()
        });
        const idx = list.findIndex((x) => x.id === editId);
        if (idx >= 0) list[idx] = item; else list.push(item);
        S.saveTempLogs(list);

        // 同步更新当日首页体温显示
        if (dStr === D.getTodayStr()) {
          const dayRec = S.getDailyRecord(dStr);
          dayRec.temperature = tv.toFixed(1);
          dayRec.statusUpdatedAt = Date.now();
          dayRec.statusUpdatedBy = S.getMemberRole();
          S.saveDailyRecord(dStr, dayRec);
        }
        Sync.pushLocalChanges();
        closeSheet();
        renderHealth();
        showToast('已保存体温记录');
      };
    }
    draw();
  }

  function openMedLogModal(target) {
    const editId = target ? target.id : '';
    let dateVal = target ? target.date : D.getTodayStr();
    let timeVal = target ? target.time : D.getNowTimeStr();
    let nameVal = target ? target.name : S.MED_PRESETS[0].name;
    let doseVal = target ? (target.dose || '') : '';
    let intervalVal = target ? (Number(target.intervalHours) || 0) : S.MED_PRESETS[0].interval;
    let noteVal = target ? (target.note || '') : '';

    function draw() {
      openSheet(`
        <div class="modal-header"><span class="modal-title">${editId ? '编辑用药记录' : '新增用药/降温记录'}</span><button class="icon-close-btn" id="closeSheetBtn">×</button></div>
        <div class="form-group">
          <label class="form-label">常用药品 / 降温方式</label>
          <div class="chip-list">${S.MED_PRESETS.map((p) => `<span class="chip ${nameVal === p.name ? 'active' : ''}" data-mname="${esc(p.name)}" data-minterval="${p.interval}">${esc(p.name)}</span>`).join('')}</div>
          <input id="mName" class="form-input" style="margin-top:8px" value="${esc(nameVal)}" placeholder="或输入自定义药名" />
        </div>
        <div class="form-row-2">
          <div class="form-group flex-1"><label class="form-label">日期</label><input id="mDate" type="date" class="form-input" value="${esc(dateVal)}" /></div>
          <div class="form-group flex-1"><label class="form-label">用药时间</label>${renderTimeField('mTime', timeVal)}</div>
        </div>
        <div class="form-group"><label class="form-label">剂量（选填）</label><input id="mDose" class="form-input" value="${esc(doseVal)}" placeholder="如：2.5ml / 半袋 / 1贴" /></div>
        <div class="form-group">
          <label class="form-label">安全间隔提醒（防重复喂药）</label>
          <div class="chip-list">
            ${[0, 4, 6, 8].map((h) => `<span class="chip ${intervalVal === h ? 'active' : ''}" data-mint="${h}">${h === 0 ? '不提醒' : h + '小时'}</span>`).join('')}
          </div>
        </div>
        <div class="form-group"><label class="form-label">备注（选填）</label><input id="mNote" class="form-input" value="${esc(noteVal)}" placeholder="如：高烧 38.8°C 服用" /></div>
        <button class="btn-primary" id="saveMedLogBtn">保存用药记录</button>
      `);
      document.getElementById('closeSheetBtn').onclick = closeSheet;
      bindTimeWheels((_, v) => { timeVal = v; });
      const syncDraft = () => {
        dateVal = document.getElementById('mDate').value || dateVal;
        nameVal = document.getElementById('mName').value;
        doseVal = document.getElementById('mDose').value;
        noteVal = document.getElementById('mNote').value;
      };
      modalSheet.querySelectorAll('[data-mname]').forEach((el) => {
        el.onclick = () => {
          syncDraft();
          nameVal = el.dataset.mname;
          intervalVal = Number(el.dataset.minterval) || 0;
          draw();
        };
      });
      modalSheet.querySelectorAll('[data-mint]').forEach((el) => {
        el.onclick = () => { syncDraft(); intervalVal = Number(el.dataset.mint) || 0; draw(); };
      });
      document.getElementById('saveMedLogBtn').onclick = () => {
        syncDraft();
        if (!nameVal.trim()) return showToast('请输入药品或降温方式');
        const list = S.getRawMedLogs().slice();
        const item = S.markItemUpdated({
          id: editId || S.genId('med'),
          date: dateVal || D.getTodayStr(),
          time: document.getElementById('mTime').value || D.getNowTimeStr(),
          name: nameVal.trim(),
          dose: doseVal.trim(),
          intervalHours: intervalVal,
          note: noteVal.trim(),
          recordedBy: (target && target.recordedBy) || S.getMemberRole()
        });
        const idx = list.findIndex((x) => x.id === editId);
        if (idx >= 0) list[idx] = item; else list.push(item);
        S.saveMedLogs(list);
        Sync.pushLocalChanges();
        closeSheet();
        renderHealth();
        showToast('已保存用药记录');
      };
    }
    draw();
  }

  function openSymptomModal(target) {
    const editId = target ? target.id : '';
    let dateVal = target ? target.date : D.getTodayStr();
    let timeVal = target ? target.time : D.getNowTimeStr();
    let selected = target ? (target.symptoms || []).slice() : [];
    let severity = target ? (target.severity || '轻度') : '轻度';
    let noteVal = target ? (target.note || '') : '';

    function draw() {
      openSheet(`
        <div class="modal-header"><span class="modal-title">${editId ? '编辑症状记录' : '新增症状记录'}</span><button class="icon-close-btn" id="closeSheetBtn">×</button></div>
        <div class="form-row-2">
          <div class="form-group flex-1"><label class="form-label">日期</label><input id="sDate" type="date" class="form-input" value="${esc(dateVal)}" /></div>
          <div class="form-group flex-1"><label class="form-label">时间</label>${renderTimeField('sTime', timeVal)}</div>
        </div>
        <div class="form-group">
          <label class="form-label">症状标签（可多选）</label>
          <div class="chip-list">${S.SYMPTOM_PRESETS.map((s) => `<span class="chip ${selected.indexOf(s) !== -1 ? 'active' : ''}" data-sym="${esc(s)}">${esc(s)}</span>`).join('')}</div>
        </div>
        <div class="form-group">
          <label class="form-label">程度</label>
          <div class="chip-list">${['轻度', '中度', '明显'].map((lv) => `<span class="chip ${severity === lv ? 'active' : ''}" data-sev="${lv}">${lv}</span>`).join('')}</div>
        </div>
        <div class="form-group"><label class="form-label">详细描述（选填）</label><input id="sNote" class="form-input" value="${esc(noteVal)}" placeholder="如：夜间咳嗽较多、精神尚可" /></div>
        <button class="btn-primary" id="saveSymBtn">保存症状记录</button>
      `);
      document.getElementById('closeSheetBtn').onclick = closeSheet;
      bindTimeWheels((_, v) => { timeVal = v; });
      const syncDraft = () => {
        dateVal = document.getElementById('sDate').value || dateVal;
        noteVal = document.getElementById('sNote').value;
      };
      modalSheet.querySelectorAll('[data-sym]').forEach((el) => {
        el.onclick = () => {
          syncDraft();
          const v = el.dataset.sym;
          const i = selected.indexOf(v);
          if (i >= 0) selected.splice(i, 1); else selected.push(v);
          draw();
        };
      });
      modalSheet.querySelectorAll('[data-sev]').forEach((el) => {
        el.onclick = () => { syncDraft(); severity = el.dataset.sev; draw(); };
      });
      document.getElementById('saveSymBtn').onclick = () => {
        syncDraft();
        if (!selected.length && !noteVal.trim()) return showToast('请至少选择一项症状或填写描述');
        const list = S.getRawSymptomLogs().slice();
        const item = S.markItemUpdated({
          id: editId || S.genId('sym'),
          date: dateVal || D.getTodayStr(),
          time: document.getElementById('sTime').value || D.getNowTimeStr(),
          symptoms: selected,
          severity,
          note: noteVal.trim(),
          recordedBy: (target && target.recordedBy) || S.getMemberRole()
        });
        const idx = list.findIndex((x) => x.id === editId);
        if (idx >= 0) list[idx] = item; else list.push(item);
        S.saveSymptomLogs(list);
        Sync.pushLocalChanges();
        closeSheet();
        renderHealth();
        showToast('已保存症状记录');
      };
    }
    draw();
  }

  function openClinicModal(target) {
    const editId = target ? target.id : '';
    let dateVal = target ? target.date : D.getTodayStr();
    let hospitalVal = target ? (target.hospital || '') : '';
    let diagVal = target ? (target.diagnosis || '') : '';
    let adviceVal = target ? (target.advice || '') : '';
    let photoUrl = target ? (target.photoDataUrl || '') : '';

    function draw() {
      openSheet(`
        <div class="modal-header"><span class="modal-title">${editId ? '编辑就医记录' : '新增就医与病历记录'}</span><button class="icon-close-btn" id="closeSheetBtn">×</button></div>
        <div class="form-group"><label class="form-label">就医日期</label><input id="cDate" type="date" class="form-input" value="${esc(dateVal)}" /></div>
        <div class="form-group"><label class="form-label">医院 / 科室</label><input id="cHosp" class="form-input" value="${esc(hospitalVal)}" placeholder="如：儿童医院 儿科门诊" /></div>
        <div class="form-group"><label class="form-label">诊断结果</label><input id="cDiag" class="form-input" value="${esc(diagVal)}" placeholder="如：急性上呼吸道感染、幼儿急疹" /></div>
        <div class="form-group"><label class="form-label">医嘱与注意事项</label><textarea id="cAdvice" class="form-textarea" placeholder="如：多喝水、超过38.5°C服美林，3天后复查">${esc(adviceVal)}</textarea></div>
        <div class="form-group">
          <label class="form-label">化验单 / 处方照片（选填）</label>
          ${photoUrl ? `<img src="${esc(photoUrl)}" class="photo-upload-preview" alt="化验单预览" />` : ''}
          <div class="form-row-2">
            <button type="button" class="btn-soft flex-1" id="clinicCamBtn">📷 拍化验单</button>
            <button type="button" class="btn-soft flex-1" id="clinicAlbBtn">🖼️ 相册上传</button>
          </div>
        </div>
        <button class="btn-primary" id="saveClinicBtn">保存就医记录</button>
      `);
      document.getElementById('closeSheetBtn').onclick = closeSheet;
      const syncDraft = () => {
        dateVal = document.getElementById('cDate').value || dateVal;
        hospitalVal = document.getElementById('cHosp').value;
        diagVal = document.getElementById('cDiag').value;
        adviceVal = document.getElementById('cAdvice').value;
      };
      document.getElementById('clinicCamBtn').onclick = () => { syncDraft(); photoCameraInput.value = ''; photoCameraInput.click(); };
      document.getElementById('clinicAlbBtn').onclick = () => { syncDraft(); photoAlbumInput.value = ''; photoAlbumInput.click(); };
      document.getElementById('saveClinicBtn').onclick = () => {
        syncDraft();
        if (!hospitalVal.trim() && !diagVal.trim() && !adviceVal.trim() && !photoUrl) {
          return showToast('请填写就医信息或上传病历照片');
        }
        const list = S.getRawClinicVisits().slice();
        const item = S.markItemUpdated({
          id: editId || S.genId('clinic'),
          date: dateVal || D.getTodayStr(),
          hospital: hospitalVal.trim(),
          diagnosis: diagVal.trim(),
          advice: adviceVal.trim(),
          photoDataUrl: photoUrl,
          recordedBy: (target && target.recordedBy) || S.getMemberRole()
        });
        const idx = list.findIndex((x) => x.id === editId);
        if (idx >= 0) list[idx] = item; else list.push(item);
        S.saveClinicVisits(list);
        Sync.pushLocalChanges();
        closeSheet();
        renderHealth();
        showToast('已保存就医记录');
      };
    }

    const onClinicPic = async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      showToast('正在压缩病历照片...');
      try {
        photoUrl = await compressPhotoFile(file, 900, 0.72);
        draw();
      } catch (err) {
        showToast('照片处理失败，请重试');
      }
    };
    photoCameraInput.onchange = onClinicPic;
    photoAlbumInput.onchange = onClinicPic;
    draw();
  }

  /* ==================== 弹窗：月度总结编辑 ==================== */
  function openMonthlySummaryModal(yearMonth, monthLabel) {
    const existing = S.getMonthlySummary(yearMonth);
    let selectedMilestones = (existing.milestones || []).slice();
    let highlightsVal = existing.highlights || '';
    let nextGoalVal = existing.nextGoal || '';

    function draw() {
      const allChips = [...S.MILESTONE_PRESETS];
      selectedMilestones.forEach((m) => {
        if (allChips.indexOf(m) === -1) allChips.push(m);
      });

      openSheet(`
        <div class="modal-header">
          <span class="modal-title">📝 ${esc(monthLabel || yearMonth)} 月度总结</span>
          <button class="icon-close-btn" id="closeSheetBtn">×</button>
        </div>

        <div class="form-group">
          <label class="form-label">本月成长里程碑（可多选）</label>
          <div class="chip-list">
            ${allChips.map((m) => `<span class="chip ${selectedMilestones.indexOf(m) !== -1 ? 'active' : ''}" data-ms="${esc(m)}">${esc(m)}</span>`).join('')}
          </div>
          <div class="form-row-2" style="margin-top:8px">
            <input id="customMsInput" class="form-input flex-1" placeholder="添加自定义里程碑（如：第一次游泳）" />
            <button class="add-btn" style="height:44px;padding:0 16px" id="addCustomMsBtn">+ 添加</button>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">本月总结与难忘瞬间</label>
          <textarea id="msHighlights" class="form-textarea" style="min-height:110px" placeholder="记录宝宝这个月的奶量/睡眠变化、有趣的新技能、体检反馈或爸妈寄语...">${esc(highlightsVal)}</textarea>
        </div>

        <div class="form-group">
          <label class="form-label">下月小目标（选填）</label>
          <input id="msNextGoal" class="form-input" value="${esc(nextGoalVal)}" placeholder="例如：多练习俯趴抬头、规律晚间作息" />
        </div>

        <button class="btn-primary" id="saveMonthlySummaryBtn">保存月度总结</button>
      `);

      document.getElementById('closeSheetBtn').onclick = closeSheet;
      bindTimeWheels((_, val) => { timeVal = val; });
      const syncDraft = () => {
        highlightsVal = document.getElementById('msHighlights').value;
        nextGoalVal = document.getElementById('msNextGoal').value;
      };
      modalSheet.querySelectorAll('[data-ms]').forEach((el) => {
        el.onclick = () => {
          syncDraft();
          const val = el.dataset.ms;
          const idx = selectedMilestones.indexOf(val);
          if (idx >= 0) selectedMilestones.splice(idx, 1);
          else selectedMilestones.push(val);
          draw();
        };
      });
      document.getElementById('addCustomMsBtn').onclick = () => {
        syncDraft();
        const custom = (document.getElementById('customMsInput').value || '').trim();
        if (!custom) return showToast('请输入里程碑名称');
        if (selectedMilestones.indexOf(custom) === -1) selectedMilestones.push(custom);
        draw();
      };
      document.getElementById('saveMonthlySummaryBtn').onclick = () => {
        syncDraft();
        S.saveMonthlySummary(yearMonth, {
          month: yearMonth,
          milestones: selectedMilestones,
          highlights: highlightsVal.trim(),
          nextGoal: nextGoalVal.trim()
        });
        Sync.pushLocalChanges();
        closeSheet();
        renderStats();
        showToast('月度总结已保存');
      };
    }

    draw();
  }

  /* ==================== 弹窗：家庭多人实时协作 ==================== */
  function openFamilySyncModal() {
    let showCloudCfg = !Sync.isConfigured();

    function draw() {
      const role = S.getMemberRole();
      const code = S.getFamilyCode();
      const lastSync = S.getLastSyncAt();
      const cfg = S.getCloudConfig();
      const configured = Sync.isConfigured();

      openSheet(`
        <div class="modal-header">
          <span class="modal-title">👨‍👩‍👧 家庭多人实时协作</span>
          <button class="icon-close-btn" id="closeSheetBtn">×</button>
        </div>

        <div class="form-group">
          <label class="form-label">我的记录人身份（当前：${esc(role)}）</label>
          <div class="chip-list">
            ${S.ROLE_PRESETS.map((r) => `<span class="chip ${role === r ? 'active' : ''}" data-frole="${r}">${r}</span>`).join('')}
          </div>
        </div>

        ${S.isElderRole(role) ? `
          <div class="elder-mode-box">
            <label class="form-label" style="margin-bottom:8px">👵 长辈界面模式（仅本机生效，不影响家人手机）</label>
            <div class="chip-list">
              <span class="chip ${!S.getElderMode() ? 'active' : ''}" data-felder="0">标准模式</span>
              <span class="chip ${S.getElderMode() ? 'active' : ''}" data-felder="1">👵 长辈大字模式</span>
            </div>
          </div>
        ` : ''}

        ${code ? `
          <div class="family-code-box">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
              <div>
                <div style="font-size:11.5px;color:#9B8E87">当前家庭共享码</div>
                <div class="family-code-num">${esc(code)}</div>
              </div>
              <button class="add-btn" id="copyCodeBtn">复制共享码</button>
            </div>
            <div style="font-size:11.5px;color:#8C7D75;margin-bottom:10px">
              状态：${Sync.getStatus() === 'online' ? '🟢 实时推送已连接' : '🟡 同步/重连中'}${lastSync ? ' · 上次同步 ' + esc(lastSync) : ''}
            </div>
            <div class="form-row-2">
              <button class="btn-primary flex-1" id="syncNowBtn">立即同步</button>
              <button class="btn-soft flex-1" id="leaveFamilyBtn">退出家庭</button>
            </div>
          </div>
        ` : `
          <div class="form-group">
            <button class="btn-primary" id="createFamilyBtn">创建家庭并生成 6 位共享码</button>
          </div>
          <div class="form-group">
            <label class="form-label">或输入家人的 6 位共享码加入</label>
            <div class="form-row-2">
              <input id="joinCodeInput" class="form-input flex-1" style="text-transform:uppercase;font-weight:700" placeholder="如 KX829A" maxlength="10" />
              <button class="add-btn" style="height:44px;padding:0 18px" id="joinFamilyBtn">加入家庭</button>
            </div>
          </div>
        `}

        <div class="cloud-cfg-box">
          <div style="display:flex;align-items:center;justify-content:space-between;cursor:pointer" id="toggleCloudCfgBtn">
            <span style="font-size:13px;font-weight:700;color:#B86B00">☁️ 腾讯云 / 阿里云同步地址（${configured ? '已配置' : '未配置'}）</span>
            <span style="font-size:12px;color:#B86B00">${showCloudCfg ? '收起 ▲' : '展开 ▼'}</span>
          </div>
          ${showCloudCfg ? `
            <div style="font-size:11.5px;color:#8C6D46;margin:8px 0 10px;line-height:1.55">
              在腾讯云开发部署 <code>cloudfunctions/kaixinSync</code> 并开启「HTTP 访问服务」，将生成的 https 地址粘贴到下方即可国内直连实时同步：
            </div>
            <div class="form-group">
              <label class="form-label">云函数 HTTP 访问地址</label>
              <input id="cfgUrlInput" class="form-input" value="${esc(cfg.url)}" placeholder="https://xxxx.ap-shanghai.app.tcloudbase.com/kaixinSync" />
            </div>
            <div class="form-group">
              <label class="form-label">接口口令（选填，未设置则留空）</label>
              <input id="cfgTokenInput" class="form-input" value="${esc(cfg.syncToken)}" placeholder="默认留空即可" />
            </div>
            <button class="btn-soft" id="saveCloudCfgBtn">测试连接并保存</button>
          ` : ''}
        </div>
      `);

      document.getElementById('closeSheetBtn').onclick = closeSheet;
      modalSheet.querySelectorAll('[data-frole]').forEach((el) => {
        el.onclick = () => {
          S.setMemberRole(el.dataset.frole);
          applyElderModeClass();
          draw();
          render();
          showToast(`记录人已设为「${el.dataset.frole}」`);
        };
      });
      modalSheet.querySelectorAll('[data-felder]').forEach((el) => {
        el.onclick = () => {
          const on = el.dataset.felder === '1';
          S.setElderMode(on);
          applyElderModeClass();
          draw();
          render();
          showToast(on ? '已开启长辈大字模式' : '已切换为标准模式');
        };
      });

      document.getElementById('toggleCloudCfgBtn').onclick = () => {
        showCloudCfg = !showCloudCfg;
        draw();
      };

      const saveCfgBtn = document.getElementById('saveCloudCfgBtn');
      if (saveCfgBtn) {
        saveCfgBtn.onclick = async () => {
          const url = document.getElementById('cfgUrlInput').value.trim();
          const syncToken = (document.getElementById('cfgTokenInput').value || '').trim();
          S.setCloudOverrideConfig({ url, syncToken, anonKey: '', tableName: 'kaixin_families' });
          showToast('正在测试云端连接...');
          const res = await Sync.testConnection();
          showToast(res.message);
          if (res.ok) {
            showCloudCfg = false;
            if (S.getFamilyCode()) Sync.startRealtime(S.getFamilyCode());
            draw();
            updateSyncBarDom();
          }
        };
      }

      const createBtn = document.getElementById('createFamilyBtn');
      if (createBtn) {
        createBtn.onclick = async () => {
          if (!Sync.isConfigured()) {
            showCloudCfg = true;
            draw();
            return showToast('请先填写并保存下方云端配置');
          }
          showToast('正在创建家庭...');
          const res = await Sync.createFamily();
          showToast(res.message);
          if (res.ok) {
            draw();
            updateSyncBarDom();
          }
        };
      }

      const joinBtn = document.getElementById('joinFamilyBtn');
      if (joinBtn) {
        joinBtn.onclick = async () => {
          const jCode = (document.getElementById('joinCodeInput').value || '').trim().toUpperCase();
          if (!jCode || jCode.length < 4) return showToast('请输入有效的家庭共享码');
          if (!Sync.isConfigured()) {
            showCloudCfg = true;
            draw();
            return showToast('请先填写并保存下方云端配置');
          }
          showToast('正在加入家庭并同步...');
          const res = await Sync.joinFamily(jCode);
          showToast(res.message);
          if (res.ok) {
            draw();
            render();
          }
        };
      }

      const copyCodeBtn = document.getElementById('copyCodeBtn');
      if (copyCodeBtn) copyCodeBtn.onclick = () => copyText(code, `家庭码 ${code} 已复制`);

      const syncNowBtn = document.getElementById('syncNowBtn');
      if (syncNowBtn) {
        syncNowBtn.onclick = async () => {
          showToast('正在同步...');
          const res = await Sync.syncWithCloud(code, { isJoining: false });
          showToast(res.message);
          draw();
          if (res.changedCount > 0) render();
        };
      }

      const leaveBtn = document.getElementById('leaveFamilyBtn');
      if (leaveBtn) {
        leaveBtn.onclick = () => {
          if (!confirm('退出后不会删除手机本地已保存的记录，确定退出家庭实时同步吗？')) return;
          Sync.leaveFamily();
          draw();
          updateSyncBarDom();
          showToast('已退出家庭同步');
        };
      }
    }

    draw();
  }

  /* ==================== 弹窗：导入合并家人数据 ==================== */
  function openMergeModal() {
    openSheet(`
      <div class="modal-header"><span class="modal-title">导入并合并家人数据</span><button class="icon-close-btn" id="closeSheetBtn">×</button></div>
      <div class="form-group">
        <label class="form-label">粘贴家人复制的 JSON 数据</label>
        <textarea id="mergeInput" class="form-textarea" placeholder="粘贴完整 JSON 后点击合并，不会覆盖你原有的记录"></textarea>
      </div>
      <button class="btn-primary" id="doMergeBtn">智能合并</button>
    `);
    document.getElementById('closeSheetBtn').onclick = closeSheet;
    document.getElementById('doMergeBtn').onclick = () => {
      try {
        const parsed = JSON.parse(document.getElementById('mergeInput').value.trim());
        const res = S.mergeBundle(parsed);
        Sync.pushLocalChanges();
        closeSheet();
        render();
        showToast(`合并成功，更新 ${res.changedCount} 条记录`);
      } catch (e) {
        showToast('数据格式不正确，请粘贴完整 JSON');
      }
    };
  }

  /* ==================== 0点自动翻页 & 自动天气更新 & 实时睡眠计时刷新 ==================== */
  async function autoUpdateTodayWeather(force, notifyUser) {
    if (!W) return;
    const today = D.getTodayStr();
    const rec = S.getDailyRecord(today);
    // 如果用户今天已经手动改过天气，且不是手动点「更新天气」，则不覆盖
    if (!force && rec.statusUpdatedAt > 0 && rec.weatherAuto === false) return;
    try {
      if (notifyUser) showToast('正在获取实时天气...');
      const res = await W.fetchCurrentWeather(!!force);
      if (res && res.ok && res.weather) {
        const latestRec = S.getDailyRecord(today);
        if (!force && latestRec.statusUpdatedAt > 0 && latestRec.weatherAuto === false) return;
        const nextTemp = res.temp != null ? String(res.temp) : (latestRec.weatherTemp || '');
        const changed = latestRec.weather !== res.weather || latestRec.weatherTemp !== nextTemp;
        latestRec.weather = res.weather;
        latestRec.weatherTemp = nextTemp;
        latestRec.weatherAuto = true;
        if (!latestRec.statusUpdatedAt) {
          latestRec.statusUpdatedAt = Date.now();
          latestRec.statusUpdatedBy = '自动天气';
        }
        S.saveDailyRecord(today, latestRec);
        if (changed) Sync.pushLocalChanges();
        if (state.tab === 'daily' && state.currentDate === today && modalOverlay.classList.contains('hidden')) {
          renderDaily();
        }
        if (notifyUser) {
          showToast(`已更新今日天气：${res.weather}${res.temp != null ? ' ' + res.temp + '°C' : ''}`);
        }
      }
    } catch (e) {
      if (notifyUser) showToast('获取天气失败，请稍后重试或手动选择');
    }
  }

  function checkMidnightRollover() {
    const nowToday = D.getTodayStr();
    if (nowToday !== state.lastKnownToday) {
      const prevToday = state.lastKnownToday;
      state.lastKnownToday = nowToday;
      let shouldRerender = false;

      // 如果用户停留在“昨天（原今天）”，过了0点自动翻页到新的一天
      if (state.currentDate === prevToday) {
        state.currentDate = nowToday;
        shouldRerender = true;
      }
      if (state.weekAnchor === prevToday) {
        state.weekAnchor = nowToday;
        shouldRerender = true;
      }
      if (state.monthAnchor === D.getYearMonthStr(prevToday)) {
        state.monthAnchor = D.getYearMonthStr(nowToday);
        shouldRerender = true;
      }

      if (shouldRerender && modalOverlay.classList.contains('hidden')) {
        render();
        showToast(`已自动切换至新的一天（${nowToday}）`);
      }
      autoUpdateTodayWeather(true, false);
    }

    // 如果正在睡眠计时中，实时刷新已睡分钟数
    const activeSleep = S.getActiveSleep();
    const elapsedEl = document.getElementById('sleepElapsedText');
    if (activeSleep && elapsedEl) {
      const mins = Math.max(1, Math.round((Date.now() - activeSleep.startTs) / 60000));
      const prefix = activeSleep.startDate && activeSleep.startDate !== D.getTodayStr() ? '昨 ' : '';
      elapsedEl.textContent = `${prefix}入睡 ${activeSleep.startTime} · 已睡 ${D.formatMinutes(mins)}`;
    }

    // 实时刷新距上次喝奶/换尿裤间隔
    const sfEl = document.getElementById('sinceFeedPill');
    if (sfEl) {
      const sf = getElapsedSinceLatest('feedings');
      sfEl.innerHTML = `🍼 距上次喝奶 <b>${sf || '暂无'}</b>`;
    }
    const sdEl = document.getElementById('sinceDiaperPill');
    if (sdEl) {
      const sd = getElapsedSinceLatest('diapers');
      sdEl.innerHTML = `🧷 距上次尿裤 <b>${sd || '暂无'}</b>`;
    }
  }

  setInterval(checkMidnightRollover, 30000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      checkMidnightRollover();
      autoUpdateTodayWeather(false, false);
    }
  });
  window.addEventListener('focus', () => {
    checkMidnightRollover();
  });

  render();
  Sync.init();
  autoUpdateTodayWeather(false, false);
})();
