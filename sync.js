/* ==========================================================================
   Metas de Pedidos — sincronização entre aparelhos (Supabase)
   Funciona por cima do app.js: os dados continuam salvos no aparelho
   (funciona sem internet) e são enviados/baixados quando há conexão.
   ========================================================================== */

(() => {
  'use strict';

  const SUPABASE_URL = 'https://yhdfrnrihlolspdhiwnc.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_l8XCrE6BfWylETKJMt7auQ_K_KoRvbT';

  const DATA_KEY = 'metas-de-pedidos:v1';
  const TEAM_KEY = 'metas-de-pedidos:equipe';
  const SKIP_KEY = 'metas-de-pedidos:equipe-skip';
  const POLL_MS = 15000;
  const CODE_RE = /^[a-z0-9_-]{6,40}$/;

  const rawSet = Storage.prototype.setItem;

  let team = '';
  let lastTs = 0;
  let lastSig = '';
  let syncing = false;
  let again = false;
  let timer = null;
  let status = 'idle'; // idle | syncing | ok | offline

  const ui = {};
  const originalTexts = {};

  /* ---------------------------------------------------------------- utils */

  function safeGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function readLocal() {
    try {
      const raw = safeGet(DATA_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function sigOf(obj) {
    return JSON.stringify([(obj && obj.months) || {}, (obj && obj.records) || {}]);
  }

  function hasData(obj) {
    if (!obj || typeof obj !== 'object') return false;
    if (obj.records && (obj.records.day || obj.records.week)) return true;
    const months = obj.months || {};
    return Object.keys(months).some((key) => {
      const weeks = (months[key] && months[key].weeks) || [];
      return weeks.some(
        (w) =>
          w &&
          ((Array.isArray(w.orders) && w.orders.some((n) => Number(n) > 0)) ||
            (w.goal !== null && w.goal !== undefined) ||
            (w.quality !== null && w.quality !== undefined))
      );
    });
  }

  function normalizeCode(text) {
    return String(text || '').trim().toLowerCase().replace(/\s+/g, '-');
  }

  /* --------------------------------------------- interceptar o salvamento */

  function installStorageHook() {
    Storage.prototype.setItem = function (key, value) {
      if (this === window.localStorage && key === DATA_KEY) {
        try {
          const obj = JSON.parse(value);
          const sig = sigOf(obj);
          if (sig !== lastSig) {
            lastSig = sig;
            lastTs = Math.max(Date.now(), lastTs + 1);
            scheduleSync(700);
          }
          obj.updatedAt = lastTs;
          value = JSON.stringify(obj);
        } catch (e) {
          /* mantém o valor original */
        }
      }
      return rawSet.call(this, key, value);
    };
  }

  /* ----------------------------------------------------------------- rede */

  async function rpc(fn, body) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      return text ? JSON.parse(text) : null;
    } finally {
      clearTimeout(timeout);
    }
  }

  function isEditing() {
    const a = document.activeElement;
    return !!(a && a.tagName === 'INPUT');
  }

  function applyRemote(remote) {
    const current = readLocal() || {};
    const obj = Object.assign({}, remote);
    if (current.selectedMonth) obj.selectedMonth = current.selectedMonth;
    lastTs = Number(remote.updatedAt) || 0;
    lastSig = sigOf(obj);
    obj.updatedAt = lastTs;
    const json = JSON.stringify(obj);
    rawSet.call(window.localStorage, DATA_KEY, json);
    // O app.js já sabe se atualizar quando recebe este evento.
    window.dispatchEvent(
      new StorageEvent('storage', { key: DATA_KEY, newValue: json, storageArea: window.localStorage })
    );
  }

  async function push() {
    const local = readLocal();
    if (!local) return;
    local.updatedAt = lastTs;
    await rpc('set_equipe', { p_equipe: team, p_datos: local });
  }

  async function sync() {
    if (!team) return;
    if (syncing) {
      again = true;
      return;
    }
    syncing = true;
    setStatus('syncing');
    try {
      const remote = await rpc('get_equipe', { p_equipe: team });
      const remoteTs = remote ? Number(remote.updatedAt) || 0 : 0;

      if (remote && remoteTs > lastTs) {
        if (isEditing()) {
          again = true; // tenta de novo quando terminar de digitar
        } else {
          applyRemote(remote);
        }
      } else if (hasData(readLocal()) && lastTs > remoteTs) {
        await push();
      }
      setStatus('ok');
    } catch (e) {
      setStatus('offline');
    } finally {
      syncing = false;
      if (again) {
        again = false;
        scheduleSync(2500);
      }
    }
  }

  function scheduleSync(delay) {
    clearTimeout(timer);
    timer = setTimeout(sync, delay);
  }

  /* ------------------------------------------------------------- interface */

  function injectStyles() {
    const style = document.createElement('style');
    style.textContent =
      '.team-btn{display:inline-flex;align-items:center;gap:.5rem;margin:0 auto .75rem;padding:.7rem 1rem;' +
      'border-radius:14px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);' +
      'color:inherit;font:inherit;font-size:.9rem;cursor:pointer}' +
      '.team-btn[data-status="offline"]{border-color:#d9a49c}' +
      '.team-input{width:100%;box-sizing:border-box;margin:.75rem 0 .25rem;padding:.85rem 1rem;border-radius:12px;' +
      'border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.07);color:inherit;font:inherit;font-size:1rem}' +
      '.team-error{min-height:1.2em;margin:.25rem 0 .75rem;color:#ff9aa2;font-size:.9rem}' +
      '.team-primary{background:#d61f26;color:#fff;border:0;border-radius:14px;padding:.85rem 1.2rem;font:inherit;' +
      'font-weight:600;cursor:pointer}' +
      '.team-primary:disabled{opacity:.6}' +
      '.team-leave{display:block;margin:1rem auto 0;background:none;border:0;color:inherit;opacity:.7;' +
      'text-decoration:underline;font:inherit;font-size:.85rem;cursor:pointer}';
    document.head.appendChild(style);
  }

  function buildUi() {
    const footer = document.querySelector('.footer');
    ui.btn = document.createElement('button');
    ui.btn.type = 'button';
    ui.btn.className = 'team-btn';
    ui.btn.id = 'team-btn';
    if (footer) footer.insertBefore(ui.btn, footer.firstChild);

    ui.dialog = document.createElement('dialog');
    ui.dialog.className = 'modal';
    ui.dialog.id = 'team-dialog';
    ui.dialog.innerHTML =
      '<div class="sheet">' +
      '<div class="sheet-handle" aria-hidden="true"></div>' +
      '<h2>Sincronizar entre aparelhos</h2>' +
      '<p>Digite o código da equipe. Todos os aparelhos com o mesmo código verão os mesmos pedidos. ' +
      'Escolha um código difícil de adivinhar (mínimo 6 letras ou números).</p>' +
      '<input class="team-input" id="team-input" type="text" autocapitalize="none" autocomplete="off" ' +
      'autocorrect="off" spellcheck="false" maxlength="40" placeholder="ex.: matsuri-x7k2p">' +
      '<p class="team-error" id="team-error" role="alert"></p>' +
      '<div class="sheet-actions">' +
      '<button type="button" class="btn btn-secondary" id="team-cancel">Agora não</button>' +
      '<button type="button" class="team-primary" id="team-save">Conectar</button>' +
      '</div>' +
      '<button type="button" class="team-leave" id="team-leave" hidden>Sair da equipe neste aparelho</button>' +
      '</div>';
    document.body.appendChild(ui.dialog);

    ui.input = ui.dialog.querySelector('#team-input');
    ui.error = ui.dialog.querySelector('#team-error');
    ui.save = ui.dialog.querySelector('#team-save');
    ui.cancel = ui.dialog.querySelector('#team-cancel');
    ui.leave = ui.dialog.querySelector('#team-leave');

    ui.note = document.querySelector('.privacy-note');
    ui.clearDesc = document.getElementById('clear-desc');
    if (ui.note) originalTexts.note = ui.note.innerHTML;
    if (ui.clearDesc) originalTexts.clearDesc = ui.clearDesc.innerHTML;

    ui.btn.addEventListener('click', () => openDialog());
    ui.cancel.addEventListener('click', () => {
      if (!team) rawSet.call(window.localStorage, SKIP_KEY, '1');
      ui.dialog.close();
    });
    ui.save.addEventListener('click', onSave);
    ui.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        onSave();
      }
    });
    ui.leave.addEventListener('click', () => {
      team = '';
      window.localStorage.removeItem(TEAM_KEY);
      rawSet.call(window.localStorage, SKIP_KEY, '1');
      ui.dialog.close();
      setStatus('idle');
    });
  }

  function openDialog() {
    ui.input.value = team;
    ui.error.textContent = '';
    ui.leave.hidden = !team;
    ui.save.disabled = false;
    ui.save.textContent = team ? 'Trocar' : 'Conectar';
    if (typeof ui.dialog.showModal === 'function') ui.dialog.showModal();
  }

  function setStatus(next) {
    status = next;
    if (!ui.btn) return;
    ui.btn.dataset.status = status;

    if (!team) {
      ui.btn.textContent = '☁ Sincronizar entre aparelhos';
    } else if (status === 'syncing') {
      ui.btn.textContent = `☁ Equipe ${team} · sincronizando…`;
    } else if (status === 'offline') {
      ui.btn.textContent = `☁ Equipe ${team} · sem conexão (salvo no aparelho)`;
    } else {
      ui.btn.textContent = `☁ Equipe ${team} · sincronizado`;
    }

    if (ui.note) {
      ui.note.innerHTML = team
        ? 'Dados sincronizados com a equipe e também salvos neste aparelho para usar sem internet.'
        : originalTexts.note;
    }
    if (ui.clearDesc) {
      ui.clearDesc.innerHTML = team
        ? 'Isso vai remover <strong>todos os pedidos, metas, qualidades e recordes</strong> de todos os meses, ' +
          '<strong>inclusive nos outros aparelhos da equipe</strong>. Essa ação não pode ser desfeita.'
        : originalTexts.clearDesc;
    }
  }

  async function onSave() {
    const code = normalizeCode(ui.input.value);
    if (!CODE_RE.test(code)) {
      ui.error.textContent = 'Use de 6 a 40 letras minúsculas, números, - ou _.';
      return;
    }

    ui.error.textContent = '';
    ui.save.disabled = true;
    ui.save.textContent = 'Conectando…';

    try {
      const remote = await rpc('get_equipe', { p_equipe: code });
      const local = readLocal();
      const conflict = remote && hasData(local) && sigOf(remote) !== sigOf(local);

      if (conflict) {
        const useRemote = window.confirm(
          'Essa equipe já tem dados salvos.\n\n' +
            'OK = baixar os dados da equipe (substitui os deste aparelho).\n' +
            'Cancelar = enviar os dados deste aparelho para a equipe.'
        );
        if (useRemote) {
          lastTs = 0;
        } else {
          lastTs = Math.max(Date.now(), (Number(remote.updatedAt) || 0) + 1);
        }
      }

      team = code;
      rawSet.call(window.localStorage, TEAM_KEY, code);
      window.localStorage.removeItem(SKIP_KEY);
      ui.dialog.close();
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      setStatus('syncing');
      sync();
    } catch (e) {
      ui.error.textContent = 'Sem conexão. Tente de novo com internet.';
      ui.save.disabled = false;
      ui.save.textContent = team ? 'Trocar' : 'Conectar';
    }
  }

  /* ---------------------------------------------------------------- início */

  function init() {
    team = safeGet(TEAM_KEY) || '';

    const local = readLocal();
    if (local) {
      lastSig = sigOf(local);
      lastTs = Number(local.updatedAt) || 0;
      // Dados antigos (sem data) contam como "novos" para subir na primeira vez.
      if (!lastTs && hasData(local)) lastTs = Date.now();
    }

    installStorageHook();
    injectStyles();
    buildUi();
    setStatus('idle');

    if (team) {
      sync();
    } else if (!safeGet(SKIP_KEY)) {
      openDialog();
    }

    setInterval(() => {
      if (!document.hidden) sync();
    }, POLL_MS);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) sync();
    });
    window.addEventListener('online', () => sync());
    window.addEventListener('focus', () => sync());
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
