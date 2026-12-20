/* ==========================================================================
   Metas de Pedidos — lógica do aplicativo (pt-BR)
   Dados 100% locais (localStorage). Sem internet, sem servidor.
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'metas-de-pedidos:v1';
  const STATE_VERSION = 1;

  const WEEK_COUNT = 4;
  const DAY_COUNT = 7;
  const MAX_ORDERS = 999999;
  const MONTH_KEY_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

  const DAYS = [
    { short: 'Seg', name: 'Segunda', full: 'Segunda-feira' },
    { short: 'Ter', name: 'Terça', full: 'Terça-feira' },
    { short: 'Qua', name: 'Quarta', full: 'Quarta-feira' },
    { short: 'Qui', name: 'Quinta', full: 'Quinta-feira' },
    { short: 'Sex', name: 'Sexta', full: 'Sexta-feira' },
    { short: 'Sáb', name: 'Sábado', full: 'Sábado' },
    { short: 'Dom', name: 'Domingo', full: 'Domingo' },
  ];

  const MONTH_NAMES = [
    'janeiro',
    'fevereiro',
    'março',
    'abril',
    'maio',
    'junho',
    'julho',
    'agosto',
    'setembro',
    'outubro',
    'novembro',
    'dezembro',
  ];

  const STATUS_ICON_PATHS = {
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.2"/>',
    trend: '<path d="M4 16l5-5 4 4 7-7"/><path d="M15 8h5v5"/>',
    check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  };

  const RECORD_ICONS = {
    day:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<rect x="3.5" y="5" width="17" height="15.5" rx="4"/>' +
      '<path d="M8 3v4M16 3v4M3.5 10h17"/>' +
      '<path d="M9 14.6l2.1 2.1 4-4.2"/>' +
      '</svg>',
    week:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<path d="M4 19.5V5M4 19.5h16"/>' +
      '<path d="M7.5 15.5l4-4 3 3 5-6"/>' +
      '<path d="M15.5 8.5h4v4"/>' +
      '</svg>',
    clock:
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<circle cx="12" cy="12" r="8.5"/>' +
      '<path d="M12 7.5V12l3 2"/>' +
      '</svg>',
  };

  const numberFormatter = new Intl.NumberFormat('pt-BR');
  const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timeFormatter = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  const els = {};
  let state;
  let activeWeek = 0;
  let lastRecordsSignature = null;
  let toastTimer = null;
  let storageWarningShown = false;

  /* ------------------------------------------------------------------------
     Utilidades de texto e números
     ------------------------------------------------------------------------ */

  function capitalize(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  function pluralize(count, singular, plural) {
    return count === 1 ? singular : plural;
  }

  function formatNumber(value) {
    return numberFormatter.format(value);
  }

  function formatQualityInput(value) {
    return String(value).replace('.', ',');
  }

  function monthLabel(monthKey) {
    if (!MONTH_KEY_RE.test(monthKey || '')) return 'Mês não informado';
    const [year, month] = monthKey.split('-').map(Number);
    return `${capitalize(MONTH_NAMES[month - 1])} de ${year}`;
  }

  function formatDateTime(iso) {
    if (!iso) return 'data não registrada';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return 'data não registrada';
    return `${dateFormatter.format(date)} às ${timeFormatter.format(date)}`;
  }

  function currentMonthKey(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }

  function shiftMonthKey(monthKey, delta) {
    const [year, month] = monthKey.split('-').map(Number);
    const date = new Date(year, month - 1 + delta, 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }

  /* ------------------------------------------------------------------------
     Estado e persistência
     ------------------------------------------------------------------------ */

  function createMonth() {
    return {
      weeks: Array.from({ length: WEEK_COUNT }, () => ({
        orders: new Array(DAY_COUNT).fill(0),
        goal: null,
        quality: null,
      })),
    };
  }

  function createInitialState() {
    return {
      version: STATE_VERSION,
      selectedMonth: currentMonthKey(),
      months: {},
      records: { day: null, week: null },
    };
  }

  function toCount(value) {
    const number = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(number)) return 0;
    return Math.min(MAX_ORDERS, Math.max(0, Math.round(number)));
  }

  function toGoal(value) {
    if (value === null || value === undefined || value === '') return null;
    const number = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(number)) return null;
    const rounded = Math.round(number);
    if (rounded <= 0) return null;
    return Math.min(MAX_ORDERS, rounded);
  }

  function toQuality(value) {
    if (value === null || value === undefined || value === '') return null;
    const number = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(number)) return null;
    const clamped = Math.min(100, Math.max(0, number));
    return Math.round(clamped * 100) / 100;
  }

  function sanitizeMonth(raw) {
    const month = createMonth();
    if (!raw || typeof raw !== 'object') return month;

    if (Array.isArray(raw.weeks)) {
      raw.weeks.slice(0, WEEK_COUNT).forEach((rawWeek, weekIndex) => {
        if (!rawWeek || typeof rawWeek !== 'object') return;
        const week = month.weeks[weekIndex];
        week.goal = toGoal(rawWeek.goal);
        week.quality = toQuality(rawWeek.quality);
        if (Array.isArray(rawWeek.orders)) {
          for (let dayIndex = 0; dayIndex < DAY_COUNT; dayIndex += 1) {
            week.orders[dayIndex] = toCount(rawWeek.orders[dayIndex]);
          }
        }
      });
    }

    return month;
  }

  function sanitizeRecord(raw, kind) {
    if (!raw || typeof raw !== 'object') return null;

    const count = toCount(raw.count);
    if (count <= 0) return null;

    const record = {
      count,
      achievedAt: null,
      monthKey: MONTH_KEY_RE.test(raw.monthKey || '') ? raw.monthKey : null,
      weekIndex:
        Number.isInteger(raw.weekIndex) && raw.weekIndex >= 0 && raw.weekIndex < WEEK_COUNT
          ? raw.weekIndex
          : null,
    };

    if (typeof raw.achievedAt === 'string') {
      const date = new Date(raw.achievedAt);
      if (!Number.isNaN(date.getTime())) record.achievedAt = date.toISOString();
    }

    if (kind === 'day') {
      record.dayIndex =
        Number.isInteger(raw.dayIndex) && raw.dayIndex >= 0 && raw.dayIndex < DAY_COUNT
          ? raw.dayIndex
          : null;
    }

    if (raw.manual === true) record.manual = true;

    return record;
  }

  function sanitizeState(raw) {
    const clean = createInitialState();
    if (!raw || typeof raw !== 'object') return clean;

    if (MONTH_KEY_RE.test(raw.selectedMonth || '')) {
      clean.selectedMonth = raw.selectedMonth;
    }

    if (raw.months && typeof raw.months === 'object') {
      Object.keys(raw.months).forEach((monthKey) => {
        if (MONTH_KEY_RE.test(monthKey)) {
          clean.months[monthKey] = sanitizeMonth(raw.months[monthKey]);
        }
      });
    }

    if (raw.records && typeof raw.records === 'object') {
      clean.records.day = sanitizeRecord(raw.records.day, 'day');
      clean.records.week = sanitizeRecord(raw.records.week, 'week');
    }

    return clean;
  }

  function loadState() {
    try {
      const serialized = window.localStorage.getItem(STORAGE_KEY);
      if (!serialized) return createInitialState();
      return sanitizeState(JSON.parse(serialized));
    } catch (error) {
      console.warn('Não foi possível carregar os dados salvos.', error);
      return createInitialState();
    }
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      storageWarningShown = false;
      return true;
    } catch (error) {
      console.warn('Não foi possível salvar os dados.', error);
      if (!storageWarningShown) {
        storageWarningShown = true;
        showToast('Não foi possível salvar os dados neste aparelho.');
      }
      return false;
    }
  }

  function getMonth() {
    if (!state.months[state.selectedMonth]) {
      state.months[state.selectedMonth] = createMonth();
    }
    return state.months[state.selectedMonth];
  }

  /* ------------------------------------------------------------------------
     Cálculos
     ------------------------------------------------------------------------ */

  function weekTotal(week) {
    return week.orders.reduce((sum, value) => sum + value, 0);
  }

  function getProgress(total, goal) {
    const targetName = 'meta da semana';

    if (typeof goal !== 'number' || goal <= 0) {
      return {
        hasGoal: false,
        met: false,
        percent: null,
        barWidth: 0,
        icon: 'target',
        html: '<strong>Defina a meta da semana</strong> para acompanhar os pedidos.',
      };
    }

    const ratio = total / goal;
    // Arredonda para baixo: assim uma meta de 500 com 498 pedidos mostra 99%, e não 100%.
    const percent = Math.floor(ratio * 100 + 1e-9);
    const met = total >= goal;
    const difference = Math.abs(total - goal);
    let html;

    if (met) {
      if (difference === 0) {
        html = '<strong>Meta batida!</strong> +0 pedidos extras — exatamente na meta.';
      } else {
        html =
          `<strong>Meta batida!</strong> +${formatNumber(difference)} ` +
          `${pluralize(difference, 'pedido extra', 'pedidos extras')}.`;
      }
    } else {
      html =
        `<strong>${difference === 1 ? 'Falta' : 'Faltam'} ${formatNumber(difference)} ` +
        `${pluralize(difference, 'pedido', 'pedidos')}</strong> para bater a ${targetName}.`;
    }

    return {
      hasGoal: true,
      met,
      percent,
      barWidth: Math.min(100, Math.max(0, ratio * 100)),
      icon: met ? 'check' : 'trend',
      html,
    };
  }

  function statusHtml(progress) {
    return (
      `<span class="status-icon" aria-hidden="true">` +
      `<svg viewBox="0 0 24 24" focusable="false">${STATUS_ICON_PATHS[progress.icon]}</svg>` +
      `</span><span>${progress.html}</span>`
    );
  }

  /* ------------------------------------------------------------------------
     Entrada de dados (saneamento enquanto o usuário digita)
     ------------------------------------------------------------------------ */

  function sanitizeIntegerText(raw) {
    return String(raw)
      .replace(/\D/g, '')
      .slice(0, 6)
      .replace(/^0+/, '');
  }

  function sanitizeQualityText(raw) {
    const value = String(raw).replace(/[^\d.,]/g, '').replace(/\./g, ',');
    const commaIndex = value.indexOf(',');

    if (commaIndex === -1) {
      return value.slice(0, 3);
    }

    const integerPart = value.slice(0, commaIndex).replace(/,/g, '').slice(0, 3);
    const decimalPart = value.slice(commaIndex + 1).replace(/,/g, '').slice(0, 2);
    return `${integerPart},${decimalPart}`;
  }

  function parseQualityText(text) {
    if (!text) return null;
    const normalized = text.replace(',', '.');
    if (normalized === '.' || normalized === '') return null;
    const number = Number(normalized);
    if (!Number.isFinite(number)) return null;
    return Math.round(Math.min(100, Math.max(0, number)) * 100) / 100;
  }

  /* ------------------------------------------------------------------------
     Registros de recordes (nunca diminuem sozinhos)
     ------------------------------------------------------------------------ */

  function updateRecordsForDay(dayIndex) {
    const month = getMonth();
    const week = month.weeks[activeWeek];
    const count = week.orders[dayIndex];
    const now = new Date().toISOString();

    if (count > 0 && (!state.records.day || count > state.records.day.count)) {
      state.records.day = {
        count,
        achievedAt: now,
        monthKey: state.selectedMonth,
        weekIndex: activeWeek,
        dayIndex,
      };
    }

    const total = weekTotal(week);
    if (total > 0 && (!state.records.week || total > state.records.week.count)) {
      state.records.week = {
        count: total,
        achievedAt: now,
        monthKey: state.selectedMonth,
        weekIndex: activeWeek,
      };
    }
  }

  function recordContext(record, kind) {
    const parts = [];

    if (kind === 'day' && record.dayIndex !== null && record.dayIndex !== undefined) {
      parts.push(DAYS[record.dayIndex].full);
    }
    if (record.weekIndex !== null && record.weekIndex !== undefined) {
      parts.push(`Semana ${record.weekIndex + 1}`);
    }
    if (record.monthKey) {
      parts.push(monthLabel(record.monthKey));
    }

    if (parts.length === 0 && record.manual) return 'Definido manualmente';
    return parts.length > 0 ? parts.join(' · ') : 'Contexto não registrado';
  }

  function recordManualHtml(kind, record, title) {
    return (
      `<label class="record-manual">` +
      `<span class="record-manual-label">Recorde manual</span>` +
      `<span class="record-manual-field">` +
      `<input class="record-input" data-record="${kind}" type="text" inputmode="numeric"` +
      ` pattern="[0-9]*" enterkeyhint="done" autocomplete="off" maxlength="6"` +
      ` placeholder="0" value="${record ? record.count : ''}"` +
      ` aria-label="Definir recorde manual de ${title.toLowerCase()}, em pedidos">` +
      `<span class="record-manual-suffix" aria-hidden="true">ped.</span>` +
      `</span>` +
      `</label>`
    );
  }

  function recordCardHtml(kind, record, title) {
    const icon = RECORD_ICONS[kind];
    const manual = recordManualHtml(kind, record, title);

    if (!record) {
      const emptyText =
        kind === 'day'
          ? 'Ainda não há recorde. Registre os pedidos do dia para começar.'
          : 'Ainda não há recorde. Registre os pedidos da semana para começar.';
      return (
        `<article class="record-card is-empty">` +
        `<div class="record-icon" aria-hidden="true">${icon}</div>` +
        `<div class="record-body">` +
        `<span class="record-title">${title}</span>` +
        `<p class="record-empty">${emptyText}</p>` +
        manual +
        `</div></article>`
      );
    }

    return (
      `<article class="record-card">` +
      `<div class="record-icon" aria-hidden="true">${icon}</div>` +
      `<div class="record-body">` +
      `<div class="record-top"><span class="record-title">${title}</span>` +
      `<span class="record-star" aria-hidden="true">★</span></div>` +
      `<p class="record-value"><strong>${formatNumber(record.count)}</strong>` +
      `<span>${pluralize(record.count, 'pedido', 'pedidos')}</span></p>` +
      `<p class="record-context">${recordContext(record, kind)}</p>` +
      `<p class="record-date">${RECORD_ICONS.clock}` +
      `<span>${record.manual ? 'Definido' : 'Alcançado'} em ${formatDateTime(record.achievedAt)}</span></p>` +
      manual +
      `</div></article>`
    );
  }

  /* ------------------------------------------------------------------------
     Renderização
     ------------------------------------------------------------------------ */

  function renderHeader() {
    els.monthLabel.textContent = monthLabel(state.selectedMonth);
    els.todayBtn.hidden = state.selectedMonth === currentMonthKey();

    els.prevMonth.setAttribute(
      'aria-label',
      `Mês anterior: ${monthLabel(shiftMonthKey(state.selectedMonth, -1))}`
    );
    els.nextMonth.setAttribute(
      'aria-label',
      `Próximo mês: ${monthLabel(shiftMonthKey(state.selectedMonth, 1))}`
    );
  }

  function renderTabs() {
    els.tabs.innerHTML = Array.from({ length: WEEK_COUNT }, (_, weekIndex) => {
      const selected = weekIndex === activeWeek;
      return (
        `<button type="button" class="week-tab" role="tab" id="week-tab-${weekIndex}"` +
        ` aria-controls="week-panel" aria-describedby="week-tab-desc-${weekIndex}"` +
        ` aria-selected="${selected}" tabindex="${selected ? '0' : '-1'}" data-week="${weekIndex}">` +
        `<span class="week-tab-name">Sem ${weekIndex + 1}` +
        `<span class="week-tab-check" aria-hidden="true" hidden>✓</span></span>` +
        `<span class="week-tab-total">0</span>` +
        `<span class="week-tab-desc" id="week-tab-desc-${weekIndex}" hidden></span>` +
        `</button>`
      );
    }).join('');
  }

  function dayRowHtml(dayIndex, value) {
    const day = DAYS[dayIndex];
    const enterHint = dayIndex === DAY_COUNT - 1 ? 'done' : 'next';
    return (
      `<div class="day-row${value > 0 ? ' has-value' : ''}" data-day-row="${dayIndex}">` +
      `<div class="day-label">` +
      `<span class="day-chip" aria-hidden="true">${day.short}</span>` +
      `<span class="day-name">${day.name}</span>` +
      `</div>` +
      `<div class="stepper">` +
      `<button type="button" class="step-btn" data-action="dec" data-day="${dayIndex}"` +
      ` aria-label="Diminuir pedidos de ${day.full}"${value <= 0 ? ' disabled' : ''}>−</button>` +
      `<input class="qty-input" data-field="order" data-day="${dayIndex}" type="text"` +
      ` inputmode="numeric" pattern="[0-9]*" enterkeyhint="${enterHint}" autocomplete="off"` +
      ` maxlength="6" value="${value > 0 ? value : ''}" placeholder="0"` +
      ` aria-label="Pedidos de ${day.full}">` +
      `<button type="button" class="step-btn" data-action="inc" data-day="${dayIndex}"` +
      ` aria-label="Aumentar pedidos de ${day.full}">+</button>` +
      `</div>` +
      `</div>`
    );
  }

  function renderWeekPanel() {
    const month = getMonth();
    const week = month.weeks[activeWeek];
    const weekNumber = activeWeek + 1;

    els.weekPanel.setAttribute('aria-labelledby', `week-tab-${activeWeek}`);
    els.weekPanel.innerHTML =
      `<section class="card week-hero" id="week-hero" aria-labelledby="week-title">` +
      `<div class="week-hero-head">` +
      `<div>` +
      `<p class="eyebrow">Total da semana</p>` +
      `<h2 id="week-title">Semana ${weekNumber}</h2>` +
      `</div>` +
      `<span class="percent-badge" id="week-percent">—</span>` +
      `</div>` +
      `<div class="week-total-row">` +
      `<strong class="big-total" id="week-total">0</strong>` +
      `<span class="total-unit" id="week-total-unit">pedidos</span>` +
      `</div>` +
      `<div class="progress" id="week-progress" role="progressbar"` +
      ` aria-label="Progresso da meta da semana ${weekNumber}"` +
      ` aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">` +
      `<div class="progress-fill" id="week-progress-fill"></div>` +
      `</div>` +
      `<p class="progress-status" id="week-status"></p>` +
      `<div class="field-grid">` +
      `<label class="field">` +
      `<span class="field-label">Meta da semana</span>` +
      `<span class="input-wrap">` +
      `<input id="week-goal" data-field="week-goal" type="text" inputmode="numeric"` +
      ` pattern="[0-9]*" enterkeyhint="done" autocomplete="off" maxlength="6"` +
      ` placeholder="Ex.: 120" value="${week.goal !== null ? week.goal : ''}"` +
      ` aria-label="Meta de pedidos da semana ${weekNumber}">` +
      `<span class="input-suffix" aria-hidden="true">ped.</span>` +
      `</span>` +
      `</label>` +
      `<div class="field">` +
      `<label class="field-label" for="week-quality">Qualidade</label>` +
      `<span class="input-wrap">` +
      `<input id="week-quality" data-field="week-quality" type="text" inputmode="decimal"` +
      ` enterkeyhint="done" autocomplete="off" maxlength="6" placeholder="Ex.: 98,5"` +
      ` value="${week.quality !== null ? formatQualityInput(week.quality) : ''}"` +
      ` aria-label="Qualidade da semana ${weekNumber}, em porcentagem">` +
      `<span class="input-suffix" aria-hidden="true">%</span>` +
      `</span>` +
      `<div class="quality-marks" role="group" aria-label="Marcar qualidade da semana ${weekNumber}">` +
      `<button type="button" class="quality-mark" data-quality-mark="100"` +
      ` aria-pressed="${week.quality === 100}" aria-label="Marcar qualidade em 100 por cento">` +
      `<span aria-hidden="true">✓</span></button>` +
      `<button type="button" class="quality-mark" data-quality-mark="0"` +
      ` aria-pressed="${week.quality === 0}" aria-label="Marcar qualidade em 0 por cento">` +
      `<span aria-hidden="true">✗</span></button>` +
      `</div>` +
      `</div>` +
      `</div>` +
      `</section>` +
      `<section class="card days-card" aria-labelledby="days-title">` +
      `<div class="section-head">` +
      `<div>` +
      `<h2 id="days-title">Pedidos por dia</h2>` +
      `<p class="section-hint">Digite a quantidade ou use − e +.</p>` +
      `</div>` +
      `</div>` +
      `<div class="days-list">` +
      week.orders.map((value, dayIndex) => dayRowHtml(dayIndex, value)).join('') +
      `</div>` +
      `</section>`;
  }

  function refreshRecords() {
    const signature = JSON.stringify(state.records);
    if (signature === lastRecordsSignature) return;
    lastRecordsSignature = signature;

    els.recordsList.innerHTML =
      recordCardHtml('day', state.records.day, 'Melhor dia') +
      recordCardHtml('week', state.records.week, 'Melhor semana');
  }

  function setText(id, text) {
    const element = document.getElementById(id);
    if (element) element.textContent = text;
  }

  function applyProgressUi(options) {
    const { root, barId, fillId, percentId, statusId, totalId, unitId, progress, total } = options;
    const rootEl = document.getElementById(root);
    const barEl = document.getElementById(barId);
    const fillEl = document.getElementById(fillId);

    rootEl.classList.toggle('is-complete', progress.met);
    setText(totalId, formatNumber(total));
    setText(unitId, pluralize(total, 'pedido', 'pedidos'));
    setText(percentId, progress.hasGoal ? `${progress.percent}%` : '—');
    fillEl.style.width = `${progress.barWidth}%`;
    barEl.setAttribute('aria-valuenow', String(Math.min(100, Math.max(0, Math.round(progress.percent || 0)))));
    barEl.setAttribute(
      'aria-valuetext',
      progress.hasGoal ? `${progress.percent}% da meta semanal` : 'Meta semanal não definida'
    );
    document.getElementById(statusId).innerHTML = statusHtml(progress);
    document.getElementById(totalId).classList.toggle('is-compact', formatNumber(total).length >= 5);
  }

  function refreshDerived() {
    const month = getMonth();
    const week = month.weeks[activeWeek];

    /* Semana ativa */
    const totalWeek = weekTotal(week);
    const weekProgress = getProgress(totalWeek, week.goal);
    applyProgressUi({
      root: 'week-hero',
      barId: 'week-progress',
      fillId: 'week-progress-fill',
      percentId: 'week-percent',
      statusId: 'week-status',
      totalId: 'week-total',
      unitId: 'week-total-unit',
      progress: weekProgress,
      total: totalWeek,
    });

    /* Abas das semanas */
    els.tabs.querySelectorAll('.week-tab').forEach((tab, weekIndex) => {
      const currentWeek = month.weeks[weekIndex];
      const total = weekTotal(currentWeek);
      const met = typeof currentWeek.goal === 'number' && currentWeek.goal > 0 && total >= currentWeek.goal;
      const selected = weekIndex === activeWeek;

      tab.classList.toggle('is-active', selected);
      tab.classList.toggle('is-met', met);
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;

      const totalEl = tab.querySelector('.week-tab-total');
      if (totalEl) totalEl.textContent = formatNumber(total);

      const checkEl = tab.querySelector('.week-tab-check');
      if (checkEl) checkEl.hidden = !met;

      // O nome acessível vem do próprio conteúdo ("Sem N" + total). O resumo
      // abaixo é lido como descrição, sem substituir o texto visível.
      let description = `${formatNumber(total)} ${pluralize(total, 'pedido', 'pedidos')}`;
      if (typeof currentWeek.goal === 'number' && currentWeek.goal > 0) {
        description += met
          ? ', meta batida'
          : `, meta de ${formatNumber(currentWeek.goal)} pedidos`;
      } else {
        description += ', meta não definida';
      }
      const descriptionEl = tab.querySelector('.week-tab-desc');
      if (descriptionEl) descriptionEl.textContent = description;
    });

    /* Marca ✓ / ✗ da qualidade acompanha o valor atual */
    els.weekPanel.querySelectorAll('[data-quality-mark]').forEach((mark) => {
      mark.setAttribute('aria-pressed', String(week.quality === Number(mark.dataset.qualityMark)));
    });

    refreshRecords();
  }

  function renderAll() {
    renderHeader();
    renderTabs();
    renderWeekPanel();
    refreshDerived();
  }

  /* ------------------------------------------------------------------------
     Ações do usuário
     ------------------------------------------------------------------------ */

  function applyDayValue(dayIndex, value, sourceInput) {
    const week = getMonth().weeks[activeWeek];
    const clamped = Math.min(MAX_ORDERS, Math.max(0, value));
    week.orders[dayIndex] = clamped;

    if (sourceInput) {
      const desired = clamped > 0 ? String(clamped) : '';
      if (sourceInput.value !== desired) sourceInput.value = desired;
    }

    const row = els.weekPanel.querySelector(`[data-day-row="${dayIndex}"]`);
    if (row) {
      row.classList.toggle('has-value', clamped > 0);

      const minusButton = row.querySelector('[data-action="dec"]');
      if (minusButton) minusButton.disabled = clamped <= 0;

      const quantityInput = row.querySelector('.qty-input');
      if (quantityInput && quantityInput !== sourceInput) {
        quantityInput.value = clamped > 0 ? String(clamped) : '';
      }
    }

    updateRecordsForDay(dayIndex);
    saveState();
    refreshDerived();
  }

  function setActiveWeek(weekIndex, focusTab = true) {
    if (!Number.isInteger(weekIndex) || weekIndex < 0 || weekIndex >= WEEK_COUNT) return;
    activeWeek = weekIndex;
    renderTabs();
    renderWeekPanel();
    refreshDerived();

    if (focusTab) {
      const activeTab = document.getElementById(`week-tab-${activeWeek}`);
      if (activeTab) activeTab.focus({ preventScroll: true });
    }
  }

  function changeMonth(delta) {
    state.selectedMonth = shiftMonthKey(state.selectedMonth, delta);
    getMonth();
    saveState();
    renderAll();
  }

  function goToCurrentMonth() {
    const current = currentMonthKey();
    if (state.selectedMonth === current) return;
    state.selectedMonth = current;
    getMonth();
    saveState();
    renderAll();

    // O botão some ao voltar para o mês atual; o foco vai para a aba ativa.
    const activeTab = document.getElementById(`week-tab-${activeWeek}`);
    if (activeTab) activeTab.focus({ preventScroll: true });
  }

  function showToast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      els.toast.classList.remove('is-visible');
    }, 3200);
  }

  function openClearDialog() {
    if (typeof els.clearDialog.showModal === 'function') {
      els.clearDialog.showModal();
      return;
    }

    const confirmed = window.confirm(
      'Apagar todos os dados? Isso vai remover todos os pedidos, metas, qualidades e recordes de todos os meses salvos neste aparelho. Essa ação não pode ser desfeita.'
    );
    if (confirmed) clearAllData();
  }

  function clearAllData() {
    state = createInitialState();
    getMonth();
    activeWeek = 0;
    lastRecordsSignature = null;

    if (els.clearDialog.open) els.clearDialog.close();

    saveState();
    renderAll();
    showToast('Todos os dados foram apagados.');
  }

  /* ------------------------------------------------------------------------
     Eventos
     ------------------------------------------------------------------------ */

  function handleTabClick(event) {
    const tab = event.target.closest('.week-tab');
    if (!tab || !els.tabs.contains(tab)) return;

    const weekIndex = Number(tab.dataset.week);
    if (weekIndex === activeWeek) return;

    const hadFocusInside = els.tabs.contains(document.activeElement);
    if (hadFocusInside) {
      document.activeElement.blur();
    }
    setActiveWeek(weekIndex, event.detail === 0);
  }

  function handleTabKeydown(event) {
    const tab = event.target.closest('.week-tab');
    if (!tab) return;

    let nextWeek = null;
    switch (event.key) {
      case 'ArrowRight':
        nextWeek = (activeWeek + 1) % WEEK_COUNT;
        break;
      case 'ArrowLeft':
        nextWeek = (activeWeek - 1 + WEEK_COUNT) % WEEK_COUNT;
        break;
      case 'Home':
        nextWeek = 0;
        break;
      case 'End':
        nextWeek = WEEK_COUNT - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    setActiveWeek(nextWeek, true);
  }

  function handleWeekPanelInput(event) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;

    const field = target.dataset.field;
    if (!field) return;

    const week = getMonth().weeks[activeWeek];

    if (field === 'order') {
      const dayIndex = Number(target.dataset.day);
      if (!Number.isInteger(dayIndex) || dayIndex < 0 || dayIndex >= DAY_COUNT) return;

      const clean = sanitizeIntegerText(target.value);
      if (target.value !== clean) target.value = clean;
      applyDayValue(dayIndex, clean === '' ? 0 : parseInt(clean, 10), target);
      return;
    }

    if (field === 'week-goal') {
      const clean = sanitizeIntegerText(target.value);
      if (target.value !== clean) target.value = clean;
      week.goal = clean === '' ? null : parseInt(clean, 10);
      saveState();
      refreshDerived();
      return;
    }

    if (field === 'week-quality') {
      const clean = sanitizeQualityText(target.value);
      if (target.value !== clean) target.value = clean;
      week.quality = parseQualityText(clean);
      saveState();
      refreshDerived();
    }
  }

  function handleWeekPanelClick(event) {
    const markButton = event.target.closest('[data-quality-mark]');
    if (markButton) {
      const value = Number(markButton.dataset.qualityMark);
      if (value !== 0 && value !== 100) return;

      const week = getMonth().weeks[activeWeek];
      week.quality = value;

      const input = els.weekPanel.querySelector('#week-quality');
      if (input) input.value = formatQualityInput(value);

      saveState();
      refreshDerived();
      return;
    }

    const button = event.target.closest('.step-btn');
    if (!button) return;

    const dayIndex = Number(button.dataset.day);
    if (!Number.isInteger(dayIndex) || dayIndex < 0 || dayIndex >= DAY_COUNT) return;

    const week = getMonth().weeks[activeWeek];
    const current = week.orders[dayIndex];
    const next =
      button.dataset.action === 'inc'
        ? Math.min(MAX_ORDERS, current + 1)
        : Math.max(0, current - 1);

    if (next === current) return;
    applyDayValue(dayIndex, next, null);
  }

  function handleWeekPanelFocusOut(event) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;

    const week = getMonth().weeks[activeWeek];

    if (target.dataset.field === 'week-goal') {
      target.value = week.goal !== null ? String(week.goal) : '';
    } else if (target.dataset.field === 'week-quality') {
      target.value = week.quality !== null ? formatQualityInput(week.quality) : '';
    }
  }

  function handleRecordsInput(event) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;

    const kind = target.dataset.record;
    if (kind !== 'day' && kind !== 'week') return;

    const clean = sanitizeIntegerText(target.value);
    if (target.value !== clean) target.value = clean;

    const count = clean === '' ? 0 : Math.min(MAX_ORDERS, parseInt(clean, 10));
    const previous = state.records[kind];

    if (count <= 0) {
      state.records[kind] = null;
    } else if (previous && previous.count === count) {
      return;
    } else {
      // Ao definir o recorde à mão, o contexto automático deixa de valer:
      // o cartão passa a indicar que o valor foi definido manualmente.
      state.records[kind] = {
        count,
        achievedAt: new Date().toISOString(),
        monthKey: null,
        weekIndex: null,
        ...(kind === 'day' ? { dayIndex: null } : {}),
        manual: true,
      };
    }

    saveState();
  }

  function handleRecordsFocusOut(event) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || !target.dataset.record) return;

    const record = state.records[target.dataset.record];
    target.value = record ? String(record.count) : '';
    refreshRecords();
  }

  function handleInputEnter(event) {
    if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
    event.target.blur();
  }

  function handleDialogBackdropClick(event) {
    if (event.target === els.clearDialog) {
      els.clearDialog.close();
    }
  }

  function handleStorageSync(event) {
    if (event.key !== STORAGE_KEY) return;

    if (event.newValue === null) {
      state = createInitialState();
    } else {
      try {
        state = sanitizeState(JSON.parse(event.newValue));
      } catch (error) {
        return;
      }
    }

    getMonth();
    lastRecordsSignature = null;
    renderAll();
  }

  function cacheElements() {
    els.tabs = document.getElementById('week-tabs');
    els.weekPanel = document.getElementById('week-panel');
    els.recordsList = document.getElementById('records-list');
    els.monthLabel = document.getElementById('month-label');
    els.todayBtn = document.getElementById('today-btn');
    els.prevMonth = document.getElementById('prev-month');
    els.nextMonth = document.getElementById('next-month');
    els.clearBtn = document.getElementById('clear-all');
    els.clearDialog = document.getElementById('clear-dialog');
    els.cancelClear = document.getElementById('cancel-clear');
    els.confirmClear = document.getElementById('confirm-clear');
    els.toast = document.getElementById('toast');
  }

  function bindEvents() {
    els.prevMonth.addEventListener('click', () => changeMonth(-1));
    els.nextMonth.addEventListener('click', () => changeMonth(1));
    els.todayBtn.addEventListener('click', goToCurrentMonth);

    els.tabs.addEventListener('click', handleTabClick);
    els.tabs.addEventListener('keydown', handleTabKeydown);

    els.weekPanel.addEventListener('input', handleWeekPanelInput);
    els.weekPanel.addEventListener('click', handleWeekPanelClick);
    els.weekPanel.addEventListener('focusout', handleWeekPanelFocusOut);
    els.weekPanel.addEventListener('keydown', handleInputEnter);

    els.recordsList.addEventListener('input', handleRecordsInput);
    els.recordsList.addEventListener('focusout', handleRecordsFocusOut);
    els.recordsList.addEventListener('keydown', handleInputEnter);

    els.clearBtn.addEventListener('click', openClearDialog);
    els.cancelClear.addEventListener('click', () => els.clearDialog.close());
    els.confirmClear.addEventListener('click', clearAllData);
    els.clearDialog.addEventListener('click', handleDialogBackdropClick);

    window.addEventListener('storage', handleStorageSync);
  }

  function init() {
    cacheElements();
    state = loadState();
    getMonth();
    bindEvents();
    renderAll();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
