
    const STORAGE_KEY = 'ftth_iq_poles_radar_v17_instant_jump_fat_clean';
    const THEME_STORAGE_KEY = 'ftth_iq_theme_mode';

    const DEFAULT_DATA = {"pages": [{"code": "alhil", "label": "صفحة alhil (علي عباس عبد داخل — 908 مشترك)", "portalUrl": "https://admin.ftth.iq", "zone": "الديوانية - زونات FDW0175 / FDW0176 / FDW0177 / FDW0178"}, {"code": "hle", "label": "صفحة hle (احمد عباس عبد داخل — 72 مشترك)", "portalUrl": "https://admin.ftth.iq", "zone": "الديوانية - معرف الوكيل 28570 (72 مشترك)"}], "poles": [], "subscribers": [], "authConfig": {"requireLoginOnStart": true, "adminUsername": "admin", "adminPin": "", "adminName": "المدير العام"}, "staffUsers": []};

    let state = {
      pages: [],
      poles: [],
      subscribers: [],
      authConfig: {
        requireLoginOnStart: false,
        adminUsername: 'admin',
        adminPin: '',
        adminName: 'المدير العام (منتظر)'
      },
      staffUsers: [],
      currentUser: {
        role: 'admin',
        name: 'المدير العام (منتظر)',
        username: 'admin',
        allowedZone: 'all',
        permissions: {
          viewPolesAndPower: true,
          retestOpticalPower: true,
          viewSubscriberDetails: true,
          editSubscribers: true,
          editPoles: true,
          managePagesAndExport: true
        }
      },
      currentView: 'poles',
      accountFilter: 'all',
      zoneFilter: 'all',
      poleSearchQuery: '',
      poleFilter: 'pole-001',
      statusFilter: 'all',
      sortBy: 'pole_asc',
      searchQuery: ''
    };

    function loadState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
        if (parsed && parsed.mode === 'fat_power_single' && Array.isArray(parsed.results)) {
          let upd = 0;
          parsed.results.forEach(r => {
            const sub = state.subscribers.find(s =>
              (r.subId && String(s.subId) === String(r.subId)) ||
              (r.username && String(s.username).toUpperCase() === String(r.username).toUpperCase())
            );
            if (sub) {
              sub.rxPower = (r.rxPower !== null && r.rxPower !== undefined && !isNaN(Number(r.rxPower))) ? Number(Number(r.rxPower).toFixed(2)) : -35.0;
              sub.isRealPower = true;
              if (r.ontStatus) sub.ontStatus = String(r.ontStatus);
              sub.lastUpdated = `بور حقيقي مباشر (${parsed.syncedAt || 'الآن'})`;
              upd++;
            }
          });
          saveState();
          renderAll();
          if (activeCleanupPoleId) renderCabinetCleanupModal();
          showToast(`⚡ تم تحديث البور الحقيقي لـ ${upd} مشترك في ${parsed.fat || 'الفات'}!`);
          return;
        }
          if (Array.isArray(parsed.poles) && Array.isArray(parsed.subscribers)) {
            state.pages = Array.isArray(parsed.pages) && parsed.pages.length
              ? parsed.pages
              : JSON.parse(JSON.stringify(DEFAULT_DATA.pages));
            state.poles = parsed.poles;
            state.subscribers = parsed.subscribers;
            state.authConfig = parsed.authConfig || JSON.parse(JSON.stringify(DEFAULT_DATA.authConfig));
            state.staffUsers = Array.isArray(parsed.staffUsers)
              ? parsed.staffUsers
              : JSON.parse(JSON.stringify(DEFAULT_DATA.staffUsers || []));
            if (state.poles.length && !state.poles.some(p => p.id === state.poleFilter)) {
              state.poleFilter = state.poles[0].id;
            }
            return;
          }
        }
      } catch (e) {
        // Ignore storage errors
      }
      state.pages = JSON.parse(JSON.stringify(DEFAULT_DATA.pages));
      state.poles = JSON.parse(JSON.stringify(DEFAULT_DATA.poles));
      state.subscribers = JSON.parse(JSON.stringify(DEFAULT_DATA.subscribers));
      state.authConfig = JSON.parse(JSON.stringify(DEFAULT_DATA.authConfig || {
        requireLoginOnStart: false,
        adminUsername: 'admin',
        adminPin: '',
        adminName: 'المدير العام (منتظر)'
      }));
      state.staffUsers = JSON.parse(JSON.stringify(DEFAULT_DATA.staffUsers || []));
      state.poleFilter = state.poles[0] ? state.poles[0].id : 'all';
    }

    function saveState() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
          pages: state.pages,
          poles: state.poles,
          subscribers: state.subscribers,
          authConfig: state.authConfig,
          staffUsers: state.staffUsers
        }));
      } catch (e) {
        // Ignore
      }
    }

    function hasPerm(permKey) {
      if (!state.currentUser || state.currentUser.role === 'admin') return true;
      return Boolean(state.currentUser.permissions && state.currentUser.permissions[permKey]);
    }

    function showToast(msg) {
      /* toast moved to top */
      const box = document.getElementById('toast-box');
      const text = document.getElementById('toast-text');
      text.textContent = msg;
      box.classList.remove('hidden');
      clearTimeout(window._toastTimer);
      window._toastTimer = setTimeout(() => {
        box.classList.add('hidden');
      }, 3200);
    }

    function getPowerCategory(rxPower, status) {
      if (status === 'los' || rxPower <= -30) {
        return {
          key: 'los',
          label: 'قطع ضوئي (LOS)',
          badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
          barColor: 'bg-rose-500',
          textColor: 'text-rose-600'
        };
      }
      if (rxPower <= -27.0) {
        return {
          key: 'critical',
          label: 'بور حرج جداً',
          badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
          barColor: 'bg-rose-500',
          textColor: 'text-rose-600'
        };
      }
      if (rxPower <= -24.1) {
        return {
          key: 'weak',
          label: 'بور ضعيف (تحذير)',
          badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
          barColor: 'bg-amber-500',
          textColor: 'text-amber-600'
        };
      }
      return {
        key: 'good',
        label: 'بور ممتاز / طبيعي',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        barColor: 'bg-emerald-500',
        textColor: 'text-emerald-600'
      };
    }

    function cycleSubscriberStatus(subId, event) {
      if (event) event.stopPropagation();
      const sub = state.subscribers.find(s => s.id === subId);
      if (!sub) return;
      if (sub.status === 'online') {
        sub.status = 'los';
        sub.rxPower = -35.0;
        sub.lastSeen = 'طافي / قطع (تم التحديث يدوياً)';
      } else if (sub.status === 'los') {
        sub.status = 'power_off';
        sub.lastSeen = 'طافي كهرباء (تم التحديث يدوياً)';
      } else {
        sub.status = 'online';
        if (Number(sub.rxPower) <= -30) sub.rxPower = -19.5;
        sub.lastSeen = 'شغال (تم التحديث يدوياً)';
      }
      sub.lastUpdated = 'الآن • تحديث سريع';
      saveState();
      renderAll();
      const label = sub.status === 'online' ? '🟢 شغال (Online)' : sub.status === 'los' ? '🔴 طافي / قطع (LOS)' : '🔌 طافي كهرباء';
      showToast(`تم تغيير حالة "${sub.name}" إلى: ${label}`);
    }

    function getStatusBadge(sub) {
      const clickAttr = `onclick="cycleSubscriberStatus('${sub.id}', event)" title="اضغط لتغيير حالة المشترك فوراً (شغال ⇄ طافي ⇄ طافي كهرباء)"`;
      if (sub.status === 'online') {
        return `<button type="button" ${clickAttr} class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-pointer hover:opacity-80 transition"><span class="w-2 h-2 rounded-full bg-emerald-500"></span>شغال Online ↻</button>`;
      }
      if (sub.status === 'power_off') {
        return `<button type="button" ${clickAttr} class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-slate-100 text-slate-700 border border-slate-300 cursor-pointer hover:opacity-80 transition"><span class="w-2 h-2 rounded-full bg-slate-400"></span>طافي كهرباء ↻</button>`;
      }
      return `<button type="button" ${clickAttr} class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-rose-50 text-rose-700 border border-rose-200 cursor-pointer hover:opacity-80 transition"><span class="w-2 h-2 rounded-full bg-rose-500"></span>طافي / قطع LOS ↻</button>`;
    }

    function computePoleStats(pole) {
      const poleSubs = state.subscribers.filter(s => s.poleId === pole.id && (state.accountFilter === 'all' || s.account === state.accountFilter));
      const onlineCount = poleSubs.filter(s => s.status === 'online').length;
      const pwrOffCount = poleSubs.filter(s => s.status === 'power_off').length;
      const losCount = poleSubs.filter(s => s.status === 'los').length;
      const weakCount = poleSubs.filter(s => s.status !== 'los' && Number(s.rxPower) <= -24.5).length;

      const validPowerSubs = poleSubs.filter(s => s.status !== 'los' && Number(s.rxPower) > -33);
      const powers = validPowerSubs.map(s => Number(s.rxPower));
      const avgRx = powers.length ? (powers.reduce((a, b) => a + b, 0) / powers.length) : null;
      const maxRx = powers.length ? Math.max(...powers) : null;
      const minRx = powers.length ? Math.min(...powers) : null;
      const deltaRx = (maxRx !== null && minRx !== null) ? Math.abs(maxRx - minRx) : 0;

      let healthStatus = 'good';
      let diagnosisText = 'العمود مستقر 100% — جميع البورتات ضمن البور القياسي الممتاز.';
      if (powers.length >= 2 && avgRx <= -25.0) {
        healthStatus = 'critical';
        diagnosisText = `ضعف عام بالعمود (معدل البور ${avgRx.toFixed(1)} dBm) — افحص السبلتر الرئيسي أو لحام الكيبل المغذي للعمود.`;
      } else if (losCount > 0 || weakCount > 0) {
        healthStatus = 'warning';
        diagnosisText = `السبلتر الرئيسي للعمود سليم (${avgRx !== null ? avgRx.toFixed(1) + ' dBm' : '—'})، ولكن يوجد عطل فردي في ${losCount + weakCount} بورت (كيبل دروب المشترك).`;
      }

      return {
        poleSubs,
        totalSubs: poleSubs.length,
        freePorts: Math.max(0, Number(pole.capacity) - poleSubs.length),
        onlineCount,
        pwrOffCount,
        losCount,
        weakCount,
        avgRx,
        maxRx,
        minRx,
        deltaRx,
        healthStatus,
        diagnosisText
      };
    }


    function getPoleZoneCode(pole) {
      if (pole.zoneCode) return pole.zoneCode;
      const m = (pole.fatCode || pole.zone || '').match(/175|176|177|178/);
      if (m) {
        return m[0] === '178' ? 'FDW0178-3' : `FDW0${m[0]}-2`;
      }
      return 'FDW0177-2';
    }

    function normalizeZoneAndFdt(zRaw, fdtRaw) {
      const combined = `${zRaw || ''} ${fdtRaw || ''}`.toUpperCase();
      if (combined.includes('175')) return { zoneCode: 'FDW0175-2', fdtCode: 'FDW175' };
      if (combined.includes('176')) return { zoneCode: 'FDW0176-2', fdtCode: 'FDW176' };
      if (combined.includes('177')) return { zoneCode: 'FDW0177-2', fdtCode: 'FDW177' };
      if (combined.includes('178')) return { zoneCode: 'FDW0178-3', fdtCode: 'FDW178' };
      return { zoneCode: 'FDW0176-2', fdtCode: 'FDW176' };
    }

    // STRICT FAT-BASED POLE RESOLVER: Assigns subscriber pole strictly from official FAT number (deviceDetails.fat.displayValue), NEVER from username!
    function resolvePoleByOfficialFat(zoneRaw, fatRaw, accountCode = 'alhil') {
      if (fatRaw === undefined || fatRaw === null || fatRaw === '') return null;
      const fatStr = String(fatRaw).trim().toUpperCase();
      const m = fatStr.match(/(\d{1,2})/);
      if (!m) return null;
      const fatNum = parseInt(m[1], 10);
      if (!fatNum || fatNum < 1 || fatNum > 99) return null;
      const { zoneCode, fdtCode } = normalizeZoneAndFdt(zoneRaw, fatStr);
      let pole = state.poles.find(p => getPoleZoneCode(p) === zoneCode && Number(p.poleNumRaw) === fatNum);
      if (!pole) {
        const newId = 'pole-' + String(state.poles.length + 1).padStart(3, '0');
        const fatCode = `${fdtCode}-${String(fatNum).padStart(2, '0')}`;
        pole = {
          id: newId,
          poleNumber: `عمود ${String(fatNum).padStart(2, '0')} (${fdtCode})`,
          poleNumRaw: fatNum,
          fatNumber: fatNum,
          fdtCode: fdtCode,
          zoneCode: zoneCode,
          fatCode: fatCode,
          officialFat: `FAT${fatNum}`,
          zone: `الديوانية - زون ${zoneCode}`,
          oltPort: `${fdtCode} / PON-${zoneCode.split('-').pop()}`,
          capacity: 16,
          account: accountCode || 'alhil',
          notes: `بوكس FAT${fatNum} (${fatCode}) ضمن زون ${zoneCode}`
        };
        state.poles.push(pole);
      }
      return pole;
    }

    function matchesPoleQuickSearch(pole, rawQuery) {
      const q = (rawQuery || '').trim().toLowerCase();
      if (!q) return true;
      const numStr = pole.poleNumRaw !== undefined ? String(pole.poleNumRaw) : '';
      const paddedNum = numStr ? numStr.padStart(2, '0') : '';
      const ofat = (pole.officialFat || (numStr ? 'FAT' + numStr : '')).toLowerCase();
      const ofatPadded = numStr ? ('fat' + paddedNum) : '';
      const hay = `${ofat} ${ofatPadded} فات ${numStr} فات${numStr} ${pole.poleNumber} ${pole.fatCode} ${pole.zone} ${numStr} ${paddedNum}`.toLowerCase();
      if (/^\d+$/.test(q)) {
        return numStr === String(Number(q)) || paddedNum === q;
      }
      const fatQueryMatch = q.match(/^(?:fat|فات)\s*0*(\d{1,2})$/i);
      if (fatQueryMatch) {
        return numStr === String(Number(fatQueryMatch[1]));
      }
      return hay.includes(q);
    }

    function poleHasAccount(pole, acct) {
      if (!acct || acct === 'all') return true;
      if (pole.account === acct) return true;
      if (Array.isArray(pole.accounts) && pole.accounts.includes(acct)) return true;
      return state.subscribers.some(s => s.poleId === pole.id && s.account === acct);
    }

    function getFilteredPolesForSidebar() {
      const lockedZone = (state.currentUser && state.currentUser.role !== 'admin' && state.currentUser.allowedZone && state.currentUser.allowedZone !== 'all')
        ? state.currentUser.allowedZone
        : null;
      return state.poles.filter(p => {
        if (state.accountFilter !== 'all' && !poleHasAccount(p, state.accountFilter)) return false;
        if (lockedZone && getPoleZoneCode(p) !== lockedZone) return false;
        if (state.zoneFilter !== 'all' && getPoleZoneCode(p) !== state.zoneFilter) return false;
        if (state.poleSearchQuery && !matchesPoleQuickSearch(p, state.poleSearchQuery)) return false;
        if (state.statusFilter !== 'all' || state.searchQuery) {
          const pSubs = state.subscribers.filter(s => s.poleId === p.id && matchesSubFilter(s, true));
          if (pSubs.length === 0) return false;
        }
        return true;
      });
    }

    function selectZoneFilter(zoneCode) {
      state.zoneFilter = zoneCode;
      const matching = getFilteredPolesForSidebar();
      if (matching.length) {
        state.poleFilter = matching[0].id;
      } else {
        state.poleFilter = 'all';
      }
      const sel = document.getElementById('pole-filter');
      if (sel) sel.value = state.poleFilter;
      renderAll();
      if (zoneCode === 'all') {
        showToast('تم عرض جميع الزونات والأعمدة');
      } else {
        showToast(`تم فتح ${zoneCode} — يعرض ${matching.length} عموداً`);
      }
    }

    function handleDirectPoleSearch(val) {
      state.poleSearchQuery = (val || '').trim();
      if (state.poleSearchQuery && state.statusFilter !== 'all') {
        state.statusFilter = 'all';
        const sel = document.getElementById('status-filter');
        if (sel) sel.value = 'all';
      }
      const dInp = document.getElementById('direct-pole-search-input');
      const mInp = document.getElementById('mobile-pole-search-input');
      if (dInp && dInp.value !== val) dInp.value = val;
      if (mInp && mInp.value !== val) mInp.value = val;
      const clearBtn = document.getElementById('clear-pole-search-btn');
      if (clearBtn) {
        if (state.poleSearchQuery) clearBtn.classList.remove('hidden');
        else clearBtn.classList.add('hidden');
      }
      const matching = getFilteredPolesForSidebar();
      let bestPole = null;
      if (matching.length) {
        const q = state.poleSearchQuery;
        bestPole = matching[0];
        const numMatch = q.match(/^(?:fat|فات)?\s*0*(\d{1,2})$/i);
        if (numMatch) {
          const exact = matching.find(p => Number(p.poleNumRaw) === Number(numMatch[1]));
          if (exact) bestPole = exact;
        }
        state.poleFilter = bestPole.id;
      }
      renderZoneIconsBar();
      populatePoleFilterDropdown();
      renderPoleSelectorSidebar();
      renderPolesGrid();
      renderSubscribersTable();
    }

    function handleDirectPoleSearchKeydown(e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        const matching = getFilteredPolesForSidebar();
        if (matching.length) {
          const q = (state.poleSearchQuery || '').trim();
          let best = matching[0];
          const numMatch = q.match(/^(?:fat|فات)?\s*0*(\d{1,2})$/i);
          if (numMatch) {
            const exact = matching.find(p => Number(p.poleNumRaw) === Number(numMatch[1]));
            if (exact) best = exact;
          }
          jumpDirectlyToFatPole(best.id);
        }
      }
    }

    function clearDirectPoleSearch() {
      const inp = document.getElementById('direct-pole-search-input');
      if (inp) inp.value = '';
      handleDirectPoleSearch('');
    }

    function renderZoneIconsBar() {
      const grid = document.getElementById('zones-icons-grid');
      const badge = document.getElementById('active-zone-summary-badge');
      const panelLbl = document.getElementById('zones-panel-active-label');
      const subTitle = document.getElementById('sidebar-zone-subtitle');
      if (!grid) return;

      const acctPoles = state.poles.filter(p => poleHasAccount(p, state.accountFilter));
      const acctSubs = state.subscribers.filter(s => state.accountFilter === 'all' || s.account === state.accountFilter);

      const zoneDefs = [
        {
          code: 'all',
          title: 'كل الزونات (الإجمالي)',
          circleCls: 'lux-circle-emerald',
          numColor: '#4ade80',
          svg: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path stroke-linecap="round" d="M3.6 9h16.8M3.6 15h16.8M12 3a15 15 0 010 18M12 3a15 15 0 000 18"/></svg>`
        },
        {
          code: 'FDW0175-2',
          title: 'قاطع زون FDW175',
          circleCls: 'lux-circle-emerald',
          numColor: '#4ade80',
          svg: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M5 12.55a11 11 0 0114.08 0M8.53 16.11a6 6 0 016.95 0"/><circle cx="12" cy="20" r="1.5" fill="currentColor"/></svg>`
        },
        {
          code: 'FDW0176-2',
          title: 'قاطع زون FDW176',
          circleCls: 'lux-circle-amber',
          numColor: '#fbbf24',
          svg: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>`
        },
        {
          code: 'FDW0177-2',
          title: 'قاطع زون FDW177',
          circleCls: 'lux-circle-purple',
          numColor: '#c084fc',
          svg: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>`
        },
        {
          code: 'FDW0178-3',
          title: 'قاطع زون FDW178',
          circleCls: 'lux-circle-rose',
          numColor: '#f87171',
          svg: `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>`
        }
      ];

      const rowsHTML = zoneDefs.map(z => {
        const zPoles = z.code === 'all' ? acctPoles : acctPoles.filter(p => getPoleZoneCode(p) === z.code);
        const zPoleIds = new Set(zPoles.map(p => p.id));
        const zSubs = z.code === 'all' ? acctSubs : acctSubs.filter(s => zPoleIds.has(s.poleId));
        const onlineCnt = zSubs.filter(s => s.status === 'online').length;
        const offlineCnt = zSubs.length - onlineCnt;
        const isActive = state.zoneFilter === z.code;

        const rowActiveStyle = isActive
          ? 'background: rgba(16, 185, 129, 0.14); border-color: rgba(52, 211, 153, 0.48);'
          : '';

        return `
          <div onclick="selectZoneFilter('${z.code}')" class="lux-status-row" style="${rowActiveStyle}" title="اضغط لعرض أعمدة ومشتركي ${z.title}">
            <div class="flex items-center gap-3.5 min-w-0">
              <span class="lux-circle-icon ${z.circleCls}">${z.svg}</span>
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span class="text-sm sm:text-base font-black text-white truncate">${z.title}</span>
                  ${isActive ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500 text-slate-950">مفعل</span>` : ''}
                </div>
                <div class="text-[11px] text-slate-400 font-semibold truncate mt-0.5">
                  <span class="text-slate-300 font-mono font-bold">${zPoles.length}</span> عمود FAT • <span class="text-emerald-400 font-mono font-bold">${onlineCnt}</span> نشط • <span class="text-rose-400 font-mono font-bold">${offlineCnt}</span> منتهي
                </div>
              </div>
            </div>

            <div class="flex items-center gap-3 shrink-0">
              <span class="hidden sm:inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white/5 text-slate-300 border border-white/10">${zPoles.length} عمود</span>
              <span class="text-xl sm:text-2xl font-black font-mono" style="color: ${z.numColor};">${zSubs.length}</span>
              <svg class="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"/></svg>
            </div>
          </div>
        `;
      }).join('');

      const activePoles = state.zoneFilter === 'all' ? acctPoles : acctPoles.filter(p => getPoleZoneCode(p) === state.zoneFilter);
      const activeIds = new Set(activePoles.map(p => p.id));
      const activeSubs = state.zoneFilter === 'all' ? acctSubs : acctSubs.filter(s => activeIds.has(s.poleId));
      const activeOnline = activeSubs.filter(s => s.status === 'online').length;
      const activeOffline = activeSubs.length - activeOnline;
      const circum = 477.52;
      const onArc = Math.round((activeOnline / Math.max(1, activeSubs.length)) * circum);
      const offArc = Math.max(0, Math.round((activeOffline / Math.max(1, activeSubs.length)) * circum));
      const curZoneTitle = state.zoneFilter === 'all' ? 'كل الزونات' : `زون ${state.zoneFilter}`;

      grid.innerHTML = `
        <div class="md:col-span-7 space-y-2">
          ${rowsHTML}
        </div>
        <div class="md:col-span-5 flex flex-col items-center justify-center">
          <div class="relative w-48 h-48 sm:w-52 sm:h-52 flex items-center justify-center">
            <svg class="w-full h-full -rotate-90 transform" viewBox="0 0 200 200">
              <circle cx="100" cy="100" r="76" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="18" />
              <circle cx="100" cy="100" r="76" fill="none" stroke="#4ade80" stroke-width="18" stroke-linecap="round" stroke-dasharray="${onArc} ${circum}" stroke-dashoffset="0" style="filter: drop-shadow(0 0 8px rgba(74, 222, 128, 0.3));" />
              <circle cx="100" cy="100" r="76" fill="none" stroke="#ef4444" stroke-width="18" stroke-linecap="round" stroke-dasharray="${offArc} ${circum}" stroke-dashoffset="-${onArc}" style="filter: drop-shadow(0 0 8px rgba(239, 68, 68, 0.4));" />
            </svg>
            <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span class="text-4xl font-black font-mono leading-none" style="color: #4ade80;">${activePoles.length}</span>
              <span class="text-sm font-extrabold text-slate-200 mt-1">عمود FAT</span>
              <span class="text-[11px] font-mono font-bold text-amber-400 mt-1">${curZoneTitle}</span>
            </div>
          </div>
        </div>
      `;

      if (badge) {
        badge.textContent = `${curZoneTitle} (${activePoles.length} عموداً • ${activeSubs.length} مشترك)`;
      }
      if (panelLbl) {
        panelLbl.textContent = `${curZoneTitle}: ${activePoles.length} عمود • ${activeSubs.length} مشترك`;
      }
      if (subTitle) {
        subTitle.textContent = state.poleSearchQuery
          ? `نتائج البحث عن عمود "${state.poleSearchQuery}": ${getFilteredPolesForSidebar().length} عمود`
          : (state.zoneFilter === 'all' ? `إجمالي الأعمدة: ${activePoles.length} عموداً` : `أعمدة زون ${state.zoneFilter}: ${activePoles.length} عموداً`);
      }
    }

    function matchesSubFilter(sub, ignorePoleFilter = false) {
      if (state.accountFilter !== 'all' && sub.account !== state.accountFilter) return false;
      if (state.zoneFilter !== 'all') {
        const poleObj = state.poles.find(p => p.id === sub.poleId);
        if (poleObj && getPoleZoneCode(poleObj) !== state.zoneFilter) return false;
      }
      if (!ignorePoleFilter && state.poleFilter !== 'all' && sub.poleId !== state.poleFilter) return false;

      if (state.statusFilter === 'online' && sub.status !== 'online') return false;
      if (state.statusFilter === 'offline' && sub.status === 'online') return false;
      if (state.statusFilter === 'power_off' && sub.status !== 'power_off') return false;
      if (state.statusFilter === 'los' && sub.status !== 'los') return false;
      if (state.statusFilter === 'weak_power' && !(sub.rxPower <= -24.5 || sub.status === 'los')) return false;

      if (state.searchQuery) {
        const q = state.searchQuery.trim().toLowerCase();
        const pole = state.poles.find(p => p.id === sub.poleId);
        const fnum = sub.fatNumber || (pole && pole.poleNumRaw) || '';
        const ofat = (sub.officialFat || (pole && pole.officialFat) || (fnum ? 'FAT' + fnum : '')).toLowerCase();
        // If query is explicitly a FAT number (e.g. "FAT42", "fat 42", "فات 42", "FDW176-42"), match strictly against the subscriber's official FAT & pole, NEVER username!
        const fatMatch = q.match(/^(?:fat|فات)[\s-]*0*(\d{1,2})$/i);
        if (fatMatch) {
          return String(fnum) === String(Number(fatMatch[1]));
        }
        const fdwFatMatch = q.match(/^(?:fdw|fwd)0?(17\d)[\s-]+0*(\d{1,2})$/i);
        if (fdwFatMatch) {
          const zDigit = fdwFatMatch[1];
          const targetFatNum = String(Number(fdwFatMatch[2]));
          const subZone = String(sub.zoneCode || (pole && pole.zoneCode) || '').toLowerCase();
          return subZone.includes(zDigit) && String(fnum) === targetFatNum;
        }
        const suffixCode = String(sub.portLabel || (sub.username && sub.username.includes('-') ? sub.username.split('-').pop() : '') || '').toLowerCase();
        const hay = `${sub.name} ${ofat} فات${fnum} ${sub.subId || ''} ${sub.phone || ''} ${sub.sn || ''} ${suffixCode} ${sub.username || ''} b${sub.port} p${sub.port} ${pole ? pole.poleNumber + ' ' + pole.fatCode + ' ' + pole.zone : ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }

    function renderAccountControls() {
      const extraSpan = document.getElementById('extra-account-buttons');
      const customPages = state.pages.filter(p => p.code !== 'hle' && p.code !== 'alhil');
      extraSpan.innerHTML = customPages.map(p => {
        const active = state.accountFilter === p.code;
        return `<button type="button" onclick="setAccountFilter('${p.code}')" class="px-3 py-1.5 rounded-lg font-bold ${active ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-700 hover:bg-white'} transition">${p.label}</button>`;
      }).join('');

      const cAll = document.getElementById('main-cnt-acct-all');
      const cAlhil = document.getElementById('main-cnt-acct-alhil');
      const cHle = document.getElementById('main-cnt-acct-hle');
      if (cAll) cAll.textContent = state.subscribers.length;
      if (cAlhil) cAlhil.textContent = state.subscribers.filter(s => s.account === 'alhil').length;
      if (cHle) cHle.textContent = state.subscribers.filter(s => s.account === 'hle').length;

      ['all', 'hle', 'alhil'].forEach(k => {
        const btn = document.getElementById(`acct-${k}`);
        if (btn) {
          btn.className = (k === state.accountFilter)
            ? 'px-3 py-1.5 rounded-lg font-extrabold bg-blue-600 text-white shadow-sm transition'
            : 'px-3 py-1.5 rounded-lg font-bold text-slate-700 hover:bg-white transition';
        }
        const mbtn = document.getElementById(`main-acct-${k}`);
        if (mbtn) {
          mbtn.className = (k === state.accountFilter)
            ? 'px-3 py-1 rounded-full font-black bg-emerald-500 text-slate-950 shadow-sm transition'
            : 'px-3 py-1 rounded-full font-bold text-slate-300 hover:text-white transition';
        }
      });

      const accountOptionsHTML = state.pages.map(p => `<option value="${p.code}">${p.label} (${p.code})</option>`).join('');
      const poleAcct = document.getElementById('pole-account-input');
      const subAcct = document.getElementById('sub-account-input');
      const pasteAcct = document.getElementById('paste-target-account');
      if (poleAcct) poleAcct.innerHTML = accountOptionsHTML;
      if (subAcct) subAcct.innerHTML = accountOptionsHTML;
      if (pasteAcct) pasteAcct.innerHTML = accountOptionsHTML;

      const pastePole = document.getElementById('paste-target-pole');
      if (pastePole) {
        pastePole.innerHTML = `<option value="auto">+ إنشاء عمود جديد تلقائياً</option>` +
          state.poles.map(p => `<option value="${p.id}">${p.poleNumber} — ${p.fatCode} (${p.account})</option>`).join('');
      }
    }

    function getIraqTodayDateStrings() {
      const now = new Date();
      const fmt = d => {
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
      };
      const t0 = fmt(now);
      const d1 = new Date(now.getTime() + 86400000);
      const d2 = new Date(now.getTime() + 2 * 86400000);
      return [t0, fmt(d1), fmt(d2)];
    }

    function getRemainingDaysInfo(sub) {
      if (!sub) return { text: '', shortText: '', tone: 'neutral', days: null };
      const expShort = String(sub.expires || '').slice(0, 10).trim();
      const expIso = String(sub.expiresIso || '').trim();
      if (!expShort || expShort === 'منتهي') {
        return { text: 'منتهي الصلاحية', shortText: 'منتهي', tone: 'expired', days: -1 };
      }

      let expMs = NaN;
      if (expIso) {
        expMs = Date.parse(expIso);
      }
      if (isNaN(expMs) && /^\d{4}-\d{2}-\d{2}$/.test(expShort)) {
        // End of day in Iraq time (+03:00)
        expMs = Date.parse(expShort + 'T23:59:59+03:00');
      }
      if (isNaN(expMs)) {
        return { text: '', shortText: '', tone: 'neutral', days: null };
      }

      const diffMs = expMs - Date.now();
      if (diffMs <= 0 || sub.status !== 'online') {
        const daysAgo = Math.floor(Math.abs(diffMs) / 86400000);
        if (diffMs <= 0 && daysAgo >= 1) {
          return { text: `منتهي منذ ${daysAgo} يوم`, shortText: `منتهي (${daysAgo}ي)`, tone: 'expired', days: -daysAgo };
        }
        return { text: 'منتهي الصلاحية', shortText: 'منتهي', tone: 'expired', days: 0 };
      }

      const totalHours = Math.ceil(diffMs / 3600000);
      if (totalHours < 24) {
        const hTxt = totalHours <= 1 ? 'أقل من ساعة' : `${totalHours} ساعة`;
        return { text: `⏳ متبقي ${hTxt}`, shortText: `${totalHours} ساعة`, tone: 'urgent', days: 0 };
      }

      const daysLeft = Math.ceil(diffMs / 86400000);
      let dLabel = `${daysLeft} يوم`;
      if (daysLeft === 1) dLabel = 'يوم واحد';
      else if (daysLeft === 2) dLabel = 'يومين';
      else if (daysLeft >= 3 && daysLeft <= 10) dLabel = `${daysLeft} أيام`;

      if (daysLeft <= 3) {
        return { text: `⚠️ متبقي ${dLabel}`, shortText: `متبقي ${dLabel}`, tone: 'warning', days: daysLeft };
      }
      if (daysLeft <= 7) {
        return { text: `متبقي ${dLabel}`, shortText: `متبقي ${dLabel}`, tone: 'soon', days: daysLeft };
      }
      return { text: `متبقي ${dLabel}`, shortText: `متبقي ${dLabel}`, tone: 'ok', days: daysLeft };
    }

    function renderRemainingDaysBadge(sub, lightMode = false) {
      const info = getRemainingDaysInfo(sub);
      if (!info.text) return '';
      let cls = '';
      if (lightMode) {
        if (info.tone === 'expired') cls = 'bg-rose-100 text-rose-800 border-rose-300';
        else if (info.tone === 'urgent') cls = 'bg-rose-100 text-rose-900 border-rose-400 animate-pulse';
        else if (info.tone === 'warning') cls = 'bg-amber-100 text-amber-900 border-amber-300';
        else if (info.tone === 'soon') cls = 'bg-sky-100 text-sky-900 border-sky-300';
        else cls = 'bg-emerald-100 text-emerald-900 border-emerald-300';
      } else {
        if (info.tone === 'expired') cls = 'bg-rose-500/20 text-rose-300 border-rose-500/40';
        else if (info.tone === 'urgent') cls = 'bg-rose-500/25 text-amber-200 border-rose-400/60 animate-pulse';
        else if (info.tone === 'warning') cls = 'bg-amber-500/20 text-amber-300 border-amber-500/40';
        else if (info.tone === 'soon') cls = 'bg-sky-500/20 text-sky-300 border-sky-500/40';
        else cls = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
      }
      return `<span class="px-2 py-0.5 rounded-full text-[10px] font-sans font-black border ${cls}">${info.text}</span>`;
    }

    function applyRealtimeExpiryEngine() {
      const nowMs = Date.now();
      const todayStr = getIraqTodayDateStrings()[0];
      let newlyFlippedOffline = 0;

      state.subscribers.forEach(s => {
        const expShort = String(s.expires || '').slice(0, 10);
        if (!expShort || expShort === 'منتهي') return;

        let isPast = false;
        if (s.expiresIso) {
          const expMs = Date.parse(s.expiresIso);
          if (!isNaN(expMs) && expMs <= nowMs) isPast = true;
        }
        if (!isPast && /^\d{4}-\d{2}-\d{2}$/.test(expShort) && expShort < todayStr) {
          isPast = true;
        }

        if (isPast && s.status === 'online') {
          s.status = 'los';
          s.subStatus = 'Expired';
          s.hasActiveSession = false;
          s.isRecentlyExpired = true;
          s.ipAddress = '';
          s.rxPower = -35.0;
          s.lastSeen = `🔴 انتهى الاشتراك تلقائياً بتاريخ (${expShort})`;
          s.lastUpdated = `منتهي (${expShort})`;
          newlyFlippedOffline++;
        }
      });

      return newlyFlippedOffline;
    }

    function updateKPIs() {
      const visiblePoles = getFilteredPolesForSidebar();
      const visibleSubs = state.subscribers.filter(s => {
        if (state.accountFilter !== 'all' && s.account !== state.accountFilter) return false;
        if (state.zoneFilter !== 'all' && s.zoneCode !== state.zoneFilter) return false;
        return true;
      });

      const totalCapacity = visiblePoles.reduce((acc, p) => acc + Number(p.capacity || 8), 0);
      const activeSubs = visibleSubs.filter(s => s.status === 'online');
      const onlineNowSubs = visibleSubs.filter(s => s.status === 'online' && s.hasActiveSession !== false);
      const disconnectedNowSubs = visibleSubs.filter(s => s.status === 'online' && s.hasActiveSession === false);
      const expiredSubs = visibleSubs.filter(s => s.status !== 'online');
      const expiringSoonSubs = visibleSubs.filter(s => s.status === 'online' && getIraqTodayDateStrings().includes(String(s.expires || '').slice(0, 10)));
      const noNetSubs = visibleSubs.filter(s => !s.sn || s.sn === 'بدون جهاز ONT' || s.sn === 'HWTC00000000' || (s.status === 'online' && Number(s.rxPower) <= -24.5));

      const validPowerSubs = visibleSubs.filter(s => s.status !== 'los' && s.rxPower > -33);
      const avgPower = validPowerSubs.length
        ? (validPowerSubs.reduce((sum, s) => sum + Number(s.rxPower), 0) / validPowerSubs.length).toFixed(1)
        : '0.0';

      const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

      setTxt('kpi-total-poles', visiblePoles.length);
      setTxt('kpi-ports-usage', `${visibleSubs.length}/${totalCapacity}`);
      setTxt('kpi-free-ports', `${Math.max(0, totalCapacity - visibleSubs.length)} متاح`);
      setTxt('kpi-total-subs', visibleSubs.length);
      setTxt('kpi-avg-power', `${avgPower} dBm`);

      const onlinePct = visibleSubs.length ? Math.round((activeSubs.length / visibleSubs.length) * 100) : 0;
      const expiredPct = visibleSubs.length ? Math.max(0, 100 - onlinePct) : 0;
      setTxt('kpi-online-pct', `${onlinePct}% نشط`);
      setTxt('ring-pct-active', `${onlinePct}%`);
      setTxt('ring-pct-expired', `${expiredPct}%`);

      // Update the 6 rows
      setTxt('ring-cnt-active', activeSubs.length);
      setTxt('ring-cnt-online-now', onlineNowSubs.length);
      setTxt('ring-cnt-disconnected', disconnectedNowSubs.length);
      setTxt('ring-cnt-expired', expiredSubs.length);
      setTxt('ring-cnt-expiring', expiringSoonSubs.length);
      setTxt('ring-cnt-nonet', noNetSubs.length);

      // Update SVG Donut Gauge Arcs (r=82 -> circumference = 515.22)
      const circum = 515.22;
      const total = Math.max(1, visibleSubs.length);
      const activeLen = Math.round((activeSubs.length / total) * circum);
      const expiredLen = Math.max(0, Math.round((expiredSubs.length / total) * circum));
      const activeArc = document.getElementById('donut-active-arc');
      const expiredArc = document.getElementById('donut-expired-arc');
      if (activeArc) {
        activeArc.setAttribute('stroke-dasharray', `${activeLen} ${circum}`);
        activeArc.setAttribute('stroke-dashoffset', '0');
      }
      if (expiredArc) {
        expiredArc.setAttribute('stroke-dasharray', `${expiredLen} ${circum}`);
        expiredArc.setAttribute('stroke-dashoffset', `-${activeLen}`);
      }
    }

    function populatePoleFilterDropdown() {
      const sel = document.getElementById('pole-filter');
      const current = state.poleFilter;
      sel.innerHTML = `<option value="all">عرض كل الأعمدة معاً</option>`;
      state.poles
        .filter(p => poleHasAccount(p, state.accountFilter) && (state.zoneFilter === 'all' || getPoleZoneCode(p) === state.zoneFilter))
        .forEach(p => {
          const count = state.subscribers.filter(s => s.poleId === p.id).length;
          const opt = document.createElement('option');
          opt.value = p.id;
          opt.textContent = `${p.poleNumber} — ${p.fatCode} (${count}/${p.capacity})`;
          sel.appendChild(opt);
        });
      if ([...sel.options].some(o => o.value === current)) {
        sel.value = current;
      } else {
        sel.value = 'all';
      }
    }

    let mobileActivePane = 'details';

    function setMobilePolePane(pane) {
      mobileActivePane = pane;
      const sideEl = document.getElementById('pole-sidebar-pane');
      const detEl = document.getElementById('pole-details-pane');
      const btnDet = document.getElementById('mob-tab-details');
      const btnList = document.getElementById('mob-tab-list');
      if (!sideEl || !detEl) return;

      if (pane === 'list') {
        sideEl.classList.remove('hidden');
        detEl.classList.add('hidden', 'lg:block');
        if (btnList) btnList.className = 'py-2 px-3 rounded-lg font-black bg-blue-600 text-white shadow-sm transition flex items-center justify-center gap-1.5';
        if (btnDet) btnDet.className = 'py-2 px-3 rounded-lg font-bold text-slate-700 transition flex items-center justify-center gap-1.5';
      } else {
        sideEl.classList.add('hidden');
        detEl.classList.remove('hidden');
        if (btnDet) btnDet.className = 'py-2 px-3 rounded-lg font-black bg-blue-600 text-white shadow-sm transition flex items-center justify-center gap-1.5';
        if (btnList) btnList.className = 'py-2 px-3 rounded-lg font-bold text-slate-700 transition flex items-center justify-center gap-1.5';
      }
    }

    function handleMobilePoleSelect(poleId) {
      state.poleFilter = poleId;
      setMobilePolePane('details');
      renderAll();
    }

    function selectSinglePole(poleId) {
      state.poleFilter = poleId;
      const sel = document.getElementById('pole-filter');
      if (sel) sel.value = poleId;
      setMobilePolePane('details');
      renderAll();
      if (poleId && poleId !== 'all') {
        setTimeout(() => {
          document.getElementById('poles-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 90);
      }
    }

    function renderPoleSelectorSidebar() {
      const listEl = document.getElementById('pole-selector-list');
      if (!listEl) return;

      const visiblePoles = getFilteredPolesForSidebar();
      const allActive = state.poleFilter === 'all';

      let html = `
        <div onclick="selectSinglePole('all')" class="lux-status-row" style="${allActive ? 'background: rgba(16, 185, 129, 0.14); border-color: rgba(52, 211, 153, 0.45);' : ''}">
          <div class="flex items-center gap-3 min-w-0">
            <span class="lux-circle-icon lux-circle-amber">
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>
            </span>
            <div class="min-w-0">
              <div class="text-sm font-black text-white truncate">عرض جميع الأعمدة</div>
              <div class="text-[11px] text-slate-400 font-semibold truncate">استعراض كافة البوكسات معاً</div>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <span class="text-lg font-black font-mono text-amber-400">${visiblePoles.length}</span>
            <svg class="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"/></svg>
          </div>
        </div>
      `;

      visiblePoles.forEach(pole => {
        const st = computePoleStats(pole);
        const isSelected = state.poleFilter === pole.id;
        const offlineCnt = st.pwrOffCount + st.losCount;
        const avgStr = st.avgRx !== null ? `${st.avgRx.toFixed(1)} dBm` : '—';

        const circleCls = offlineCnt === 0 ? 'lux-circle-emerald' : 'lux-circle-amber';
        const numColor = offlineCnt === 0 ? '#4ade80' : '#fbbf24';
        const activeRowStyle = isSelected
          ? 'background: rgba(16, 185, 129, 0.14); border-color: rgba(52, 211, 153, 0.50); box-shadow: 0 8px 20px -6px rgba(0,0,0,0.5);'
          : '';

        html += `
          <div onclick="selectSinglePole('${pole.id}')" class="lux-status-row" style="${activeRowStyle}">
            <div class="flex items-center gap-3 min-w-0">
              <div class="lux-circle-icon ${circleCls} flex-col font-mono leading-none">
                <span class="text-[8px] font-bold opacity-80">FAT</span>
                <span class="text-sm font-black mt-0.5">${pole.poleNumRaw || ''}</span>
              </div>
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="text-sm font-black text-white truncate">${pole.poleNumber}</span>
                  ${isSelected ? `<span class="w-2 h-2 rounded-full bg-emerald-400"></span>` : ''}
                </div>
                <div class="text-[11px] text-slate-400 font-semibold truncate mt-0.5">
                  <span class="text-emerald-400 font-mono font-bold">${st.onlineCount}</span> نشط • <span class="text-rose-400 font-mono font-bold">${offlineCnt}</span> منتهي • <span class="font-mono text-slate-300">${avgStr}</span>
                </div>
              </div>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <span class="text-lg font-black font-mono" style="color: ${numColor};">${st.totalSubs}</span>
              <svg class="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"/></svg>
            </div>
          </div>
        `;
      });

      listEl.innerHTML = html;
      const mobCnt = document.getElementById('mob-poles-count-badge');
      if (mobCnt) mobCnt.textContent = visiblePoles.length;
    }

    function togglePaymentMethodFields() {
      const payMethod = document.getElementById('activate-payment-select')?.value || 'بطاقة دفع';
      const cardBox = document.getElementById('payment-card-fields-box');
      const walletBox = document.getElementById('payment-wallet-fields-box');
      const errBox = document.getElementById('activate-card-error');
      if (errBox) errBox.classList.add('hidden');
      if (payMethod === 'بطاقة دفع') {
        if (cardBox) cardBox.classList.remove('hidden');
        if (walletBox) walletBox.classList.add('hidden');
      } else {
        if (cardBox) cardBox.classList.add('hidden');
        if (walletBox) walletBox.classList.remove('hidden');
      }
    }

    function formatCardPinInput(inp) {
      const digits = (inp.value || '').replace(/\D+/g, '').slice(0, 18);
      const groups = digits.match(/.{1,4}/g) || [];
      inp.value = groups.join('-');
      const errBox = document.getElementById('activate-card-error');
      if (errBox && digits.length >= 8) errBox.classList.add('hidden');
    }

    async function pasteCardPinFromClipboard() {
      try {
        if (navigator.clipboard && navigator.clipboard.readText) {
          const txt = await navigator.clipboard.readText();
          const inp = document.getElementById('activate-card-pin-input');
          if (inp && txt) {
            inp.value = txt.trim();
            formatCardPinInput(inp);
            showToast('تم لصق رقم بطاقة الدفع بنجاح');
          }
        }
      } catch (e) {
        showToast('اضغط مطولاً داخل خانة رقم البطاقة واختر لصق (Paste)');
      }
    }

    function openActivateSubModal(subId, event) {
      if (event) event.stopPropagation();
      const sub = state.subscribers.find(s => s.id === subId);
      if (!sub) return;
      const pole = state.poles.find(p => p.id === sub.poleId) || { poleNumber: '—', fatCode: '—' };

      document.getElementById('activate-sub-id-input').value = sub.id;
      document.getElementById('activate-modal-sub-title').textContent = `${sub.name} (${sub.status === 'online' ? 'نشط حالياً' : 'منتهي / طافي'})`;
      document.getElementById('activate-modal-username').textContent = sub.username || '—';
      document.getElementById('activate-modal-custid').textContent = `${sub.subId || '—'} (صفحة ${sub.account || 'alhil'})`;
      document.getElementById('activate-modal-pole').textContent = `رقم الفات: ${sub.officialFat || pole.officialFat || ('FAT' + (pole.poleNumRaw || ''))} — ${pole.poleNumber} (${pole.fatCode})`;
      const _remInfo = getRemainingDaysInfo(sub); document.getElementById('activate-modal-old-exp').textContent = (sub.expires || 'منتهي') + (_remInfo.text ? ` (${_remInfo.text})` : '');

      const svcSel = document.getElementById('activate-service-select');
      if (svcSel && sub.serviceType) svcSel.value = sub.serviceType;

      const paySel = document.getElementById('activate-payment-select');
      if (paySel) paySel.value = 'بطاقة دفع';

      const pinInp = document.getElementById('activate-card-pin-input');
      const serInp = document.getElementById('activate-card-serial-input');
      const noteInp = document.getElementById('activate-card-note-input');
      const wChk = document.getElementById('activate-wallet-confirm-chk');
      const errBox = document.getElementById('activate-card-error');
      if (pinInp) pinInp.value = '';
      if (serInp) serInp.value = '';
      if (noteInp) noteInp.value = '';
      if (wChk) wChk.checked = false;
      if (errBox) errBox.classList.add('hidden');

      togglePaymentMethodFields();

      const modal = document.getElementById('activate-sub-modal');
      if (modal) modal.classList.remove('hidden');
      setTimeout(() => { if (pinInp) pinInp.focus(); }, 120);
    }

    function closeActivateSubModal() {
      const modal = document.getElementById('activate-sub-modal');
      if (modal) modal.classList.add('hidden');
    }

    function confirmActivateSubscriber(e) {
      e.preventDefault();
      const subId = document.getElementById('activate-sub-id-input').value;
      const sub = state.subscribers.find(s => s.id === subId);
      if (!sub) return;

      const svc = document.getElementById('activate-service-select').value || 'Basic';
      const months = parseInt(document.getElementById('activate-months-select').value || '1', 10);
      const payMethod = document.getElementById('activate-payment-select').value || 'بطاقة دفع';
      const rawCardPin = (document.getElementById('activate-card-pin-input')?.value || '').trim();
      const cardDigits = rawCardPin.replace(/\D+/g, '');
      const cardSerial = (document.getElementById('activate-card-serial-input')?.value || '').trim();
      const cardNote = (document.getElementById('activate-card-note-input')?.value || '').trim();
      const walletConfirmed = !!document.getElementById('activate-wallet-confirm-chk')?.checked;
      const errBox = document.getElementById('activate-card-error');

      // STRICT VALIDATION: Never allow activation with Card Payment unless a valid Card PIN (at least 10 digits) is entered!
      if (payMethod === 'بطاقة دفع') {
        if (cardDigits.length < 10) {
          if (errBox) {
            errBox.textContent = '⚠️ لا يمكن التفعيل بدون إدخال الرقم السري لبطاقة الدفع (الكارت المكون من 12 إلى 16 رقم)!';
            errBox.classList.remove('hidden');
          }
          document.getElementById('activate-card-pin-input')?.focus();
          showToast('يرجى إدخال رقم بطاقة الدفع أولاً!');
          return;
        }
      } else {
        if (!walletConfirmed) {
          if (errBox) {
            errBox.textContent = '⚠️ يرجى وضع علامة الصح لتأكيد خصم الاشتراك من رصيد المحفظة أولاً!';
            errBox.classList.remove('hidden');
          }
          showToast('يرجى تأكيد خيار المحفظة أولاً!');
          return;
        }
      }

      if (errBox) errBox.classList.add('hidden');

      // Compute new expiry date
      let baseDate = new Date();
      if (sub.expires && sub.expires !== 'منتهي' && /^\d{4}-\d{2}-\d{2}$/.test(sub.expires)) {
        const parsedExp = new Date(sub.expires + 'T12:00:00');
        if (parsedExp > baseDate) baseDate = parsedExp;
      }
      baseDate.setMonth(baseDate.getMonth() + months);
      const yyyy = baseDate.getFullYear();
      const mm = String(baseDate.getMonth() + 1).padStart(2, '0');
      const dd = String(baseDate.getDate()).padStart(2, '0');
      const newExpStr = `${yyyy}-${mm}-${dd}`;

      const maskedPin = cardDigits ? (`****-${cardDigits.slice(-4)}`) : '';

      sub.status = 'online';
      sub.subStatus = 'Active';
      sub.hasActiveSession = true;
      sub.isNewlyActivated = true;
      sub.isRecentlyExpired = false;
      sub.serviceType = svc;
      sub.paymentMethod = payMethod;
      sub.lastCardPin = cardDigits ? '****' + cardDigits.slice(-4) : '';
      sub.lastCardSerial = cardSerial;
      sub.expires = newExpStr;
      sub.expiresFull = newExpStr;
      if (Number(sub.rxPower) <= -30) sub.rxPower = -19.2;
      sub.lastSeen = payMethod === 'بطاقة دفع'
        ? `🟢 مفعل ببطاقة دفع (${maskedPin}) • ${svc} (${months} شهر) • ينتهي ${newExpStr}`
        : `🟢 مفعل عبر المحفظة • ${svc} (${months} شهر) • ينتهي ${newExpStr}`;
      sub.lastUpdated = payMethod === 'بطاقة دفع' ? `كارت ${maskedPin} • إلى ${newExpStr}` : `محفظة • إلى ${newExpStr}`;

      // Copy the Card PIN to clipboard so if the user also pastes it in admin.ftth.iq it is ready immediately
      if (cardDigits && navigator.clipboard) {
        navigator.clipboard.writeText(cardDigits).catch(() => {});
      }

      saveState();
      renderAll();
      if (!document.getElementById('split-details-modal')?.classList.contains('hidden')) {
        renderSplitModalList();
      }
      closeActivateSubModal();
      showToast(
        payMethod === 'بطاقة دفع'
          ? `✅ تم قبول بطاقة الدفع (${maskedPin}) وتفعيل "${sub.name}" حتى ${newExpStr}!`
          : `✅ تم تفعيل "${sub.name}" عبر المحفظة حتى ${newExpStr}!`
      );
    }

    function openOfficialPortalForActivation() {
      const subId = document.getElementById('activate-sub-id-input').value;
      const sub = state.subscribers.find(s => s.id === subId);
      if (!sub) return;
      const rawCardPin = (document.getElementById('activate-card-pin-input')?.value || '').replace(/\D+/g, '');
      const copyVal = rawCardPin || sub.username || sub.subId || sub.name;
      if (navigator.clipboard && copyVal) {
        navigator.clipboard.writeText(copyVal).catch(() => {});
      }
      const customerNumericId = String(sub.subId || '').trim();
      const targetUrl = (customerNumericId && customerNumericId.length <= 8)
        ? `https://admin.ftth.iq/customer-details/${customerNumericId}`
        : `https://admin.ftth.iq/subscriptions`;
      window.open(targetUrl, '_blank', 'noopener');
      showToast(
        rawCardPin
          ? `تم نسخ رقم الكارت (${rawCardPin}) وفتح صفحة المشترك في المشروع الوطني للصقه فوراً!`
          : `تم نسخ رمز المشترك (${copyVal}) وفتح صفحة المشروع الوطني!`
      );
    }

    function renderSubscriberRowCard(sub, pole) {
      const pCat = getPowerCategory(sub.rxPower, sub.status);
      const isOnline = sub.status === 'online';
      const circleCls = isOnline ? 'lux-circle-emerald' : 'lux-circle-rose';
      const numColor = isOnline ? '#4ade80' : '#f87171';

      const statusIconSvg = isOnline
        ? `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M5 12.55a11 11 0 0114.08 0M8.53 16.11a6 6 0 016.95 0"/><circle cx="12" cy="20" r="1.5" fill="currentColor"/></svg>`
        : `<svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="13" r="8"/><path stroke-linecap="round" d="M12 9v4l2.5 2.5M9 2h6M3 3l18 18"/></svg>`;

      return `
        <div id="sub-card-${sub.id}" class="lux-status-row flex-col sm:flex-row items-stretch sm:items-center gap-3 p-3.5" style="background: rgba(255,255,255,0.025); border-color: ${isOnline ? 'rgba(52, 211, 153, 0.18)' : 'rgba(248, 113, 113, 0.28)'};">
          <!-- Right in RTL: Circular Status Icon + Subscriber Name & Metadata -->
          <div class="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
            <button type="button" onclick="cycleSubscriberStatus('${sub.id}', event)" class="lux-circle-icon ${circleCls}" title="اضغط لتبديل حالة المشترك فوراً (نشط ⇄ منتهي)">
              ${statusIconSvg}
            </button>

            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-black text-sm sm:text-base text-white">${sub.name}</span>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${sub.account === 'hle' ? 'bg-purple-500/20 text-purple-300 border border-purple-500/35' : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'}">${sub.account} • #${sub.port}</span>
                ${sub.hasActiveSession === false && isOnline ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/35">غير متصل بالراوتر</span>` : ''}
              </div>

              <div class="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 mt-1 font-mono">
                <span class="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 font-black" title="رقم الفات الرسمي في المشروع الوطني">رقم الفات: ${sub.officialFat || (pole && pole.officialFat) || ('FAT' + (pole ? pole.poleNumRaw : ''))} (${pole ? pole.fatCode : sub.zoneCode})</span>
                ${hasPerm('viewSubscriberDetails') && sub.subId ? `<span class="text-slate-200 font-bold">• معرف: ${sub.subId}</span>` : ''}
                ${sub.sn && sub.sn !== 'بدون جهاز ONT' ? `<span class="text-cyan-300">• SN: ${sub.sn}</span>` : ''}
                ${sub.expires ? `<span>• الانتهاء: <strong class="${sub.expires === 'منتهي' ? 'text-rose-400' : getIraqTodayDateStrings().includes(String(sub.expires || '').slice(0, 10)) ? 'text-amber-400' : 'text-emerald-400'}">${sub.expires}</strong></span>` : ''}
                ${renderRemainingDaysBadge(sub, false)}
                ${sub.portLabel ? `<span class="text-slate-400" title="رمز الاشتراك: ${sub.username || ''}">• الرمز: ${sub.portLabel}</span>` : ''}
                ${sub.ipAddress ? `<span class="text-emerald-400">• IP: ${sub.ipAddress}</span>` : ''}
              </div>
            </div>
          </div>

          <!-- Left in RTL: Direct Activation Button + Quick Actions + Colored Status/Power & Chevron (<) -->
          <div class="flex flex-wrap items-center justify-between sm:justify-end gap-2 border-t sm:border-t-0 pt-2 sm:pt-0 border-white/10 shrink-0">
            <button type="button" onclick="openActivateSubModal('${sub.id}', event)" class="px-3 py-1.5 rounded-full text-[11px] font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-sm transition flex items-center gap-1" title="تفعيل أو تجديد اشتراك المشترك">
              <span>⚡ تفعيل</span>
            </button>
            <button type="button" onclick="cycleSubscriberStatus('${sub.id}', event)" class="px-2.5 py-1 rounded-full text-[11px] font-extrabold ${isOnline ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30' : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30'} transition">
              ${isOnline ? 'لطافي' : 'لشغال'}
            </button>
            ${hasPerm('retestOpticalPower') ? `<button type="button" onclick="openPortDetailModal('${sub.id}')" class="px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 font-bold text-[11px] transition">فحص</button>` : ''}
            ${hasPerm('editSubscribers') ? `<button type="button" onclick="openSubscriberModal('${sub.id}')" class="px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 font-bold text-[11px] transition">تعديل</button>` : ''}

            <div onclick="openPortDetailModal('${sub.id}')" class="flex items-center gap-1.5 pl-1 cursor-pointer" title="${sub.isRealPower ? 'قراءة بور حقيقية مباشرة من المشروع الوطني' : 'تقدير إشارة'}">
              <div class="flex flex-col items-end leading-tight">
                <span class="text-base sm:text-lg font-black font-mono" style="color: ${sub.isRealPower ? (Number(sub.rxPower) <= -28 ? '#f87171' : Number(sub.rxPower) <= -25 ? '#fbbf24' : '#4ade80') : numColor};">
                  ${sub.isRealPower ? `${Number(sub.rxPower).toFixed(2)}` : (isOnline ? `${Number(sub.rxPower).toFixed(1)}` : 'منتهي')}
                </span>
                ${sub.isRealPower ? `<span class="text-[9px] font-mono font-bold ${String(sub.ontStatus || '').toLowerCase() === 'up' ? 'text-emerald-400' : 'text-rose-400'}">⚡ ${sub.ontStatus || 'حقيقي'} dBm</span>` : ''}
              </div>
              <svg class="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"/></svg>
            </div>
          </div>
        </div>
      `;
    }

    let currentSplitModalTab = 'offline';

    function openSplitDetailsModal(tabKey = 'offline') {
      currentSplitModalTab = tabKey || 'offline';
      const modal = document.getElementById('split-details-modal');
      if (modal) modal.classList.remove('hidden');
      const searchInp = document.getElementById('split-modal-search');
      if (searchInp) searchInp.value = '';
      renderSplitModalList();
    }

    function closeSplitDetailsModal() {
      const modal = document.getElementById('split-details-modal');
      if (modal) modal.classList.add('hidden');
    }

    function switchSplitModalTab(tabKey) {
      currentSplitModalTab = tabKey;
      renderSplitModalList();
    }

    function jumpToPoleFromSplitModal(poleId) {
      closeSplitDetailsModal();
      state.poleSearchQuery = '';
      const dInp = document.getElementById('direct-pole-search-input');
      const mInp = document.getElementById('mobile-pole-search-input');
      if (dInp) dInp.value = '';
      if (mInp) mInp.value = '';
      const clearBtn = document.getElementById('clear-pole-search-btn');
      if (clearBtn) clearBtn.classList.add('hidden');
      selectSinglePole(poleId);
    }

    function renderSplitModalList() {
      const body = document.getElementById('split-modal-body');
      if (!body) return;
      if (currentSplitModalTab === 'online') currentSplitModalTab = 'active';
      const q = (document.getElementById('split-modal-search')?.value || '').trim().toLowerCase();

      const zoneSubs = state.subscribers.filter(s => {
        if (state.accountFilter !== 'all' && s.account !== state.accountFilter) return false;
        if (state.zoneFilter !== 'all' && s.zoneCode !== state.zoneFilter) return false;
        return true;
      });

      const activeList = zoneSubs.filter(s => s.status === 'online');
      const onlineNowList = zoneSubs.filter(s => s.status === 'online' && s.hasActiveSession !== false);
      const disconnectedNowList = zoneSubs.filter(s => s.status === 'online' && s.hasActiveSession === false);
      const offlineList = zoneSubs.filter(s => s.status !== 'online');
      const expiringList = zoneSubs.filter(s => s.status === 'online' && getIraqTodayDateStrings().includes(String(s.expires || '').slice(0, 10)));
      const noNetList = zoneSubs.filter(s => !s.sn || s.sn === 'بدون جهاز ONT' || s.sn === 'HWTC00000000' || (s.status === 'online' && Number(s.rxPower) <= -24.5));
      const newlyActList = zoneSubs.filter(s => s.isNewlyActivated);
      const newlyExpList = zoneSubs.filter(s => s.isRecentlyExpired);

      const setCnt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
      setCnt('split-tab-cnt-active', activeList.length);
      setCnt('split-tab-cnt-online_now', onlineNowList.length);
      setCnt('split-tab-cnt-disconnected_now', disconnectedNowList.length);
      setCnt('split-tab-cnt-offline', offlineList.length);
      setCnt('split-tab-cnt-expiring', expiringList.length);
      setCnt('split-tab-cnt-no_net', noNetList.length);
      setCnt('split-tab-cnt-newly_activated', newlyActList.length);
      setCnt('split-tab-cnt-newly_expired', newlyExpList.length);
      setCnt('split-tab-cnt-all', zoneSubs.length);

      const allTabs = ['active', 'online_now', 'disconnected_now', 'offline', 'expiring', 'no_net', 'newly_activated', 'newly_expired', 'all'];
      allTabs.forEach(k => {
        const btn = document.getElementById('split-tab-' + k);
        if (!btn) return;
        const isCur = currentSplitModalTab === k;
        btn.className = isCur
          ? 'px-3 py-1.5 rounded-xl text-xs font-black bg-amber-500 text-slate-950 shadow-sm transition'
          : 'px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 transition';
      });

      let targetList = zoneSubs;
      if (currentSplitModalTab === 'active') targetList = activeList;
      else if (currentSplitModalTab === 'online_now') targetList = onlineNowList;
      else if (currentSplitModalTab === 'disconnected_now') targetList = disconnectedNowList;
      else if (currentSplitModalTab === 'offline') targetList = offlineList;
      else if (currentSplitModalTab === 'expiring') targetList = expiringList;
      else if (currentSplitModalTab === 'no_net') targetList = noNetList;
      else if (currentSplitModalTab === 'newly_activated') targetList = newlyActList;
      else if (currentSplitModalTab === 'newly_expired') targetList = newlyExpList;

      if (q) {
        targetList = targetList.filter(s => {
          const p = state.poles.find(x => x.id === s.poleId);
          const hay = `${s.name} ${s.username} ${s.subId || ''} ${s.sn || ''} ${s.zoneCode || ''} ${p ? p.poleNumber + ' ' + p.fatCode : ''}`.toLowerCase();
          return hay.includes(q);
        });
      }

      const zLabel = state.zoneFilter === 'all' ? 'كل الزونات' : `زون ${state.zoneFilter}`;
      const subEl = document.getElementById('split-modal-subtitle');
      const liveCntBadge = document.getElementById('split-modal-live-count-badge');
      const onMatchCnt = targetList.filter(s => s.status === 'online').length;
      const offMatchCnt = targetList.length - onMatchCnt;
      if (liveCntBadge) {
        liveCntBadge.textContent = `العدد: ${targetList.length} (🟢 ${onMatchCnt} | 🔴 ${offMatchCnt})`;
      }
      if (subEl) {
        subEl.textContent = `النطاق: ${zLabel} • العدد المطابق: ${targetList.length} مشترك (${onMatchCnt} شغال و ${offMatchCnt} طافي)`;
      }

      if (!targetList.length) {
        body.innerHTML = `<div class="p-8 text-center text-sm font-bold text-slate-500">لا يوجد مشتركون مطابقون للفلتر أو البحث الحالي.</div>`;
        return;
      }

      body.innerHTML = `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          ${targetList.map(sub => {
            const pole = state.poles.find(p => p.id === sub.poleId) || { id: 'pole-001', poleNumber: 'بدون عمود', fatCode: '—' };
            const isOnline = sub.status === 'online';
            const cardBorder = isOnline ? 'border-emerald-200 bg-white' : 'border-rose-300 bg-rose-50/20';
            return `
              <div class="p-3 rounded-xl border ${cardBorder} flex items-center justify-between gap-2.5 shadow-sm hover:shadow-md transition">
                <div class="min-w-0 flex-1 cursor-pointer" onclick="jumpToPoleFromSplitModal('${pole.id}')">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-rose-500'}"></span>
                    <span class="font-black text-xs sm:text-sm text-slate-900 truncate">${sub.name}</span>
                    <span class="px-2 py-0.5 rounded bg-amber-100 text-amber-950 font-mono font-black text-[10px] border border-amber-300">رقم الفات: ${sub.officialFat || pole.officialFat || ('FAT' + (pole.poleNumRaw || ''))} (${pole.fatCode}) • بورت ${sub.port}</span>
                  </div>
                  <div class="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500 mt-1">
                    <span class="px-1.5 py-0.2 rounded ${sub.account === 'hle' ? 'bg-violet-100 text-violet-900' : 'bg-indigo-50 text-indigo-800'} font-bold">${sub.account}</span>
                    <span class="font-bold text-slate-800">معرف: ${sub.subId || '—'}</span>
                    ${sub.sn && sub.sn !== 'بدون جهاز ONT' ? `<span>• SN: ${sub.sn}</span>` : ''}
                    ${sub.portLabel ? `<span>• الرمز: ${sub.portLabel}</span>` : ''}
                    ${sub.expires ? `<span class="px-1.5 py-0.2 rounded ${sub.expires === 'منتهي' ? 'bg-rose-100 text-rose-800' : getIraqTodayDateStrings().includes(String(sub.expires || '').slice(0, 10)) ? 'bg-amber-100 text-amber-900' : 'bg-emerald-50 text-emerald-800'} font-bold">الانتهاء: ${sub.expires}</span>` : ''}
                    ${renderRemainingDaysBadge(sub, true)}
                    ${sub.hasActiveSession === false && isOnline ? `<span class="px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 font-sans font-bold">غير متصل</span>` : ''}
                  </div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <button type="button" onclick="openActivateSubModal('${sub.id}', event)" class="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] transition">
                    ⚡ تفعيل
                  </button>
                  <button type="button" onclick="jumpToPoleFromSplitModal('${pole.id}')" class="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-[11px] transition">
                    العمود
                  </button>
                  <button type="button" onclick="cycleSubscriberStatus('${sub.id}', event); renderSplitModalList();" class="px-2.5 py-1.5 rounded-xl ${isOnline ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'} text-white font-extrabold text-[11px] transition">
                    ${isOnline ? 'لطافي' : 'لشغال'}
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }

    function scrollToPortCard(subId) {
      const el = document.getElementById('sub-card-' + subId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.style.boxShadow = '0 0 0 3px #fbbf24, 0 15px 35px rgba(245,158,11,0.45)';
        setTimeout(() => { el.style.boxShadow = ''; }, 2200);
      }
    }

    function renderPolesGrid() {
      const container = document.getElementById('poles-grid');

      // Update Sidebar & Main Search Results Counter Banner when searching (e.g. for suffix HL, DH, KR, or subscriber name)
      const sideCountBar = document.getElementById('sidebar-search-count-bar');
      const sideCountTxt = document.getElementById('sidebar-search-count-text');
      let searchBannerHTML = '';
      if (state.searchQuery) {
        const allMatchingSubs = state.subscribers.filter(s => matchesSubFilter(s, true));
        const matchOnline = allMatchingSubs.filter(s => s.status === 'online').length;
        const matchOffline = allMatchingSubs.length - matchOnline;
        if (sideCountBar && sideCountTxt) {
          sideCountBar.classList.remove('hidden');
          sideCountTxt.textContent = `العدد لـ "${state.searchQuery}": ${allMatchingSubs.length} (${matchOnline} شغال | ${matchOffline} طافي)`;
        }
        searchBannerHTML = `
          <div class="lux-ring-card p-4 sm:p-5 border-2 border-amber-500/50 flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-3.5">
              <div class="lux-circle-icon lux-circle-amber font-mono font-black text-lg">
                ${allMatchingSubs.length}
              </div>
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="text-sm sm:text-base font-black text-white">نتائج البحث عن الرمز / الاسم: <span class="text-amber-400 font-mono">"${state.searchQuery}"</span></h3>
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-mono font-black bg-amber-500 text-slate-950">العدد الكلي: ${allMatchingSubs.length} مشترك</span>
                </div>
                <div class="flex flex-wrap items-center gap-3 text-xs font-bold mt-1">
                  <span class="text-emerald-400">🟢 الشغالين: <strong class="font-mono text-sm">${matchOnline}</strong></span>
                  <span class="text-rose-400">🔴 الطافين: <strong class="font-mono text-sm">${matchOffline}</strong></span>
                </div>
              </div>
            </div>
            <button type="button" onclick="clearSubscriberSearch()" class="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-black transition">
              ✕ مسح البحث وإرجاع العرض
            </button>
          </div>
        `;
      } else if (sideCountBar) {
        sideCountBar.classList.add('hidden');
      }

      let polesList = state.poles.filter(pole => {
        if (state.accountFilter !== 'all' && !poleHasAccount(pole, state.accountFilter)) return false;
        if (state.zoneFilter !== 'all' && getPoleZoneCode(pole) !== state.zoneFilter) return false;
        if (state.poleFilter !== 'all' && pole.id !== state.poleFilter) return false;
        if (state.poleFilter === 'all' && state.poleSearchQuery && !matchesPoleQuickSearch(pole, state.poleSearchQuery)) return false;
        if (state.statusFilter !== 'all') {
          const matchingInPole = state.subscribers.filter(s => s.poleId === pole.id && matchesSubFilter(s, true));
          if (matchingInPole.length === 0) return false;
        }
        return true;
      });

      if (!polesList.length) {
        container.innerHTML = searchBannerHTML + `
          <div class="lux-ring-card p-8 text-center space-y-3">
            <p class="text-sm font-bold text-slate-300">لا توجد أعمدة مطابقة للبحث أو الفلتر المحدد</p>
            <button type="button" onclick="resetFilters()" class="px-4 py-2 rounded-full text-xs font-black bg-emerald-500 text-slate-950">إظهار كل الأعمدة والمشتركين</button>
          </div>
        `;
        return;
      }

      container.innerHTML = searchBannerHTML + polesList.map(pole => {
        const st = computePoleStats(pole);
        const avgStr = st.avgRx !== null ? `${st.avgRx.toFixed(1)} dBm` : '—';
        const offlineCnt = st.pwrOffCount + st.losCount;
        const onlineNowInPole = st.poleSubs.filter(s => s.status === 'online' && s.hasActiveSession !== false).length;
        const disconnectedInPole = st.poleSubs.filter(s => s.status === 'online' && s.hasActiveSession === false).length;
        const expiringInPole = st.poleSubs.filter(s => s.status === 'online' && getIraqTodayDateStrings().includes(String(s.expires || '').slice(0, 10))).length;

        const circum = 439.82; // r=70
        const onLen = Math.round((st.onlineCount / Math.max(1, st.totalSubs)) * circum);
        const offLen = Math.max(0, Math.round((offlineCnt / Math.max(1, st.totalSubs)) * circum));

        const filteredPoleSubs = st.poleSubs.filter(s => matchesSubFilter(s, true));
        const offlineSubs = filteredPoleSubs.filter(s => s.status !== 'online');
        const onlineSubs = filteredPoleSubs.filter(s => s.status === 'online');

        const offlineSectionHTML = (state.statusFilter !== 'online' && offlineSubs.length > 0) ? `
          <div class="space-y-2 pt-3 border-t border-white/10">
            <div class="flex items-center justify-between px-1">
              <div class="flex items-center gap-2">
                <span class="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
                <span class="text-xs sm:text-sm font-black text-rose-400">قائمة المنتهين / الطافين في ${pole.poleNumber} (${offlineSubs.length})</span>
              </div>
              <span class="text-[11px] text-slate-400 font-semibold">اضغط الأيقونة الدائرية لتفعيل المشترك</span>
            </div>
            <div class="space-y-2">${offlineSubs.map(s => renderSubscriberRowCard(s, pole)).join('')}</div>
          </div>
        ` : '';

        const onlineSectionHTML = (state.statusFilter !== 'offline') ? `
          <div class="space-y-2 pt-3 border-t border-white/10">
            <div class="flex items-center justify-between px-1">
              <div class="flex items-center gap-2">
                <span class="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
                <span class="text-xs sm:text-sm font-black text-emerald-400">قائمة النشطين / الشغالين في ${pole.poleNumber} (${onlineSubs.length})</span>
              </div>
              <span class="text-[11px] text-slate-400 font-semibold">مرتبون حسب التسلسل داخل العمود</span>
            </div>
            ${onlineSubs.length ? `<div class="space-y-2">${onlineSubs.map(s => renderSubscriberRowCard(s, pole)).join('')}</div>` : `<div class="text-xs font-bold text-slate-400 py-2">لا يوجد مشترك نشط في هذا العمود حالياً.</div>`}
          </div>
        ` : '';

        return `
          <div class="lux-ring-card p-5 sm:p-6 space-y-5">
            <!-- Top Status Pill Bar of Selected Pole (مطابق لشارة "واتساب متصل" في الصورة) -->
            <div class="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-white/10">
              <div class="flex flex-wrap items-center gap-2">
                <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-extrabold" style="background: rgba(16, 185, 129, 0.14); border: 1px solid rgba(52, 211, 153, 0.35); color: #4ade80;">
                  <span class="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span>${pole.poleNumber} متصل (${pole.fatCode})</span>
                </div>
                <span class="px-3 py-1 rounded-full text-[11px] font-mono font-bold bg-white/5 text-slate-300 border border-white/10">
                  ${pole.zone} • ${pole.oltPort}
                </span>
              </div>

              <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" onclick="openCabinetCleanupModal('${pole.id}')" class="px-3 py-1.5 rounded-full text-xs font-black bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm transition flex items-center gap-1" title="تصفية الكابينة ومعرفة البورتات الميتة والكيبلات بدون بور لفصلها">
                  <span>🧹 تصفية الكابينة</span>
                </button>
                ${hasPerm('editSubscribers') ? `<button type="button" onclick="openSubscriberModalForPort('${pole.id}', ${st.totalSubs + 1 <= pole.capacity ? st.totalSubs + 1 : 1})" class="px-3 py-1.5 rounded-full text-xs font-black bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition">+ ربط مشترك</button>` : ''}
                <button type="button" onclick="filterTableByPole('${pole.id}')" class="px-3 py-1.5 rounded-full text-xs font-bold bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 transition">الجدول</button>
                ${hasPerm('editPoles') ? `<button type="button" onclick="openPoleModal('${pole.id}')" class="px-3 py-1.5 rounded-full text-xs font-bold bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 transition">تعديل العمود</button>` : ''}
              </div>
            </div>

            <!-- Selected Pole Summary: 5 Status Rows (Right) + Pole Donut Gauge (Left) (نفس تصميم الصورة بالضبط لكل عمود!) -->
            <div class="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
              <div class="md:col-span-7 space-y-1.5">
                <!-- Row 1: نشط بالعمود -->
                <div class="lux-status-row">
                  <div class="flex items-center gap-3">
                    <span class="lux-circle-icon lux-circle-emerald" style="width: 38px; height: 38px; min-width: 38px; min-height: 38px;">
                      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path stroke-linecap="round" stroke-linejoin="round" d="M8.5 12.5l2.5 2.5 4.5-5"/></svg>
                    </span>
                    <span class="text-sm font-black text-white">نشط في العمود</span>
                  </div>
                  <div class="flex items-center gap-2">
                    <span class="text-lg font-black font-mono" style="color: #4ade80;">${st.onlineCount}</span>
                    <svg class="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"/></svg>
                  </div>
                </div>

                <!-- Row 2: متصل الآن بالعمود -->
                <div class="lux-status-row">
                  <div class="flex items-center gap-3">
                    <span class="lux-circle-icon lux-circle-emerald" style="width: 38px; height: 38px; min-width: 38px; min-height: 38px;">
                      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M5 12.55a11 11 0 0114.08 0M8.53 16.11a6 6 0 016.95 0"/><circle cx="12" cy="20" r="1.5" fill="currentColor"/></svg>
                    </span>
                    <span class="text-sm font-black text-white">متصل الآن</span>
                  </div>
                  <div class="flex items-center gap-2">
                    <span class="text-lg font-black font-mono" style="color: #4ade80;">${onlineNowInPole}</span>
                    <svg class="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"/></svg>
                  </div>
                </div>

                <!-- Row 3: غير متصل بالعمود -->
                <div class="lux-status-row">
                  <div class="flex items-center gap-3">
                    <span class="lux-circle-icon lux-circle-slate" style="width: 38px; height: 38px; min-width: 38px; min-height: 38px;">
                      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M2 2l20 20M8.53 16.11a6 6 0 016.95 0M5 12.55a11 11 0 015.17-2.39"/><circle cx="12" cy="20" r="1.5" fill="currentColor"/></svg>
                    </span>
                    <span class="text-sm font-black text-white">غير متصل</span>
                  </div>
                  <div class="flex items-center gap-2">
                    <span class="text-lg font-black font-mono text-slate-300">${disconnectedInPole}</span>
                    <svg class="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"/></svg>
                  </div>
                </div>

                <!-- Row 4: منتهي بالعمود -->
                <div class="lux-status-row">
                  <div class="flex items-center gap-3">
                    <span class="lux-circle-icon lux-circle-rose" style="width: 38px; height: 38px; min-width: 38px; min-height: 38px;">
                      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="13" r="8"/><path stroke-linecap="round" d="M12 9v4l2.5 2.5M9 2h6M3 3l18 18"/></svg>
                    </span>
                    <span class="text-sm font-black text-white">منتهي</span>
                  </div>
                  <div class="flex items-center gap-2">
                    <span class="text-lg font-black font-mono" style="color: #f87171;">${offlineCnt}</span>
                    <svg class="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"/></svg>
                  </div>
                </div>

                <!-- Row 5: قربوا الانتهاء + معدل البور -->
                <div class="lux-status-row">
                  <div class="flex items-center gap-3">
                    <span class="lux-circle-icon lux-circle-amber" style="width: 38px; height: 38px; min-width: 38px; min-height: 38px;">
                      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4m0 4h.01"/></svg>
                    </span>
                    <span class="text-sm font-black text-white">قربوا الانتهاء (معدل البور: ${avgStr})</span>
                  </div>
                  <div class="flex items-center gap-2">
                    <span class="text-lg font-black font-mono" style="color: #fbbf24;">${expiringInPole}</span>
                    <svg class="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7"/></svg>
                  </div>
                </div>
              </div>

              <!-- Left Column in RTL (5 Cols): Pole Circular Donut Gauge -->
              <div class="md:col-span-5 flex flex-col items-center justify-center">
                <div class="relative w-44 h-44 sm:w-48 sm:h-48 flex items-center justify-center">
                  <svg class="w-full h-full -rotate-90 transform" viewBox="0 0 180 180">
                    <circle cx="90" cy="90" r="70" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="16" />
                    <circle cx="90" cy="90" r="70" fill="none" stroke="#4ade80" stroke-width="16" stroke-linecap="round" stroke-dasharray="${onLen} ${circum}" stroke-dashoffset="0" style="filter: drop-shadow(0 0 8px rgba(74, 222, 128, 0.35));" />
                    <circle cx="90" cy="90" r="70" fill="none" stroke="#ef4444" stroke-width="16" stroke-linecap="round" stroke-dasharray="${offLen} ${circum}" stroke-dashoffset="-${onLen}" style="filter: drop-shadow(0 0 8px rgba(239, 68, 68, 0.45));" />
                  </svg>
                  <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span class="text-3xl sm:text-4xl font-black font-mono leading-none" style="color: #4ade80;">${st.totalSubs}</span>
                    <span class="text-xs sm:text-sm font-extrabold text-slate-200 mt-1">مشترك بالعمود</span>
                    <span class="text-[10px] font-mono font-bold text-slate-400 mt-0.5">متاح: ${st.freePorts} من ${pole.capacity}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Subscriber Lists inside the Pole -->
            <div class="space-y-4">
              ${offlineSectionHTML}
              ${onlineSectionHTML}
            </div>
          </div>
        `;
      }).join('');
    }

    function renderSubscribersTable() {
      const tbody = document.getElementById('subscribers-tbody');
      let list = state.subscribers.filter(matchesSubFilter);

      list.sort((a, b) => {
        if (state.sortBy === 'worst_power') return Number(a.rxPower) - Number(b.rxPower);
        if (state.sortBy === 'best_power') return Number(b.rxPower) - Number(a.rxPower);
        if (state.sortBy === 'offline_first') {
          const score = s => (s.status === 'los' ? 0 : s.status === 'power_off' ? 1 : 2);
          return score(a) - score(b);
        }
        if (a.poleId !== b.poleId) return a.poleId.localeCompare(b.poleId);
        return Number(a.port) - Number(b.port);
      });

      document.getElementById('subs-table-subtitle').textContent = `النتائج المعروضة: ${list.length} مشترك`;

      if (!list.length) {
        tbody.innerHTML = `
          <tr>
            <td colspan="8" class="py-8 text-center text-slate-500 font-bold">لا يوجد مشتركون مطابقون للبحث أو الفلتر المحدد</td>
          </tr>
        `;
        return;
      }

      tbody.innerHTML = list.map(sub => {
        const pole = state.poles.find(p => p.id === sub.poleId) || { poleNumber: 'غير محدد', fatCode: '—' };
        const pCat = getPowerCategory(sub.rxPower, sub.status);
        const pctWidth = Math.max(8, Math.min(100, Math.round(((32 + Number(sub.rxPower)) / 24) * 100)));

        return `
          <tr class="hover:bg-slate-50 transition">
            <td class="py-3 px-3">
              <div class="font-extrabold text-slate-900">${pole.poleNumber}</div>
              <div class="text-[11px] font-mono font-bold text-blue-600">${pole.fatCode} • Port ${sub.port}</div>
            </td>
            <td class="py-3 px-3">
              <div class="font-extrabold text-slate-900">${sub.name}</div>
              <div class="text-[11px] font-mono text-slate-500">${sub.username}</div>
            </td>
            <td class="py-3 px-3">
              <span class="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-mono text-[11px] font-bold border border-slate-200">${sub.account}</span>
            </td>
            <td class="py-3 px-3">
              ${getStatusBadge(sub)}
            </td>
            <td class="py-3 px-3 font-mono">
              <div class="text-sm font-black ${pCat.textColor}">
                ${sub.status === 'los' ? 'LOS (-35.0)' : `${Number(sub.rxPower).toFixed(1)} dBm`}
              </div>
              <div class="w-24 h-1.5 bg-slate-200 rounded-full overflow-hidden mt-1">
                <div class="h-full ${pCat.barColor}" style="width: ${sub.status === 'los' ? 8 : pctWidth}%"></div>
              </div>
            </td>
            <td class="py-3 px-3 font-mono font-bold text-slate-700">
              ${sub.status === 'los' ? '—' : `${Number(sub.oltRx).toFixed(1)} dBm`}
            </td>
            <td class="py-3 px-3">
              <span class="px-2.5 py-1 rounded-lg border text-[11px] font-bold ${pCat.badgeClass}">${pCat.label}</span>
            </td>
            <td class="py-3 px-3 text-center">
              <div class="flex items-center justify-center gap-1">
                ${hasPerm('retestOpticalPower') ? `<button type="button" onclick="openPortDetailModal('${sub.id}')" class="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[11px]">فحص</button>` : `<span class="text-[11px] text-slate-400">عرض فقط</span>`}
                ${hasPerm('editSubscribers') ? `<button type="button" onclick="openSubscriberModal('${sub.id}')" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px]">تعديل</button>` : ''}
              </div>
            </td>
          </tr>
        `;
      }).join('');
    }

    function renderPagesManagerView() {
      const listEl = document.getElementById('linked-pages-list');
      if (!listEl) return;

      listEl.innerHTML = state.pages.map(page => {
        const polesCount = state.poles.filter(p => poleHasAccount(p, page.code)).length;
        const subsCount = state.subscribers.filter(s => s.account === page.code).length;
        const onlineCount = state.subscribers.filter(s => s.account === page.code && s.status === 'online').length;
        const isDefault = page.code === 'hle' || page.code === 'alhil';

        return `
          <div class="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="flex items-center gap-2">
                <span class="font-black text-slate-900 text-sm">${page.label}</span>
                <span class="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-mono text-[11px] font-bold">${page.code}</span>
              </div>
              <p class="text-[11px] text-slate-500 mt-0.5">${page.zone || 'بدون منطقة'} • <a href="${page.portalUrl}" target="_blank" rel="noopener noreferrer" class="text-blue-600 underline font-mono">${page.portalUrl}</a></p>
              <div class="flex items-center gap-3 mt-1.5 text-[11px] font-bold">
                <span class="text-slate-600">الأعمدة: <strong class="text-slate-900 font-mono">${polesCount}</strong></span>
                <span class="text-slate-600">المشتركين: <strong class="text-slate-900 font-mono">${subsCount}</strong></span>
                <span class="text-emerald-700">الشغال: <strong class="font-mono">${onlineCount}</strong></span>
              </div>
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" onclick="setAccountFilter('${page.code}'); switchView('poles')" class="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">عرض أعمدة الصفحة</button>
              ${!isDefault ? `<button type="button" onclick="deletePortalPage('${page.code}')" class="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold">حذف</button>` : ''}
            </div>
          </div>
        `;
      }).join('');
    }

    function renderDiagnosticsView() {
      const container = document.getElementById('pole-health-diagnostics');
      const cards = state.poles.map(pole => {
        const st = computePoleStats(pole);
        const avgStr = st.avgRx !== null ? `${st.avgRx.toFixed(1)} dBm` : '—';
        let tone = 'border-emerald-200 bg-emerald-50 text-emerald-900';
        if (st.healthStatus === 'critical') tone = 'border-rose-200 bg-rose-50 text-rose-900';
        else if (st.healthStatus === 'warning') tone = 'border-amber-200 bg-amber-50 text-amber-900';

        return `
          <div onclick="selectSinglePole('${pole.id}'); switchView('poles')" class="cursor-pointer rounded-xl border ${tone} p-3.5 space-y-1 hover:shadow-sm transition">
            <div class="flex items-center justify-between">
              <span class="font-black text-xs">${pole.poleNumber} — ${pole.fatCode} (${pole.zone})</span>
              <span class="font-mono text-xs font-black">معدل البور: ${avgStr}</span>
            </div>
            <p class="text-xs font-bold">${st.diagnosisText}</p>
            <p class="text-[11px] opacity-80">المشتركين: ${st.totalSubs}/${pole.capacity} • شغال: ${st.onlineCount} • طافي: ${st.pwrOffCount + st.losCount}</p>
          </div>
        `;
      });
      container.innerHTML = cards.join('');
    }

    function renderAll() {
      applyRealtimeExpiryEngine();
      applyRolePermissionsUI();
      renderAccountControls();
      renderZoneIconsBar();
      updateKPIs();
      populatePoleFilterDropdown();
      renderPoleSelectorSidebar();
      renderPolesGrid();
      renderSubscribersTable();
      renderPagesManagerView();
      renderDiagnosticsView();
      renderUsersManagerView();
    }

    function openSettingsDrawer(defaultTab) {
      const targetTab = defaultTab || (state.currentUser.role === 'admin' ? 'users' : 'subscribers');
      switchView(targetTab);
      document.getElementById('settings-drawer-backdrop').classList.remove('hidden');
      document.getElementById('settings-side-drawer').classList.remove('hidden');
    }

    function closeSettingsDrawer() {
      document.getElementById('settings-drawer-backdrop').classList.add('hidden');
      document.getElementById('settings-side-drawer').classList.add('hidden');
      state.currentView = 'poles';
    }

    function switchView(viewName) {
      if (viewName === 'poles') {
        closeSettingsDrawer();
        return;
      }
      if (viewName === 'users' && state.currentUser.role !== 'admin') {
        showToast('إدارة الحسابات والصلاحيات متاحة للمدير العام فقط');
        return;
      }
      if (viewName === 'pages' && !hasPerm('managePagesAndExport')) {
        showToast('هذا الحساب لا يملك صلاحية إضافة أو تعديل الصفحات');
        return;
      }
      state.currentView = viewName;
      document.getElementById('settings-drawer-backdrop').classList.remove('hidden');
      document.getElementById('settings-side-drawer').classList.remove('hidden');

      ['users', 'pages', 'subscribers', 'diagnostics'].forEach(v => {
        const sec = document.getElementById(`view-${v}`);
        const btn = document.getElementById(`tab-${v}`);
        if (!sec || !btn) return;
        if (v === viewName) {
          sec.classList.remove('hidden');
          btn.className = 'px-3.5 py-2 rounded-xl text-xs font-extrabold bg-blue-600 text-white shadow-sm transition';
        } else {
          sec.classList.add('hidden');
          btn.className = 'px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-white transition';
        }
      });
    }

    function setAccountFilter(acct) {
      state.accountFilter = acct;
      const matchingPoles = state.poles.filter(p => poleHasAccount(p, acct));
      if (state.poleFilter !== 'all' && !matchingPoles.some(p => p.id === state.poleFilter)) {
        state.poleFilter = matchingPoles[0] ? matchingPoles[0].id : 'all';
      }
      renderAll();
    }

    function setQuickStatusFilter(statusKey) {
      const sel = document.getElementById('status-filter');
      const nextVal = (statusKey === 'all') ? 'all' : (state.statusFilter === statusKey ? 'all' : statusKey);
      if (sel) sel.value = nextVal;
      state.statusFilter = nextVal;
      if (nextVal === 'offline' || nextVal === 'weak_power') {
        state.poleFilter = 'all';
      } else {
        const matchingPoles = getFilteredPolesForSidebar();
        if (matchingPoles.length && state.poleFilter === 'all') {
          state.poleFilter = matchingPoles[0].id;
        }
      }
      ['all', 'online', 'offline'].forEach(k => {
        const btn = document.getElementById(`main-flt-${k}`);
        if (!btn) return;
        if (k === state.statusFilter) {
          btn.className = 'px-3 py-1.5 rounded-xl font-black bg-blue-600 text-white text-xs shadow-sm transition';
        } else {
          btn.className = 'px-3 py-1.5 rounded-xl font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 text-xs transition';
        }
      });
      renderAll();
      const msgMap = {
        all: 'تم عرض وفرز جميع المشتركين (الطافي في الأعلى والشغال في الأسفل)',
        online: '🟢 تم فرز وعرض المشتركين الشغالين فقط',
        offline: '🔴 تم فرز وعرض المشتركين الطافين فقط مع أعمدتهم',
        weak_power: '⚠️ تم فرز وعرض المشتركين ذوي البور الضعيف فقط'
      };
      showToast(msgMap[state.statusFilter] || 'تم تطبيق الفلتر');
    }

    function handleFilterChange() {
      const prevSearch = state.searchQuery;
      state.searchQuery = (document.getElementById('search-input')?.value || '').trim();
      state.statusFilter = document.getElementById('status-filter')?.value || 'all';
      state.sortBy = document.getElementById('sort-filter')?.value || 'pole_asc';
      if (state.searchQuery && !prevSearch) {
        state.poleFilter = 'all';
        const pf = document.getElementById('pole-filter');
        if (pf) pf.value = 'all';
      } else if (!state.searchQuery && prevSearch && state.poleFilter === 'all') {
        const matchingPoles = getFilteredPolesForSidebar();
        if (matchingPoles.length) state.poleFilter = matchingPoles[0].id;
      }
      renderAll();
    }

    function clearSubscriberSearch() {
      const inp = document.getElementById('search-input');
      if (inp) inp.value = '';
      state.searchQuery = '';
      const matchingPoles = getFilteredPolesForSidebar();
      if (matchingPoles.length) state.poleFilter = matchingPoles[0].id;
      renderAll();
    }

    function resetFilters() {
      state.zoneFilter = 'all';
      state.poleSearchQuery = '';
      const dpInp = document.getElementById('direct-pole-search-input');
      if (dpInp) dpInp.value = '';
      document.getElementById('search-input').value = '';
      document.getElementById('pole-filter').value = 'all';
      document.getElementById('status-filter').value = 'all';
      document.getElementById('sort-filter').value = 'pole_asc';
      state.searchQuery = '';
      state.poleFilter = 'all';
      state.statusFilter = 'all';
      state.sortBy = 'pole_asc';
      setAccountFilter('all');
    }

    function filterTableByPole(poleId) {
      state.poleFilter = poleId;
      document.getElementById('pole-filter').value = poleId;
      switchView('subscribers');
      renderAll();
    }


    function openPortDetailModal(subId) {
      const sub = state.subscribers.find(s => s.id === subId);
      if (!sub) return;
      const pole = state.poles.find(p => p.id === sub.poleId) || { poleNumber: '—', fatCode: '—', zone: '—', oltPort: '—' };
      const pCat = getPowerCategory(sub.rxPower, sub.status);

      document.getElementById('modal-port-badge').textContent = `${pole.poleNumber} • ${pole.fatCode} • بورت ${sub.port}`;
      document.getElementById('modal-sub-name').textContent = sub.name;

      const waText = encodeURIComponent(
        `تقرير فحص عمود FTTH:\nالمشترك: ${sub.name}\nاليوزر: ${sub.username}\nالعمود: ${pole.poleNumber} (${pole.fatCode} - بورت ${sub.port})\nالحالة: ${sub.status === 'online' ? 'شغال Online' : sub.status === 'power_off' ? 'طافي كهرباء' : 'قطع ضوئي LOS'}\nالبور المستلم: ${sub.rxPower} dBm`
      );

      document.getElementById('modal-port-content').innerHTML = `
        <div class="grid grid-cols-2 gap-2.5">
          <div class="bg-slate-50 rounded-xl p-3 border border-slate-200">
            <span class="text-slate-500 font-bold block text-[11px]">حالة الجهاز (ONT)</span>
            <div class="mt-1">${getStatusBadge(sub)}</div>
          </div>
          <div class="bg-slate-50 rounded-xl p-3 border border-slate-200">
            <span class="text-slate-500 font-bold block text-[11px]">تقييم الإشارة الضوئية</span>
            <div class="mt-1"><span class="px-2 py-0.5 rounded-lg border text-[11px] font-bold ${pCat.badgeClass}">${pCat.label}</span></div>
          </div>
          <div class="bg-slate-50 rounded-xl p-3 border border-slate-200">
            <span class="text-slate-500 font-bold block text-[11px]">بور المشترك (ONT Rx Power)</span>
            <span class="text-lg font-black font-mono ${pCat.textColor}">${sub.status === 'los' ? 'LOS (-35.0)' : `${Number(sub.rxPower).toFixed(1)} dBm`}</span>
          </div>
          <div class="bg-slate-50 rounded-xl p-3 border border-slate-200">
            <span class="text-slate-500 font-bold block text-[11px]">بور البدالة (OLT Rx Power)</span>
            <span class="text-lg font-black font-mono text-slate-900">${sub.status === 'los' ? '—' : `${Number(sub.oltRx).toFixed(1)} dBm`}</span>
          </div>
        </div>

        <div class="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-1.5 font-medium">
          <div class="flex justify-between"><span class="text-slate-500">اليوزر والحساب:</span><span class="font-mono font-bold text-slate-900">${sub.username} (${sub.account})</span></div>
          <div class="flex justify-between"><span class="text-slate-500">موقع العمود:</span><span class="text-slate-900 font-bold">${pole.zone}</span></div>
          <div class="flex justify-between"><span class="text-slate-500">بورت الـ OLT:</span><span class="font-mono font-bold text-blue-600">${pole.oltPort}</span></div>
          <div class="flex justify-between"><span class="text-slate-500">سيريال الـ ONT:</span><span class="font-mono font-bold text-slate-900">${sub.sn || 'غير مسجل'}</span></div>
          <div class="flex justify-between items-center"><span class="text-slate-500">تاريخ الانتهاء والمتبقي:</span><span class="flex items-center gap-1.5 font-mono font-bold text-slate-900"><span>${sub.expires || 'منتهي'}</span>${renderRemainingDaysBadge(sub, true)}</span></div>
          <div class="flex justify-between"><span class="text-slate-500">رقم الهاتف:</span><span class="font-mono font-bold text-slate-900">${sub.phone || 'غير مسجل'}</span></div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-2">
          ${hasPerm('retestOpticalPower') ? `<button type="button" onclick="retestSingleSubPower('${sub.id}')" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold">إعادة فحص البور الآن</button>` : ''}
          ${hasPerm('retestOpticalPower') ? `<a href="https://wa.me/?text=${waText}" target="_blank" rel="noopener noreferrer" class="px-3 py-2 rounded-xl bg-green-50 hover:bg-green-100 text-green-700 border border-green-200 font-bold">إرسال التقرير واتساب</a>` : ''}
          ${hasPerm('editSubscribers') ? `<button type="button" onclick="closePortDetailModal(); openSubscriberModal('${sub.id}')" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold">تعديل</button>` : ''}
          ${hasPerm('editSubscribers') ? `<button type="button" onclick="deleteSubscriber('${sub.id}')" class="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold">فصل البورت</button>` : ''}
        </div>
      `;

      document.getElementById('port-detail-modal').classList.remove('hidden');
    }

    function closePortDetailModal() {
      document.getElementById('port-detail-modal').classList.add('hidden');
    }




    function retestSingleSubPower(subId) {
      const sub = state.subscribers.find(s => s.id === subId);
      if (!sub) return;
      if (sub.status !== 'los') {
        const delta = (Math.random() * 0.4 - 0.2);
        sub.rxPower = Number((Number(sub.rxPower) + delta).toFixed(1));
        sub.oltRx = Number((Number(sub.oltRx) + delta).toFixed(1));
      }
      saveState();
      renderAll();
      openPortDetailModal(subId);
      showToast(`تم تحديث قراءة البور للمشترك ${sub.name}: ${sub.rxPower} dBm`);
    }

    function deleteSubscriber(subId) {
      state.subscribers = state.subscribers.filter(s => s.id !== subId);
      saveState();
      closePortDetailModal();
      renderAll();
      showToast('تم تفريغ البورت وحذف المشترك');
    }

    function openPoleModal(poleId) {
      const modal = document.getElementById('pole-modal');
      if (poleId) {
        const pole = state.poles.find(p => p.id === poleId);
        if (!pole) return;
        document.getElementById('pole-modal-title').textContent = `تعديل بيانات ${pole.poleNumber}`;
        document.getElementById('pole-edit-id').value = pole.id;
        document.getElementById('pole-number-input').value = pole.poleNumber;
        document.getElementById('pole-fat-input').value = pole.fatCode;
        document.getElementById('pole-zone-input').value = pole.zone;
        document.getElementById('pole-olt-input').value = pole.oltPort;
        document.getElementById('pole-capacity-input').value = String(pole.capacity);
        document.getElementById('pole-account-input').value = pole.account;
        document.getElementById('pole-notes-input').value = pole.notes || '';
      } else {
        document.getElementById('pole-modal-title').textContent = 'إضافة عمود / بوكس FAT جديد';
        document.getElementById('pole-edit-id').value = '';
        document.getElementById('pole-form').reset();
      }
      modal.classList.remove('hidden');
    }

    function closePoleModal() {
      document.getElementById('pole-modal').classList.add('hidden');
    }

    function savePoleForm(e) {
      e.preventDefault();
      const editId = document.getElementById('pole-edit-id').value;
      const newId = editId || 'pole-' + Date.now();
      const poleData = {
        id: newId,
        poleNumber: document.getElementById('pole-number-input').value.trim(),
        fatCode: document.getElementById('pole-fat-input').value.trim(),
        zone: document.getElementById('pole-zone-input').value.trim(),
        oltPort: document.getElementById('pole-olt-input').value.trim(),
        capacity: Number(document.getElementById('pole-capacity-input').value),
        account: document.getElementById('pole-account-input').value,
        notes: document.getElementById('pole-notes-input').value.trim()
      };

      if (editId) {
        const idx = state.poles.findIndex(p => p.id === editId);
        if (idx !== -1) state.poles[idx] = poleData;
      } else {
        state.poles.push(poleData);
        state.poleFilter = newId;
      }
      saveState();
      closePoleModal();
      renderAll();
      showToast('تم حفظ بيانات العمود واختياره بنجاح');
    }

    function openSubscriberModal(subId) {
      const poleSel = document.getElementById('sub-pole-select');
      poleSel.innerHTML = state.poles.map(p => `<option value="${p.id}">${p.poleNumber} — ${p.fatCode}</option>`).join('');

      if (subId) {
        const sub = state.subscribers.find(s => s.id === subId);
        if (!sub) return;
        document.getElementById('sub-modal-title').textContent = `تعديل المشترك: ${sub.name}`;
        document.getElementById('sub-edit-id').value = sub.id;
        poleSel.value = sub.poleId;
        populateAvailablePorts(sub.port);
        document.getElementById('sub-port-select').value = String(sub.port);
        document.getElementById('sub-name-input').value = sub.name;
        document.getElementById('sub-username-input').value = sub.username;
        document.getElementById('sub-status-input').value = sub.status;
        document.getElementById('sub-account-input').value = sub.account;
        document.getElementById('sub-rx-input').value = sub.rxPower;
        document.getElementById('sub-oltrx-input').value = sub.oltRx;
        document.getElementById('sub-phone-input').value = sub.phone || '';
        document.getElementById('sub-sn-input').value = sub.sn || '';
      } else {
        document.getElementById('sub-modal-title').textContent = 'ربط مشترك جديد على عمود';
        document.getElementById('sub-edit-id').value = '';
        document.getElementById('subscriber-form').reset();
        const defaultPoleId = (state.poleFilter !== 'all' && state.poles.some(p => p.id === state.poleFilter))
          ? state.poleFilter
          : (state.poles[0] ? state.poles[0].id : '');
        if (defaultPoleId) {
          poleSel.value = defaultPoleId;
          populateAvailablePorts();
        }
      }
      document.getElementById('subscriber-modal').classList.remove('hidden');
    }

    function openSubscriberModalForPort(poleId, portNum) {
      openSubscriberModal();
      const poleSel = document.getElementById('sub-pole-select');
      poleSel.value = poleId;
      populateAvailablePorts(portNum);
      document.getElementById('sub-port-select').value = String(portNum);
      const pole = state.poles.find(p => p.id === poleId);
      if (pole) {
        document.getElementById('sub-account-input').value = pole.account;
      }
    }

    function populateAvailablePorts(keepPort) {
      const poleId = document.getElementById('sub-pole-select').value;
      const pole = state.poles.find(p => p.id === poleId);
      const portSel = document.getElementById('sub-port-select');
      if (!pole) return;

      const editId = document.getElementById('sub-edit-id').value;
      const usedPorts = state.subscribers
        .filter(s => s.poleId === poleId && s.id !== editId)
        .map(s => Number(s.port));

      let html = '';
      for (let i = 1; i <= pole.capacity; i++) {
        const busy = usedPorts.includes(i);
        html += `<option value="${i}" ${busy && i !== Number(keepPort) ? 'disabled' : ''}>بورت ${i} ${busy ? '(مشغول)' : '(فارغ)'}</option>`;
      }
      portSel.innerHTML = html;
      const firstFree = Array.from({ length: pole.capacity }, (_, idx) => idx + 1).find(n => !usedPorts.includes(n));
      if (keepPort) {
        portSel.value = String(keepPort);
      } else if (firstFree) {
        portSel.value = String(firstFree);
      }
    }

    function closeSubscriberModal() {
      document.getElementById('subscriber-modal').classList.add('hidden');
    }

    function saveSubscriberForm(e) {
      e.preventDefault();
      const editId = document.getElementById('sub-edit-id').value;
      const statusVal = document.getElementById('sub-status-input').value;
      const rxVal = statusVal === 'los' ? -35.0 : Number(document.getElementById('sub-rx-input').value);
      const targetPoleId = document.getElementById('sub-pole-select').value;

      const subObj = {
        id: editId || 'sub-' + Date.now(),
        poleId: targetPoleId,
        port: Number(document.getElementById('sub-port-select').value),
        name: document.getElementById('sub-name-input').value.trim(),
        username: document.getElementById('sub-username-input').value.trim(),
        status: statusVal,
        account: document.getElementById('sub-account-input').value,
        rxPower: rxVal,
        oltRx: Number(document.getElementById('sub-oltrx-input').value),
        phone: document.getElementById('sub-phone-input').value.trim(),
        sn: document.getElementById('sub-sn-input').value.trim(),
        lastSeen: statusVal === 'online' ? 'الآن' : 'منذ قليل'
      };

      if (editId) {
        const idx = state.subscribers.findIndex(s => s.id === editId);
        if (idx !== -1) state.subscribers[idx] = subObj;
      } else {
        state.subscribers.push(subObj);
      }

      state.poleFilter = targetPoleId;
      saveState();
      closeSubscriberModal();
      renderAll();
      showToast('تم حفظ المشترك وتحديث بيانات العمود');
    }

    function saveNewPortalPage(e) {
      e.preventDefault();
      const rawCode = document.getElementById('new-page-code').value.trim().replace(/\s+/g, '_');
      const label = document.getElementById('new-page-label').value.trim();
      const portalUrl = document.getElementById('new-page-url').value.trim() || 'https://admin.ftth.iq';
      const zone = document.getElementById('new-page-zone').value.trim() || 'قاطع جديد';

      if (!rawCode || !label) return;
      if (state.pages.some(p => p.code.toLowerCase() === rawCode.toLowerCase())) {
        showToast('معرف الصفحة موجود مسبقاً!');
        return;
      }

      state.pages.push({ code: rawCode, label, portalUrl, zone });
      document.getElementById('add-page-form').reset();
      document.getElementById('new-page-url').value = 'https://admin.ftth.iq';
      saveState();
      renderAll();
      showToast(`تمت إضافة الصفحة "${label}" بنجاح!`);
    }

    function deletePortalPage(code) {
      state.pages = state.pages.filter(p => p.code !== code);
      if (state.accountFilter === code) state.accountFilter = 'all';
      saveState();
      renderAll();
      showToast('تم حذف الصفحة');
    }

    function fillSmartPasteExample() {
      const sampleLines = [
        'حيدر كاظم جواد | hle_28570_81 | شغال Online | -18.6 dBm | 07801122991',
        'كرار فاضل عباس | hle_28570_82 | شغال Online | -19.4 dBm | 07801122992',
        'مصطفى جبار علوان | hle_28570_83 | طافي كهرباء | -20.1 dBm | 07801122993',
        'زيدون قاسم رحيم | hle_28570_84 | Online | -25.7 dBm | 07801122994',
        'وسام كريم داخل | hle_28570_85 | LOS قطع | -35.0 dBm | 07801122995'
      ].join('\n');
      document.getElementById('paste-new-pole-name').value = 'عمود 405 - FAT-DGH-12';
      document.getElementById('smart-paste-textarea').value = sampleLines;
      showToast('تم تجهيز النص — اضغط "تحليل النص وإضافة المشتركين للعمود"');
    }

    function processSmartPagePaste() {
      const rawText = document.getElementById('smart-paste-textarea').value.trim();
      if (!rawText) {
        showToast('يرجى لصق نص المشتركين أولاً');
        return;
      }

      const account = document.getElementById('paste-target-account').value || 'hle';
      const targetPoleChoice = document.getElementById('paste-target-pole').value;
      const customPoleTitle = document.getElementById('paste-new-pole-name').value.trim();

      let poleId = targetPoleChoice;
      let poleObj = state.poles.find(p => p.id === poleId);

      if (targetPoleChoice === 'auto' || !poleObj) {
        poleId = 'pole-' + Date.now();
        const parts = customPoleTitle ? customPoleTitle.split('-') : [];
        const poleNumber = (parts[0] || `عمود ${state.poles.length + 101}`).trim();
        const fatCode = (parts.slice(1).join('-') || `FAT-${state.poles.length + 1}`).trim();
        poleObj = {
          id: poleId,
          poleNumber,
          fatCode,
          zone: `مستورد من صفحة ${account}`,
          oltPort: 'OLT-01 / 0/1/5',
          capacity: 16,
          account,
          notes: 'تمت إضافته بالنسخ المباشر من صفحة الوكيل'
        };
        state.poles.push(poleObj);
      }

      const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      const existingPorts = state.subscribers.filter(s => s.poleId === poleId).map(s => Number(s.port));
      let nextPort = 1;
      let addedCount = 0;

      lines.forEach((line, idx) => {
        while (existingPorts.includes(nextPort)) nextPort++;
        const powerMatch = line.match(/-\d{1,2}(?:\.\d+)?/);
        const rxPower = powerMatch ? Number(powerMatch[0]) : -19.8;

        const lower = line.toLowerCase();
        let status = 'online';
        if (lower.includes('los') || lower.includes('قطع') || rxPower <= -31) {
          status = 'los';
        } else if (lower.includes('offline') || lower.includes('طافي') || lower.includes('dying')) {
          status = 'power_off';
        }

        const phoneMatch = line.match(/07[5789]\d{8}/);
        const phone = phoneMatch ? phoneMatch[0] : '';

        const userMatch = line.match(/[a-zA-Z]{2,}[a-zA-Z0-9_@.-]*/);
        const username = (userMatch && !['online', 'offline', 'los', 'dbm', 'hwtc', 'alcl'].includes(userMatch[0].toLowerCase()))
          ? userMatch[0]
          : `${account}_user_${nextPort}`;

        const segments = line.split(/[|\t,;]+/).map(s => s.trim()).filter(Boolean);
        let name = segments[0] || `مشترك بورت ${nextPort}`;
        if (name.length > 42) name = name.slice(0, 42);

        state.subscribers.push({
          id: 'sub-' + Date.now() + '-' + idx,
          poleId,
          port: nextPort,
          name,
          username,
          account,
          status,
          rxPower: status === 'los' ? -35.0 : rxPower,
          oltRx: status === 'los' ? -35.0 : Number((rxPower - 1.5).toFixed(1)),
          phone,
          sn: 'HWTC' + Math.floor(100000 + Math.random() * 899999),
          lastSeen: status === 'online' ? 'الآن' : 'منذ قليل'
        });
        existingPorts.push(nextPort);
        addedCount++;
      });

      if (existingPorts.length > poleObj.capacity) {
        poleObj.capacity = 16;
      }

      document.getElementById('smart-paste-textarea').value = '';
      document.getElementById('paste-new-pole-name').value = '';
      state.poleFilter = poleId;
      saveState();
      renderAll();
      switchView('poles');
      showToast(`تم استيراد ${addedCount} مشترك وعرض ${poleObj.poleNumber} فوراً!`);
    }

    function handleFileUpload(event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function(e) {
        const content = String(e.target.result || '').trim();
        if (!content) return;
        if (content.startsWith('{') || content.startsWith('[')) {
          document.getElementById('import-json-textarea').value = content;
          importFromTextarea();
        } else {
          document.getElementById('smart-paste-textarea').value = content;
          processSmartPagePaste();
        }
      };
      reader.readAsText(file);
    }

    function copyExtractorScript() {
      const scriptText = `(async () => {
  console.log("⏳ جاري سحب بيانات المشتركين بالاعتماد الحصري على رقم الفات الرسمي (FAT Number - deviceDetails.fat) وليس اسم الاشتراك...");
  const apiRaw = [];
  const fatByCustId = new Map();

  function captureJsonPayload(j) {
    if (!j) return;
    const arr = j.data || j.items || j.results || j.content || (Array.isArray(j) ? j : null);
    if (!Array.isArray(arr)) return;
    apiRaw.push(...arr);
    arr.forEach(item => {
      if (!item || typeof item !== "object") return;
      if (item.deviceDetails && item.customer && item.customer.id) {
        const cid = String(item.customer.id).trim();
        const dd = item.deviceDetails || {};
        const fatVal = (dd.fat && dd.fat.displayValue) ? String(dd.fat.displayValue).trim().toUpperCase() : "";
        const fdtVal = (dd.fdt && dd.fdt.displayValue) ? String(dd.fdt.displayValue).trim().toUpperCase() : ((item.zone && item.zone.displayValue) ? String(item.zone.displayValue).trim().toUpperCase() : "");
        const fatMatch = fatVal.match(/(\d{1,2})/);
        if (fatVal && fatMatch) {
          fatByCustId.set(cid, {
            custId: cid,
            name: String(item.customer.displayValue || "").trim(),
            fat: "FAT" + parseInt(fatMatch[1], 10),
            fatNumber: parseInt(fatMatch[1], 10),
            fdt: fdtVal,
            sn: String(dd.serial || "").trim(),
            username: String(dd.username || "").trim(),
            lat: item.gpsCoordinate ? item.gpsCoordinate.latitude : null,
            lng: item.gpsCoordinate ? item.gpsCoordinate.longitude : null
          });
        }
      }
    });
  }

  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(m, u) {
    this.addEventListener("load", function() {
      try { captureJsonPayload(JSON.parse(this.responseText)); } catch(e) {}
    });
    return origOpen.apply(this, arguments);
  };

  const origFetch = window.fetch;
  window.fetch = async function(...args) {
    const res = await origFetch.apply(this, args);
    try { res.clone().json().then(captureJsonPayload).catch(() => {}); } catch(e) {}
    return res;
  };

  const firstBtn = document.querySelector('button.mat-paginator-navigation-first, [aria-label*="First"], [aria-label*="الأولى"]');
  const prevBtn = document.querySelector('button.mat-paginator-navigation-previous, [aria-label*="Previous"], [aria-label*="السابق"]');
  const nextBtn0 = document.querySelector('button.mat-paginator-navigation-next, [aria-label*="Next"], [aria-label*="التالي"]');

  if (firstBtn && !firstBtn.disabled) {
    firstBtn.click();
    await new Promise(r => setTimeout(r, 2200));
  } else {
    while (prevBtn && !prevBtn.disabled) {
      prevBtn.click();
      await new Promise(r => setTimeout(r, 1200));
    }
  }
  // Force Page 1 API reload so Page 1 deviceDetails.fat is 100% captured!
  if (nextBtn0 && !nextBtn0.disabled) {
    nextBtn0.click();
    await new Promise(r => setTimeout(r, 2200));
    if (prevBtn && !prevBtn.disabled) {
      prevBtn.click();
      await new Promise(r => setTimeout(r, 2400));
    }
  }

  const all = new Map();
  let page = 1;
  while (true) {
    await new Promise(r => setTimeout(r, 2200));
    document.querySelectorAll('[id^="cc-"], .item-overview').forEach(c => {
      const text = (c.innerText || "").replace(/\s+/g, " ").trim();
      const links = Array.from(c.querySelectorAll("a[href]")).map(a => a.getAttribute("href"));
      const custLink = links.find(h => h && h.includes("customer-details/")) || "";
      const custId = custLink.split("customer-details/")[1]?.replace(/\D+/g, "") || (c.querySelector('[data-test-id*="cst-id"]')?.innerText || "").replace(/\D+/g, "");
      const subId = custId || (c.id?.startsWith("cc-") ? c.id.replace("cc-", "") : text.slice(0, 40));
      const fatInfo = fatByCustId.get(String(custId)) || {};
      all.set(String(subId), {
        subId: String(subId),
        custId: String(custId || subId),
        name: fatInfo.name || (c.querySelector('[data-test-id*="cst-name"]')?.innerText || "").trim(),
        fat: fatInfo.fat || "",
        fatNumber: fatInfo.fatNumber || null,
        fdt: fatInfo.fdt || (c.querySelector('[data-test-id*="cst-zone"]')?.innerText || "").trim(),
        sn: fatInfo.sn || "",
        links,
        text
      });
    });
    console.log("✅ صفحة " + page + " — المجموع: " + all.size + " مشترك (تم التقاط رقم الفات الرسمي لـ " + fatByCustId.size + " مشترك)");
    const nextBtn = document.querySelector('button.mat-paginator-navigation-next, [aria-label*="Next"], [aria-label*="التالي"]');
    if (!nextBtn || nextBtn.disabled || page >= 60) break;
    nextBtn.click();
    page++;
  }

  // Merge captured FAT numbers into all records
  all.forEach((val, key) => {
    const fInfo = fatByCustId.get(String(val.custId));
    if (fInfo) {
      val.fat = fInfo.fat;
      val.fatNumber = fInfo.fatNumber;
      val.fdt = fInfo.fdt;
      val.sn = fInfo.sn || val.sn;
      val.name = fInfo.name || val.name;
    }
  });

  const out = {
    mode: "fat_strict_sync_v3",
    pulledBy: "FAT_NUMBER_ONLY",
    totalFiltered: all.size,
    fatCapturedCount: fatByCustId.size,
    apiCount: apiRaw.length,
    activeSubscribers: Array.from(all.values()),
    apiRaw
  };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: "application/json" }));
  a.download = "ftth_fat_sync_" + all.size + ".json";
  a.click();
  console.log("🎉 اكتمل السحب برقم الفات (FAT)! العدد الكلي: " + all.size + " | أرقام الفات الرسمية المسحوبة: " + fatByCustId.size);
})();`;
      const temp = document.createElement('textarea');
      temp.value = scriptText;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
      showToast('تم نسخ كود السحب برقم الفات (FAT) — الصقه في Console صفحة المشتركين (/customers) أو الاشتراكات!');
    }

    function fillSampleImportJSON() {
      const sample = {
        poleNumber: 'عمود 310',
        fatCode: 'FAT-DGH-09',
        zone: 'الحي الجديد - الدغارة',
        oltPort: 'OLT-01 / 0/1/7',
        capacity: 8,
        account: 'alhil',
        subscribers: [
          { port: 1, name: 'سلام عادل محسن', username: 'FDW175-34-01A', status: 'online', rxPower: -18.7, oltRx: -20.2, phone: '07801234567' },
          { port: 2, name: 'أكرم جليل كاظم', username: 'FDW175-34-02A', status: 'power_off', rxPower: -19.4, oltRx: -21.0, phone: '07807654321' }
        ]
      };
      document.getElementById('import-json-textarea').value = JSON.stringify(sample, null, 2);
      showToast('تم تجهيز نموذج JSON');
    }

    function importFromTextarea() {
      const raw = document.getElementById('import-json-textarea').value.trim();
      if (!raw) {
        showToast('يرجى لصق كود JSON أو رفع الملف أولاً');
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.poles) && Array.isArray(parsed.subscribers) && !parsed.apiRaw) {
          state.poles = parsed.poles; state.subscribers = parsed.subscribers;
          if (parsed.pages) state.pages = parsed.pages;
          saveState(); showToast('تم استيراد البيانات بنجاح');
          setTimeout(() => location.reload(), 700); return;
        }

        // First: extract any official FAT mappings (deviceDetails.fat.displayValue) from apiRaw or subscribers array!
        const fatMapByCustId = new Map();
        const apiList = Array.isArray(parsed.apiRaw) ? parsed.apiRaw : (Array.isArray(parsed.capturedApis) ? parsed.capturedApis : []);
        apiList.forEach(entry => {
          const obj = (entry && entry.data) ? entry.data : entry;
          const items = Array.isArray(obj) ? obj : (obj && Array.isArray(obj.data) ? obj.data : [obj]);
          items.forEach(r => {
            if (!r || typeof r !== 'object') return;
            const cid = (r.customer && r.customer.id) ? String(r.customer.id).trim() : (r.customerId ? String(r.customerId).trim() : '');
            const dd = r.deviceDetails || {};
            const fatDisp = (dd.fat && dd.fat.displayValue) ? String(dd.fat.displayValue).trim().toUpperCase() : '';
            const fdtDisp = (dd.fdt && dd.fdt.displayValue) ? String(dd.fdt.displayValue).trim().toUpperCase() : ((r.zone && r.zone.displayValue) ? String(r.zone.displayValue).trim().toUpperCase() : '');
            if (cid && fatDisp) {
              fatMapByCustId.set(cid, {
                fat: fatDisp,
                fdt: fdtDisp,
                sn: dd.serial ? String(dd.serial).trim() : '',
                username: dd.username ? String(dd.username).trim() : '',
                name: (r.customer && r.customer.displayValue) ? String(r.customer.displayValue).trim() : '',
                lat: (r.gpsCoordinate && r.gpsCoordinate.latitude) ? Number(r.gpsCoordinate.latitude) : null,
                lng: (r.gpsCoordinate && r.gpsCoordinate.longitude) ? Number(r.gpsCoordinate.longitude) : null
              });
            }
            // Also capture live subscription status / session / expiry if present in apiRaw
            if (cid && ('hasActiveSession' in r || 'expires' in r)) {
              const targetSub = state.subscribers.find(s => String(s.subId || '').trim() === cid);
              if (targetSub) {
                const isAct = r.status === 'Active';
                targetSub.status = isAct ? 'online' : 'los';
                targetSub.subStatus = r.status || (isAct ? 'Active' : 'Expired');
                targetSub.hasActiveSession = Boolean(r.hasActiveSession);
                if (r.expires) {
                  targetSub.expiresIso = String(r.expires);
                  targetSub.expires = String(r.expires).slice(0, 10);
                }
                if (r.ipAddress || (r.activeSession && r.activeSession.ipAddress)) {
                  targetSub.ipAddress = r.ipAddress || r.activeSession.ipAddress;
                } else if (!isAct || !r.hasActiveSession) {
                  targetSub.ipAddress = '';
                }
                if (!isAct) targetSub.rxPower = -35.0;
              }
            }
          });
        });

        // Apply official FAT re-assignment to any matching subscriber in state.subscribers
        let fatMovedCount = 0;
        if (fatMapByCustId.size > 0) {
          state.subscribers.forEach(sub => {
            const sid = String(sub.subId || '').trim();
            const fInfo = fatMapByCustId.get(sid);
            if (fInfo && fInfo.fat) {
              const targetPole = resolvePoleByOfficialFat(fInfo.fdt || sub.zoneCode, fInfo.fat, sub.account);
              if (targetPole) {
                if (sub.poleId !== targetPole.id) fatMovedCount++;
                sub.poleId = targetPole.id;
                sub.zoneCode = targetPole.zoneCode;
                sub.fdtCode = targetPole.fdtCode;
                sub.officialFat = targetPole.officialFat;
                sub.fatNumber = targetPole.poleNumRaw;
                sub.fatConfirmed = true;
              }
              if (fInfo.sn) sub.sn = fInfo.sn;
              if (fInfo.lat && fInfo.lng) { sub.lat = fInfo.lat; sub.lng = fInfo.lng; }
            }
          });
        }

        // Handle Filtered Active or FAT Sync List
        const syncList = Array.isArray(parsed.activeSubscribers) ? parsed.activeSubscribers : ((parsed.mode === 'filtered_sync' || parsed.mode === 'fat_strict_sync_v3') && Array.isArray(parsed.subscribers) ? parsed.subscribers : null);
        if (syncList && syncList.length > 0) {
          const idSet = new Set();
          const ontSet = new Set();
          const nameSet = new Set();
          const rawTextBlob = [];
          syncList.forEach(item => {
            const cid = String(item.custId || item.subId || item.id || '').replace(/^cc-/, '').trim();
            if (cid) idSet.add(cid);
            if (item.sn || item.ont) ontSet.add(String(item.sn || item.ont).trim().toUpperCase());
            if (item.name && !item.name.startsWith('FTTH ')) nameSet.add(String(item.name).replace(/\s+/g, ' ').trim());
            if (item.text) rawTextBlob.push(String(item.text));
            // Also check if item itself carries fat & fdt
            if (cid && item.fat) {
              const sub = state.subscribers.find(s => String(s.subId || '').trim() === cid);
              if (sub) {
                const targetPole = resolvePoleByOfficialFat(item.fdt || sub.zoneCode, item.fat, sub.account);
                if (targetPole) {
                  if (sub.poleId !== targetPole.id) fatMovedCount++;
                  sub.poleId = targetPole.id;
                  sub.zoneCode = targetPole.zoneCode;
                  sub.fdtCode = targetPole.fdtCode;
                  sub.officialFat = targetPole.officialFat;
                  sub.fatNumber = targetPole.poleNumRaw;
                  sub.fatConfirmed = true;
                }
              }
            }
          });

          apiList.forEach(r => {
            if (!r || typeof r !== 'object') return;
            const cid = (r.customer && r.customer.id) ? String(r.customer.id).trim() : (r.customerId ? String(r.customerId).trim() : null);
            const cname = (r.customer && r.customer.displayValue) ? String(r.customer.displayValue).replace(/\s+/g, ' ').trim() : null;
            if (cid) idSet.add(cid);
            if (cname) nameSet.add(cname);
          });

          // If this dump was pulled from /customers purely to update FAT numbers, don't flip subscription online/offline unless it's a /subscriptions filter dump
          const isSubscriptionsStatusDump = syncList.some(x => x.text && (x.text.includes('تاريخ انتهاء الصلاحية') || x.text.includes('مده الالتزام')));
          const nowStr = new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' }) + ' • تحديث برقم الفات (FAT)';
          let onlineCnt = 0;
          let offlineCnt = 0;

          if (isSubscriptionsStatusDump) {
            const combinedTexts = rawTextBlob.join(' || ');
            const isListRepresentingOnline = syncList.length >= 450;
            state.subscribers.forEach(sub => {
              const sid = String(sub.subId || '').trim();
              const sn = String(sub.sn || '').trim().toUpperCase();
              const nm = String(sub.name || '').replace(/\s+/g, ' ').trim();
              // Match strictly by Customer ID (subId), ONT Serial (sn), or full Subscriber Name — NEVER by username!
              const inList = (sid && idSet.has(sid)) || (sn && sn !== 'بدون جهاز ONT' && ontSet.has(sn)) || (nm && nameSet.has(nm)) || (sid && combinedTexts.includes(sid));
              const shouldBeOnline = isListRepresentingOnline ? inList : !inList;
              if (shouldBeOnline) {
                sub.status = 'online';
                if (Number(sub.rxPower) <= -30) sub.rxPower = -19.4;
                sub.lastSeen = `🟢 شغال (${sub.officialFat || 'FAT'}) • ` + (sub.expires ? 'ينتهي ' + sub.expires : (sub.created || ''));
                onlineCnt++;
              } else {
                sub.status = 'los';
                sub.rxPower = -35.0;
                sub.expires = 'منتهي';
                sub.hasActiveSession = false;
                sub.ipAddress = '';
                sub.lastSeen = `🔴 طافي (${sub.officialFat || 'FAT'}) • ` + (sub.created || '');
                offlineCnt++;
              }
              sub.lastUpdated = nowStr;
            });
          }

          applyRealtimeExpiryEngine();
          saveState();
          renderAll();
          switchView('poles');
          showToast(`✅ تم التحديث برقم الفات (FAT) بنجاح! (تم تصحيح/تثبيت الفات لـ ${fatMapByCustId.size || syncList.length} مشترك)`);
          return;
        }

        if (parsed.poles && parsed.subscribers && Array.isArray(parsed.poles)) {
          state.poles = parsed.poles;
          state.subscribers = parsed.subscribers;
          applyRealtimeExpiryEngine();
          saveState();
          renderAll();
          switchView('poles');
          showToast(`تم استيراد قاعدة البيانات (${state.subscribers.length} مشترك) بنجاح!`);
          return;
        }

        // Support National Project Console dumps (ftth_all_pages_status.json / live_sync.json)
        const incomingSubs = Array.isArray(parsed.subscribers) ? parsed.subscribers : (Array.isArray(parsed.sample) ? parsed.sample : null);
        if (incomingSubs || apiList.length > 0) {
          const bySubId = {};
          state.subscribers.forEach(s => { if (s.subId) bySubId[String(s.subId).trim()] = s; });
          const nowStr = new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' }) + ' • تحديث برقم الفات';
          let updatedCount = 0;
          let addedCount = 0;

          if (incomingSubs) {
            incomingSubs.forEach(d => {
              if (!d) return;
              const sid = String(d.subId || d.custId || d.id || '').replace(/^cc-/, '').trim();
              if (!sid) return;
              let sub = bySubId[sid];
              const fInfo = fatMapByCustId.get(sid) || {};
              const fatVal = d.fat || d.officialFat || fInfo.fat || '';
              const fdtVal = d.fdt || d.zone || fInfo.fdt || '';
              const ontVal = String(d.sn || d.ont || fInfo.sn || '').trim().toUpperCase();
              const devVal = String(d.username || d.device || fInfo.username || '').trim();

              if (sub) {
                if (d.name && !d.name.includes('')) sub.name = d.name;
                if (ontVal) sub.sn = ontVal;
                if (devVal) {
                  sub.username = devVal;
                  if (devVal.includes('-')) sub.portLabel = devVal.split('-').pop().trim();
                }
                // Strictly assign pole from official FAT number (NEVER from username!)
                if (fatVal) {
                  const targetPole = resolvePoleByOfficialFat(fdtVal || sub.zoneCode, fatVal, sub.account);
                  if (targetPole) {
                    sub.poleId = targetPole.id;
                    sub.zoneCode = targetPole.zoneCode;
                    sub.fdtCode = targetPole.fdtCode;
                    sub.officialFat = targetPole.officialFat;
                    sub.fatNumber = targetPole.poleNumRaw;
                    sub.fatConfirmed = true;
                  }
                }
                if (d.status === 'Active' || d.isActive === true) {
                  sub.status = 'online';
                } else if (d.status === 'Inactive' || d.status === 'Expired' || d.isActive === false) {
                  sub.status = 'los';
                  sub.rxPower = -35.0;
                }
                sub.lastUpdated = nowStr;
                updatedCount++;
              } else if (fatVal) {
                // Only add new subscriber onto the pole of their official FAT number (never from username!)
                const acct = d.account || 'alhil';
                const targetPole = resolvePoleByOfficialFat(fdtVal, fatVal, acct) || state.poles[0];
                const newSub = {
                  id: 'sub-' + sid,
                  subId: sid,
                  poleId: targetPole.id,
                  port: 1,
                  portLabel: devVal.includes('-') ? devVal.split('-').pop().trim() : 'P1',
                  name: d.name || fInfo.name || ('مشترك ' + sid),
                  username: devVal || ('SUB-' + sid),
                  officialFat: targetPole.officialFat,
                  fatNumber: targetPole.poleNumRaw,
                  fatConfirmed: true,
                  account: acct,
                  zoneCode: targetPole.zoneCode,
                  fdtCode: targetPole.fdtCode,
                  status: (d.isActive === false || d.status === 'Inactive') ? 'los' : 'online',
                  rxPower: (d.isActive === false || d.status === 'Inactive') ? -35.0 : -19.5,
                  oltRx: (d.isActive === false || d.status === 'Inactive') ? -35.0 : -21.2,
                  phone: '',
                  sn: ontVal || 'بدون جهاز ONT',
                  created: d.createdAt || '18.11.2026',
                  address: d.address || 'Qadisiya, Diwaniyah',
                  lastSeen: `مربوط (${targetPole.officialFat})`,
                  lastUpdated: nowStr
                };
                state.subscribers.push(newSub);
                bySubId[sid] = newSub;
                addedCount++;
              }
            });
          }

          applyRealtimeExpiryEngine();
          saveState();
          renderAll();
          switchView('poles');
          showToast(`✅ تم سحب وتحديث ${updatedCount} مشترك (${addedCount} جديد) على رقم الفات الرسمي (FAT)!`);
          return;
        }
      } catch (err) {
        console.error(err);
        showToast('حدث خطأ في قراءة ملف JSON — تأكد من صحة صيغة الملف');
      }
    }

    function resetDefaultData() {
      state.pages = JSON.parse(JSON.stringify(DEFAULT_DATA.pages));
      state.poles = JSON.parse(JSON.stringify(DEFAULT_DATA.poles));
      state.subscribers = JSON.parse(JSON.stringify(DEFAULT_DATA.subscribers));
      state.poleFilter = state.poles[0].id;
      saveState();
      renderAll();
      showToast('تمت استعادة البيانات الافتراضية');
    }

    function exportDataJSON() {
      const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify({
        pages: state.pages,
        poles: state.poles,
        subscribers: state.subscribers
      }, null, 2));
      const a = document.createElement('a');
      a.setAttribute('href', dataStr);
      a.setAttribute('download', 'ftth_poles_backup.json');
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast('تم تحميل ملف النسخة الاحتياطية JSON');
    }

    function exportDataCSV() {
      const headers = ['Pole', 'FAT_Code', 'Port', 'Subscriber_Name', 'Username', 'Account', 'Status', 'ONT_Rx_dBm', 'OLT_Rx_dBm', 'Phone'];
      const rows = state.subscribers.map(s => {
        const p = state.poles.find(x => x.id === s.poleId) || {};
        return [
          p.poleNumber || '',
          p.fatCode || '',
          s.port,
          `"${s.name}"`,
          s.username,
          s.account,
          s.status,
          s.rxPower,
          s.oltRx,
          s.phone || ''
        ].join(',');
      });
      const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + encodeURIComponent([headers.join(','), ...rows].join('\n'));
      const a = document.createElement('a');
      a.setAttribute('href', csvContent);
      a.setAttribute('download', 'ftth_poles_subscribers.csv');
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast('تم تصدير جدول الأعمدة والمشتركين بصيغة CSV');
    }


    const PIN_STORAGE_KEY = 'ftth_iq_site_pin_code';
    const EMBEDDED_SITE_PIN = '';

    function showMainAppWorkspace(show) {
      const hdr = document.getElementById('app-header');
      const mn = document.getElementById('app-main');
      const lockEl = document.getElementById('pin-lock-overlay');
      if (show) {
        if (hdr) hdr.classList.remove('hidden');
        if (mn) mn.classList.remove('hidden');
        if (lockEl) lockEl.classList.add('hidden');
      } else {
        if (hdr) hdr.classList.add('hidden');
        if (mn) mn.classList.add('hidden');
        if (lockEl) lockEl.classList.remove('hidden');
      }
    }

    function applyRolePermissionsUI() {
      const isAdmin = state.currentUser && state.currentUser.role === 'admin';
      const badgeText = document.getElementById('current-user-badge-text');
      const limitedBanner = document.getElementById('limited-account-banner');
      const limitedName = document.getElementById('limited-banner-name');
      const limitedPerms = document.getElementById('limited-banner-perms');

      if (badgeText) {
        badgeText.textContent = isAdmin
          ? `${state.currentUser.name || 'المدير العام'}`
          : `${state.currentUser.name}`;
      }

      if (limitedBanner) {
        if (isAdmin) {
          limitedBanner.classList.add('hidden');
        } else {
          limitedBanner.classList.remove('hidden');
          const allowedList = ['قراءة الأعمدة والبور'];
          if (hasPerm('retestOpticalPower')) allowedList.push('فحص البورت وواتساب');
          if (hasPerm('viewSubscriberDetails')) allowedList.push('عرض السيريال والمعرف');
          if (hasPerm('editSubscribers')) allowedList.push('تعديل المشتركين');
          if (hasPerm('editPoles')) allowedList.push('تعديل الأعمدة');
          const zoneLabel = state.currentUser.allowedZone === 'all' ? 'كل الزونات' : `زون ${state.currentUser.allowedZone} فقط`;
          if (limitedName) limitedName.textContent = `${state.currentUser.name} (${zoneLabel})`;
          if (limitedPerms) limitedPerms.textContent = `— الصلاحيات المسموحة: ${allowedList.join(' • ')}`;
        }
      }

      const toggleEl = (id, show) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (show) el.classList.remove('hidden');
        else el.classList.add('hidden');
      };

      const canOpenDrawer = isAdmin || hasPerm('managePagesAndExport') || hasPerm('viewPolesAndPower');
      toggleEl('btn-open-settings-drawer', isAdmin);
      toggleEl('tab-users', isAdmin);
      toggleEl('btn-header-download-site', isAdmin);
      toggleEl('btn-header-deploy-guide', isAdmin);
      toggleEl('btn-header-add-pole', hasPerm('editPoles'));
      toggleEl('btn-sidebar-new-pole', hasPerm('editPoles'));
      toggleEl('btn-header-add-sub', hasPerm('editSubscribers'));
      toggleEl('tab-pages', hasPerm('managePagesAndExport'));

      if (!isAdmin && state.currentUser.allowedZone && state.currentUser.allowedZone !== 'all') {
        state.zoneFilter = state.currentUser.allowedZone;
      }
    }

    function renderUsersManagerView() {
      const listEl = document.getElementById('staff-users-list');
      const cntBadge = document.getElementById('staff-count-badge');
      const reqLoginChk = document.getElementById('require-login-checkbox');
      const adminUserInp = document.getElementById('admin-username-setting');
      const adminPinInp = document.getElementById('admin-pin-setting');

      if (reqLoginChk && state.authConfig) reqLoginChk.checked = state.authConfig.requireLoginOnStart !== false;
      if (adminUserInp && state.authConfig) adminUserInp.value = state.authConfig.adminUsername || 'admin';
      if (adminPinInp && state.authConfig) adminPinInp.value = state.authConfig.adminPin || '';
      if (cntBadge) cntBadge.textContent = state.staffUsers.length;
      if (!listEl) return;

      if (!state.staffUsers.length) {
        listEl.innerHTML = `<div class="p-6 text-center text-slate-500 font-bold text-xs bg-slate-50 rounded-2xl border border-slate-200">لا توجد حسابات ثانوية حالياً — أضف حساباً جديداً من النموذج الجانبي</div>`;
        return;
      }

      listEl.innerHTML = state.staffUsers.map(u => {
        const p = u.permissions || {};
        const badges = [
          `<span class="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px]">✓ قراءة الأعمدة والبور</span>`
        ];
        if (p.retestOpticalPower) badges.push(`<span class="px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 font-bold text-[10px]">✓ فحص البورت وواتساب</span>`);
        if (p.viewSubscriberDetails) badges.push(`<span class="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold text-[10px]">✓ رؤية السيريال والمعرف</span>`);
        if (p.editSubscribers) badges.push(`<span class="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[10px]">✓ تعديل المشتركين</span>`);
        if (p.editPoles) badges.push(`<span class="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[10px]">✓ تعديل الأعمدة</span>`);
        if (p.managePagesAndExport) badges.push(`<span class="px-2 py-0.5 rounded-lg bg-violet-50 text-violet-700 border border-violet-200 font-bold text-[10px]">✓ تصدير وإدارة الصفحات</span>`);

        const zoneText = (!u.allowedZone || u.allowedZone === 'all') ? 'كل الزونات (175 عمود)' : `مقيد بـ ${u.allowedZone}`;

        return `
          <div class="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2.5">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div class="flex items-center gap-2">
                  <span class="font-black text-slate-900 text-sm">${u.name}</span>
                  <span class="px-2 py-0.5 rounded bg-violet-100 text-violet-800 font-mono text-[11px] font-bold">اليوزر: ${u.username}</span>
                  <span class="px-2 py-0.5 rounded bg-slate-200 text-slate-800 font-mono text-[11px] font-bold">الرمز: ${u.pin}</span>
                </div>
                <p class="text-[11px] text-slate-500 font-bold mt-1">نطاق التغطية المسموح: <strong class="text-slate-800">${zoneText}</strong></p>
              </div>
              <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" onclick="copyStaffCredentials('${u.id}')" class="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold transition">
                  📋 نسخ بيانات الدخول للفني
                </button>
                <button type="button" onclick="previewAsStaffUser('${u.id}')" class="px-2.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-extrabold transition">
                  👁️ معاينة
                </button>
                <button type="button" onclick="editStaffUser('${u.id}')" class="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-[11px] font-bold">
                  تعديل
                </button>
                <button type="button" onclick="deleteStaffUser('${u.id}')" class="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold">
                  حذف
                </button>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 pt-1">
              ${badges.join('')}
            </div>
          </div>
        `;
      }).join('');
    }

    function copyStaffCredentials(userId) {
      const u = state.staffUsers.find(x => x.id === userId);
      if (!u) return;
      const siteUrl = window.location.href.startsWith('http') && !window.location.href.includes('usercontent')
        ? window.location.origin
        : 'https://alhil-ftth.netlify.app';
      const msg = `رابط رادار أعمدة المشروع الوطني FTTH:
${siteUrl}

اسم المستخدم: ${u.username}
الرمز السري: ${u.pin}`;
      const temp = document.createElement('textarea');
      temp.value = msg;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
      showToast(`تم نسخ الرابط وبيانات دخول (${u.name}) — جاهز للإرسال!`);
    }

    function applyReadOnlyPreset() {
      document.getElementById('perm-retest-power').checked = true;
      document.getElementById('perm-view-sub-details').checked = true;
      document.getElementById('perm-edit-subs').checked = false;
      document.getElementById('perm-edit-poles').checked = false;
      document.getElementById('perm-manage-export').checked = false;
      showToast('تم ضبط الخيارات على: قراءة الأعمدة ومعرفة تفاصيلها والبور فقط');
    }

    function resetStaffUserForm() {
      document.getElementById('staff-edit-id').value = '';
      document.getElementById('staff-form-title').textContent = '+ فتح حساب ثانوي جديد بصلاحيات محددة';
      document.getElementById('staff-user-form').reset();
      applyReadOnlyPreset();
    }

    function editStaffUser(userId) {
      const u = state.staffUsers.find(x => x.id === userId);
      if (!u) return;
      document.getElementById('staff-edit-id').value = u.id;
      document.getElementById('staff-form-title').textContent = `تعديل الحساب: ${u.name}`;
      document.getElementById('staff-name-input').value = u.name;
      document.getElementById('staff-zone-input').value = u.allowedZone || 'all';
      document.getElementById('staff-username-input').value = u.username;
      document.getElementById('staff-pin-input').value = u.pin;
      const p = u.permissions || {};
      document.getElementById('perm-retest-power').checked = Boolean(p.retestOpticalPower);
      document.getElementById('perm-view-sub-details').checked = Boolean(p.viewSubscriberDetails);
      document.getElementById('perm-edit-subs').checked = Boolean(p.editSubscribers);
      document.getElementById('perm-edit-poles').checked = Boolean(p.editPoles);
      document.getElementById('perm-manage-export').checked = Boolean(p.managePagesAndExport);
    }

    function saveStaffUserForm(e) {
      e.preventDefault();
      const editId = document.getElementById('staff-edit-id').value;
      const name = document.getElementById('staff-name-input').value.trim();
      const allowedZone = document.getElementById('staff-zone-input').value;
      const username = document.getElementById('staff-username-input').value.trim();
      const pin = document.getElementById('staff-pin-input').value.trim();

      if (!name || !username || !pin) return;

      const userObj = {
        id: editId || 'user-' + Date.now(),
        name,
        username,
        pin,
        allowedZone,
        permissions: {
          viewPolesAndPower: true,
          retestOpticalPower: document.getElementById('perm-retest-power').checked,
          viewSubscriberDetails: document.getElementById('perm-view-sub-details').checked,
          editSubscribers: document.getElementById('perm-edit-subs').checked,
          editPoles: document.getElementById('perm-edit-poles').checked,
          managePagesAndExport: document.getElementById('perm-manage-export').checked
        }
      };

      if (editId) {
        const idx = state.staffUsers.findIndex(x => x.id === editId);
        if (idx !== -1) state.staffUsers[idx] = userObj;
      } else {
        state.staffUsers.push(userObj);
      }

      if (state.authConfig) state.authConfig.requireLoginOnStart = true;
      saveState();
      resetStaffUserForm();
      renderAll();
      showToast(`تم حفظ الحساب (${name}) — اضغط الآن "تحميل index.html" لتحديث رابط الموقع!`);
    }

    function deleteStaffUser(userId) {
      state.staffUsers = state.staffUsers.filter(x => x.id !== userId);
      saveState();
      renderAll();
      showToast('تم حذف الحساب الثانوي');
    }

    function saveAdminAuthSettings() {
      const reqLogin = document.getElementById('require-login-checkbox').checked;
      const adminUser = (document.getElementById('admin-username-setting').value || 'admin').trim();
      const adminPin = (document.getElementById('admin-pin-setting').value || '').trim();
      state.authConfig = {
        requireLoginOnStart: reqLogin,
        adminUsername: adminUser,
        adminPin: adminPin,
        adminName: 'المدير العام (منتظر)'
      };
      saveState();
      showToast('تم حفظ إعدادات حساب المدير وبوابة الدخول — حمّل index.html لتطبيقها على الرابط');
    }

    function previewAsStaffUser(userId) {
      const u = state.staffUsers.find(x => x.id === userId);
      if (!u) return;
      state.currentUser = {
        role: 'staff',
        id: u.id,
        name: u.name,
        username: u.username,
        allowedZone: u.allowedZone || 'all',
        permissions: JSON.parse(JSON.stringify(u.permissions))
      };
      if (u.allowedZone && u.allowedZone !== 'all') {
        state.zoneFilter = u.allowedZone;
      } else {
        state.zoneFilter = 'all';
      }
      const matching = getFilteredPolesForSidebar();
      if (matching.length) state.poleFilter = matching[0].id;
      closeSettingsDrawer();
      showMainAppWorkspace(true);
      renderAll();
      showToast(`تم فتح النظام بصلاحيات: ${u.name}`);
    }

    function switchBackToAdmin() {
      state.currentUser = {
        role: 'admin',
        name: (state.authConfig && state.authConfig.adminName) || 'المدير العام (منتظر)',
        username: (state.authConfig && state.authConfig.adminUsername) || 'admin',
        allowedZone: 'all',
        permissions: {
          viewPolesAndPower: true,
          retestOpticalPower: true,
          viewSubscriberDetails: true,
          editSubscribers: true,
          editPoles: true,
          managePagesAndExport: true
        }
      };
      showMainAppWorkspace(true);
      renderAll();
      showToast('تم الدخول بحساب المدير العام (كامل الصلاحيات)');
    }

    const SAVED_CREDENTIALS_KEY = 'ftth_iq_saved_credentials_v1';

    function togglePasswordVisibility() {
      const pwdInp = document.getElementById('pin-unlock-input');
      const btn = document.getElementById('toggle-pwd-btn');
      if (!pwdInp || !btn) return;
      if (pwdInp.type === 'password') {
        pwdInp.type = 'text';
        btn.textContent = 'إخفاء';
      } else {
        pwdInp.type = 'password';
        btn.textContent = 'إظهار';
      }
    }

    function logoutAndLockSite() {
      sessionStorage.removeItem('ftth_iq_logged_user');
      // Pre-fill saved username/password if user had saved them, or clear active session
      try {
        const savedRaw = localStorage.getItem(SAVED_CREDENTIALS_KEY);
        if (savedRaw) {
          const saved = JSON.parse(savedRaw);
          saved.autoLogin = false;
          localStorage.setItem(SAVED_CREDENTIALS_KEY, JSON.stringify(saved));
          document.getElementById('login-username-input').value = saved.username || '';
          document.getElementById('pin-unlock-input').value = '';
        } else {
          document.getElementById('login-username-input').value = '';
          document.getElementById('pin-unlock-input').value = '';
        }
      } catch (e) {}
      const errEl = document.getElementById('login-error-msg');
      if (errEl) errEl.classList.add('hidden');
      closeSettingsDrawer();
      showMainAppWorkspace(false);
    }

    function openLoginSwitchModal() {
      logoutAndLockSite();
    }

    function closeLoginSwitchModal() {
      if (sessionStorage.getItem('ftth_iq_logged_user')) {
        showMainAppWorkspace(true);
      }
    }

    function openDeploySiteModal() {
      const savedPin = (state.authConfig && state.authConfig.adminPin) || localStorage.getItem(PIN_STORAGE_KEY) || EMBEDDED_SITE_PIN || '';
      const pinInput = document.getElementById('site-pin-input');
      if (pinInput) pinInput.value = savedPin;
      document.getElementById('deploy-site-modal').classList.remove('hidden');
    }

    function closeDeploySiteModal() {
      document.getElementById('deploy-site-modal').classList.add('hidden');
    }

    function saveSitePinSetting() {
      const pinVal = (document.getElementById('site-pin-input').value || '').trim();
      if (pinVal) {
        localStorage.setItem(PIN_STORAGE_KEY, pinVal);
        if (state.authConfig) {
          state.authConfig.adminPin = pinVal;
          state.authConfig.requireLoginOnStart = true;
        }
        saveState();
        renderAll();
        showToast('تم تفعيل قفل تسجيل الدخول الإجباري وحفظ رمز المدير: ' + pinVal);
      }
    }

    function tryAuthenticateWithCredentials(enteredUser, enteredPin) {
      if (window.__CLOUD_OK) { return { ok: true, role: 'admin', id: 'admin' }; }
      const uClean = (enteredUser || '').trim().toLowerCase();
      const pClean = String(enteredPin || '').trim();
      const adminUser = ((state.authConfig && state.authConfig.adminUsername) || 'admin').toLowerCase();
      const adminPin = String((state.authConfig && state.authConfig.adminPin) || localStorage.getItem(PIN_STORAGE_KEY) || EMBEDDED_SITE_PIN || '').trim();

      if (!adminPin) {
        if (uClean === adminUser && pClean.length >= 6) {
          state.authConfig.adminPin = pClean; saveState();
          return { ok: true, role: 'admin', id: 'admin' };
        }
        return { ok: false };
      }
      if (uClean === adminUser && pClean === adminPin) {
        return { ok: true, role: 'admin', id: 'admin' };
      }

      const matchedStaff = state.staffUsers.find(
        u => (u.username || '').trim().toLowerCase() === uClean && String(u.pin).trim() === pClean
      );
      if (matchedStaff) {
        return { ok: true, role: 'staff', id: matchedStaff.id, staff: matchedStaff };
      }
      return { ok: false };
    }

    function checkSitePinLock() {
      const requireGate = !state.authConfig || state.authConfig.requireLoginOnStart !== false;
      if (!requireGate) {
        showMainAppWorkspace(true);
        return;
      }

      // 1. Check active session in current tab
      const unlockedUser = sessionStorage.getItem('ftth_iq_logged_user');
      if (unlockedUser === 'admin') {
        switchBackToAdmin();
        return;
      }
      if (unlockedUser) {
        const staff = state.staffUsers.find(u => u.id === unlockedUser);
        if (staff) {
          previewAsStaffUser(staff.id);
          return;
        }
      }

      // 2. Check saved "Remember Password" credentials in localStorage!
      try {
        const savedRaw = localStorage.getItem(SAVED_CREDENTIALS_KEY);
        if (savedRaw) {
          const saved = JSON.parse(savedRaw);
          if (saved && saved.username) {
            document.getElementById('login-username-input').value = saved.username;
            document.getElementById('pin-unlock-input').value = saved.pin;
            if (saved.autoLogin) {
              const authRes = tryAuthenticateWithCredentials(saved.username, saved.pin);
              if (authRes.ok) {
                sessionStorage.setItem('ftth_iq_logged_user', authRes.id);
                if (authRes.role === 'admin') switchBackToAdmin();
                else previewAsStaffUser(authRes.id);
                return;
              }
            }
          }
        }
      } catch (e) {}

      // Otherwise strictly lock the site and show login screen
      showMainAppWorkspace(false);
    }

    function unlockSiteWithPin(e) {
      e.preventDefault();
      const enteredUser = (document.getElementById('login-username-input').value || '').trim();
      const enteredPin = (document.getElementById('pin-unlock-input').value || '').trim();
      const rememberChk = document.getElementById('remember-password-checkbox');
      const shouldRemember = rememberChk ? rememberChk.checked : true;
      const errEl = document.getElementById('login-error-msg');

      const authRes = tryAuthenticateWithCredentials(enteredUser, enteredPin);
      if (authRes.ok) {
        if (errEl) errEl.classList.add('hidden');
        sessionStorage.setItem('ftth_iq_logged_user', authRes.id);
        if (shouldRemember) {
          localStorage.setItem(SAVED_CREDENTIALS_KEY, JSON.stringify({
            username: enteredUser,
            autoLogin: false
          }));
        } else {
          localStorage.removeItem(SAVED_CREDENTIALS_KEY);
        }
        if (authRes.role === 'admin') {
          switchBackToAdmin();
        } else {
          previewAsStaffUser(authRes.id);
        }
        return;
      }

      if (errEl) errEl.classList.remove('hidden');
      showToast('اسم المستخدم أو الرمز السري غير صحيح!');
    }

    function downloadStandaloneIndexHTML() {
      const pinInputEl = document.getElementById('site-pin-input');
      if (pinInputEl && pinInputEl.value.trim() && state.authConfig) {
        state.authConfig.adminPin = pinInputEl.value.trim();
      }
      if (state.authConfig) {
        state.authConfig.requireLoginOnStart = true;
      }
      saveState();

      const currentDB = {
        pages: state.pages,
        poles: state.poles,
        subscribers: state.subscribers,
        authConfig: state.authConfig,
        staffUsers: state.staffUsers
      };

      closeSettingsDrawer();
      const deployModalEl = document.getElementById('deploy-site-modal');
      if (deployModalEl) deployModalEl.classList.add('hidden');

      const hdr = document.getElementById('app-header');
      const mn = document.getElementById('app-main');
      const lockEl = document.getElementById('pin-lock-overlay');
      if (hdr) hdr.classList.add('hidden');
      if (mn) mn.classList.add('hidden');
      if (lockEl) lockEl.classList.remove('hidden');

      let docHTML = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;

      if (hdr) hdr.classList.remove('hidden');
      if (mn) mn.classList.remove('hidden');
      if (lockEl) lockEl.classList.add('hidden');

      const startMarker = 'const DEFAULT_DATA =';
      const endMarker = 'let state =';
      const sIdx = docHTML.indexOf(startMarker);
      const eIdx = docHTML.indexOf(endMarker, sIdx);
      if (sIdx !== -1 && eIdx !== -1) {
        docHTML = docHTML.slice(0, sIdx) + 'const DEFAULT_DATA = ' + JSON.stringify(currentDB) + ';\n\n    ' + docHTML.slice(eIdx);
      }

      const newStorageKey = 'ftth_iq_radar_live_' + Date.now();
      docHTML = docHTML.replace(/const STORAGE_KEY = '[^']+';/, "const STORAGE_KEY = 'ftth_iq_poles_radar_v980_live_expiry_engine';");

      const blob = new Blob([docHTML], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'index.html';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      showToast('تم تحميل index.html المحدث (مع المود الذهبي وحفظ كلمة السر وتنسيق الموبايل)!');
    }

    let currentThemeMode = localStorage.getItem(THEME_STORAGE_KEY) || 'gold';

    function computeIsDarkForAuto() {
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return true;
      }
      const hr = new Date().getHours();
      return (hr >= 18 || hr < 6);
    }

    function applyThemeMode(mode, silent) {
      currentThemeMode = mode || 'gold';
      localStorage.setItem(THEME_STORAGE_KEY, currentThemeMode);

      document.documentElement.classList.remove('dark', 'gold');

      if (currentThemeMode === 'gold') {
        document.documentElement.classList.add('gold');
      } else if (currentThemeMode === 'dark' || (currentThemeMode === 'auto' && computeIsDarkForAuto())) {
        document.documentElement.classList.add('dark');
      }

      ['light', 'dark', 'gold', 'auto'].forEach(m => {
        const btn = document.getElementById(`theme-btn-${m}`);
        if (!btn) return;
        if (m === currentThemeMode) {
          btn.className = m === 'gold'
            ? 'px-2 sm:px-2.5 py-1.5 rounded-lg font-black bg-amber-500 text-slate-950 shadow-sm transition flex items-center gap-1'
            : 'px-2 sm:px-2.5 py-1.5 rounded-lg font-extrabold bg-blue-600 text-white shadow-sm transition flex items-center gap-1';
        } else {
          btn.className = 'px-2 sm:px-2.5 py-1.5 rounded-lg font-bold text-slate-700 hover:bg-white transition flex items-center gap-1';
        }
      });

      if (!silent) {
        const labels = {
          light: '☀️ تم تفعيل المود النهاري',
          dark: '🌙 تم تفعيل المود الليلي',
          gold: '👑 تم تفعيل المود الكولد الذهبي الفاخر',
          auto: '🌓 تم تفعيل المود التلقائي'
        };
        showToast(labels[currentThemeMode] || 'تم تحديث المظهر');
      }
    }

    function setThemeMode(mode) {
      applyThemeMode(mode, false);
    }

    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        if (currentThemeMode === 'auto') applyThemeMode('auto', true);
      });
    }

    if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }

    const CLOUD_SYNC_URL_KEY = 'ftth_iq_cloud_sync_url';
    const CLOUD_SYNC_ENABLED_KEY = 'ftth_iq_cloud_sync_enabled';
    const EMBEDDED_CLOUD_SYNC_URL = '';

    function getCloudSyncConfig() {
      const inp = document.getElementById('cloud-sync-url-input');
      const modal = document.getElementById('cloud-sync-modal');
      const isModalOpen = modal && !modal.classList.contains('hidden');
      const typedUrl = (isModalOpen && inp && inp.value.trim()) ? inp.value.trim() : '';
      const url = typedUrl || (localStorage.getItem(CLOUD_SYNC_URL_KEY) || EMBEDDED_CLOUD_SYNC_URL || '').trim();
      const enabled = localStorage.getItem(CLOUD_SYNC_ENABLED_KEY) !== 'false';
      return { url, enabled };
    }

    function openCloudSyncModal() {
      const savedUrl = (localStorage.getItem(CLOUD_SYNC_URL_KEY) || EMBEDDED_CLOUD_SYNC_URL || '').trim();
      const enabled = localStorage.getItem(CLOUD_SYNC_ENABLED_KEY) !== 'false';
      const inp = document.getElementById('cloud-sync-url-input');
      const chk = document.getElementById('cloud-sync-enabled-chk');
      if (inp) inp.value = savedUrl;
      if (chk) chk.checked = enabled;
      const modal = document.getElementById('cloud-sync-modal');
      if (modal) modal.classList.remove('hidden');
    }

    function closeCloudSyncModal() {
      const modal = document.getElementById('cloud-sync-modal');
      if (modal) modal.classList.add('hidden');
    }

    function saveCloudSyncConfig(e) {
      e.preventDefault();
      const url = (document.getElementById('cloud-sync-url-input')?.value || EMBEDDED_CLOUD_SYNC_URL).trim();
      const enabled = !!document.getElementById('cloud-sync-enabled-chk')?.checked;
      localStorage.setItem(CLOUD_SYNC_URL_KEY, url);
      localStorage.setItem(CLOUD_SYNC_ENABLED_KEY, enabled ? 'true' : 'false');
      triggerCloudSyncNow(true);
    }

    function updateCloudSyncPillUI(status, text, detailReason = '') {
      const lbl = document.getElementById('cloud-sync-label');
      const dot = document.getElementById('cloud-sync-dot');
      const btnNow = document.getElementById('btn-sync-now');
      const modalState = document.getElementById('cloud-sync-modal-state');
      const cfg = getCloudSyncConfig();
      if (lbl && text) lbl.textContent = text;
      if (btnNow) {
        if (cfg.url) btnNow.classList.remove('hidden');
        else btnNow.classList.add('hidden');
      }
      if (dot) {
        dot.className = status === 'syncing'
          ? 'w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping'
          : status === 'error'
            ? 'w-2.5 h-2.5 rounded-full bg-rose-400'
            : 'w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse';
      }
      if (modalState) {
        if (status === 'ok') {
          modalState.className = 'text-emerald-400 font-black';
          modalState.textContent = detailReason || 'متصل ويعمل تلقائياً 24/7 ✅';
        } else if (status === 'syncing') {
          modalState.className = 'text-amber-300 font-bold';
          modalState.textContent = 'جاري فحص وسحب الملف من GitHub... ⏳';
        } else if (status === 'error') {
          modalState.className = 'text-rose-400 font-bold';
          modalState.textContent = detailReason || 'ملف live_sync.json غير مرفوع في مستودع GitHub بعد (خطأ 404)';
        }
      }
    }

    async function fetchCloudJsonWithFallback(rawUrl) {
      // Convert github.com/.../blob/... URLs automatically if user pasted non-raw link
      let cleanUrl = rawUrl.trim()
        .replace('https://github.com/', 'https://raw.githubusercontent.com/')
        .replace('/blob/', '/');

      const candidates = [];

      // ZERO-CACHE INSTANT SYNC: For GitHub raw URLs, resolve latest commit SHA via GitHub API so Fastly CDN NEVER serves a 5-minute stale file!
      const ghMatch = cleanUrl.match(/^https:\/\/raw\.githubusercontent\.com\/([^\/]+)\/([^\/]+)\/([^\/]+)\/(.+)$/);
      if (ghMatch) {
        const [, owner, repo, branch, filePath] = ghMatch;
        try {
          const commitRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/commits/${branch}?t=${Date.now()}`, {
            cache: 'no-store',
            headers: { 'Accept': 'application/vnd.github.v3+json' }
          });
          if (commitRes.ok) {
            const commitJson = await commitRes.json();
            if (commitJson && commitJson.sha) {
              candidates.push(`https://raw.githubusercontent.com/${owner}/${repo}/${commitJson.sha}/${filePath}`);
            }
          }
        } catch (e) {
          // Fallback to standard raw URL below
        }
      }

      candidates.push(cleanUrl);
      if (cleanUrl.includes('/main/')) {
        candidates.push(cleanUrl.replace('/main/', '/master/'));
      } else if (cleanUrl.includes('/master/')) {
        candidates.push(cleanUrl.replace('/master/', '/main/'));
      }

      let lastStatus = 0;
      for (const cand of candidates) {
        try {
          const sep = cand.includes('?') ? '&' : '?';
          const res = await fetch(`${cand}${sep}t=${Date.now()}`, { cache: 'no-store' });
          lastStatus = res.status;
          if (res.ok) {
            const data = await res.json();
            return { ok: true, data, usedUrl: cand };
          }
        } catch (e) {
          // try next candidate
        }
      }
      return { ok: false, status: lastStatus };
    }

    async function triggerCloudSyncNow(manual = false) {
      const cfg = getCloudSyncConfig();
      if (!cfg.url) {
        if (manual) openCloudSyncModal();
        return;
      }
      localStorage.setItem(CLOUD_SYNC_URL_KEY, cfg.url);
      if (!cfg.enabled && !manual) return;
      updateCloudSyncPillUI('syncing', 'جاري سحب التحديث التلقائي...');
      try {
        const fetchRes = await fetchCloudJsonWithFallback(cfg.url);
        if (!fetchRes.ok) {
          const reason = fetchRes.status === 404
            ? 'ملف live_sync.json غير موجود في مستودعك بعد (ارفع ملف live_sync.json للمستودع أو تأكد أن المستودع Public)'
            : `تعذر الوصول للملف (كود ${fetchRes.status || 'الشبكة'}) — تأكد أن المستودع Public`;
          updateCloudSyncPillUI('error', 'رادار المشروع الوطني متصل', reason);
          if (manual) showToast(reason);
          return;
        }

        const payload = fetchRes.data;
        const incoming = Array.isArray(payload.subscribers) ? payload.subscribers : (Array.isArray(payload.activeSubscribers) ? payload.activeSubscribers : []);
        if (incoming.length === 0) {
          updateCloudSyncPillUI('error', 'رادار المشروع الوطني متصل', 'ملف live_sync.json فارغ لا يحتوي مشتركين');
          return;
        }

        const bySubId = new Map();
        const bySn = new Map();
        state.subscribers.forEach(s => {
          if (s.subId) bySubId.set(String(s.subId).trim(), s);
          if (s.sn && s.sn !== 'بدون جهاز ONT') bySn.set(String(s.sn).trim().toUpperCase(), s);
        });

        let newlyAct = 0;
        let newlyExp = 0;
        let updatedCnt = 0;
        let fatCorrectedCnt = 0;
        const incomingMatchedIds = new Set();

        incoming.forEach(item => {
          const sid = String(item.subId || item.custId || '').trim();
          const snVal = String(item.sn || item.ont || (item.deviceDetails && item.deviceDetails.serial) || '').trim().toUpperCase();
          // Match strictly by Customer ID (subId) or ONT Serial (sn), NEVER by username!
          let sub = (sid && bySubId.get(sid)) || (snVal && bySn.get(snVal));
          let nextOnline = item.status === 'Active' || item.isActive === true || (item.text && !item.text.includes('منتهية الصلاحية'));
          if (nextOnline && item.expiresIso) {
            const expMs = Date.parse(item.expiresIso);
            if (!isNaN(expMs) && expMs <= Date.now()) nextOnline = false;
          }

          // Extract official FAT and FDT if provided in live_sync.json
          const fatRaw = item.fat || item.officialFat || (item.deviceDetails && item.deviceDetails.fat && item.deviceDetails.fat.displayValue) || '';
          const fdtRaw = item.fdt || item.zone || (item.deviceDetails && item.deviceDetails.fdt && item.deviceDetails.fdt.displayValue) || '';

          if (sub) {
            // Strictly assign subscriber pole by FAT number (رقم الفات), NEVER by username!
            if (fatRaw) {
              const targetPole = resolvePoleByOfficialFat(fdtRaw || sub.zoneCode, fatRaw, item.account || sub.account);
              if (targetPole) {
                if (sub.poleId !== targetPole.id) fatCorrectedCnt++;
                sub.poleId = targetPole.id;
                sub.zoneCode = targetPole.zoneCode;
                sub.fdtCode = targetPole.fdtCode;
                sub.officialFat = targetPole.officialFat;
                sub.fatNumber = targetPole.poleNumRaw;
                sub.fatConfirmed = true;
              }
            }
            if (snVal) sub.sn = snVal;

            const wasOnline = sub.status === 'online';
            sub.isNewlyActivated = (!wasOnline && nextOnline) || !!item.newlyActivated;
            sub.isRecentlyExpired = (wasOnline && !nextOnline) || !!item.newlyExpired;
            if (sub.isNewlyActivated) newlyAct++;
            if (sub.isRecentlyExpired) newlyExp++;

            sub.status = nextOnline ? 'online' : 'los';
            sub.hasActiveSession = item.hasActiveSession !== false;
            if (item.expires) sub.expires = String(item.expires).slice(0, 10);
            if (item.expiresIso) sub.expiresIso = item.expiresIso;
            if (item.ipAddress !== undefined) sub.ipAddress = item.ipAddress || '';
            if (item.serviceType) sub.serviceType = item.serviceType;
            const hasRealPwr = (item.rxPower !== undefined && item.rxPower !== null && !isNaN(Number(item.rxPower)));
            if (item.ontStatus) sub.ontStatus = String(item.ontStatus).trim();
            if (hasRealPwr) {
              sub.rxPower = Number(Number(item.rxPower).toFixed(2));
              sub.isRealPower = true;
            }
            if (!nextOnline) {
              if (!hasRealPwr) sub.rxPower = -35.0;
              sub.lastUpdated = `منتهي (${sub.officialFat || 'FAT'} • مزامنة تلقائية)`;
            } else {
              if (!hasRealPwr && Number(sub.rxPower) <= -30) sub.rxPower = -19.4;
              const ontTag = sub.ontStatus ? ` • ONT: ${sub.ontStatus}` : '';
              sub.lastUpdated = item.hasActiveSession === false ? `نشط • غير متصل (${sub.officialFat || 'FAT'}${ontTag})` : `متصل (${sub.officialFat || 'FAT'}${ontTag} • ${payload.syncedAt || 'محدث'})`;
            }
            incomingMatchedIds.add(sub.id);
            updatedCnt++;
          } else if (sid && (fatRaw || fdtRaw)) {
            // New subscriber with official FAT number
            const acct = item.account || 'alhil';
            const targetPole = resolvePoleByOfficialFat(fdtRaw, fatRaw, acct);
            if (targetPole) {
              const uname = String(item.username || '').trim();
              const newSub = {
                id: 'sub-' + sid,
                subId: sid,
                poleId: targetPole.id,
                port: 1,
                portLabel: uname.includes('-') ? uname.split('-').pop().trim() : 'P1',
                name: item.name || ('مشترك ' + sid),
                username: uname,
                officialFat: targetPole.officialFat,
                fatNumber: targetPole.poleNumRaw,
                fatConfirmed: true,
                account: acct,
                zoneCode: targetPole.zoneCode,
                fdtCode: targetPole.fdtCode,
                status: nextOnline ? 'online' : 'los',
                rxPower: nextOnline ? -19.4 : -35.0,
                oltRx: nextOnline ? -21.1 : -35.0,
                sn: snVal || 'بدون جهاز ONT',
                expires: item.expires ? String(item.expires).slice(0, 10) : '',
                expiresIso: item.expiresIso || '',
                hasActiveSession: item.hasActiveSession !== false,
                ipAddress: item.ipAddress || '',
                serviceType: item.serviceType || 'Basic',
                lastSeen: `مربوط (${targetPole.officialFat})`,
                lastUpdated: payload.syncedAt || 'مزامنة تلقائية'
              };
              state.subscribers.push(newSub);
              bySubId.set(sid, newSub);
              incomingMatchedIds.add(newSub.id);
              updatedCnt++;
            }
          }
        });

        // If the synced file was an Active-only dump (e.g. 400..850 active subscribers), automatically mark any alhil subscriber missing from the dump as Offline!
        if (incoming.length >= 400 && incoming.length <= 860 && !incoming.some(x => x.status === 'Inactive' || x.status === 'Expired' || x.isActive === false)) {
          state.subscribers.forEach(s => {
            if (s.account === 'alhil' && !incomingMatchedIds.has(s.id)) {
              if (s.status === 'online') {
                s.isRecentlyExpired = true;
                newlyExp++;
              }
              s.status = 'los';
              s.hasActiveSession = false;
              s.ipAddress = '';
              s.rxPower = -35.0;
              s.lastUpdated = 'طافي / غير موجود بقائمة الشغالين';
            }
          });
        }

        reconcilePolesAndPorts();
        applyRealtimeExpiryEngine();
        saveState();
        renderAll();
        const syncTime = payload.syncedAt || new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' });
        const modalTime = document.getElementById('cloud-sync-modal-time');
        if (modalTime) modalTime.textContent = syncTime;

        updateCloudSyncPillUI('ok', `مزامنة حية متصلة • ${syncTime}`, `متصل بنجاح ✅ (تم تحديث ${updatedCnt} مشترك)`);
        if (manual) {
          closeCloudSyncModal();
          showToast(`✅ تم التحديث المباشر (${syncTime}) — ${updatedCnt} مشترك!`);
        }
      } catch (err) {
        console.error('Cloud sync error:', err);
        updateCloudSyncPillUI('error', 'رادار المشروع الوطني متصل', 'تأكد أن مستودع ftth-live-sync عام (Public) ويحتوي ملف live_sync.json');
      }
    }

    setInterval(() => { triggerCloudSyncNow(false); }, 180000);
    setInterval(() => { if (applyRealtimeExpiryEngine() > 0) { saveState(); renderAll(); } }, 60000);

    // =========================================================================
    // RECONCILE POLES & PORTS (إزالة التكرار وتوحيد توزيع المشتركين على الفاتات)
    // =========================================================================
    function reconcilePolesAndPorts() {
      // 1) Deduplicate subscribers by subId (keeps the most complete/updated record)
      const seenBySubId = new Map();
      const deduped = [];
      state.subscribers.forEach(s => {
        const sid = String(s.subId || '').trim();
        if (!sid) {
          deduped.push(s);
          return;
        }
        if (!seenBySubId.has(sid)) {
          seenBySubId.set(sid, s);
          deduped.push(s);
        } else {
          // Merge any missing fields into existing record
          const existing = seenBySubId.get(sid);
          if (!existing.officialFat && s.officialFat) existing.officialFat = s.officialFat;
          if (!existing.isRealPower && s.isRealPower && s.rxPower !== undefined) {
            existing.rxPower = s.rxPower;
            existing.isRealPower = true;
            existing.ontStatus = s.ontStatus || existing.ontStatus;
          }
        }
      });
      state.subscribers = deduped;

      // 2) Ensure every subscriber with officialFat sits on the matching (zoneCode, fatNumber) pole
      state.subscribers.forEach(s => {
        if (s.officialFat) {
          const targetPole = resolvePoleByOfficialFat(s.zoneCode || s.fdtCode, s.officialFat, s.account);
          if (targetPole) {
            s.poleId = targetPole.id;
            s.zoneCode = targetPole.zoneCode;
            s.fdtCode = targetPole.fdtCode;
            s.officialFat = targetPole.officialFat;
            s.fatNumber = targetPole.poleNumRaw;
          }
        }
      });

      // 3) Re-index ports (1..N), accounts list, and capacity per FAT pole
      const byPole = new Map();
      state.subscribers.forEach(s => {
        if (!byPole.has(s.poleId)) byPole.set(s.poleId, []);
        byPole.get(s.poleId).push(s);
      });

      state.poles.forEach(p => {
        const pSubs = byPole.get(p.id) || [];
        pSubs.forEach((s, idx) => { s.port = idx + 1; });
        const acctSet = new Set(pSubs.map(x => x.account).filter(Boolean));
        if (acctSet.size > 0) p.accounts = Array.from(acctSet);
        p.capacity = pSubs.length <= 16 ? 16 : (pSubs.length <= 24 ? 24 : 32);
        const fnum = Number(p.poleNumRaw || 1);
        p.officialFat = `FAT${fnum}`;
        p.fatNumber = fnum;
      });

      // Keep poles sorted by zone then FAT number
      state.poles.sort((a, b) => {
        const za = String(a.zoneCode || '');
        const zb = String(b.zoneCode || '');
        if (za !== zb) return za.localeCompare(zb);
        return Number(a.poleNumRaw || 0) - Number(b.poleNumRaw || 0);
      });
    }

    // =========================================================================
    // INSTANT SPOTLIGHT JUMP: SUBSCRIBERS & FAT POLES (الانتقال المباشر الفوري)
    // =========================================================================
    let lastQuickSubMatches = [];
    let lastQuickFatMatches = [];

    function handleQuickJumpSubInput(rawVal) {
      const q = (rawVal || '').trim().toLowerCase();
      const box = document.getElementById('quick-jump-sub-results');
      const clr = document.getElementById('quick-jump-sub-clear');
      if (clr) clr.classList.toggle('hidden', !q);
      if (!box) return;
      if (!q) {
        box.classList.add('hidden');
        lastQuickSubMatches = [];
        return;
      }

      const matches = state.subscribers.filter(s => {
        if (state.accountFilter !== 'all' && s.account !== state.accountFilter) return false;
        const p = state.poles.find(x => x.id === s.poleId);
        const fnum = s.fatNumber || (p && p.poleNumRaw) || '';
        const ofat = (s.officialFat || (p && p.officialFat) || (fnum ? 'FAT' + fnum : '')).toLowerCase();
        const suffixCode = String(s.portLabel || (s.username && s.username.includes('-') ? s.username.split('-').pop() : '') || '').toLowerCase();
        const hay = `${s.name} ${s.subId || ''} ${s.sn || ''} ${ofat} ${suffixCode} ${s.username || ''} ${p ? p.fatCode + ' ' + p.poleNumber : ''}`.toLowerCase();
        return hay.includes(q);
      });
      lastQuickSubMatches = matches;

      const onCnt = matches.filter(x => x.status === 'online').length;
      const offCnt = matches.length - onCnt;

      if (!matches.length) {
        box.innerHTML = `<div class="p-4 text-center text-xs font-bold text-slate-400">لا يوجد مشترك مطابق لـ "${rawVal}"</div>`;
        box.classList.remove('hidden');
        return;
      }

      const topRows = matches.slice(0, 15).map(sub => {
        const pole = state.poles.find(p => p.id === sub.poleId) || { poleNumber: '—', fatCode: '—', officialFat: 'FAT' };
        const isOnline = sub.status === 'online';
        const fatLbl = sub.officialFat || pole.officialFat || ('FAT' + (pole.poleNumRaw || ''));
        const pwrLbl = sub.isRealPower ? `${Number(sub.rxPower).toFixed(2)} dBm` : (isOnline ? 'نشط' : 'منتهي');
        return `
          <button type="button" onclick="jumpDirectlyToSubscriber('${sub.id}')" class="w-full text-right px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-emerald-500/15 border-b border-white/5 transition">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <span class="w-2.5 h-2.5 rounded-full shrink-0 ${isOnline ? 'bg-emerald-400' : 'bg-rose-500'}"></span>
                <span class="font-black text-xs sm:text-sm text-white truncate">${sub.name}</span>
                <span class="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/35 font-mono font-black text-[10px] shrink-0">${fatLbl} • ${pole.fatCode}</span>
              </div>
              <div class="flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-400 mt-0.5 pr-4">
                <span>معرف: ${sub.subId || '—'}</span>
                ${sub.portLabel ? `<span class="text-amber-200">• الرمز: ${sub.portLabel}</span>` : ''}
                ${sub.sn && sub.sn !== 'بدون جهاز ONT' ? `<span class="text-cyan-300">• ${sub.sn}</span>` : ''}
                <span>• صفحة ${sub.account}</span>
                ${renderRemainingDaysBadge(sub, false)}
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="text-xs font-mono font-black ${isOnline ? 'text-emerald-400' : 'text-rose-400'}">${pwrLbl}</span>
              <span class="px-2 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black text-[10px]">انتقال ↵</span>
            </div>
          </button>
        `;
      }).join('');

      box.innerHTML = `
        <div class="px-3.5 py-2 bg-white/5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span class="font-black text-amber-300">العدد المطابق: ${matches.length} مشترك (🟢 ${onCnt} شغال | 🔴 ${offCnt} منتهي)</span>
          <button type="button" onclick="applyQuickSearchAsFilter()" class="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px]">عرض الكل بالواجهة</button>
        </div>
        <div>${topRows}</div>
      `;
      box.classList.remove('hidden');
    }

    function handleQuickJumpSubKeydown(e) {
      if (e.key === 'Enter' && lastQuickSubMatches.length > 0) {
        e.preventDefault();
        jumpDirectlyToSubscriber(lastQuickSubMatches[0].id);
      } else if (e.key === 'Escape') {
        document.getElementById('quick-jump-sub-results')?.classList.add('hidden');
      }
    }

    function clearQuickJumpSub() {
      const inp = document.getElementById('quick-jump-sub-input');
      if (inp) inp.value = '';
      document.getElementById('quick-jump-sub-clear')?.classList.add('hidden');
      document.getElementById('quick-jump-sub-results')?.classList.add('hidden');
      lastQuickSubMatches = [];
    }

    function applyQuickSearchAsFilter() {
      const q = (document.getElementById('quick-jump-sub-input')?.value || '').trim();
      document.getElementById('quick-jump-sub-results')?.classList.add('hidden');
      const sideInp = document.getElementById('search-input');
      if (sideInp) sideInp.value = q;
      state.zoneFilter = 'all';
      state.statusFilter = 'all';
      state.poleFilter = 'all';
      state.searchQuery = q;
      switchView('poles');
      setMobilePolePane('details');
      renderAll();
      setTimeout(() => {
        document.getElementById('poles-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }

    function jumpDirectlyToSubscriber(subId) {
      const sub = state.subscribers.find(s => s.id === subId);
      if (!sub) return;
      document.getElementById('quick-jump-sub-results')?.classList.add('hidden');

      // Reset any blocking filters so the subscriber and their FAT pole are 100% visible immediately!
      state.zoneFilter = 'all';
      state.statusFilter = 'all';
      state.searchQuery = '';
      state.poleSearchQuery = '';
      const sideInp = document.getElementById('search-input');
      if (sideInp) sideInp.value = '';
      const stSel = document.getElementById('status-filter');
      if (stSel) stSel.value = 'all';

      state.poleFilter = sub.poleId;
      const pf = document.getElementById('pole-filter');
      if (pf) pf.value = sub.poleId;

      switchView('poles');
      setMobilePolePane('details');
      renderAll();

      setTimeout(() => {
        const card = document.getElementById('sub-card-' + sub.id);
        if (card) {
          card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          card.style.boxShadow = '0 0 0 3px #fbbf24, 0 0 30px rgba(245,158,11,0.55)';
          setTimeout(() => { card.style.boxShadow = ''; }, 3000);
        } else {
          document.getElementById('poles-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 120);

      const pole = state.poles.find(p => p.id === sub.poleId);
      showToast(`📍 تم الانتقال مباشرة إلى "${sub.name}" في ${pole ? (pole.officialFat + ' - ' + pole.fatCode) : 'الفات'}`);
    }

    function handleQuickJumpFatInput(rawVal) {
      const q = (rawVal || '').trim();
      const box = document.getElementById('quick-jump-fat-results');
      const clr = document.getElementById('quick-jump-fat-clear');
      if (clr) clr.classList.toggle('hidden', !q);
      if (!box) return;
      if (!q) {
        box.classList.add('hidden');
        lastQuickFatMatches = [];
        return;
      }

      const matches = state.poles.filter(p => {
        if (state.accountFilter !== 'all' && !poleHasAccount(p, state.accountFilter)) return false;
        return matchesPoleQuickSearch(p, q);
      });
      lastQuickFatMatches = matches;

      if (!matches.length) {
        box.innerHTML = `<div class="p-4 text-center text-xs font-bold text-slate-400">لا يوجد فات مطابق للرقم "${rawVal}"</div>`;
        box.classList.remove('hidden');
        return;
      }

      const rows = matches.slice(0, 15).map(pole => {
        const st = computePoleStats(pole);
        const offCnt = st.pwrOffCount + st.losCount;
        const ofat = pole.officialFat || ('FAT' + (pole.poleNumRaw || ''));
        return `
          <button type="button" onclick="jumpDirectlyToFatPole('${pole.id}')" class="w-full text-right px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-amber-500/15 border-b border-white/5 transition">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono font-black text-xs">${ofat}</span>
                <span class="font-black text-xs sm:text-sm text-white truncate">${pole.poleNumber}</span>
                <span class="text-[11px] font-mono text-slate-400">(${pole.fatCode})</span>
              </div>
              <div class="flex items-center gap-3 text-[10px] font-bold mt-1">
                <span class="text-slate-300">المشتركين: <strong class="font-mono text-white">${st.totalSubs}</strong></span>
                <span class="text-emerald-400">🟢 شغال: ${st.onlineCount}</span>
                <span class="text-rose-400">🔴 منتهي: ${offCnt}</span>
              </div>
            </div>
            <span class="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-black text-[10px] shrink-0">فتح الفات ↵</span>
          </button>
        `;
      }).join('');

      box.innerHTML = `
        <div class="px-3.5 py-2 bg-white/5 border-b border-white/10 text-[11px] font-black text-amber-300">
          الفاتات المطابقة (${matches.length}) — اضغط لفتح الفات مباشرة
        </div>
        <div>${rows}</div>
      `;
      box.classList.remove('hidden');
    }

    function handleQuickJumpFatKeydown(e) {
      if (e.key === 'Enter' && lastQuickFatMatches.length > 0) {
        e.preventDefault();
        jumpDirectlyToFatPole(lastQuickFatMatches[0].id);
      } else if (e.key === 'Escape') {
        document.getElementById('quick-jump-fat-results')?.classList.add('hidden');
      }
    }

    function clearQuickJumpFat() {
      const inp = document.getElementById('quick-jump-fat-input');
      if (inp) inp.value = '';
      document.getElementById('quick-jump-fat-clear')?.classList.add('hidden');
      document.getElementById('quick-jump-fat-results')?.classList.add('hidden');
      lastQuickFatMatches = [];
    }

    function jumpDirectlyToFatPole(poleId) {
      const pole = state.poles.find(p => p.id === poleId);
      if (!pole) return;
      document.getElementById('quick-jump-fat-results')?.classList.add('hidden');

      state.zoneFilter = 'all';
      state.statusFilter = 'all';
      state.searchQuery = '';
      state.poleSearchQuery = '';
      const sideInp = document.getElementById('search-input');
      if (sideInp) sideInp.value = '';
      const stSel = document.getElementById('status-filter');
      if (stSel) stSel.value = 'all';

      state.poleFilter = pole.id;
      const pf = document.getElementById('pole-filter');
      if (pf) pf.value = pole.id;

      switchView('poles');
      setMobilePolePane('details');
      renderAll();

      setTimeout(() => {
        const grid = document.getElementById('poles-grid');
        if (grid) {
          grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 120);
      showToast(`📍 تم فتح ${pole.officialFat || 'FAT'} — ${pole.poleNumber} (${pole.fatCode}) مباشرة!`);
    }

    // Close spotlight dropdowns when clicking outside
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#quick-jump-sub-input') && !e.target.closest('#quick-jump-sub-results')) {
        document.getElementById('quick-jump-sub-results')?.classList.add('hidden');
      }
      if (!e.target.closest('#quick-jump-fat-input') && !e.target.closest('#quick-jump-fat-results')) {
        document.getElementById('quick-jump-fat-results')?.classList.add('hidden');
      }
    });

    // =========================================================================
    // CABINET / FAT BOX CLEANUP & INSTANT LIVE POWER FETCHER (تصفية الكابينة)
    // =========================================================================
    let activeCleanupPoleId = null;

    function isSubscriberDeadOrNoPower(sub) {
      const ontSt = String(sub.ontStatus || '').trim().toLowerCase();
      const sn = String(sub.sn || '').trim().toUpperCase();
      const noOnt = !sn || sn === 'بدون جهاز ONT' || sn === 'HWTC00000000';
      const isOntDown = ontSt === 'down' || ontSt === 'los' || ontSt === 'offline' || ontSt === 'dyinggasp';
      const isNoPower = sub.isRealPower && (sub.rxPower === null || sub.rxPower === undefined || Number(sub.rxPower) <= -30.0);
      return noOnt || isOntDown || isNoPower;
    }

    function openCabinetCleanupModal(poleId) {
      activeCleanupPoleId = poleId;
      const modal = document.getElementById('cabinet-cleanup-modal');
      if (modal) modal.classList.remove('hidden');
      renderCabinetCleanupModal();
    }

    function closeCabinetCleanupModal() {
      const modal = document.getElementById('cabinet-cleanup-modal');
      if (modal) modal.classList.add('hidden');
      activeCleanupPoleId = null;
    }

    function updateCleanupBoxMetrics(poleId) {
      const pole = state.poles.find(p => p.id === poleId);
      if (!pole) return;
      const capVal = parseInt(document.getElementById('cleanup-cap-select')?.value || '16', 10);
      const physVal = parseInt(document.getElementById('cleanup-physical-input')?.value || '0', 10);
      pole.capacity = isNaN(capVal) ? 16 : capVal;
      pole.physicalCables = isNaN(physVal) ? 0 : Math.max(0, physVal);
      saveState();
      renderAll();
      renderCabinetCleanupModal();
    }

    function adjustGhostCableRemoved(poleId) {
      const pole = state.poles.find(p => p.id === poleId);
      if (!pole) return;
      const pSubs = state.subscribers.filter(s => s.poleId === pole.id);
      const curPhys = Number(pole.physicalCables !== undefined ? pole.physicalCables : pSubs.length);
      if (curPhys > pSubs.length) {
        pole.physicalCables = curPhys - 1;
        saveState();
        renderAll();
        renderCabinetCleanupModal();
        showToast('✅ تم تسجيل فصل كيبل مجهول وتفريغ بورت واحد في الكابينة!');
      }
    }

    function disconnectAndCleanSubPort(subId) {
      const idx = state.subscribers.findIndex(s => s.id === subId);
      if (idx === -1) return;
      const sub = state.subscribers[idx];
      if (!confirm(`هل تم فصل كيبل المشترك "${sub.name}" من الكابينة وتريد إزالته لتفريغ البورت؟`)) return;
      const pole = state.poles.find(p => p.id === sub.poleId);
      state.subscribers.splice(idx, 1);
      if (pole && pole.physicalCables !== undefined && Number(pole.physicalCables) > 0) {
        pole.physicalCables = Number(pole.physicalCables) - 1;
      }
      reconcilePolesAndPorts();
      saveState();
      renderAll();
      renderCabinetCleanupModal();
      showToast(`✂️ تم تصفية البورت وفصل "${sub.name}" بنجاح!`);
    }

    function copySingleFatPowerScript(poleId) {
      const pole = state.poles.find(p => p.id === poleId);
      if (!pole) return;
      const pSubs = state.subscribers.filter(s => s.poleId === pole.id && s.username);
      const targets = pSubs.map(s => ({ subId: String(s.subId || ''), username: String(s.username || '').trim(), name: s.name }));
      const fatLabel = pole.officialFat || ('FAT' + (pole.poleNumRaw || ''));

      const scriptText = `(async () => {
  const targets = ${JSON.stringify(targets)};
  console.log("⚡ جاري سحب البور الحقيقي المباشر لـ " + targets.length + " مشترك في ${fatLabel} (${pole.fatCode})...");
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const results = [];
  for (let i = 0; i < targets.length; i++) {
    if (i > 0 && i % 10 === 0) {
      console.log("⏳ انتظار 62 ثانية لتصفير حد الـ 10 طلبات/دقيقة في المشروع الوطني...");
      await sleep(62000);
    }
    const t = targets[i];
    try {
      const res = await fetch('/api/subscriptions/device/ont?username=' + encodeURIComponent(t.username), { credentials: 'include' });
      if (res.ok) {
        const j = await res.json();
        const m = j.model || j.data || j;
        const st = (m.status && m.status.displayValue) ? m.status.displayValue : (m.status || '');
        const rx = (m.rxPower !== undefined && m.rxPower !== null) ? Number(m.rxPower) : null;
        results.push({ subId: t.subId, username: t.username, rxPower: rx, ontStatus: st, isRealPower: rx !== null });
        console.log("✅ " + t.name + " => " + (rx !== null ? rx + " dBm" : "بدون بور") + " (" + st + ")");
      } else {
        results.push({ subId: t.subId, username: t.username, rxPower: null, ontStatus: 'Down', isRealPower: true });
      }
    } catch (e) {
      results.push({ subId: t.subId, username: t.username, rxPower: null, ontStatus: 'Error', isRealPower: false });
    }
    await sleep(600);
  }
  const payload = { mode: "fat_power_single", fat: "${fatLabel}", poleId: "${pole.id}", syncedAt: new Date().toLocaleTimeString('ar-IQ'), results };
  const jsonStr = JSON.stringify(payload);
  try { await navigator.clipboard.writeText(jsonStr); console.log("📋 تم نسخ النتيجة للحافظة تلقائياً — الصقها داخل نافذة تصفية الكابينة!"); } catch(e) {}
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([jsonStr], { type: "application/json" }));
  a.download = "power_${fatLabel}.json";
  a.click();
  console.log("🎉 اكتمل سحب البور الحقيقي لـ ${fatLabel}! العدد: " + results.length);
})();`;

      const ta = document.createElement('textarea');
      ta.value = scriptText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast(`⚡ تم نسخ كود البور الحقيقي لـ ${fatLabel} (${targets.length} مشترك) — الصقه في Console صفحة admin.ftth.iq!`);
    }

    function applyPastedFatPowerJSON() {
      const raw = (document.getElementById('cleanup-power-paste-input')?.value || '').trim();
      if (!raw) {
        showToast('الصق كود نتيجة البور أولاً');
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        const list = Array.isArray(parsed.results) ? parsed.results : (Array.isArray(parsed) ? parsed : []);
        if (!list.length) {
          showToast('الملف لا يحتوي على قراءات بور صالحة');
          return;
        }
        let updated = 0;
        list.forEach(r => {
          const sub = state.subscribers.find(s =>
            (r.subId && String(s.subId) === String(r.subId)) ||
            (r.username && String(s.username).toUpperCase() === String(r.username).toUpperCase())
          );
          if (sub) {
            if (r.rxPower !== null && r.rxPower !== undefined && !isNaN(Number(r.rxPower))) {
              sub.rxPower = Number(Number(r.rxPower).toFixed(2));
              sub.isRealPower = true;
            } else {
              sub.rxPower = -35.0;
              sub.isRealPower = true;
            }
            if (r.ontStatus) sub.ontStatus = String(r.ontStatus);
            sub.lastUpdated = `بور حقيقي مباشر (${parsed.syncedAt || 'الآن'})`;
            updated++;
          }
        });
        saveState();
        renderAll();
        renderCabinetCleanupModal();
        showToast(`✅ تم تحديث البور الحقيقي المباشر لـ ${updated} مشترك في الكابينة!`);
      } catch (e) {
        showToast('صيغة JSON غير صحيحة — انسخ النتيجة كاملة من الـ Console');
      }
    }

    function renderCabinetCleanupModal() {
      const body = document.getElementById('cleanup-modal-body');
      if (!body || !activeCleanupPoleId) return;
      const pole = state.poles.find(p => p.id === activeCleanupPoleId);
      if (!pole) return;

      const fatLbl = pole.officialFat || ('FAT' + (pole.poleNumRaw || ''));
      document.getElementById('cleanup-modal-title').textContent = `🧹 تصفية الكابينة: ${fatLbl} — ${pole.poleNumber} (${pole.fatCode})`;

      const pSubs = state.subscribers.filter(s => s.poleId === pole.id);
      const cap = Number(pole.capacity || 16);
      const physCables = Number(pole.physicalCables !== undefined ? pole.physicalCables : pSubs.length);

      // Classify registered ports cleanly into 3 field categories:
      const deadSubs = pSubs.filter(s => isSubscriberDeadOrNoPower(s));
      const deadIds = new Set(deadSubs.map(x => x.id));
      const activeOnlineSubs = pSubs.filter(s => !deadIds.has(s.id) && s.status === 'online');
      const expiredWiredSubs = pSubs.filter(s => !deadIds.has(s.id) && s.status !== 'online');

      const ghostCables = Math.max(0, physCables - pSubs.length);
      const totalToRemove = deadSubs.length + ghostCables;
      const freeAfterCleanup = Math.max(0, cap - activeOnlineSubs.length - expiredWiredSubs.length);

      document.getElementById('cleanup-modal-subtitle').textContent =
        `السعة: ${cap} بورت | المربوط فعلياً: ${physCables} | جاهز للفصل والإزالة: ${totalToRemove} بورت (تتفرغ بعدها ${freeAfterCleanup} بورتات)`;

      const renderMiniRow = (sub, badgeHtml, showRemoveBtn) => {
        const pwrTxt = sub.isRealPower
          ? (Number(sub.rxPower) <= -30 ? 'بدون بور (LOS)' : `${Number(sub.rxPower).toFixed(2)} dBm`)
          : 'غير مفحوص بعد';
        const ontBadge = sub.ontStatus
          ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${String(sub.ontStatus).toLowerCase() === 'up' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}">${sub.ontStatus}</span>`
          : '';
        return `
          <div class="p-3 rounded-xl bg-white/5 border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="font-black text-white">${sub.name}</span>
                ${badgeHtml}
                ${ontBadge}
                ${renderRemainingDaysBadge(sub, false)}
              </div>
              <div class="flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-400 mt-1">
                <span>بورت #${sub.port}</span>
                <span>• معرف: ${sub.subId || '—'}</span>
                <span>• SN: ${sub.sn || 'بدون ONT'}</span>
                <span class="text-cyan-300 font-bold">• البور: ${pwrTxt}</span>
              </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              
              ${showRemoveBtn ? `<button type="button" onclick="disconnectAndCleanSubPort('${sub.id}')" class="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-black text-[10px]">✂️ فصل وتصفية</button>` : ''}
            </div>
          </div>
        `;
      };

      body.innerHTML = `
        <!-- Top Controls: Cabinet Capacity + Physical Cables Count -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-white/5 border border-white/10 text-xs">
          <div>
            <label class="block text-slate-300 font-bold mb-1">سعة الكابينة / السبلتر (كم بورت تأخذ؟)</label>
            <select id="cleanup-cap-select" onchange="updateCleanupBoxMetrics('${pole.id}')" class="w-full rounded-xl px-3 py-2 font-mono font-black text-white outline-none" style="background: #141619; border: 1px solid rgba(255,255,255,0.18);">
              <option value="8" ${cap === 8 ? 'selected' : ''}>8 بورت</option>
              <option value="16" ${cap === 16 ? 'selected' : ''}>16 بورت (القياسي)</option>
              <option value="24" ${cap === 24 ? 'selected' : ''}>24 بورت</option>
              <option value="32" ${cap === 32 ? 'selected' : ''}>32 بورت</option>
            </select>
          </div>
          <div>
            <label class="block text-amber-300 font-bold mb-1">عدد الكيبلات المربوطة فعلياً داخل الكابينة (أدخله من الميدان):</label>
            <div class="flex items-center gap-2">
              <input id="cleanup-physical-input" type="number" min="0" max="64" value="${physCables}" onchange="updateCleanupBoxMetrics('${pole.id}')" class="w-full rounded-xl px-3 py-2 font-mono font-black text-amber-300 outline-none" style="background: rgba(0,0,0,0.45); border: 1px solid rgba(245,158,11,0.4);" />
              <button type="button" onclick="updateCleanupBoxMetrics('${pole.id}')" class="px-3 py-2 rounded-xl bg-amber-500 text-slate-950 font-black shrink-0">حساب</button>
            </div>
          </div>
        </div>

        <!-- 4-Box Live Audit Summary -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
          <div class="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/35">
            <div class="text-2xl font-black font-mono text-emerald-400">${activeOnlineSubs.length}</div>
            <div class="text-[11px] font-black text-emerald-200 mt-0.5">🟢 شغالين أونلاين</div>
            <div class="text-[10px] text-slate-400">ممنوع الفصل</div>
          </div>
          <div class="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/35">
            <div class="text-2xl font-black font-mono text-amber-300">${expiredWiredSubs.length}</div>
            <div class="text-[11px] font-black text-amber-200 mt-0.5">🟡 منتهي مربوط</div>
            <div class="text-[10px] text-slate-400">مخلص اشتراك بالبوكس</div>
          </div>
          <div class="p-3 rounded-2xl bg-rose-500/20 border border-rose-500/45">
            <div class="text-2xl font-black font-mono text-rose-400">${deadSubs.length + ghostCables}</div>
            <div class="text-[11px] font-black text-rose-200 mt-0.5">🔴 بدون بور / مجهول</div>
            <div class="text-[10px] text-rose-300">شيلهن لتصفية الكابينة!</div>
          </div>
          <div class="p-3 rounded-2xl bg-sky-500/15 border border-sky-500/35">
            <div class="text-2xl font-black font-mono text-sky-300">${freeAfterCleanup} / ${cap}</div>
            <div class="text-[11px] font-black text-sky-200 mt-0.5">⚪ بورتات متاحة</div>
            <div class="text-[10px] text-slate-400">بعد تصفية الميتة</div>
          </div>
        </div>

        <!-- 1-Click In-App Live Sync Bar (كل الشغل داخل التطبيق بدون أي فتح لصفحة الوكيل) -->
        <div class="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="text-slate-200 font-bold">
            <span>📡 قراءات البور الحقيقي تتحدث تلقائياً داخل التطبيق من المزامنة السحابية 24/7</span>
          </div>
          <button type="button" onclick="triggerCloudSyncNow(true).then(() => renderCabinetCleanupModal())" class="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shrink-0">🔄 تحديث البور الآن</button>
        </div>

        <!-- SECTION 1: DEAD / NO-POWER / GHOST CABLES TO REMOVE -->
        <div class="space-y-2">
          <h4 class="text-xs sm:text-sm font-black text-rose-400 flex items-center gap-2">
            <span>🔴 1. بورتات وكيبلات جاهزة للفصل والتصفية (${deadSubs.length + ghostCables})</span>
          </h4>
          ${ghostCables > 0 ? `
            <div class="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <div class="font-black text-rose-200">⚠️ يوجد ${ghostCables} كيبلات مربوطة فعلياً بالسبلتر بدون أي مشترك بالنظام (كيبلات مجهولة / ميتة)!</div>
                <div class="text-[11px] text-slate-300 mt-0.5">المربوط بالميدان (${physCables}) أكبر من المسجلين بالنظام (${pSubs.length}) — افحصهم بجهاز البور ميتر وافصل الكيبلات الي ما بيها ليزر/بور.</div>
              </div>
              <button type="button" onclick="adjustGhostCableRemoved('${pole.id}')" class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-[11px] shrink-0">✅ تم فصل كيبل مجهول (-1)</button>
            </div>
          ` : ''}
          ${deadSubs.length ? deadSubs.map(s => renderMiniRow(s, '<span class="px-2 py-0.5 rounded bg-rose-500/25 text-rose-200 text-[10px] font-black">بدون بور / ميت</span>', true)).join('') : (ghostCables === 0 ? '<div class="p-3 rounded-xl bg-white/5 text-xs text-slate-400 font-bold">لا توجد بورتات ميتة أو بدون بور مسجلة في هذا الفات حالياً.</div>' : '')}
        </div>

        <!-- SECTION 2: EXPIRED BUT STILL WIRED -->
        <div class="space-y-2">
          <h4 class="text-xs sm:text-sm font-black text-amber-300">🟡 2. مشتركين منتهي اشتراكهم لكن مربوطين بالكابينة (${expiredWiredSubs.length})</h4>
          ${expiredWiredSubs.length ? expiredWiredSubs.map(s => renderMiniRow(s, '<span class="px-2 py-0.5 rounded bg-amber-500/25 text-amber-200 text-[10px] font-black">منتهي مربوط</span>', true)).join('') : '<div class="p-3 rounded-xl bg-white/5 text-xs text-slate-400 font-bold">لا يوجد مشتركين منتهين في هذا البوكس.</div>'}
        </div>

        <!-- SECTION 3: ACTIVE ONLINE (KEEP CONNECTED) -->
        <div class="space-y-2">
          <h4 class="text-xs sm:text-sm font-black text-emerald-400">🟢 3. مشتركين شغالين أونلاين — ممنوع الفصل (${activeOnlineSubs.length})</h4>
          ${activeOnlineSubs.length ? activeOnlineSubs.map(s => renderMiniRow(s, '<span class="px-2 py-0.5 rounded bg-emerald-500/25 text-emerald-200 text-[10px] font-black">شغال أونلاين</span>', false)).join('') : '<div class="p-3 rounded-xl bg-white/5 text-xs text-slate-400 font-bold">لا يوجد شغالين أونلاين.</div>'}
        </div>
      `;
    }

    function sendCabinetCleanupWhatsApp() {
      if (!activeCleanupPoleId) return;
      const pole = state.poles.find(p => p.id === activeCleanupPoleId);
      if (!pole) return;
      const pSubs = state.subscribers.filter(s => s.poleId === pole.id);
      const deadSubs = pSubs.filter(s => isSubscriberDeadOrNoPower(s));
      const deadIds = new Set(deadSubs.map(x => x.id));
      const activeOnlineSubs = pSubs.filter(s => !deadIds.has(s.id) && s.status === 'online');
      const expiredWiredSubs = pSubs.filter(s => !deadIds.has(s.id) && s.status !== 'online');
      const physCables = Number(pole.physicalCables !== undefined ? pole.physicalCables : pSubs.length);
      const ghostCables = Math.max(0, physCables - pSubs.length);
      const fatLbl = pole.officialFat || ('FAT' + (pole.poleNumRaw || ''));

      let msg = `🧹 أمر تصفية كابينة FTTH:
`;
      msg += `📍 البوكس: ${fatLbl} — ${pole.poleNumber} (${pole.fatCode})
`;
      msg += `📦 السعة: ${pole.capacity || 16} بورت | المربوط فعلياً: ${physCables}
`;
      msg += `🟢 شغالين أونلاين: ${activeOnlineSubs.length}
`;
      msg += `🟡 منتهين مربوطين: ${expiredWiredSubs.length}
`;
      msg += `🔴 بدون بور/ميتة للفصل: ${deadSubs.length}
`;
      if (ghostCables > 0) msg += `⚠️ كيبلات مجهولة بدون مشترك للفصل: ${ghostCables}
`;
      if (deadSubs.length) {
        msg += `
قائمة البورتات الميتة للإزالة:
`;
        deadSubs.forEach((s, i) => { msg += `${i + 1}. ${s.name} (بورت #${s.port} - ${s.sn || 'بدون ONT'})
`; });
      }
      window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener');
    }

    window.addEventListener('DOMContentLoaded', () => {
      applyThemeMode(localStorage.getItem(THEME_STORAGE_KEY) || 'gold', true);
      loadState();
      reconcilePolesAndPorts();
      if (applyRealtimeExpiryEngine() > 0) saveState();
      renderAll();
      checkSitePinLock();
      updateCloudSyncPillUI('ok', getCloudSyncConfig().url ? 'جاري فحص التحديث التلقائي...' : 'رادار المشروع الوطني متصل (اضغط للربط 24/7)');
      if (getCloudSyncConfig().url) triggerCloudSyncNow(false);
    });
  