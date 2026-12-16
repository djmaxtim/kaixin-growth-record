(function (global) {
  const dateUtil = global.KaixinDate;

  const KEYS = {
    PROFILE: 'kaixin_app_profile_v1',
    DAILY_MAP: 'kaixin_app_daily_v1',
    VACCINES: 'kaixin_app_vaccines_v1',
    WEIGHTS: 'kaixin_app_weights_v1',
    CUSTOM_SUPPLEMENTS: 'kaixin_app_custom_supp_v1',
    MEMBER_ROLE: 'kaixin_app_member_role_v1',
    FAMILY_CODE: 'kaixin_app_family_code_v1',
    LAST_SYNC_AT: 'kaixin_app_last_sync_at_v1',
    CLOUD_OVERRIDE: 'kaixin_app_cloud_override_v1',
    MONTHLY_SUMMARIES: 'kaixin_app_monthly_summaries_v1',
    IS_DEMO_STATE: 'kaixin_app_is_demo_v1',
    ACTIVE_SLEEP: 'kaixin_app_active_sleep_v1',
    WEATHER_CACHE: 'kaixin_app_weather_cache_v1',
    TEMP_LOGS: 'kaixin_app_temp_logs_v1',
    MED_LOGS: 'kaixin_app_med_logs_v1',
    SYMPTOM_LOGS: 'kaixin_app_symptom_logs_v1',
    CLINIC_VISITS: 'kaixin_app_clinic_visits_v1',
    ELDER_MODE: 'kaixin_app_elder_mode_v1'
  };

  const WEATHER_OPTIONS = [
    { label: '晴', icon: '☀️' },
    { label: '多云', icon: '⛅' },
    { label: '阴', icon: '☁️' },
    { label: '下雨', icon: '🌧️' },
    { label: '微风', icon: '🍃' },
    { label: '下雪', icon: '❄️' },
    { label: '冰雹', icon: '🧊' },
    { label: '台风', icon: '🌀' }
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
  const ELDER_ROLES = ['奶奶', '爷爷', '外婆', '外公'];
  const VACCINE_DOSES = ['第1剂', '第2剂', '第3剂', '第4剂', '第5剂', '第6剂', '加强针'];
  const VACCINE_TOTAL_OPTIONS = [1, 2, 3, 4, 5, 6];
  const MILESTONE_PRESETS = [
    '会抬头了', '会笑出声', '会追视黑白卡', '会翻身了',
    '会抓握玩具', '开始独坐', '睡整觉啦', '长出小乳牙',
    '添加辅食', '会爬行了', '扶站练习', '会叫爸爸妈妈'
  ];

  const TEMP_SITES = ['耳温', '腋温', '额温', '肛温'];

  const MED_PRESETS = [
    { name: '布洛芬(美林)', interval: 6 },
    { name: '对乙酰氨基酚(泰诺林)', interval: 4 },
    { name: '物理降温/退热贴', interval: 0 },
    { name: '口服补液盐', interval: 0 },
    { name: '海盐水洗鼻', interval: 0 },
    { name: '止咳/雾化药', interval: 8 }
  ];

  const SYMPTOM_PRESETS = [
    '发烧', '流鼻涕', '鼻塞', '咳嗽', '有痰', '呕吐',
    '腹泻', '皮疹/红疹', '精神差/嗜睡', '食欲下降', '哭闹不止', '眼屎多'
  ];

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
    return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
  }

  function getActiveItems(list) {
    return (list || []).filter((item) => item && !item.deleted);
  }

  function markItemUpdated(item, role, customTs) {
    const r = role || getMemberRole();
    const ts = customTs || Date.now();
    return Object.assign({}, item, {
      recordedBy: item.recordedBy || r,
      updatedBy: r,
      updatedAt: ts,
      deleted: false
    });
  }

  function markItemDeleted(list, id, role, customTs) {
    const r = role || getMemberRole();
    const ts = customTs || Date.now();
    return (list || []).map((item) => {
      if (item && item.id === id) {
        return Object.assign({}, item, {
          deleted: true,
          updatedAt: ts,
          updatedBy: r
        });
      }
      return item;
    });
  }

  function createEmptyDailyRecord(dateStr) {
    return {
      date: dateStr,
      weather: '晴',
      weatherTemp: '',
      mood: '开心活跃',
      temperature: '36.6',
      statusUpdatedAt: 0,
      statusUpdatedBy: '',
      feedings: [],
      diapers: [],
      supplements: [],
      sleeps: [],
      exercises: [],
      cares: [],
      photos: []
    };
  }

  function initStorageIfNeeded() {
    const seedTs = 1700000000000;
    const isFreshInstall = !localStorage.getItem(KEYS.PROFILE) && !localStorage.getItem(KEYS.DAILY_MAP);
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
        avatarEmoji: '',
        updatedAt: seedTs,
        updatedBy: '系统演示'
      });
    }

    if (!localStorage.getItem(KEYS.DAILY_MAP)) {
      const today = dateUtil.getTodayStr();
      const sample = createEmptyDailyRecord(today);
      sample.statusUpdatedAt = seedTs;
      sample.feedings = [
        { id: genId('feed'), time: '07:30', amount: 120, type: '配方奶', note: '喝得很香', recordedBy: '妈妈', updatedBy: '妈妈', updatedAt: seedTs, deleted: false },
        { id: genId('feed'), time: '11:00', amount: 130, type: '瓶喂母乳', note: '拍嗝顺利', recordedBy: '爸爸', updatedBy: '爸爸', updatedAt: seedTs, deleted: false }
      ];
      sample.diapers = [
        { id: genId('diaper'), time: '07:15', type: 'pee', note: '尿量正常', recordedBy: '妈妈', updatedBy: '妈妈', updatedAt: seedTs, deleted: false },
        { id: genId('diaper'), time: '10:20', type: 'poop', note: '金黄色软便', recordedBy: '爸爸', updatedBy: '爸爸', updatedAt: seedTs, deleted: false }
      ];
      sample.supplements = [
        { id: genId('supp'), category: '维生素D3', time: '08:30', dose: '1粒 (400IU)', note: '餐后滴服', recordedBy: '妈妈', updatedBy: '妈妈', updatedAt: seedTs, deleted: false }
      ];
      sample.sleeps = [
        { id: genId('sleep'), startTime: '09:00', endTime: '10:15', duration: 75, type: '小睡', note: '自主入睡', recordedBy: '妈妈', updatedBy: '妈妈', updatedAt: seedTs, deleted: false }
      ];
      sample.exercises = [
        { id: genId('ex'), category: '抬头练习', time: '10:35', duration: 10, note: '抬头很稳，精神好', recordedBy: '爸爸', updatedBy: '爸爸', updatedAt: seedTs, deleted: false }
      ];
      sample.cares = [
        { id: genId('care'), category: '口腔清洁', time: '08:00', note: '温开水纱布擦拭', recordedBy: '妈妈', updatedBy: '妈妈', updatedAt: seedTs, deleted: false }
      ];
      writeJSON(KEYS.DAILY_MAP, { [today]: sample });
    }

    if (!localStorage.getItem(KEYS.VACCINES)) {
      const profile = readJSON(KEYS.PROFILE, {});
      const bd = profile.birthDate || dateUtil.getTodayStr();
      writeJSON(KEYS.VACCINES, [
        { id: genId('vac'), name: '乙肝疫苗', dose: '第1剂', date: bd, nextDate: dateUtil.shiftDate(bd, 30), location: '出生医院产科', reaction: '无异常', updatedAt: seedTs, updatedBy: '妈妈', deleted: false },
        { id: genId('vac'), name: '卡介苗', dose: '第1剂', date: bd, nextDate: '', location: '出生医院产科', reaction: '左上臂接种，状态良好', updatedAt: seedTs, updatedBy: '妈妈', deleted: false }
      ]);
    }

    if (!localStorage.getItem(KEYS.WEIGHTS)) {
      const profile = readJSON(KEYS.PROFILE, {});
      const bd = profile.birthDate || dateUtil.getTodayStr();
      const bw = parseFloat(profile.birthWeight);
      writeJSON(
        KEYS.WEIGHTS,
        !isNaN(bw) && bw > 0
          ? [{ id: genId('weight'), date: bd, weight: +bw.toFixed(2), note: '出生体重', recordedBy: '妈妈', updatedBy: '妈妈', updatedAt: seedTs, deleted: false }]
          : []
      );
    }

    if (isFreshInstall) {
      localStorage.setItem(KEYS.IS_DEMO_STATE, '1');
    }
  }

  function isDemoState() {
    return localStorage.getItem(KEYS.IS_DEMO_STATE) === '1';
  }

  function clearDemoState() {
    localStorage.setItem(KEYS.IS_DEMO_STATE, '0');
  }

  function replaceAllWithRemote(remoteData) {
    if (!remoteData || typeof remoteData !== 'object') return;
    clearDemoState();
    if (remoteData.profile) {
      writeJSON(KEYS.PROFILE, Object.assign({}, remoteData.profile));
    }
    writeJSON(KEYS.DAILY_MAP, remoteData.dailyRecords && typeof remoteData.dailyRecords === 'object' ? remoteData.dailyRecords : {});
    writeJSON(KEYS.VACCINES, Array.isArray(remoteData.vaccines) ? remoteData.vaccines : []);
    writeJSON(KEYS.WEIGHTS, Array.isArray(remoteData.weights) ? remoteData.weights : []);
    writeJSON(
      KEYS.MONTHLY_SUMMARIES,
      remoteData.monthlySummaries && typeof remoteData.monthlySummaries === 'object' ? remoteData.monthlySummaries : {}
    );
    if (Array.isArray(remoteData.customSupplements)) {
      writeJSON(KEYS.CUSTOM_SUPPLEMENTS, remoteData.customSupplements);
    }
    if (remoteData.activeSleepState && typeof remoteData.activeSleepState === 'object') {
      writeJSON(KEYS.ACTIVE_SLEEP, remoteData.activeSleepState);
    } else {
      localStorage.removeItem(KEYS.ACTIVE_SLEEP);
    }
    writeJSON(KEYS.TEMP_LOGS, Array.isArray(remoteData.tempLogs) ? remoteData.tempLogs : []);
    writeJSON(KEYS.MED_LOGS, Array.isArray(remoteData.medLogs) ? remoteData.medLogs : []);
    writeJSON(KEYS.SYMPTOM_LOGS, Array.isArray(remoteData.symptomLogs) ? remoteData.symptomLogs : []);
    writeJSON(KEYS.CLINIC_VISITS, Array.isArray(remoteData.clinicVisits) ? remoteData.clinicVisits : []);
  }

  function getProfile() {
    initStorageIfNeeded();
    return readJSON(KEYS.PROFILE, {});
  }

  function saveProfile(profile, skipStamp) {
    clearDemoState();
    const next = skipStamp
      ? Object.assign({}, profile)
      : Object.assign({}, profile, {
          updatedAt: Date.now(),
          updatedBy: getMemberRole()
        });
    writeJSON(KEYS.PROFILE, next);
  }

  function getMemberRole() {
    return localStorage.getItem(KEYS.MEMBER_ROLE) || '妈妈';
  }

  function isElderRole(role) {
    return ELDER_ROLES.indexOf((role || '').trim()) !== -1;
  }

  function getElderMode() {
    if (!isElderRole(getMemberRole())) return false;
    return localStorage.getItem(KEYS.ELDER_MODE) === '1';
  }

  function setElderMode(enabled) {
    localStorage.setItem(KEYS.ELDER_MODE, enabled ? '1' : '0');
  }

  function setMemberRole(role) {
    const clean = (role || '').trim() || '家人';
    localStorage.setItem(KEYS.MEMBER_ROLE, clean);
    if (!isElderRole(clean)) {
      localStorage.setItem(KEYS.ELDER_MODE, '0');
    }
    return clean;
  }

  function getFamilyCode() {
    return localStorage.getItem(KEYS.FAMILY_CODE) || '';
  }

  function setFamilyCode(code) {
    const clean = (code || '').trim().toUpperCase();
    localStorage.setItem(KEYS.FAMILY_CODE, clean);
    return clean;
  }

  function getLastSyncAt() {
    return localStorage.getItem(KEYS.LAST_SYNC_AT) || '';
  }

  function setLastSyncAt(str) {
    localStorage.setItem(KEYS.LAST_SYNC_AT, str || '');
  }

  function getRawActiveSleep() {
    const raw = readJSON(KEYS.ACTIVE_SLEEP, null);
    if (!raw || typeof raw !== 'object') {
      return { active: false, updatedAt: 0, updatedBy: '' };
    }
    return raw;
  }

  function getActiveSleep() {
    const raw = getRawActiveSleep();
    if (!raw || raw.active === false || !raw.startTime) return null;
    return raw;
  }

  function setActiveSleep(obj, skipStamp) {
    const role = getMemberRole();
    const ts = Date.now();
    if (!obj) {
      writeJSON(KEYS.ACTIVE_SLEEP, {
        active: false,
        updatedAt: ts,
        updatedBy: role
      });
    } else {
      const next = Object.assign({ active: true }, obj);
      if (!skipStamp) {
        next.startedBy = next.startedBy || role;
        next.updatedAt = ts;
        next.updatedBy = role;
      }
      writeJSON(KEYS.ACTIVE_SLEEP, next);
    }
  }

  function getWeatherCache() {
    return readJSON(KEYS.WEATHER_CACHE, null);
  }

  function setWeatherCache(obj) {
    if (!obj) localStorage.removeItem(KEYS.WEATHER_CACHE);
    else writeJSON(KEYS.WEATHER_CACHE, obj);
  }

  function generateFamilyCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = 'KX';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
  }

  function getCloudConfig() {
    const defaults = global.KAIXIN_CLOUD_DEFAULTS || {};
    const override = readJSON(KEYS.CLOUD_OVERRIDE, {});
    const oldIsolatedTcb = 'cloud1-d6gra09rxc3a6-d1a46a8760b-1258415304.ap-shanghai.app.tcloudbase.com';
    let effectiveUrl = override.url != null ? override.url : (defaults.url || '');
    if (effectiveUrl && effectiveUrl.indexOf(oldIsolatedTcb) !== -1 && defaults.url) {
      effectiveUrl = defaults.url;
    }
    return {
      url: effectiveUrl.trim().replace(/\/+$/, ''),
      syncToken: (override.syncToken != null ? override.syncToken : defaults.syncToken || '').trim(),
      anonKey: (override.anonKey != null ? override.anonKey : defaults.anonKey || '').trim(),
      tableName: (override.tableName || defaults.tableName || 'kaixin_families').trim()
    };
  }

  function setCloudOverrideConfig(cfg) {
    writeJSON(KEYS.CLOUD_OVERRIDE, {
      url: (cfg.url || '').trim().replace(/\/+$/, ''),
      syncToken: (cfg.syncToken || '').trim(),
      anonKey: (cfg.anonKey || '').trim(),
      tableName: (cfg.tableName || 'kaixin_families').trim()
    });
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
    clearDemoState();
    const map = getDailyMap();
    map[dateStr] = Object.assign({}, record, { date: dateStr });
    writeJSON(KEYS.DAILY_MAP, map);
  }

  function getRawVaccines() {
    initStorageIfNeeded();
    return readJSON(KEYS.VACCINES, []).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }

  function getVaccines() {
    return getActiveItems(getRawVaccines());
  }

  function saveVaccines(list) {
    clearDemoState();
    writeJSON(KEYS.VACCINES, list);
  }

  function getRawWeights() {
    initStorageIfNeeded();
    return readJSON(KEYS.WEIGHTS, []).sort((a, b) => {
      const cmp = (b.date || '').localeCompare(a.date || '');
      return cmp !== 0 ? cmp : (b.id || '').localeCompare(a.id || '');
    });
  }

  function getWeights() {
    return getActiveItems(getRawWeights());
  }

  function saveWeights(list) {
    clearDemoState();
    writeJSON(KEYS.WEIGHTS, list);
  }

  function getLatestWeight(upToDateStr) {
    const list = getWeights();
    if (!list.length) return null;
    if (!upToDateStr) return list[0];
    return list.find((w) => w.date <= upToDateStr) || list[0];
  }

  function getAllMonthlySummaries() {
    initStorageIfNeeded();
    return readJSON(KEYS.MONTHLY_SUMMARIES, {});
  }

  function getMonthlySummary(yearMonth) {
    const map = getAllMonthlySummaries();
    const existing = map[yearMonth];
    if (existing) {
      return Object.assign(
        { month: yearMonth, milestones: [], highlights: '', nextGoal: '', updatedAt: 0, updatedBy: '' },
        existing
      );
    }
    return { month: yearMonth, milestones: [], highlights: '', nextGoal: '', updatedAt: 0, updatedBy: '' };
  }

  function saveMonthlySummary(yearMonth, data, skipStamp) {
    const map = getAllMonthlySummaries();
    const next = Object.assign(
      { month: yearMonth, milestones: [], highlights: '', nextGoal: '' },
      data
    );
    if (!skipStamp) {
      next.updatedAt = Date.now();
      next.updatedBy = getMemberRole();
    }
    map[yearMonth] = next;
    writeJSON(KEYS.MONTHLY_SUMMARIES, map);
    return next;
  }

  function dateTimeDescSort(a, b) {
    const ka = `${a.date || ''} ${a.time || '00:00'}`;
    const kb = `${b.date || ''} ${b.time || '00:00'}`;
    const cmp = kb.localeCompare(ka);
    return cmp !== 0 ? cmp : (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0);
  }

  function getRawTempLogs() {
    initStorageIfNeeded();
    return readJSON(KEYS.TEMP_LOGS, []).sort(dateTimeDescSort);
  }
  function getTempLogs() { return getActiveItems(getRawTempLogs()); }
  function saveTempLogs(list) { clearDemoState(); writeJSON(KEYS.TEMP_LOGS, list); }

  function getRawMedLogs() {
    initStorageIfNeeded();
    return readJSON(KEYS.MED_LOGS, []).sort(dateTimeDescSort);
  }
  function getMedLogs() { return getActiveItems(getRawMedLogs()); }
  function saveMedLogs(list) { clearDemoState(); writeJSON(KEYS.MED_LOGS, list); }

  function getRawSymptomLogs() {
    initStorageIfNeeded();
    return readJSON(KEYS.SYMPTOM_LOGS, []).sort(dateTimeDescSort);
  }
  function getSymptomLogs() { return getActiveItems(getRawSymptomLogs()); }
  function saveSymptomLogs(list) { clearDemoState(); writeJSON(KEYS.SYMPTOM_LOGS, list); }

  function getRawClinicVisits() {
    initStorageIfNeeded();
    return readJSON(KEYS.CLINIC_VISITS, []).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }
  function getClinicVisits() { return getActiveItems(getRawClinicVisits()); }
  function saveClinicVisits(list) { clearDemoState(); writeJSON(KEYS.CLINIC_VISITS, list); }

  function buildGrowthTimeline(filterType) {
    const profile = getProfile();
    const items = [];
    const filter = filterType || 'all';

    // 1. 每日成长照片
    if (filter === 'all' || filter === 'photo') {
      const dailyMap = getDailyMap();
      Object.keys(dailyMap).forEach((dateStr) => {
        const rec = dailyMap[dateStr];
        getActiveItems(rec && rec.photos).forEach((ph) => {
          items.push({
            id: ph.id,
            type: 'photo',
            date: dateStr,
            time: ph.time || '12:00',
            sortKey: `${dateStr} ${ph.time || '12:00'}`,
            ageText: profile.birthDate ? dateUtil.formatAgeDetail(profile.birthDate, dateStr) : '',
            daysSinceBirth: profile.birthDate ? dateUtil.calcDaysSinceBirth(profile.birthDate, dateStr) : 0,
            title: ph.caption || '记录成长瞬间',
            subtitle: ph.updatedBy || ph.recordedBy ? `${ph.updatedBy || ph.recordedBy}拍摄` : '',
            imageUrl: ph.dataUrl,
            photoObj: ph
          });
        });
      });
    }

    // 2. 月度总结与里程碑
    if (filter === 'all' || filter === 'milestone') {
      const msMap = getAllMonthlySummaries();
      Object.keys(msMap).forEach((ym) => {
        const m = msMap[ym];
        const hasContent =
          (m.milestones && m.milestones.length) ||
          (m.highlights && m.highlights.trim()) ||
          (m.nextGoal && m.nextGoal.trim());
        if (!hasContent) return;
        const [y, mo] = ym.split('-').map(Number);
        const lastDay = new Date(y, mo, 0).getDate();
        const dateStr = `${ym}-${lastDay < 10 ? '0' + lastDay : lastDay}`;
        items.push({
          id: `ms_${ym}`,
          type: 'milestone',
          date: dateStr,
          monthLabel: `${y}年${mo}月`,
          time: '23:59',
          sortKey: `${dateStr} 23:59`,
          ageText: profile.birthDate ? dateUtil.formatAgeDetail(profile.birthDate, dateStr) : '',
          daysSinceBirth: profile.birthDate ? dateUtil.calcDaysSinceBirth(profile.birthDate, dateStr) : 0,
          title: `${y}年${mo}月 成长总结`,
          badges: m.milestones || [],
          body: m.highlights || '',
          nextGoal: m.nextGoal || '',
          subtitle: m.updatedBy ? `${m.updatedBy}总结` : ''
        });
      });
    }

    // 3. 体重记录
    if (filter === 'all' || filter === 'weight') {
      const weights = getWeights();
      weights.forEach((w, idx) => {
        const prev = weights[idx + 1];
        let delta = '';
        if (prev) {
          const d = +(w.weight - prev.weight).toFixed(2);
          delta = d > 0 ? `+${d}kg` : d < 0 ? `${d}kg` : '持平';
        }
        items.push({
          id: w.id,
          type: 'weight',
          date: w.date,
          time: '10:00',
          sortKey: `${w.date} 10:00`,
          ageText: profile.birthDate ? dateUtil.formatAgeDetail(profile.birthDate, w.date) : '',
          daysSinceBirth: profile.birthDate ? dateUtil.calcDaysSinceBirth(profile.birthDate, w.date) : 0,
          title: `体重记录：${w.weight} kg`,
          badges: delta ? [delta] : [],
          body: w.note || '',
          subtitle: w.updatedBy || w.recordedBy ? `${w.updatedBy || w.recordedBy}测量` : ''
        });
      });
    }

    // 4. 疫苗接种
    if (filter === 'all' || filter === 'vaccine') {
      getVaccines().forEach((v) => {
        items.push({
          id: v.id,
          type: 'vaccine',
          date: v.date,
          time: '09:00',
          sortKey: `${v.date} 09:00`,
          ageText: profile.birthDate ? dateUtil.formatAgeDetail(profile.birthDate, v.date) : '',
          daysSinceBirth: profile.birthDate ? dateUtil.calcDaysSinceBirth(profile.birthDate, v.date) : 0,
          title: `接种 ${v.name}`,
          badges: [`${v.dose || '第1剂'}${v.totalDoses ? ' / 共' + v.totalDoses + '针' : ''}`],
          body: [v.location, v.reaction].filter(Boolean).join(' · '),
          subtitle: ''
        });
      });
    }

    return items.sort((a, b) => b.sortKey.localeCompare(a.sortKey));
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
    const feedings = getActiveItems(record.feedings);
    const diapers = getActiveItems(record.diapers);
    const sleeps = getActiveItems(record.sleeps);
    const supplements = getActiveItems(record.supplements);
    const exercises = getActiveItems(record.exercises);
    const cares = getActiveItems(record.cares);
    const photos = getActiveItems(record.photos);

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
      photoCount: photos.length,
      hasActivity:
        feedings.length > 0 ||
        diapers.length > 0 ||
        sleeps.length > 0 ||
        supplements.length > 0 ||
        exercises.length > 0 ||
        cares.length > 0 ||
        photos.length > 0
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
    let totalPhotos = 0;
    const periodPhotos = [];
    let recordedDays = 0;
    let milkDays = 0;
    let sleepDays = 0;

    const startDate = dateItems.length ? dateItems[0].date : '';
    const endDate = dateItems.length ? dateItems[dateItems.length - 1].date : '';
    const periodVaccines = getActiveItems(vaccines).filter(
      (v) => v.date && v.date >= startDate && v.date <= endDate
    );

    const rawDays = dateItems.map((d) => {
      const exists = !!dailyMap[d.date];
      const rec = exists
        ? Object.assign(createEmptyDailyRecord(d.date), dailyMap[d.date])
        : createEmptyDailyRecord(d.date);
      const summary = summarizeDay(rec);
      const hasRecord = summary.hasActivity || (exists && (rec.statusUpdatedAt || 0) > 0);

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
      totalPhotos += summary.photoCount;
      getActiveItems(rec.photos).forEach((ph) => {
        periodPhotos.push(Object.assign({}, ph, { date: d.date, mmdd: d.mmdd }));
      });

      return {
        date: d.date,
        shortLabel: d.shortLabel,
        dayNum: d.dayNum,
        mmdd: d.mmdd,
        weekday: dateUtil.getWeekdayLabel(d.date),
        hasRecord,
        weather: rec.weather || '晴',
        weatherTemp: rec.weatherTemp || '',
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
      totalPhotos,
      periodPhotos: periodPhotos.reverse(),
      vaccineCount: periodVaccines.length,
      periodVaccines,
      days
    };
  }

  /**
   * 记录级 LWW (Last-Write-Wins) + 墓碑删除合并
   * 比较每条记录的 updatedAt，始终保留最新版本；如果远端更新则累加 changedCount。
   */
  function mergeArrayLWW(localArr, remoteArr, sortFn) {
    const map = {};
    let changedCount = 0;
    let latestBy = '';
    let latestTs = 0;

    (localArr || []).forEach((item) => {
      if (item && item.id) map[item.id] = item;
    });

    (remoteArr || []).forEach((rItem) => {
      if (!rItem || !rItem.id) return;
      const lItem = map[rItem.id];
      const lTs = (lItem && Number(lItem.updatedAt)) || 0;
      const rTs = Number(rItem.updatedAt) || 0;

      if (!lItem || rTs > lTs) {
        map[rItem.id] = Object.assign({}, rItem);
        changedCount += 1;
        if (rTs >= latestTs && rItem.updatedBy) {
          latestTs = rTs;
          latestBy = rItem.updatedBy;
        }
      }
    });

    const result = Object.keys(map).map((k) => map[k]);
    if (sortFn) result.sort(sortFn);
    return { list: result, changedCount, latestBy, latestTs };
  }

  function mergeBundle(remoteData, options) {
    if (!remoteData || typeof remoteData !== 'object') {
      return { changedCount: 0, addedCount: 0, updatedBy: '' };
    }
    const opts = options || {};
    let changedCount = 0;
    let latestBy = '';
    let latestTs = 0;

    const recordLatest = (by, ts) => {
      if (by && ts >= latestTs) {
        latestTs = ts;
        latestBy = by;
      }
    };

    // 1. 宝宝档案（比较 updatedAt，或加入家庭时优先采纳远端档案）
    if (remoteData.profile) {
      const lp = getProfile();
      const rp = remoteData.profile;
      const lTs = Number(lp.updatedAt) || 0;
      const rTs = Number(rp.updatedAt) || 0;
      if (opts.preferRemoteProfile || rTs > lTs) {
        saveProfile(Object.assign({}, lp, rp), true);
        changedCount += 1;
        recordLatest(rp.updatedBy, rTs);
      }
    }

    // 2. 合并每日记录（含每日状态字段级时间戳 + 6类记录逐条 LWW）
    const localMap = getDailyMap();
    const remoteMap = remoteData.dailyRecords || {};
    const allDates = new Set([...Object.keys(localMap), ...Object.keys(remoteMap)]);
    const timeSort = (a, b) => (a.time || a.startTime || '').localeCompare(b.time || b.startTime || '');

    allDates.forEach((dateStr) => {
      const lRec = localMap[dateStr] || createEmptyDailyRecord(dateStr);
      const rRec = remoteMap[dateStr];
      if (!rRec) return;

      const merged = Object.assign({}, createEmptyDailyRecord(dateStr), lRec);
      const lStatusTs = Number(lRec.statusUpdatedAt) || 0;
      const rStatusTs = Number(rRec.statusUpdatedAt) || 0;
      if (!localMap[dateStr] || rStatusTs > lStatusTs) {
        merged.weather = rRec.weather || merged.weather;
        merged.weatherTemp = rRec.weatherTemp != null ? rRec.weatherTemp : merged.weatherTemp;
        merged.mood = rRec.mood || merged.mood;
        merged.temperature = rRec.temperature || merged.temperature;
        merged.statusUpdatedAt = rStatusTs;
        merged.statusUpdatedBy = rRec.statusUpdatedBy || '';
        if (rStatusTs > lStatusTs) {
          changedCount += 1;
          recordLatest(rRec.statusUpdatedBy, rStatusTs);
        }
      }

      ['feedings', 'diapers', 'supplements', 'sleeps', 'exercises', 'cares', 'photos'].forEach((field) => {
        const res = mergeArrayLWW(lRec[field], rRec[field], timeSort);
        merged[field] = res.list;
        changedCount += res.changedCount;
        recordLatest(res.latestBy, res.latestTs);
      });

      saveDailyRecord(dateStr, merged);
    });

    // 3. 合并疫苗记录
    if (Array.isArray(remoteData.vaccines)) {
      const resV = mergeArrayLWW(getRawVaccines(), remoteData.vaccines, (a, b) =>
        (b.date || '').localeCompare(a.date || '')
      );
      changedCount += resV.changedCount;
      recordLatest(resV.latestBy, resV.latestTs);
      saveVaccines(resV.list);
    }

    // 4. 合并体重记录
    if (Array.isArray(remoteData.weights)) {
      const resW = mergeArrayLWW(getRawWeights(), remoteData.weights, (a, b) =>
        (b.date || '').localeCompare(a.date || '')
      );
      changedCount += resW.changedCount;
      recordLatest(resW.latestBy, resW.latestTs);
      saveWeights(resW.list);
    }

    // 5. 合并月度总结（按月份 LWW）
    if (remoteData.monthlySummaries && typeof remoteData.monthlySummaries === 'object') {
      const localM = getAllMonthlySummaries();
      Object.keys(remoteData.monthlySummaries).forEach((ym) => {
        const rSum = remoteData.monthlySummaries[ym];
        if (!rSum) return;
        const lSum = localM[ym];
        const lTs = (lSum && Number(lSum.updatedAt)) || 0;
        const rTs = Number(rSum.updatedAt) || 0;
        if (!lSum || rTs > lTs) {
          saveMonthlySummary(ym, rSum, true);
          changedCount += 1;
          recordLatest(rSum.updatedBy, rTs);
        }
      });
    }

    // 6. 合并正在进行的睡眠计时（LWW 接力同步：支持妈妈开始、爸爸结束）
    if (remoteData.activeSleepState && typeof remoteData.activeSleepState === 'object') {
      const localS = getRawActiveSleep();
      const lTs = (localS && Number(localS.updatedAt)) || 0;
      const rTs = Number(remoteData.activeSleepState.updatedAt) || 0;
      if (rTs > lTs) {
        writeJSON(KEYS.ACTIVE_SLEEP, Object.assign({}, remoteData.activeSleepState));
        changedCount += 1;
        recordLatest(remoteData.activeSleepState.updatedBy, rTs);
      }
    }

    // 7. 合并健康档案（多次体温、用药、症状、就医记录）
    if (Array.isArray(remoteData.tempLogs)) {
      const rT = mergeArrayLWW(getRawTempLogs(), remoteData.tempLogs, dateTimeDescSort);
      changedCount += rT.changedCount;
      recordLatest(rT.latestBy, rT.latestTs);
      saveTempLogs(rT.list);
    }
    if (Array.isArray(remoteData.medLogs)) {
      const rM = mergeArrayLWW(getRawMedLogs(), remoteData.medLogs, dateTimeDescSort);
      changedCount += rM.changedCount;
      recordLatest(rM.latestBy, rM.latestTs);
      saveMedLogs(rM.list);
    }
    if (Array.isArray(remoteData.symptomLogs)) {
      const rS = mergeArrayLWW(getRawSymptomLogs(), remoteData.symptomLogs, dateTimeDescSort);
      changedCount += rS.changedCount;
      recordLatest(rS.latestBy, rS.latestTs);
      saveSymptomLogs(rS.list);
    }
    if (Array.isArray(remoteData.clinicVisits)) {
      const rC = mergeArrayLWW(getRawClinicVisits(), remoteData.clinicVisits, (a, b) => (b.date || '').localeCompare(a.date || ''));
      changedCount += rC.changedCount;
      recordLatest(rC.latestBy, rC.latestTs);
      saveClinicVisits(rC.list);
    }

    // 8. 合并自定义补剂类别
    if (Array.isArray(remoteData.customSupplements)) {
      remoteData.customSupplements.forEach((c) => addCustomSupplement(c));
    }

    return { changedCount, addedCount: changedCount, updatedBy: latestBy };
  }

  function exportAllData() {
    return {
      app: '开心成长记录',
      exportedAt: new Date().toISOString(),
      profile: getProfile(),
      dailyRecords: getDailyMap(),
      vaccines: getRawVaccines(),
      weights: getRawWeights(),
      monthlySummaries: getAllMonthlySummaries(),
      activeSleepState: getRawActiveSleep(),
      tempLogs: getRawTempLogs(),
      medLogs: getRawMedLogs(),
      symptomLogs: getRawSymptomLogs(),
      clinicVisits: getRawClinicVisits(),
      customSupplements: readJSON(KEYS.CUSTOM_SUPPLEMENTS, [])
    };
  }

  function resetToFreshBaby() {
    clearDemoState();
    writeJSON(KEYS.PROFILE, {
      name: '开心',
      gender: '男宝宝',
      birthDate: dateUtil.getTodayStr(),
      birthWeight: '',
      birthHeight: '',
      bloodType: '未填写',
      avatarUrl: '',
      avatarEmoji: '',
      updatedAt: Date.now(),
      updatedBy: getMemberRole()
    });
    writeJSON(KEYS.DAILY_MAP, {});
    writeJSON(KEYS.VACCINES, []);
    writeJSON(KEYS.WEIGHTS, []);
    writeJSON(KEYS.MONTHLY_SUMMARIES, {});
    writeJSON(KEYS.TEMP_LOGS, []);
    writeJSON(KEYS.MED_LOGS, []);
    writeJSON(KEYS.SYMPTOM_LOGS, []);
    writeJSON(KEYS.CLINIC_VISITS, []);
    setFamilyCode('');
    setLastSyncAt('');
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
    ELDER_ROLES,
    VACCINE_DOSES,
    VACCINE_TOTAL_OPTIONS,
    MILESTONE_PRESETS,
    TEMP_SITES,
    MED_PRESETS,
    SYMPTOM_PRESETS,
    VACCINE_SCHEDULE_PRESETS,
    genId,
    getActiveItems,
    markItemUpdated,
    markItemDeleted,
    initStorageIfNeeded,
    isDemoState,
    clearDemoState,
    replaceAllWithRemote,
    createEmptyDailyRecord,
    getProfile,
    saveProfile,
    getMemberRole,
    setMemberRole,
    isElderRole,
    getElderMode,
    setElderMode,
    getFamilyCode,
    setFamilyCode,
    getLastSyncAt,
    setLastSyncAt,
    getActiveSleep,
    setActiveSleep,
    getWeatherCache,
    setWeatherCache,
    generateFamilyCode,
    getCloudConfig,
    setCloudOverrideConfig,
    getDailyMap,
    getDailyRecord,
    saveDailyRecord,
    getRawVaccines,
    getVaccines,
    saveVaccines,
    getRawWeights,
    getWeights,
    saveWeights,
    getLatestWeight,
    getAllMonthlySummaries,
    getMonthlySummary,
    saveMonthlySummary,
    getRawTempLogs,
    getTempLogs,
    saveTempLogs,
    getRawMedLogs,
    getMedLogs,
    saveMedLogs,
    getRawSymptomLogs,
    getSymptomLogs,
    saveSymptomLogs,
    getRawClinicVisits,
    getClinicVisits,
    saveClinicVisits,
    buildGrowthTimeline,
    getSupplementOptions,
    addCustomSupplement,
    summarizeDay,
    summarizePeriod,
    mergeBundle,
    exportAllData,
    resetToFreshBaby
  };
})(window);
