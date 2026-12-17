(function (global) {
  function padZero(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function formatDate(date) {
    const d = date instanceof Date ? date : new Date(date);
    return `${d.getFullYear()}-${padZero(d.getMonth() + 1)}-${padZero(d.getDate())}`;
  }

  function getTodayStr() {
    return formatDate(new Date());
  }

  function getNowTimeStr() {
    const now = new Date();
    return `${padZero(now.getHours())}:${padZero(now.getMinutes())}`;
  }

  function parseDateStr(dateStr) {
    if (!dateStr) return new Date();
    const parts = dateStr.split('-').map(Number);
    return new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
  }

  function shiftDate(dateStr, deltaDays) {
    const d = parseDateStr(dateStr);
    d.setDate(d.getDate() + deltaDays);
    return formatDate(d);
  }

  function getShortWeekday(dateStr) {
    const days = ['日', '一', '二', '三', '四', '五', '六'];
    return days[parseDateStr(dateStr).getDay()];
  }

  function getWeekdayLabel(dateStr) {
    const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const d = parseDateStr(dateStr);
    const today = getTodayStr();
    if (dateStr === today) return `今天 · ${days[d.getDay()]}`;
    if (dateStr === shiftDate(today, -1)) return `昨天 · ${days[d.getDay()]}`;
    if (dateStr === shiftDate(today, 1)) return `明天 · ${days[d.getDay()]}`;
    return days[d.getDay()];
  }

  function calcDaysSinceBirth(birthDateStr, targetDateStr) {
    if (!birthDateStr) return 0;
    const birth = parseDateStr(birthDateStr);
    const target = parseDateStr(targetDateStr || getTodayStr());
    const diffMs = target.getTime() - birth.getTime();
    const days = Math.floor(diffMs / (24 * 60 * 60 * 1000)) + 1;
    return days > 0 ? days : 0;
  }

  function formatAgeDetail(birthDateStr, targetDateStr) {
    if (!birthDateStr) return '未设置出生日';
    const birth = parseDateStr(birthDateStr);
    const target = parseDateStr(targetDateStr || getTodayStr());
    if (target < birth) return '即将到来';

    let years = target.getFullYear() - birth.getFullYear();
    let months = target.getMonth() - birth.getMonth();
    let days = target.getDate() - birth.getDate();

    if (days < 0) {
      months -= 1;
      const prevMonthLastDay = new Date(target.getFullYear(), target.getMonth(), 0).getDate();
      days += prevMonthLastDay;
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }

    const parts = [];
    if (years > 0) parts.push(`${years}岁`);
    if (months > 0) parts.push(`${months}个月`);
    if (days > 0 || parts.length === 0) parts.push(`${days}天`);
    return parts.join('');
  }

  function toMinutes(timeStr) {
    if (!timeStr) return 0;
    const [h, m] = String(timeStr).split(':').map(Number);
    return (Number(h) || 0) * 60 + (Number(m) || 0);
  }

  function calcSleepMinutes(startTime, endTime) {
    if (!startTime || !endTime) return 0;
    let startTotal = toMinutes(startTime);
    let endTotal = toMinutes(endTime);
    if (endTotal < startTotal) {
      endTotal += 24 * 60;
    }
    return Math.max(0, endTotal - startTotal);
  }

  /**
   * 将跨日睡眠按自然日（00:00 ~ 24:00）自动拆分为对应日期的多段记录
   * @returns {Array<{date: string, startTime: string, endTime: string, duration: number, isSplit: boolean}>}
   */
  function splitOvernightSleep(startDate, startTime, endDate, endTime) {
    const sDate = startDate || getTodayStr();
    let eDate = endDate || sDate;
    const sMin = toMinutes(startTime);
    const eMin = toMinutes(endTime);

    if (eDate < sDate) {
      eDate = sDate;
    }
    if (eDate === sDate && eMin < sMin) {
      eDate = shiftDate(sDate, 1);
    }

    if (eDate === sDate) {
      const dur = Math.max(0, eMin - sMin);
      return dur > 0
        ? [{ date: sDate, startTime, endTime, duration: dur, isSplit: false }]
        : [];
    }

    const segments = [];
    const firstDur = Math.max(0, 1440 - sMin);
    if (firstDur > 0) {
      segments.push({
        date: sDate,
        startTime,
        endTime: '24:00',
        duration: firstDur,
        isSplit: true
      });
    }

    let cursor = shiftDate(sDate, 1);
    let guard = 0;
    while (cursor < eDate && guard < 3) {
      segments.push({
        date: cursor,
        startTime: '00:00',
        endTime: '24:00',
        duration: 1440,
        isSplit: true
      });
      cursor = shiftDate(cursor, 1);
      guard += 1;
    }

    if (eMin > 0) {
      segments.push({
        date: eDate,
        startTime: '00:00',
        endTime,
        duration: eMin,
        isSplit: true
      });
    }
    return segments;
  }

  function formatMinutes(totalMinutes) {
    const mins = Math.max(0, Math.round(totalMinutes || 0));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 0 && m > 0) return `${h}小时${m}分`;
    if (h > 0) return `${h}小时`;
    return `${m}分钟`;
  }

  function getWeekDates(anchorDateStr) {
    const anchor = parseDateStr(anchorDateStr || getTodayStr());
    const dow = anchor.getDay();
    const diffToMon = dow === 0 ? -6 : 1 - dow;
    const monday = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + diffToMon);
    const dates = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      const dStr = formatDate(d);
      dates.push({
        date: dStr,
        shortLabel: '周' + getShortWeekday(dStr),
        dayNum: padZero(d.getDate()),
        mmdd: dStr.slice(5).replace('-', '/')
      });
    }
    const startDate = dates[0].date;
    const endDate = dates[6].date;
    const today = getTodayStr();
    return {
      startDate,
      endDate,
      isCurrentWeek: today >= startDate && today <= endDate,
      label: `${startDate.slice(5).replace('-', '/')} - ${endDate.slice(5).replace('-', '/')}`,
      dates
    };
  }

  function getYearMonthStr(dateStr) {
    return (dateStr || getTodayStr()).slice(0, 7);
  }

  function shiftMonth(yearMonthStr, deltaMonths) {
    const parts = (yearMonthStr || getYearMonthStr()).split('-').map(Number);
    const d = new Date(parts[0], (parts[1] || 1) - 1 + deltaMonths, 1);
    return `${d.getFullYear()}-${padZero(d.getMonth() + 1)}`;
  }

  function getMonthDates(yearMonthStr) {
    const ym = yearMonthStr || getYearMonthStr();
    const [year, month] = ym.split('-').map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();
    const dates = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const dStr = `${year}-${padZero(month)}-${padZero(day)}`;
      dates.push({
        date: dStr,
        shortLabel: `${day}日`,
        dayNum: String(day),
        mmdd: `${padZero(month)}/${padZero(day)}`
      });
    }
    return {
      year,
      month,
      yearMonth: ym,
      daysInMonth,
      isCurrentMonth: ym === getYearMonthStr(),
      startDate: dates[0].date,
      endDate: dates[dates.length - 1].date,
      label: `${year}年${month}月`,
      dates
    };
  }

  global.KaixinDate = {
    formatDate,
    getTodayStr,
    getNowTimeStr,
    parseDateStr,
    shiftDate,
    getShortWeekday,
    getWeekdayLabel,
    calcDaysSinceBirth,
    formatAgeDetail,
    toMinutes,
    calcSleepMinutes,
    splitOvernightSleep,
    formatMinutes,
    getWeekDates,
    getYearMonthStr,
    shiftMonth,
    getMonthDates
  };
})(window);
