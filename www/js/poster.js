(function (global) {
  function drawRoundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function fillRoundRect(ctx, x, y, w, h, r, fillStyle, strokeStyle, lineWidth) {
    drawRoundRect(ctx, x, y, w, h, r);
    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    if (strokeStyle) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth || 1;
      ctx.stroke();
    }
  }

  function loadImage(src) {
    return new Promise((resolve) => {
      if (!src) {
        resolve(null);
        return;
      }
      const img = new Image();
      let done = false;
      const timer = setTimeout(() => {
        if (!done) {
          done = true;
          resolve(null);
        }
      }, 3000);
      img.onload = () => {
        if (!done) {
          done = true;
          clearTimeout(timer);
          resolve(img);
        }
      };
      img.onerror = () => {
        if (!done) {
          done = true;
          clearTimeout(timer);
          resolve(null);
        }
      };
      img.src = src;
    });
  }

  function truncateText(ctx, text, maxWidth) {
    if (!text) return '';
    if (ctx.measureText(text).width <= maxWidth) return text;
    let s = text;
    while (s.length > 1 && ctx.measureText(s + '...').width > maxWidth) {
      s = s.slice(0, -1);
    }
    return s + '...';
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    if (!text) return [];
    const paragraphs = String(text).split(/\r?\n/);
    const lines = [];
    for (let p = 0; p < paragraphs.length; p++) {
      let cur = '';
      const chars = Array.from(paragraphs[p]);
      for (let i = 0; i < chars.length; i++) {
        const test = cur + chars[i];
        if (ctx.measureText(test).width > maxWidth && cur) {
          lines.push(cur);
          cur = chars[i];
          if (maxLines && lines.length >= maxLines) {
            lines[lines.length - 1] = truncateText(ctx, lines[lines.length - 1] + '...', maxWidth);
            return lines;
          }
        } else {
          cur = test;
        }
      }
      if (cur) lines.push(cur);
      if (maxLines && lines.length >= maxLines) return lines.slice(0, maxLines);
    }
    return lines;
  }

  async function generatePosterDataUrl(options) {
    const {
      mode,
      periodLabel,
      profile,
      daysSinceBirth,
      ageDetail,
      periodStats,
      weightSummary,
      monthlySummary
    } = options;

    const W = 750;
    const recordedDays = (periodStats.days || []).filter((d) => d.hasRecord);
    const shownRows = recordedDays.slice(0, 7);
    const rowsHeight = shownRows.length > 0 ? shownRows.length * 56 + 76 : 110;
    const hasChart = mode === 'week';
    const chartSectionH = hasChart ? 260 : 0;

    // 预估月度总结卡片高度
    const msMilestones = (monthlySummary && monthlySummary.milestones) || [];
    const msHighlights = (monthlySummary && monthlySummary.highlights) || '';
    const msNextGoal = (monthlySummary && monthlySummary.nextGoal) || '';
    const hasMonthlyCard = mode === 'month' && (msMilestones.length > 0 || msHighlights.trim() || msNextGoal.trim());
    let summaryLines = [];
    let monthlySectionH = 0;
    if (hasMonthlyCard) {
      const measureCanvas = document.createElement('canvas');
      const mCtx = measureCanvas.getContext('2d');
      mCtx.font = '22px "PingFang SC", "Noto Sans SC", sans-serif';
      summaryLines = wrapLines(mCtx, msHighlights.trim(), W - 112, 6);
      monthlySectionH = 74;
      if (msMilestones.length) monthlySectionH += 44;
      if (summaryLines.length) monthlySectionH += summaryLines.length * 34 + 16;
      if (msNextGoal.trim()) monthlySectionH += 44;
      monthlySectionH += 26;
    }

    const H = 610 + chartSectionH + monthlySectionH + rowsHeight + 90;

    const dpr = 2;
    const canvas = document.createElement('canvas');
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    // Background
    ctx.fillStyle = '#FFFBF7';
    ctx.fillRect(0, 0, W, H);

    // Header gradient
    const headerGrad = ctx.createLinearGradient(0, 0, W, 270);
    headerGrad.addColorStop(0, '#FF9E80');
    headerGrad.addColorStop(1, '#FF704D');
    fillRoundRect(ctx, 28, 28, W - 56, 224, 30, headerGrad);

    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.arc(W - 90, 72, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(W - 165, 225, 42, 0, Math.PI * 2);
    ctx.fill();

    const reportType = mode === 'week' ? '每周成长汇总' : '每月成长汇总';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = 'bold 26px "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(`开心成长记录 · ${reportType}`, 60, 74);

    const badgeText = `${periodLabel}  ·  已记 ${periodStats.recordedDays}/${periodStats.totalDays} 天`;
    ctx.font = 'bold 22px "PingFang SC", "Noto Sans SC", sans-serif';
    const badgeW = ctx.measureText(badgeText).width + 36;
    fillRoundRect(ctx, W - 60 - badgeW, 54, badgeW, 40, 20, 'rgba(255,255,255,0.22)');
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, W - 60 - badgeW / 2, 74);

    // Avatar
    const avatarX = 60;
    const avatarY = 120;
    const avatarSize = 98;
    const avatarImg = await loadImage(profile.avatarUrl);

    ctx.save();
    ctx.beginPath();
    ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = profile.gender === '女宝宝' ? '#FFE8F1' : '#E3F3FF';
    ctx.fill();
    ctx.clip();
    if (avatarImg) {
      const scale = Math.max(avatarSize / avatarImg.width, avatarSize / avatarImg.height);
      const dw = avatarImg.width * scale;
      const dh = avatarImg.height * scale;
      ctx.drawImage(
        avatarImg,
        avatarX + (avatarSize - dw) / 2,
        avatarY + (avatarSize - dh) / 2,
        dw,
        dh
      );
    } else {
      ctx.font = '46px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#3D312B';
      const fallback = profile.avatarEmoji || (profile.gender === '女宝宝' ? '👧' : '👶');
      ctx.fillText(fallback, avatarX + avatarSize / 2, avatarY + avatarSize / 2 + 2);
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 38px "PingFang SC", "Noto Sans SC", sans-serif';
    const babyName = profile.name || '开心';
    ctx.fillText(babyName, 178, 148);

    const nameW = ctx.measureText(babyName).width;
    const genderLabel = profile.gender === '女宝宝' ? '♀ 女宝宝' : '♂ 男宝宝';
    ctx.font = 'bold 21px "PingFang SC", "Noto Sans SC", sans-serif';
    const gW = ctx.measureText(genderLabel).width + 26;
    fillRoundRect(ctx, 178 + nameW + 14, 130, gW, 36, 18, 'rgba(255,255,255,0.24)');
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(genderLabel, 178 + nameW + 14 + gW / 2, 148);

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '24px "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.fillText(`出生第 ${daysSinceBirth} 天 · ${ageDetail || ''}`, 178, 196);

    // KPI grid
    let curY = 278;
    const cardGap = 18;
    const kpiW = (W - 56 - cardGap) / 2;
    const kpiH = 128;

    const kpis = [
      {
        bg: '#FFF2ED',
        border: '#FFE0D4',
        color: '#D85A3A',
        title: '总奶量',
        val: `${periodStats.totalMilk} ml`,
        sub: `共 ${periodStats.totalFeedingCount} 次 · 日均 ${periodStats.avgMilk} ml`
      },
      {
        bg: '#F4F1FF',
        border: '#E4DEFF',
        color: '#6B52DE',
        title: '总睡眠时长',
        val: periodStats.totalSleepText,
        sub: `日均 ${periodStats.avgSleepHours} 小时/天`
      },
      {
        bg: '#EDF6FF',
        border: '#D6ECFF',
        color: '#2D7ED8',
        title: '纸尿裤 (小便/大便)',
        val: `${periodStats.totalPee} / ${periodStats.totalPoop}`,
        sub: `共记录 ${periodStats.totalPee + periodStats.totalPoop} 次`
      },
      {
        bg: '#EAFBF4',
        border: '#D0F3E5',
        color: '#22926B',
        title: '补剂 / 早教 / 护理',
        val: `${periodStats.totalSupplements} / ${periodStats.totalExercises} / ${periodStats.totalCares}`,
        sub: `早教共 ${periodStats.totalExerciseMin} 分钟 · 疫苗 ${periodStats.vaccineCount} 剂`
      }
    ];

    kpis.forEach((k, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 28 + col * (kpiW + cardGap);
      const y = curY + row * (kpiH + cardGap);
      fillRoundRect(ctx, x, y, kpiW, kpiH, 22, k.bg, k.border, 2);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = k.color;
      ctx.font = 'bold 22px "PingFang SC", "Noto Sans SC", sans-serif';
      ctx.fillText(k.title, x + 22, y + 32);

      ctx.font = 'bold 34px "PingFang SC", "Noto Sans SC", sans-serif';
      ctx.fillText(truncateText(ctx, k.val, kpiW - 44), x + 22, y + 72);

      ctx.globalAlpha = 0.82;
      ctx.font = '21px "PingFang SC", "Noto Sans SC", sans-serif';
      ctx.fillText(truncateText(ctx, k.sub, kpiW - 44), x + 22, y + 105);
      ctx.globalAlpha = 1;
    });

    curY += kpiH * 2 + cardGap + 20;

    // Weight bar
    const weightLine =
      weightSummary && weightSummary.latest
        ? `最新体重：${weightSummary.latest} kg${weightSummary.gainFromBirth ? '（较出生 ' + weightSummary.gainFromBirth + '）' : ''}`
        : '体重记录：可随时按需记录宝宝体重变化';
    fillRoundRect(ctx, 28, curY, W - 56, 56, 18, '#FFFFFF', '#F2E4DC', 2);
    ctx.fillStyle = '#2B7A5D';
    ctx.font = 'bold 24px "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`⚖️  ${weightLine}`, 52, curY + 29);

    curY += 76;

    // Weekly charts
    if (hasChart) {
      const boxW = (W - 56 - cardGap) / 2;
      const boxH = 236;
      const days = periodStats.days || [];

      fillRoundRect(ctx, 28, curY, boxW, boxH, 22, '#FFFFFF', '#F2E4DC', 2);
      ctx.fillStyle = '#3D312B';
      ctx.font = 'bold 24px "PingFang SC", "Noto Sans SC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('每日奶量 (ml)', 50, curY + 34);

      const barAreaTop = curY + 72;
      const barMaxH = 112;
      const colStep = (boxW - 36) / Math.max(days.length, 1);

      days.forEach((d, i) => {
        const cx = 28 + 18 + colStep * i + colStep / 2;
        const bw = 20;
        const bh = d.milkPct > 0 ? Math.max(10, (d.milkPct / 100) * barMaxH) : 0;
        fillRoundRect(ctx, cx - bw / 2, barAreaTop, bw, barMaxH, 10, '#FAF4F0');
        if (bh > 0) {
          fillRoundRect(ctx, cx - bw / 2, barAreaTop + barMaxH - bh, bw, bh, 10, '#FF8866');
          ctx.fillStyle = '#9B8E87';
          ctx.font = '17px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(d.summary.totalMilk), cx, barAreaTop + barMaxH - bh - 12);
        }
        ctx.fillStyle = '#8C7D75';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(d.shortLabel.replace('周', ''), cx, barAreaTop + barMaxH + 22);
      });

      const rightX = 28 + boxW + cardGap;
      fillRoundRect(ctx, rightX, curY, boxW, boxH, 22, '#FFFFFF', '#F2E4DC', 2);
      ctx.fillStyle = '#3D312B';
      ctx.font = 'bold 24px "PingFang SC", "Noto Sans SC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('每日睡眠 (小时)', rightX + 22, curY + 34);

      days.forEach((d, i) => {
        const cx = rightX + 18 + colStep * i + colStep / 2;
        const bw = 20;
        const bh = d.sleepPct > 0 ? Math.max(10, (d.sleepPct / 100) * barMaxH) : 0;
        fillRoundRect(ctx, cx - bw / 2, barAreaTop, bw, barMaxH, 10, '#F5F3FC');
        if (bh > 0) {
          fillRoundRect(ctx, cx - bw / 2, barAreaTop + barMaxH - bh, bw, bh, 10, '#8C76F0');
          ctx.fillStyle = '#9B8E87';
          ctx.font = '17px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(d.sleepHours), cx, barAreaTop + barMaxH - bh - 12);
        }
        ctx.fillStyle = '#8C7D75';
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(d.shortLabel.replace('周', ''), cx, barAreaTop + barMaxH + 22);
      });

      curY += boxH + 24;
    }

    // 4.5 月报专属：月度成长总结卡片
    if (hasMonthlyCard) {
      const cardH = monthlySectionH - 20;
      fillRoundRect(ctx, 28, curY, W - 56, cardH, 24, '#FFFDFB', '#F5DFD3', 2);
      ctx.fillStyle = '#3D312B';
      ctx.font = 'bold 26px "PingFang SC", "Noto Sans SC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('📝 本月成长总结', 52, curY + 38);

      let innerY = curY + 72;
      if (msMilestones.length) {
        ctx.fillStyle = '#D48806';
        ctx.font = 'bold 21px "PingFang SC", "Noto Sans SC", sans-serif';
        const msLine = '🌟 里程碑：' + msMilestones.join(' · ');
        ctx.fillText(truncateText(ctx, msLine, W - 112), 56, innerY + 8);
        innerY += 42;
      }

      if (summaryLines.length) {
        ctx.fillStyle = '#52443D';
        ctx.font = '22px "PingFang SC", "Noto Sans SC", sans-serif';
        summaryLines.forEach((ln) => {
          ctx.fillText(ln, 56, innerY + 10);
          innerY += 34;
        });
        innerY += 12;
      }

      if (msNextGoal.trim()) {
        ctx.fillStyle = '#22926B';
        ctx.font = 'bold 21px "PingFang SC", "Noto Sans SC", sans-serif';
        ctx.fillText(truncateText(ctx, '🎯 下月小目标：' + msNextGoal.trim(), W - 112), 56, innerY + 8);
      }

      curY += monthlySectionH;
    }

    // Daily rows
    fillRoundRect(ctx, 28, curY, W - 56, rowsHeight, 24, '#FFFFFF', '#F2E4DC', 2);
    ctx.fillStyle = '#3D312B';
    ctx.font = 'bold 26px "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(mode === 'week' ? '本周每日记录明细' : '本月每日记录摘要（最近7条）', 52, curY + 38);

    if (shownRows.length === 0) {
      ctx.fillStyle = '#B7ABA4';
      ctx.font = '24px "PingFang SC", "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('本周期暂无每日记录', W / 2, curY + 80);
    } else {
      let rowY = curY + 70;
      shownRows.forEach((d) => {
        fillRoundRect(ctx, 48, rowY, W - 96, 46, 12, '#FCF9F7');
        ctx.textAlign = 'left';
        ctx.fillStyle = '#3D312B';
        ctx.font = 'bold 21px "PingFang SC", "Noto Sans SC", sans-serif';
        ctx.fillText(`${d.mmdd} ${d.shortLabel}`, 64, rowY + 24);

        const detail = `奶${d.summary.totalMilk}ml · 睡${d.summary.totalSleepText} · 尿裤小${d.summary.peeCount}/大${d.summary.poopCount} · ${d.temperature}°C`;
        ctx.fillStyle = '#6E5E56';
        ctx.font = '20px "PingFang SC", "Noto Sans SC", sans-serif';
        ctx.fillText(truncateText(ctx, detail, W - 270), 205, rowY + 24);

        rowY += 56;
      });
    }

    curY += rowsHeight + 44;

    ctx.textAlign = 'center';
    ctx.fillStyle = '#B7ABA4';
    ctx.font = '22px "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.fillText('—— 用心记录每一次成长 · 开心成长记录 ——', W / 2, curY);

    return canvas.toDataURL('image/png', 1.0);
  }

  async function generateTimelinePosterDataUrl(options) {
    const { profile, daysSinceBirth, ageDetail, items } = options;
    const W = 750;
    const shown = (items || []).slice(0, 10);

    // 预加载前 10 条里的照片
    const loadedImgs = await Promise.all(
      shown.map((it) => (it.imageUrl ? loadImage(it.imageUrl) : Promise.resolve(null)))
    );

    // 预计算每张时间轴卡片高度
    const mCanvas = document.createElement('canvas');
    const mCtx = mCanvas.getContext('2d');
    mCtx.font = '21px "PingFang SC", "Noto Sans SC", sans-serif';

    const cardLayouts = shown.map((it, idx) => {
      const lines = it.body ? wrapLines(mCtx, it.body, W - 150, 3) : [];
      const hasImg = !!loadedImgs[idx];
      let h = 92;
      if (it.badges && it.badges.length) h += 34;
      if (lines.length) h += lines.length * 30 + 8;
      if (hasImg) h += 240;
      return { lines, hasImg, h };
    });

    const totalListH = cardLayouts.reduce((s, c) => s + c.h + 18, 0) || 120;
    const H = 290 + totalListH + 90;

    const dpr = 2;
    const canvas = document.createElement('canvas');
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#FFFBF7';
    ctx.fillRect(0, 0, W, H);

    // 顶部头图
    const headerGrad = ctx.createLinearGradient(0, 0, W, 240);
    headerGrad.addColorStop(0, '#FF9E80');
    headerGrad.addColorStop(1, '#FF704D');
    fillRoundRect(ctx, 28, 28, W - 56, 206, 30, headerGrad);

    const avatarImg = await loadImage(profile.avatarUrl);
    const avX = 60;
    const avY = 82;
    const avS = 96;
    ctx.save();
    ctx.beginPath();
    ctx.arc(avX + avS / 2, avY + avS / 2, avS / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = profile.gender === '女宝宝' ? '#FFE8F1' : '#E3F3FF';
    ctx.fill();
    ctx.clip();
    if (avatarImg) {
      const sc = Math.max(avS / avatarImg.width, avS / avatarImg.height);
      const dw = avatarImg.width * sc;
      const dh = avatarImg.height * sc;
      ctx.drawImage(avatarImg, avX + (avS - dw) / 2, avY + (avS - dh) / 2, dw, dh);
    } else {
      ctx.font = '44px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#3D312B';
      ctx.fillText(profile.avatarEmoji || (profile.gender === '女宝宝' ? '👧' : '👶'), avX + avS / 2, avY + avS / 2 + 2);
    }
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = 'bold 24px "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.fillText('开心成长记录 · 成长纪念册', 178, 92);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 36px "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.fillText(`${profile.name || '开心'}的成长时间轴`, 178, 138);

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '23px "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.fillText(`出生第 ${daysSinceBirth} 天 · ${ageDetail || ''}`, 178, 182);

    // 竖向时间轴线
    let curY = 264;
    if (!shown.length) {
      ctx.fillStyle = '#B7ABA4';
      ctx.font = '24px "PingFang SC", "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('暂无成长时间轴内容', W / 2, curY + 50);
    } else {
      ctx.strokeStyle = '#F2D6C9';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(52, curY + 24);
      ctx.lineTo(52, curY + totalListH - 24);
      ctx.stroke();

      shown.forEach((it, idx) => {
        const lay = cardLayouts[idx];
        const dotColor = it.type === 'milestone' ? '#F5A623' : it.type === 'weight' ? '#2B9D74' : it.type === 'vaccine' ? '#3688E6' : '#FF7452';
        ctx.fillStyle = dotColor;
        ctx.beginPath();
        ctx.arc(52, curY + 28, 10, 0, Math.PI * 2);
        ctx.fill();

        const cx = 80;
        const cw = W - 108;
        fillRoundRect(ctx, cx, curY, cw, lay.h, 20, '#FFFFFF', '#F2E4DC', 2);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#9B8E87';
        ctx.font = '20px "PingFang SC", "Noto Sans SC", sans-serif';
        ctx.fillText(`${it.date}${it.ageText ? ' · ' + it.ageText : ''}`, cx + 20, curY + 28);

        ctx.fillStyle = '#3D312B';
        ctx.font = 'bold 25px "PingFang SC", "Noto Sans SC", sans-serif';
        ctx.fillText(truncateText(ctx, it.title, cw - 40), cx + 20, curY + 62);

        let iy = curY + 90;
        if (it.badges && it.badges.length) {
          ctx.fillStyle = dotColor;
          ctx.font = 'bold 20px "PingFang SC", "Noto Sans SC", sans-serif';
          ctx.fillText(truncateText(ctx, it.badges.join(' · '), cw - 40), cx + 20, iy + 6);
          iy += 34;
        }
        if (lay.lines.length) {
          ctx.fillStyle = '#5A4B44';
          ctx.font = '21px "PingFang SC", "Noto Sans SC", sans-serif';
          lay.lines.forEach((ln) => {
            ctx.fillText(ln, cx + 20, iy + 8);
            iy += 30;
          });
          iy += 8;
        }
        if (lay.hasImg) {
          const img = loadedImgs[idx];
          const iw = cw - 40;
          const ih = 224;
          ctx.save();
          drawRoundRect(ctx, cx + 20, iy, iw, ih, 14);
          ctx.clip();
          const sc = Math.max(iw / img.width, ih / img.height);
          const dw = img.width * sc;
          const dh = img.height * sc;
          ctx.drawImage(img, cx + 20 + (iw - dw) / 2, iy + (ih - dh) / 2, dw, dh);
          ctx.restore();
        }

        curY += lay.h + 18;
      });
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#B7ABA4';
    ctx.font = '22px "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.fillText('—— 珍藏成长的每一刻 · 开心成长记录 ——', W / 2, H - 36);

    return canvas.toDataURL('image/png', 1.0);
  }

  global.KaixinPoster = {
    generatePosterDataUrl,
    generateTimelinePosterDataUrl
  };
})(window);
