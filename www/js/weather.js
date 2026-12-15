/**
 * 自动获取实时天气模块（定位 / IP 定位 + Open-Meteo 免费气象接口，无需 API Key）
 * 自动映射为本应用天气类别：晴 / 多云 / 阴 / 下雨 / 微风 / 下雪 / 冰雹 / 台风
 */
(function (global) {
  const S = global.KaixinStorage;

  function mapWmoToWeather(code, windKmh) {
    const c = Number(code);
    const wind = Number(windKmh) || 0;
    if (wind >= 62) return '台风';
    if (c === 96 || c === 99) return '冰雹';
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return '下雪';
    if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c === 95) return '下雨';
    if (c === 3 || c === 45 || c === 48) return '阴';
    if (c === 1 || c === 2) return wind >= 25 ? '微风' : '多云';
    if (c === 0) return wind >= 28 ? '微风' : '晴';
    return '多云';
  }

  function getGeoCoords(timeoutMs) {
    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        return resolve(null);
      }
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(null);
        }
      }, timeoutMs || 4500);

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!settled && pos && pos.coords) {
            settled = true;
            clearTimeout(timer);
            resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude, city: '' });
          }
        },
        () => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve(null);
          }
        },
        { enableHighAccuracy: false, timeout: timeoutMs || 4500, maximumAge: 30 * 60 * 1000 }
      );
    });
  }

  async function getIpCoords() {
    const endpoints = [
      async () => {
        const r = await fetch('http://ip-api.com/json/?lang=zh-CN');
        if (!r.ok) return null;
        const j = await r.json();
        if (j && j.status === 'success' && j.lat != null && j.lon != null) {
          return { lat: j.lat, lon: j.lon, city: j.city || '' };
        }
        return null;
      },
      async () => {
        const r = await fetch('https://ipwho.is/');
        if (!r.ok) return null;
        const j = await r.json();
        if (j && j.success && j.latitude != null && j.longitude != null) {
          return { lat: j.latitude, lon: j.longitude, city: j.city || '' };
        }
        return null;
      }
    ];
    for (const fn of endpoints) {
      try {
        const res = await fn();
        if (res) return res;
      } catch (e) {}
    }
    return null;
  }

  async function resolveLocation() {
    const cache = S.getWeatherCache();
    if (cache && cache.lat != null && cache.lon != null && Date.now() - (cache.locAt || 0) < 6 * 3600 * 1000) {
      return { lat: cache.lat, lon: cache.lon, city: cache.city || '' };
    }
    const geo = await getGeoCoords(4000);
    if (geo) return geo;
    const ip = await getIpCoords();
    if (ip) return ip;
    if (cache && cache.lat != null && cache.lon != null) {
      return { lat: cache.lat, lon: cache.lon, city: cache.city || '' };
    }
    // 兜底默认上海坐标，保证无定位权限时也能获取天气
    return { lat: 31.2304, lon: 121.4737, city: '' };
  }

  async function fetchCurrentWeather(force) {
    const cache = S.getWeatherCache();
    if (!force && cache && cache.weather && cache.tempRange && Date.now() - (cache.fetchedAt || 0) < 30 * 60 * 1000) {
      return { ok: true, weather: cache.weather, temp: cache.tempRange, tempRange: cache.tempRange, city: cache.city || '', fromCache: true };
    }

    const loc = await resolveLocation();
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat.toFixed(4)}&longitude=${loc.lon.toFixed(4)}&current=temperature_2m,weather_code,wind_speed_10m&daily=temperature_2m_min,temperature_2m_max&forecast_days=1&timezone=auto`;
    const resp = await fetch(url);
    if (!resp.ok) {
      throw new Error(`天气接口返回 HTTP ${resp.status}`);
    }
    const data = await resp.json();
    const cur = data && data.current;
    if (!cur) throw new Error('天气数据格式异常');

    const weather = mapWmoToWeather(cur.weather_code, cur.wind_speed_10m);
    const dMin = data.daily && Array.isArray(data.daily.temperature_2m_min) ? data.daily.temperature_2m_min[0] : null;
    const dMax = data.daily && Array.isArray(data.daily.temperature_2m_max) ? data.daily.temperature_2m_max[0] : null;
    let tempRange = '';
    if (dMin != null && dMax != null) {
      tempRange = `${Math.round(dMin)}~${Math.round(dMax)}`;
    } else if (cur.temperature_2m != null) {
      tempRange = String(Math.round(cur.temperature_2m));
    }

    S.setWeatherCache({
      lat: loc.lat,
      lon: loc.lon,
      city: loc.city || '',
      locAt: Date.now(),
      weather,
      temp: tempRange,
      tempRange,
      fetchedAt: Date.now()
    });

    return { ok: true, weather, temp: tempRange, tempRange, city: loc.city || '', fromCache: false };
  }

  global.KaixinWeather = {
    mapWmoToWeather,
    fetchCurrentWeather
  };
})(window);
