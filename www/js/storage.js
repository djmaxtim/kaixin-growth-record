(function (global) {
  const dateUtil = global.KaixinDate;

  const KEYS = {
    PROFILE: 'kaixin_app_profile_v1',
    DAILY_MAP: 'kaixin_app_daily_v1',
    VACCINES: 'kaixin_app_vaccines_v1',
    WEIGHTS: 'kaixin_app_weights_v1',
    CUSTOM_SUPPLEMENTS: 'kaixin_app_custom_supp_v1',
    MEMBER_ROLE: 'kaixin_app_member_role_v1'
  };

  const WEATHER_OPTIONS = [
    { label: '晴', icon: '☀️' },
    { label: '多云', icon: '⛅' },
    { label: '阴', icon: '☁️' },
    { label: '小雨', icon: '🌧️' },
    { label: '微风', icon: '🍃' },
    { label: '下雪', icon: '❄️' }
  ];

  const MOOD_OPTIONS = [
    { label: '开心活跃', icon: '😄' },
    { label: '平静乖巧', icon: '😊' },
    { label: '爱笑互动', icon: '🥰' },
    { label: '困倦嗜睡', icon: '😴' },
    { label: '哭闹粘人', icon: '😢' },
    { label: '略显烦躁', icon: '😣' }
  ];

  const FEEDING_TYPES = ['配方奶', '瓶喂母乳', '亲喂母乳', '混合喂养'];

  const DIAPER_TYPES = [
    { value: 'pee', label: '小便', icon: '💧' },
    { value: 'poop', label: '大便', icon: '💩' },
    { value: 'both', label: '大小便', icon: '🧷' }
  ];

  const DEFAULT_SUPPLEMENTS = ['维生素D3', '维生素AD', 'DHA', '益生菌', '钙剂', '铁剂', '锌剂'];

  const EXERCISE_PRESETS = [
    '抬头练习', '俯趴训练', '翻身练习', '黑白卡追视', '听觉追踪',
    '抚触操', '被动操', '户外晒太阳', '绘本亲子阅读', '听儿歌互动'
  ];

  const CARE_PRESETS = [
    '温水洗澡', '抚触按摩', '涂抹润肤露', '修剪指甲', '口腔清洁',
    '眼耳鼻清理', '护臀霜护理', '脐部护理', '测量身高体重'
  ];

  const AVATAR_EMOJIS = ['👶', '👧', '🧒', '🍼', '🐻', '🐰', '🦁', '🐥', '🌟'];
  const ROLE_PRESETS = ['妈妈', '爸爸', '奶奶', '爷爷', '外婆', '外公', '阿姨', '家人'];

  const VACCINE_SCHEDULE_PRESETS = [
    { name: '乙肝疫苗', dose: '第1剂', ageTip: '出生24小时内' },
    { name: '卡介苗', dose: '第1剂', ageTip: '出生时' },
    { name: '乙肝疫苗', dose: '第2剂', ageTip: '1月龄' },
    { name: '脊灰灭活疫苗(IPV)', dose: '第1剂', ageTip: '2月龄' },
    { name: '脊灰灭活疫苗(IPV)', dose: '第2剂', ageTip: '3月龄' },
    { name: '百白破疫苗', dose: '第1剂', ageTip: '3月龄' },
    { name: '脊灰减毒活疫苗(bOPV)', dose: '第3剂', ageTip: '4月龄' },
    { name: '百白破疫苗', dose: '第2剂', ageTip: '4月龄' },
    { name: '百白破疫苗', dose: '第3剂', ageTip: '5月龄' },
    { name: '乙肝疫苗', dose: '第3剂', ageTip: '6月龄' },
    { name: 'A群流脑多糖疫苗', dose: '第1剂', ageTip: '6月龄' },
    { name: '麻腮风疫苗', dose: '第1剂', ageTip: '8月龄' },
    { name: '乙脑减毒活疫苗', dose: '第1剂', ageTip: '8月龄' },
    { name: '13价肺炎疫苗(自费)', dose: '第1剂', ageTip: '2月龄起' },
    { name: '五联疫苗(自费)', dose: '第1剂', ageTip: '2月龄起' },
    { name: '轮状病毒疫苗(自费)', dose: '第1剂', ageTip: '6周龄起' }
  ];

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeJSON(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  }

  function genId(prefix) {
    return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  }

  function createEmptyDailyRecord(dateStr) {
    return {
      date: dateStr,
      weather: '晴',
      mood: '开心活跃',
      temperature: '36.6',
      feedings: [],
      diapers: [],
      supplements: [],
      sleeps: [],
      exercises: [],
      cares: []
    };
  }

  function initStorageIfNeeded() {
    if (!localStorage.getItem(KEYS.PROFILE)) {
      const defaultBirth = dateUtil.shiftDate(dateUtil.getTodayStr(), -99);
      writeJSON(KEYS.PROFILE, {
        name: '开心',
        gender: '男宝宝',
        birthDate: defaultBirth,
        birthWeight: '3.4',
        birthHeight: '50',
        bloodType: '未填写',
        avatarUrl: '',
        avatarEmoji: ''
      });
    }

    if (!localStorage.getItem(KEYS.DAILY_MAP)) {
      const today = dateUtil.getTodayStr();
      const sample = createEmptyDailyRecord(today);
      sample.feedings = [
        { id: genId('feed'), time: '07:30', amount: 120, type: '配方奶', note: '喝得很香', recordedBy: '妈妈' },
        { id: genId('feed'), time: '11:00', amount: 130, type: '瓶喂母乳', note: '拍嗝顺利', recordedBy: '爸爸' }
      ];
      sample.diapers = [
        { id: genId('diaper'), time: '07:15', type: 'pee', note: '尿量正常', recordedBy: '妈妈' },
        { id: genId('diaper'), time: '10:20', type: 'poop', note: '金黄色软便', recordedBy: '爸爸' }
      ];
      sample.supplements = [
        { id: genId('supp'), category: '维生素D3', time: '08:30', dose: '1粒 (400IU)', note: '餐后滴服', recordedBy: '妈妈' }
      ];
      sample.sleeps = [
        { id: genId('sleep'), startTime: '09:00', endTime: '10:15', duration: 75, type: '小睡', note: '自主入睡', recordedBy: '妈妈' }
      ];
      sample.exercises = [
        { id: genId('ex'), category: '抬头练习', time: '10:35', duration: 10, note: '抬头很稳，精神好', recordedBy: '爸爸' }
      ];
      sample.cares = [
        { id: genId('care'), category: '口腔清洁', time: '08:00', note: '温开水纱布擦拭', recordedBy: '妈妈' }
      ];
      writeJSON(KEYS.DAILY_MAP, { [today]: sample });
    }

    if (!localStorage.getItem(KEYS.VACCINES)) {
      const profile = readJSON(KEYS.PROFILE, {});
      const bd = profile.birthDate || dateUtil.getTodayStr();
      writeJSON(KEYS.VACCINES, [
        { id: genId('vac'), name: '乙肝疫苗', dose: '第1剂', date: bd, nextDate: dateUtil.shiftDate(bd, 30), location: '出生医院产科', reaction: '无异常' },
        { id: genId('vac'), name: '卡介苗', dose: '第1剂', date: bd, nextDate: '', location: '出生医院产科', reaction: '左上臂接种，状态良好' }
      ]);
    }

    if (!localStorage.getItem(KEYS.WEIGHTS)) {
      const profile = readJSON(KEYS.PROFILE, {});
      const bd = profile.birthDate || dateUtil.getTodayStr();
      const bw = parseFloat(profile.birthWeight);
      writeJSON(
        KEYS.WEIGHTS,
        !isNaN(bw) && bw > 0
          ? [{ id: genId('weight'), date: bd, weight: +bw.toFixed(2), note: '出生体重', recordedBy: '妈妈' }]
          : []
      );
    }
  }

  function getProfile() {
    initStorageIfNeeded();
    return readJSON(KEYS.PROFILE, {});
  }

  function saveProfile(profile) {
    writeJSON(KEYS.PROFILE, profile);
  }

  function getMemberRole() {
    return localStorage.getItem(KEYS.MEMBER_ROLE) || '妈妈';
  }

  function setMemberRole(role) {
    const clean = (role || '').trim() || '家人';
    localStorage.setItem(KEYS.MEMBER_ROLE, clean);
    return clean;
  }

  function getDailyMap() {
    initStorageIfNeeded();
    return readJSON(KEYS.DAILY_MAP, {});
  }

  function getDailyRecord(dateStr) {
    const map = getDailyMap();
    return map[dateStr]
      ? Object.assign(createEmptyDailyRecord(dateStr), map[dateStr])
      : createEmptyDailyRecord(dateStr);
  }

  function saveDailyRecord(dateStr, record) {
    const map = getDailyMap();
    map[dateStr] = Object.assign({}, record, { date: dateStr });
    writeJSON(KEYS.DAILY_MAP, map);
  }

  function getVaccines() {
    initStorageIfNeeded();
    return readJSON(KEYS.VACCINES, []).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }

  function saveVaccines(list) {
    writeJSON(KEYS.VACCINES, list);
  }

  function getWeights() {
    initStorageIfNeeded();
    return readJSON(KEYS.WEIGHTS, []).sort((a, b) => {
      const cmp = (b.date || '').localeCompare(a.date || '');
      return cmp !== 0 ? cmp : (b.id || '').localeCompare(a.id || '');
    });
  }

  function saveWeights(list) {
    writeJSON(KEYS.WEIGHTS, list);
  }

  function getLatestWeight(upToDateStr) {
    const list = getWeights();
    if (!list.length) return null;
    if (!upToDateStr) return list[0];
    return list.find((w) => w.date <= upToDateStr) || list[0];
  }

  function getSupplementOptions() {
    const custom = readJSON(KEYS.CUSTOM_SUPPLEMENTS, []);
    const merged = [...DEFAULT_SUPPLEMENTS];
    custom.forEach((c) => {
      if (c && merged.indexOf(c) === -1) merged.push(c);
    });
    return merged;
  }

  function addCustomSupplement(name) {
    const trimmed = (name || '').trim();
    if (!trimmed) return;
    const custom = readJSON(KEYS.CUSTOM_SUPPLEMENTS, []);
    if (DEFAULT_SUPPLEMENTS.indexOf(trimmed) === -1 && custom.indexOf(trimmed) === -1) {
      custom.push(trimmed);
      writeJSON(KEYS.CUSTOM_SUPPLEMENTS, custom);
    }
  }

  function summarizeDay(record) {
    const feedings = record.feedings || [];
    const diapers = record.diapers || [];
    const sleeps = record.sleeps || [];
    const supplements = record.supplements || [];
    const exercises = record.exercises || [];
    const cares = record.cares || [];

    const totalMilk = feedings.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    let peeCount = 0;
    let poopCount = 0;
    diapers.forEach((d) => {
      if (d.type === 'pee') peeCount += 1;
      else if (d.type === 'poop') poopCount += 1;
      else if (d.type === 'both') {
        peeCount += 1;
        poopCount += 1;
      }
    });
    const totalSleepMin = sleeps.reduce((sum, s) => sum + (Number(s.duration) || 0), 0);
    const totalExerciseMin = exercises.reduce((sum, e) => sum + (Number(e.duration) || 0), 0);
    const suppNames = [];
    supplements.forEach((s) => {
      if (s.category && suppNames.indexOf(s.category) === -1) suppNames.push(s.category);
    });

    return {
      totalMilk,
      feedingCount: feedings.length,
      peeCount,
      poopCount,
      diaperCount: diapers.length,
      totalSleepMin,
      totalSleepText: dateUtil.formatMinutes(totalSleepMin),
      supplementCount: supplements.length,
      supplementText: suppNames.join('、'),
      exerciseCount: exercises.length,
      totalExerciseMin,
      careCount: cares.length,
      hasActivity:
        feedings.length > 0 ||
        diapers.length > 0 ||
        sleeps.length > 0 ||
        supplements.length > 0 ||
        exercises.length > 0 ||
        cares.length > 0
    };
  }

  function summarizePeriod(dateItems, dailyMap, vaccines) {
    let maxMilk = 100;
    let maxSleepMin = 60;
    let totalMilk = 0;
    let totalFeedingCount = 0;
    let totalPee = 0;
    let totalPoop = 0;
    let totalSleepMin = 0;
    let totalSupplements = 0;
    let totalExercises = 0;
    let totalExerciseMin = 0;
    let totalCares = 0;
    let recordedDays = 0;
    let milkDays = 0;
    let sleepDays = 0;

    const startDate = dateItems.length ? dateItems[0].date : '';
    const endDate = dateItems.length ? dateItems[dateItems.length - 1].date : '';
    const periodVaccines = (vaccines || []).filter(
      (v) => v.date && v.date >= startDate && v.date <= endDate
    );

    const rawDays = dateItems.map((d) => {
      const exists = !!dailyMap[d.date];
      const rec = exists
        ? Object.assign(createEmptyDailyRecord(d.date), dailyMap[d.date])
        : createEmptyDailyRecord(d.date);
      const summary = summarizeDay(rec);
      const hasRecord = exists || summary.hasActivity;

      if (hasRecord) recordedDays += 1;
      if (summary.totalMilk > maxMilk) maxMilk = summary.totalMilk;
      if (summary.totalSleepMin > maxSleepMin) maxSleepMin = summary.totalSleepMin;
      if (summary.totalMilk > 0) milkDays += 1;
      if (summary.totalSleepMin > 0) sleepDays += 1;

      totalMilk += summary.totalMilk;
      totalFeedingCount += summary.feedingCount;
      totalPee += summary.peeCount;
      totalPoop += summary.poopCount;
      totalSleepMin += summary.totalSleepMin;
      totalSupplements += summary.supplementCount;
      totalExercises += summary.exerciseCount;
      totalExerciseMin += summary.totalExerciseMin;
      totalCares += summary.careCount;

      return {
        date: d.date,
        shortLabel: d.shortLabel,
        dayNum: d.dayNum,
        mmdd: d.mmdd,
        weekday: dateUtil.getWeekdayLabel(d.date),
        hasRecord,
        weather: rec.weather || '晴',
        mood: rec.mood || '开心活跃',
        temperature: rec.temperature || '36.6',
        summary,
        sleepHours: summary.totalSleepMin > 0 ? +(summary.totalSleepMin / 60).toFixed(1) : 0
      };
    });

    const days = rawDays.map((item) =>
      Object.assign({}, item, {
        milkPct:
          item.summary.totalMilk > 0
            ? Math.max(10, Math.round((item.summary.totalMilk / maxMilk) * 100))
            : 0,
        sleepPct:
          item.summary.totalSleepMin > 0
            ? Math.max(10, Math.round((item.summary.totalSleepMin / maxSleepMin) * 100))
            : 0
      })
    );

    return {
      totalDays: dateItems.length,
      recordedDays,
      totalMilk,
      avgMilk: milkDays > 0 ? Math.round(totalMilk / milkDays) : 0,
      totalFeedingCount,
      totalPee,
      totalPoop,
      totalSleepMin,
      totalSleepText: dateUtil.formatMinutes(totalSleepMin),
      avgSleepHours: sleepDays > 0 ? (totalSleepMin / 60 / sleepDays).toFixed(1) : '0.0',
      totalSupplements,
      totalExercises,
      totalExerciseMin,
      totalCares,
      vaccineCount: periodVaccines.length,
      days
    };
  }

  function mergeArrayById(localArr, remoteArr, sortFn) {
    const map = {};
    (localArr || []).forEach((item) => {
      if (item && item.id) map[item.id] = item;
    });
    (remoteArr || []).forEach((item) => {
      if (item && item.id) map[item.id] = Object.assign({}, map[item.id] || {}, item);
    });
    const res = Object.keys(map).map((k) => map[k]);
    if (sortFn) res.sort(sortFn);
    return res;
  }

  function mergeBundle(remoteData) {
    if (!remoteData || typeof remoteData !== 'object') return { addedCount: 0 };
    let addedCount = 0;

    const localMap = getDailyMap();
    const remoteMap = remoteData.dailyRecords || {};
    const allDates = new Set([...Object.keys(localMap), ...Object.keys(remoteMap)]);
    const timeSort = (a, b) => (a.time || a.startTime || '').localeCompare(b.time || b.startTime || '');

    allDates.forEach((dateStr) => {
      const lRec = localMap[dateStr] || createEmptyDailyRecord(dateStr);
      const rRec = remoteMap[dateStr];
      if (!rRec) return;
      const merged = Object.assign({}, createEmptyDailyRecord(dateStr), lRec);
      if (!localMap[dateStr]) {
        merged.weather = rRec.weather || merged.weather;
        merged.mood = rRec.mood || merged.mood;
        merged.temperature = rRec.temperature || merged.temperature;
      }
      ['feedings', 'diapers', 'supplements', 'sleeps', 'exercises', 'cares'].forEach((field) => {
        const before = (lRec[field] || []).length;
        merged[field] = mergeArrayById(lRec[field], rRec[field], timeSort);
        if (merged[field].length > before) addedCount += merged[field].length - before;
      });
      saveDailyRecord(dateStr, merged);
    });

    if (Array.isArray(remoteData.vaccines)) {
      const lv = getVaccines();
      const mv = mergeArrayById(lv, remoteData.vaccines, (a, b) => (b.date || '').localeCompare(a.date || ''));
      if (mv.length > lv.length) addedCount += mv.length - lv.length;
      saveVaccines(mv);
    }

    if (Array.isArray(remoteData.weights)) {
      const lw = getWeights();
      const mw = mergeArrayById(lw, remoteData.weights, (a, b) => (b.date || '').localeCompare(a.date || ''));
      if (mw.length > lw.length) addedCount += mw.length - lw.length;
      saveWeights(mw);
    }

    return { addedCount };
  }

  function exportAllData() {
    return {
      app: '开心成长记录',
      exportedAt: new Date().toISOString(),
      profile: getProfile(),
      dailyRecords: getDailyMap(),
      vaccines: getVaccines(),
      weights: getWeights()
    };
  }

  function resetToFreshBaby() {
    writeJSON(KEYS.PROFILE, {
      name: '开心',
      gender: '男宝宝',
      birthDate: dateUtil.getTodayStr(),
      birthWeight: '',
      birthHeight: '',
      bloodType: '未填写',
      avatarUrl: '',
      avatarEmoji: ''
    });
    writeJSON(KEYS.DAILY_MAP, {});
    writeJSON(KEYS.VACCINES, []);
    writeJSON(KEYS.WEIGHTS, []);
  }

  global.KaixinStorage = {
    WEATHER_OPTIONS,
    MOOD_OPTIONS,
    FEEDING_TYPES,
    DIAPER_TYPES,
    DEFAULT_SUPPLEMENTS,
    EXERCISE_PRESETS,
    CARE_PRESETS,
    AVATAR_EMOJIS,
    ROLE_PRESETS,
    VACCINE_SCHEDULE_PRESETS,
    genId,
    initStorageIfNeeded,
    createEmptyDailyRecord,
    getProfile,
    saveProfile,
    getMemberRole,
    setMemberRole,
    getDailyMap,
    getDailyRecord,
    saveDailyRecord,
    getVaccines,
    saveVaccines,
    getWeights,
    saveWeights,
    getLatestWeight,
    getSupplementOptions,
    addCustomSupplement,
    summarizeDay,
    summarizePeriod,
    mergeBundle,
    exportAllData,
    resetToFreshBaby
  };
})(window);
