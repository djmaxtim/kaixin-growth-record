/**
 * 24小时制滑动滚轮时间选择器（00:00 ~ 23:59，精确到分钟，替代安卓原生表盘）
 */
(function (global) {
  const ITEM_HEIGHT = 42;
  let overlayEl = null;
  let hourCol = null;
  let minCol = null;
  let currentHour = 0;
  let currentMin = 0;
  let onConfirmCb = null;
  let scrollTimers = { h: null, m: null };

  function pad(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function ensureDom() {
    if (overlayEl) return;
    overlayEl = document.createElement('div');
    overlayEl.id = 'timeWheelOverlay';
    overlayEl.className = 'wheel-mask hidden';
    overlayEl.innerHTML = `
      <div class="wheel-sheet">
        <div class="wheel-header">
          <button type="button" class="wheel-btn wheel-cancel" id="twCancelBtn">取消</button>
          <span class="wheel-title">选择时间 (24小时制)</span>
          <div class="wheel-right-btns">
            <button type="button" class="wheel-btn wheel-now" id="twNowBtn">现在</button>
            <button type="button" class="wheel-btn wheel-ok" id="twOkBtn">确定</button>
          </div>
        </div>
        <div class="wheel-sub-labels">
          <span>时 (00-23)</span>
          <span>分 (00-59)</span>
        </div>
        <div class="wheel-body">
          <div class="wheel-highlight-band"></div>
          <div class="wheel-col" id="twHourCol"></div>
          <div class="wheel-colon">:</div>
          <div class="wheel-col" id="twMinCol"></div>
        </div>
      </div>
    `;
    document.body.appendChild(overlayEl);

    hourCol = document.getElementById('twHourCol');
    minCol = document.getElementById('twMinCol');

    const buildItems = (count, unit) => {
      let html = '<div class="wheel-spacer"></div>';
      for (let i = 0; i < count; i++) {
        html += `<div class="wheel-item" data-val="${i}">${pad(i)}<span class="wheel-unit">${unit}</span></div>`;
      }
      html += '<div class="wheel-spacer"></div>';
      return html;
    };

    hourCol.innerHTML = buildItems(24, '时');
    minCol.innerHTML = buildItems(60, '分');

    const syncHighlight = (col, val) => {
      col.querySelectorAll('.wheel-item').forEach((el) => {
        el.classList.toggle('selected', Number(el.dataset.val) === val);
      });
    };

    const bindCol = (col, maxVal, key, setter) => {
      col.addEventListener('scroll', () => {
        const idx = Math.max(0, Math.min(maxVal, Math.round(col.scrollTop / ITEM_HEIGHT)));
        setter(idx);
        syncHighlight(col, idx);
        clearTimeout(scrollTimers[key]);
        scrollTimers[key] = setTimeout(() => {
          const snapped = Math.max(0, Math.min(maxVal, Math.round(col.scrollTop / ITEM_HEIGHT)));
          setter(snapped);
          syncHighlight(col, snapped);
          col.scrollTo({ top: snapped * ITEM_HEIGHT, behavior: 'smooth' });
        }, 90);
      });

      col.addEventListener('click', (e) => {
        const item = e.target.closest('.wheel-item');
        if (!item) return;
        const val = Number(item.dataset.val);
        setter(val);
        syncHighlight(col, val);
        col.scrollTo({ top: val * ITEM_HEIGHT, behavior: 'smooth' });
      });
    };

    bindCol(hourCol, 23, 'h', (v) => { currentHour = v; });
    bindCol(minCol, 59, 'm', (v) => { currentMin = v; });

    overlayEl.addEventListener('click', (e) => {
      if (e.target === overlayEl) close();
    });
    document.getElementById('twCancelBtn').onclick = close;
    document.getElementById('twNowBtn').onclick = () => {
      const now = new Date();
      scrollToTime(now.getHours(), now.getMinutes(), true);
    };
    document.getElementById('twOkBtn').onclick = () => {
      const val = `${pad(currentHour)}:${pad(currentMin)}`;
      const cb = onConfirmCb;
      close();
      if (cb) cb(val);
    };
  }

  function scrollToTime(h, m, smooth) {
    currentHour = Math.max(0, Math.min(23, Number(h) || 0));
    currentMin = Math.max(0, Math.min(59, Number(m) || 0));
    const behavior = smooth ? 'smooth' : 'auto';
    hourCol.scrollTo({ top: currentHour * ITEM_HEIGHT, behavior });
    minCol.scrollTo({ top: currentMin * ITEM_HEIGHT, behavior });
    hourCol.querySelectorAll('.wheel-item').forEach((el) => {
      el.classList.toggle('selected', Number(el.dataset.val) === currentHour);
    });
    minCol.querySelectorAll('.wheel-item').forEach((el) => {
      el.classList.toggle('selected', Number(el.dataset.val) === currentMin);
    });
  }

  function open(initialTimeStr, onConfirm) {
    ensureDom();
    onConfirmCb = onConfirm;
    let h = new Date().getHours();
    let m = new Date().getMinutes();
    if (initialTimeStr && /^\d{1,2}:\d{1,2}$/.test(initialTimeStr.trim())) {
      const parts = initialTimeStr.trim().split(':').map(Number);
      if (parts[0] >= 24) {
        h = 23;
        m = 59;
      } else {
        h = parts[0];
        m = parts[1];
      }
    }
    overlayEl.classList.remove('hidden');
    requestAnimationFrame(() => {
      scrollToTime(h, m, false);
    });
  }

  function close() {
    if (overlayEl) overlayEl.classList.add('hidden');
    onConfirmCb = null;
  }

  global.KaixinTimeWheel = {
    open,
    close
  };
})(window);
