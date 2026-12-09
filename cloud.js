/* Supabase cloud layer: real login per technician + shared data (RLS protected) */
(function () {
  const CFG = { url: 'https://mwpfahanyxfwfwzkedvd.supabase.co', key: 'sb_publishable_3AiYsnM4KmBgAokyGBedrg_PCfbhSzU', domain: '@ftth.example.com' };
  const SK = 'ftth_cloud_session', TS = 'ftth_cloud_ts';
  let sess = null; try { sess = JSON.parse(localStorage.getItem(SK) || 'null'); } catch (e) {}
  let pushT = null, applying = false, lastRemote = localStorage.getItem(TS) || '';
  const toast = (m) => { try { showToast(m); } catch (e) {} };
  const H = (t) => ({ apikey: CFG.key, Authorization: 'Bearer ' + (t || CFG.key), 'Content-Type': 'application/json' });
  const clearSess = () => { sess = null; localStorage.removeItem(SK); };

  async function auth(body, grant) {
    const r = await fetch(CFG.url + '/auth/v1/token?grant_type=' + grant, { method: 'POST', headers: H(), body: JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) { if (grant === 'refresh_token') clearSess(); throw new Error(j.error_description || j.msg || 'auth'); }
    sess = Object.assign({}, sess, { access: j.access_token, refresh: j.refresh_token, exp: Date.now() + j.expires_in * 1000 - 60000, email: j.user.email });
    localStorage.setItem(SK, JSON.stringify(sess));
  }
  async function token() {
    if (!sess) throw new Error('no_session');
    if (Date.now() > sess.exp) await auth({ refresh_token: sess.refresh }, 'refresh_token');
    return sess.access;
  }
  async function api(path, opt) {
    const t = await token();
    const r = await fetch(CFG.url + '/rest/v1/' + path, Object.assign({}, opt, { headers: Object.assign(H(t), (opt && opt.headers) || {}) }));
    if (!r.ok) throw new Error('http_' + r.status);
    return r.status === 204 ? null : r.json();
  }
  async function login(user, pin) {
    await auth({ email: user.toLowerCase() + CFG.domain, password: pin }, 'password');
    const st = await api('staff?select=role,name&email=eq.' + encodeURIComponent(sess.email));
    if (!st.length) { clearSess(); throw new Error('not_staff'); }
    sess.role = st[0].role; localStorage.setItem(SK, JSON.stringify(sess));
  }
  const _save = window.saveState;
  function applyRemote(d, ts) {
    applying = true;
    state.poles = d.poles || []; state.subscribers = d.subscribers || [];
    if (d.pages) state.pages = d.pages;
    _save.call(window); applying = false;
    lastRemote = ts; localStorage.setItem(TS, ts);
  }
  async function pull() {
    const r = await api('app_state?id=eq.main&select=data,updated_at');
    if (!r.length) return 'empty';
    if (r[0].updated_at === lastRemote) return 'same';
    applyRemote(r[0].data, r[0].updated_at); return 'applied';
  }
  async function push() {
    if (!sess || sess.role === 'viewer') return;
    try {
      const cur = await api('app_state?id=eq.main&select=updated_at');
      if (cur.length && cur[0].updated_at !== lastRemote) { toast('تم تعديل البيانات من جهاز آخر، أعد فتح التطبيق لتحديثها'); return; }
      const body = { id: 'main', data: { pages: state.pages, poles: state.poles, subscribers: state.subscribers }, updated_by: sess.email, updated_at: new Date().toISOString() };
      const r = await api('app_state?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(body) });
      lastRemote = r[0].updated_at; localStorage.setItem(TS, lastRemote); toast('تمت المزامنة مع السيرفر ✓');
    } catch (e) { toast(String(e.message).indexOf('http_40') === 0 ? 'ليس لديك صلاحية التعديل' : 'تعذرت المزامنة، سيعاد المحاولة'); }
  }
  window.saveState = function () {
    _save.apply(this, arguments);
    if (!applying && sess && sess.role !== 'viewer') { clearTimeout(pushT); pushT = setTimeout(push, 2500); }
  };
  const origUnlock = window.unlockSiteWithPin;
  window.unlockSiteWithPin = async function (e) {
    e.preventDefault();
    const u = (document.getElementById('login-username-input').value || '').trim();
    const p = (document.getElementById('pin-unlock-input').value || '').trim();
    if (!u || !p) return;
    toast('جاري التحقق...');
    try {
      await login(u, p);
      const r = await pull();
      if (r === 'empty' && sess.role !== 'viewer' && state.subscribers.length) await push();
      window.__CLOUD_OK = true; origUnlock({ preventDefault() {} }); window.__CLOUD_OK = false;
    } catch (x) {
      window.__CLOUD_OK = false;
      const m = String(x.message);
      toast(m === 'not_staff' ? 'الحساب غير مفعّل، راجع المدير' : /Invalid login|credentials/i.test(m) ? 'اسم المستخدم أو الرمز السري غير صحيح!' : 'تعذر الاتصال بالسيرفر، تأكد من الإنترنت');
    }
  };
  const origLogout = window.logoutAndLockSite;
  window.logoutAndLockSite = function () { clearTimeout(pushT); clearSess(); origLogout.apply(this, arguments); };
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || !sess || pushT) return;
    try { if (await pull() === 'applied') location.reload(); } catch (e) {}
  });
})();
