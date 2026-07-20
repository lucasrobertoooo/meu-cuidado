const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, nativeImage, globalShortcut, screen, powerMonitor, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');
const webpush = require('web-push');
const https = require('https');

// Auto-update via GitHub Releases: checa ao abrir, baixa em background e instala ao fechar.
// Só no app instalado (dev não tem release). A esposa nunca mais instala na mão.
const RELEASES_URL = 'https://github.com/lucasrobertoooo/meu-cuidado/releases/latest';
let _updateFound = false, _updateErrorShown = false;
// Se o auto-update ACHOU uma versão nova mas falhou em baixar/aplicar (comum em app sem
// assinatura: o Defender barra o instalador), mostra um aviso gentil com botão pra baixar
// manualmente — em vez de deixar o erro cru do Windows aparecer. 1× por sessão.
function showUpdateFallbackDialog() {
  if (_updateErrorShown) return;
  _updateErrorShown = true;
  try {
    const win = (mainWindow && !mainWindow.isDestroyed()) ? mainWindow : null;
    const opts = {
      type: 'info',
      title: 'Atualização do Meu Cuidado',
      message: 'Tem uma versão nova, mas não consegui instalar sozinho aqui.',
      detail: 'Seu histórico está seguro. Toque em "Baixar a nova versão" — ela instala por cima, sem perder nada. Feche o Meu Cuidado antes de rodar o instalador. Se o Windows avisar, escolha "Mais informações → Executar assim mesmo".',
      buttons: ['Baixar a nova versão', 'Depois'],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    };
    const p = win ? dialog.showMessageBox(win, opts) : dialog.showMessageBox(opts);
    p.then((r) => { if (r && r.response === 0) shell.openExternal(RELEASES_URL); }).catch(() => {});
  } catch (e) { console.warn('[update] dialog falhou:', e.message); }
}
function setupAutoUpdater() {
  if (!app.isPackaged) return;
  try {
    autoUpdater.autoDownload = true;
    autoUpdater.on('update-available', (info) => { _updateFound = true; console.log('[update] disponível:', info.version); });
    autoUpdater.on('update-not-available', () => console.log('[update] já na última versão'));
    autoUpdater.on('error', (err) => {
      console.warn('[update] erro:', (err && err.message) || err);
      // só incomoda se REALMENTE havia atualização (evita alarme quando é só rede/offline no check)
      if (_updateFound) showUpdateFallbackDialog();
    });
    autoUpdater.on('update-downloaded', (info) => {
      console.log('[update] baixada:', info.version);
      // O app esconde na bandeja ao fechar (não "sai"), então o update baixado nunca era
      // aplicado sozinho. Agora oferece reiniciar na hora → aplica de verdade. Se disser "Depois",
      // vale no próximo Sair de verdade (autoInstallOnAppQuit).
      try {
        const win = (mainWindow && !mainWindow.isDestroyed()) ? mainWindow : null;
        const opts = {
          type: 'info', title: 'Meu Cuidado — nova versão ✨',
          message: 'Baixei uma atualização.',
          detail: 'Reiniciar agora pra aplicar? Leva uns segundos e o app abre de novo sozinho — seu histórico fica intacto.',
          buttons: ['Reiniciar agora', 'Depois'], defaultId: 0, cancelId: 1, noLink: true,
        };
        const p = win ? dialog.showMessageBox(win, opts) : dialog.showMessageBox(opts);
        p.then((r) => { if (r && r.response === 0) { quitting = true; setImmediate(() => { try { autoUpdater.quitAndInstall(); } catch (e) {} }); } }).catch(() => {});
      } catch (e) {
        try { new Notification({ title: 'Meu Cuidado atualizado ✨', body: 'Feche pela bandeja (Sair) e reabra pra aplicar a nova versão.' }).show(); } catch (_) {}
      }
    });
    autoUpdater.checkForUpdatesAndNotify();
    setInterval(() => { try { autoUpdater.checkForUpdates(); } catch (e) {} }, 3 * 60 * 60 * 1000);
  } catch (e) { console.warn('[update] setup falhou:', e.message); }
}

const isDev = !app.isPackaged;

app.setName('Meu Cuidado');
if (process.platform === 'win32') {
  app.setAppUserModelId('br.com.lucas.meucuidado');
}

const userDataDir = app.getPath('userData');
const stateFile = path.join(userDataDir, 'state.json');

let mainWindow = null;
let tray = null;
let quitting = false;
let schedulerTimer = null;
let trayMenuTimer = null;

/* ============================================================
 * DEFAULTS · reminders + state
 * ============================================================ */

const DEFAULT_REMINDERS = {
  agua: {
    enabled: true,
    label: '💧 Hora da água',
    body: 'Um copinho · oxigena o cérebro.',
    times: ['09:00', '10:30', '12:00', '13:30', '15:00', '16:30', '18:00']
  },
  remedio: {
    enabled: false,
    label: '💊 Remédio',
    body: 'Remédia pra ficar sã.',
    times: []
  },
  leitura: {
    enabled: true,
    label: '📖 Leitura',
    body: '5 minutos do que te alimenta.',
    times: ['13:00']
  },
  mobi: {
    enabled: true,
    label: '🤸 Mobilidade',
    body: '5 min pra lembrar que tá viva.',
    times: ['10:30', '16:00']
  },
  atencao: {
    enabled: true,
    label: '🧘 Olha pra longe',
    body: '20 segundos olhando 6m de distância · descansa a vista.',
    times: ['11:00', '14:00', '17:00']
  },
  carregar_dia: {
    enabled: true,
    label: '🌅 Carregar o dia',
    body: 'Abre o Meu Cuidado · pílula do dia te espera.',
    times: ['08:30']
  },
  foco: {
    enabled: true,
    label: '🎯 Bloco de foco',
    body: 'Um tempo só teu, sem distração.',
    times: ['09:30', '14:30']
  },
  fechar_dia: {
    enabled: true,
    label: '🌙 Fechar o dia',
    body: 'Como foi hoje? Registra rapidinho.',
    times: ['21:00']
  }
};

const DEFAULT_CAFFEINE_PRESETS = [
  { id: 'espresso', label: 'Espresso', mg: 63, doses: 1 },
  { id: 'coado',    label: 'Coado 240ml', mg: 95, doses: 1 },
  { id: 'duplo',    label: 'Espresso duplo', mg: 126, doses: 2 }
];

function defaultState() {
  return {
    schemaVersion: 2,
    xp: 0,
    identity: '',
    intents: [],
    intentsHistory: {},
    reminders: DEFAULT_REMINDERS,
    remindersRuntime: { firedKeys: [], snoozedUntil: 0, lastCheckedTs: 0 },
    pilulaOffset: 0,
    pilulaTakenDate: null,
    pilulaExtras: { favorites: [], custom: [] },
    water: { mode: 'cup', unitMl: 250, goalMl: 2000, intervalMins: 90, startHHMM: '09:00', log: {}, bonusDate: null, autoOpen: true },
    reading: { goalMins: 15, log: {}, bonusDate: null, books: { reading: [], wantToRead: [], finished: [] }, currentBookId: null },
    cycle: { enabled: true, iudType: null, insertedAt: null, entries: {}, dismissedAlerts: {} },
    notes: { items: [] },
    unlockedCats: [],
    unlockedAnimals: [],
    animalProgress: {},
    mobiCustom: { exercises: [], routines: [], selectedRoutineId: 'default', overrides: {} },
    dismissedReminders: {}, // V8.3 · { 'YYYY-MM-DD': ['agua:09:00', 'remedio:14:00', ...] }
    criticalReminders: { agua: true, remedio: true, sound: true },
    uiMode: 'normal',
    normalSize: { w: 420, h: 760 },
    anchor: 'tr',
    anchorOffset: { x: 30, y: 30 },
    alwaysOnTopUser: false,
    activeBreak: null,
    negativeLimits: {
      caffeine: {
        enabled: true,
        label: 'Café',
        icon: '☕',
        unit: 'dose',
        dailyLimit: 3,
        softWarnAt: 0.66,
        cutoffHour: 14,
        presets: DEFAULT_CAFFEINE_PRESETS,
        defaultPresetId: 'coado',
        log: {},
        bonusDate: null,
        streakUnderLimit: 0,
        bestStreak: 0,
        lastRolloverDay: null,
        weeklyExceedDays: []
      },
      sugar: {
        enabled: false,
        label: 'Açúcar',
        icon: '🍬',
        unit: 'colher',
        dailyLimit: 6,
        softWarnAt: 0.66,
        cutoffHour: 20,
        presets: [
          { id: 'colher', label: '1 colher', mg: 4, doses: 1 },
          { id: 'doce',   label: 'Doce/sobremesa', mg: 20, doses: 3 },
          { id: 'refri',  label: 'Refrigerante 350ml', mg: 39, doses: 5 }
        ],
        defaultPresetId: 'colher',
        log: {},
        bonusDate: null,
        streakUnderLimit: 0,
        bestStreak: 0,
        lastRolloverDay: null,
        weeklyExceedDays: []
      },
      screen: {
        enabled: false,
        label: 'Tela (lazer)',
        icon: '📱',
        unit: 'min',
        dailyLimit: 180,
        softWarnAt: 0.66,
        cutoffHour: 21,
        presets: [
          { id: '15min', label: '15 min',  mg: 15,  doses: 15 },
          { id: '30min', label: '30 min',  mg: 30,  doses: 30 },
          { id: '60min', label: '1 hora',  mg: 60,  doses: 60 }
        ],
        defaultPresetId: '30min',
        log: {},
        bonusDate: null,
        streakUnderLimit: 0,
        bestStreak: 0,
        lastRolloverDay: null,
        weeklyExceedDays: []
      }
    },
    achievements: { unlocked: {}, progress: {}, totalUnlocked: 0, lastCheckedAt: null },
    // [SAFE-SAVE-2026-07-02] closeBehavior faltava no defaultState (era lido em varios lugares mas nao inicializado)
    closeBehavior: 'hide',
    gamification: {
      plants: {
        water:    { vit: 50, stage: 1, blooms: [], lastUpdated: null, zeroVitStreak: 0 },
        reading:  { vit: 50, stage: 1, blooms: [], lastUpdated: null, zeroVitStreak: 0 },
        mobi:     { vit: 50, stage: 1, blooms: [], lastUpdated: null, zeroVitStreak: 0 },
        pilula:   { vit: 50, stage: 1, blooms: [], lastUpdated: null, zeroVitStreak: 0 },
        // 5ª planta: caffeine. Vit INVERSA — sobe quando fica no limite, cai quando passa.
        caffeine: { vit: 50, stage: 1, blooms: [], lastUpdated: null, zeroVitStreak: 0 }
      },
      lastRolloverDay: null,
      streakFreezeDays: 0,
      fallenTrees: 0,           // árvores tombadas no stage 9 por penalidade
      inactivePenaltyDays: 0,   // dias seguidos de inatividade (reset ao usar)
      lastInactiveCheck: null
    },
    stats: {
      mobiSessions: 0,
      blocoCount: 0,
      blocoMinutes: 0,
      pilulaStreak: 0,
      pilulaBestStreak: 0,
      actionDays: []  // unique day keys com qualquer ação registrada (cap 365)
    },
    medication: {
      log: {},              // YYYY-MM-DD: [{ time:'HH:MM', srcReminderId:'remedio' }]
      streakDays: 0,
      bestStreak: 0,
      lastTakenDay: null
    },
    lastOpened: null,
    createdAt: new Date().toISOString()
  };
}

function generateWaterTimes(startHHMM, intervalMins, goalGlasses) {
  const [sh, sm] = (startHHMM || '09:00').split(':').map(Number);
  const start = sh * 60 + sm;
  const out = [];
  for (let i = 0; i < goalGlasses; i++) {
    const total = start + i * intervalMins;
    const h = Math.floor(total / 60) % 24;
    const m = total % 60;
    out.push(pad2(h) + ':' + pad2(m));
  }
  return out;
}

/* ============================================================
 * Storage
 * ============================================================ */

// [SAFE-SAVE-2026-07-02] helpers de coercao defensiva contra tipo errado em parsed
// Sem isso, `parsed.notes = "corrompido"` (string truthy) faz spread produzir {0:'c',1:'o',...}
// e a corrupcao e persistida silenciosamente no proximo saveState.
function pickObj(x) {
  return (x && typeof x === 'object' && !Array.isArray(x)) ? x : {};
}
function pickArr(x) {
  return Array.isArray(x) ? x : [];
}

// Aplica migrations/merges sobre um parsed state. Usado tanto no loadState quanto no data:import.
function applyMigrations(parsed) {
  // [SAFE-SAVE-2026-07-02] validar root type antes de espalhar
  // parsed=null / parsed=42 / parsed=[] passariam por {...base, ...parsed} sem erro e cairiam em defaults silenciosamente,
  // sendo depois persistidos como "state valido mas vazio". Melhor jogar excecao aqui pra loadState quarentenar.
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('state root nao e objeto (tipo=' + typeof parsed + ', array=' + Array.isArray(parsed) + ')');
  }
  const base = defaultState();
  const merged = { ...base, ...parsed };
  merged.reminders = { ...base.reminders, ...pickObj(parsed.reminders) };
  merged.remindersRuntime = { ...base.remindersRuntime, ...pickObj(parsed.remindersRuntime) };
  merged.water = { ...base.water, ...pickObj(parsed.water) };
  if (parsed.water && typeof parsed.water.goalGlasses === 'number' && !parsed.water.goalMl) {
    merged.water.goalMl = parsed.water.goalGlasses * (merged.water.unitMl || 250);
  }
  merged.reading = { ...base.reading, ...pickObj(parsed.reading) };
  merged.reading.books = { ...base.reading.books, ...pickObj(pickObj(parsed.reading).books) };
  // Backfill tags em livros antigos
  for (const listKey of ['reading','wantToRead','finished']) {
    merged.reading.books[listKey] = pickArr(merged.reading.books[listKey])
      .map(b => ({ ...pickObj(b), tags: pickArr(b && b.tags) }));
  }
  merged.cycle = { ...base.cycle, ...pickObj(parsed.cycle) };
  merged.notes = { ...base.notes, ...pickObj(parsed.notes) };
  // Backfill tags em notas antigas
  merged.notes.items = pickArr(merged.notes.items)
    .map(n => ({ ...pickObj(n), tags: pickArr(n && n.tags) }));
  merged.criticalReminders = { ...base.criticalReminders, ...pickObj(parsed.criticalReminders) };
  merged.activeBreak = parsed.activeBreak ?? null;
  merged.negativeLimits = { ...base.negativeLimits, ...pickObj(parsed.negativeLimits) };
  for (const negKey of Object.keys(base.negativeLimits)) {
    merged.negativeLimits[negKey] = {
      ...base.negativeLimits[negKey],
      ...pickObj(pickObj(parsed.negativeLimits)[negKey])
    };
    if (!Array.isArray(merged.negativeLimits[negKey].presets) || merged.negativeLimits[negKey].presets.length === 0) {
      merged.negativeLimits[negKey].presets = base.negativeLimits[negKey].presets;
    }
  }
  merged.achievements = { ...base.achievements, ...pickObj(parsed.achievements) };
  merged.achievements.unlocked = { ...base.achievements.unlocked, ...pickObj(pickObj(parsed.achievements).unlocked) };
  merged.achievements.progress = { ...base.achievements.progress, ...pickObj(pickObj(parsed.achievements).progress) };
  merged.gamification = { ...base.gamification, ...pickObj(parsed.gamification) };
  merged.gamification.plants = { ...base.gamification.plants };
  for (const k of Object.keys(base.gamification.plants)) {
    merged.gamification.plants[k] = {
      ...base.gamification.plants[k],
      ...pickObj(pickObj(pickObj(parsed.gamification).plants)[k])
    };
  }
  merged.stats = { ...base.stats, ...pickObj(parsed.stats) };
  merged.stats.actionDays = pickArr(merged.stats.actionDays);
  merged.medication = { ...base.medication, ...pickObj(parsed.medication) };
  merged.medication.log = { ...base.medication.log, ...pickObj(pickObj(parsed.medication).log) };
  merged.pilulaExtras = { ...base.pilulaExtras, ...pickObj(parsed.pilulaExtras) };
  merged.pilulaExtras.favorites = pickArr(merged.pilulaExtras.favorites);
  merged.pilulaExtras.custom = pickArr(merged.pilulaExtras.custom);
  // Defensive: pílulas custom precisam de id+title+body
  merged.pilulaExtras.custom = merged.pilulaExtras.custom.filter(c => c && c.id && c.title && c.body);
  // Cleanup favoritas órfãs (apontando pra customs deletadas que não existem mais)
  const validIds = new Set([
    ...Array.from({ length: 20 }, (_, i) => 'def-' + i),
    ...merged.pilulaExtras.custom.map(c => c.id)
  ]);
  merged.pilulaExtras.favorites = merged.pilulaExtras.favorites.filter(id => validIds.has(id));
  // [SAFE-SAVE-2026-07-02] merges explicitos dos campos array/objeto que ficavam so no {...base, ...parsed} inicial
  // Se parsed.intents = null (ou string, ou number), sem esse guard o campo do state ficava com null e o renderer explodia no .push().
  merged.intents = pickArr(parsed.intents);
  merged.intentsHistory = pickObj(parsed.intentsHistory);
  merged.unlockedCats = pickArr(parsed.unlockedCats);
  merged.unlockedAnimals = pickArr(parsed.unlockedAnimals);
  merged.animalProgress = pickObj(parsed.animalProgress);
  merged.mobiCustom = { ...base.mobiCustom, ...pickObj(parsed.mobiCustom) };
  merged.mobiCustom.exercises = pickArr(merged.mobiCustom.exercises);
  merged.mobiCustom.routines = pickArr(merged.mobiCustom.routines);
  merged.mobiCustom.overrides = pickObj(merged.mobiCustom.overrides);
  merged.dismissedReminders = pickObj(parsed.dismissedReminders);
  return merged;
}

function loadState() {
  try {
    if (!fs.existsSync(stateFile)) return defaultState();
    const raw = fs.readFileSync(stateFile, 'utf-8');
    // [SAFE-SAVE-2026-07-02] arquivo zero-byte (crash NTFS, OneDrive stub) explodia JSON.parse e caia
    // em defaultState. Detectar aqui evita o caminho de "quarentena copia arquivo vazio → save sobrescreve".
    if (!raw || raw.trim().length === 0) {
      throw new Error('state.json vazio ou so whitespace (' + raw.length + ' bytes)');
    }
    const parsed = JSON.parse(raw);
    return applyMigrations(parsed);
  } catch (e) {
    console.error('loadState failed, using defaults:', e);
    // [SAFE-SAVE-2026-07-02] START · quarentena do state corrompido antes de cair em default
    // Sem isso, o proximo saveState escreve defaultState por cima e apaga tudo pra sempre.
    try {
      if (fs.existsSync(stateFile) && fs.statSync(stateFile).size > 0) {
        const quarantine = stateFile + '.corrupt.' + Date.now() + '.json';
        fs.copyFileSync(stateFile, quarantine);
        console.error('[SAFE-SAVE] state corrompido copiado pra:', quarantine);
        // Rotacao quarentena: manter so 5 mais recentes pra nao encher pasta em loop de corrupcao
        try {
          const dir = path.dirname(stateFile);
          const baseName = path.basename(stateFile);
          const corrupt = fs.readdirSync(dir)
            .filter(f => f.startsWith(baseName + '.corrupt.') && f.endsWith('.json'))
            .map(f => ({ name: f, mtime: fs.statSync(path.join(dir, f)).mtimeMs }))
            .sort((a, b) => b.mtime - a.mtime);
          for (const old of corrupt.slice(5)) {
            try { fs.unlinkSync(path.join(dir, old.name)); } catch (_) {}
          }
        } catch (_) { /* cleanup falha silenciosa */ }
      }
    } catch (copyErr) {
      console.error('[SAFE-SAVE] falha copiando state corrompido:', copyErr);
    }
    // [SAFE-SAVE-2026-07-02] END
    return defaultState();
  }
}

function saveState(state) {
  try {
    if (!fs.existsSync(userDataDir)) fs.mkdirSync(userDataDir, { recursive: true });
    // [SAFE-SAVE-2026-07-02] START · backup diario rotativo (7 dias) antes de sobrescrever
    // Cobre: reset acidental, migration bug, patch mal formado. Falha silenciosa nao bloqueia save.
    try {
      if (fs.existsSync(stateFile)) {
        // [SAFE-SAVE-2026-07-02] hora local · toISOString era UTC (muda de dia as 21h BR)
        // Se corrupcao rolava entre 21h-24h local, backup do "novo dia UTC" ja era lixo antes de meia-noite.
        // 'sv-SE' locale produz "YYYY-MM-DD" em hora local, formato compativel com ISO date.
        const today = new Date().toLocaleDateString('sv-SE');
        const dailyBackup = stateFile + '.backup.' + today + '.json';
        if (!fs.existsSync(dailyBackup)) {
          fs.copyFileSync(stateFile, dailyBackup);
          try {
            const dir = path.dirname(stateFile);
            const baseName = path.basename(stateFile);
            const backups = fs.readdirSync(dir)
              .filter(f => f.startsWith(baseName + '.backup.') && f.endsWith('.json'))
              .map(f => ({ name: f, mtime: fs.statSync(path.join(dir, f)).mtimeMs }))
              .sort((a, b) => b.mtime - a.mtime);
            for (const old of backups.slice(7)) {
              try { fs.unlinkSync(path.join(dir, old.name)); } catch (_) {}
            }
          } catch (_) { /* cleanup falha silenciosa */ }
        }
      }
    } catch (backupErr) {
      console.error('[SAFE-SAVE] backup diario falhou (nao bloqueia save):', backupErr);
    }
    // [SAFE-SAVE-2026-07-02] END
    const tmp = stateFile + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
    fs.renameSync(tmp, stateFile);
    try { schedulePublishSnapshot(state); } catch (_) {}
    return true;
  } catch (e) {
    console.error('saveState failed:', e);
    return false;
  }
}

/* ============================================================
 * SYNC · Canal de saída (Fase 0) — publica snapshot enxuto no repo privado
 * Adjacente ao saveState, NUNCA bloqueia o save. Só publica se mudou, throttle 20s.
 * Config em state.sync {owner,repo,pat,branch} OU sync-config.json no userData.
 * ============================================================ */
function _syncCfg(state) {
  let cfg = (state && state.sync) || null;
  if (!cfg || !cfg.pat) {
    for (const p of [path.join(userDataDir, 'sync-config.json'), path.join(__dirname, 'sync-config.json')]) {
      try { const c = JSON.parse(fs.readFileSync(p, 'utf8')); if (c && c.pat) { cfg = c; break; } } catch (_) {}
    }
  }
  return (cfg && cfg.pat && cfg.owner && cfg.repo) ? cfg : null;
}
function _dayKeyLocal() { return new Date().toLocaleDateString('sv-SE'); }
function buildSnapshot(state) {
  const s = state || {};
  const g = s.gamification || {};
  const wlog = (s.water && s.water.log) || {};
  const day = _dayKeyLocal();
  // água em copos + meta em copos
  const wUnitMl = (s.water && s.water.unitMl) || 250;
  const wGoalMl = (s.water && s.water.goalMl) || 2000;
  // café hoje (dose inversa: bom é ficar no limite)
  const caf = (s.negativeLimits && s.negativeLimits.caffeine) || {};
  const cafLog = (caf.log && caf.log[day]) || [];
  const cafDoses = Array.isArray(cafLog) ? cafLog.reduce((a, e) => a + ((e && e.doses) || 1), 0) : 0;
  const stt = s.stats || {};
  const med = s.medication || {};
  return {
    v: 1,
    ts: Date.now(),
    xp: s.xp || 0,
    careDays: (g.careDays != null ? g.careDays : (stt.careDays || 0)),
    creatureNames: s.creatureNames || {},
    doneToday: (s.xpCredits && s.xpCredits.day === day && Array.isArray(s.xpCredits.keys)) ? { day, keys: s.xpCredits.keys } : { day, keys: [] },
    water: wlog[day] || 0,
    waterGoalMl: wGoalMl,
    waterGoalUnits: Math.max(1, Math.round(wGoalMl / wUnitMl)),
    cafe: caf.enabled === false ? null : { doses: cafDoses, limit: caf.dailyLimit || 3, streak: caf.streakUnderLimit || 0 },
    streaks: { pilula: stt.pilulaStreak || 0, remedio: med.streakDays || 0 },
    identity: s.identity || '',
    cycle: _slimCycle(s.cycle),
    skincare: _slimSkincare(s.skincare, day),
    financeiro: s.finEnabled === true ? _slimFin(s.financeiro, day) : null,
    priorities: (s.intents || []).map(it => ({ id: it.id || ('p' + (it.createdAt || '')), text: it.text || '', done: !!it.done })),
    notes: (((s.notes && s.notes.items) || []).slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 50))
      .map(n => ({ id: n.id, title: n.title || '', body: n.body || '', updatedAt: n.updatedAt || n.createdAt || 0 })),
    reminders: _slimReminders(s.reminders),
    tz: (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo'; } catch (e) { return 'America/Sao_Paulo'; } })(),
  };
}

// só o que o celular/cron precisa: agua + remedio (enabled + horários)
function _slimReminders(rem) {
  const r = rem || {};
  const pick = (x) => ({
    enabled: !!(x && x.enabled),
    times: (x && Array.isArray(x.times)) ? x.times.slice() : [],
  });
  return { agua: pick(r.agua), remedio: pick(r.remedio) };
}
// ciclo: fluxo dos últimos 7 dias + hoje (ela usa DIU; é registro de fluxo, não contagem de dias)
function _slimCycle(cyc) {
  cyc = cyc || {};
  if (cyc.enabled === false) return null;
  const ent = cyc.entries || {};
  const flows = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const dk = d.toLocaleDateString('sv-SE');
    flows.push((ent[dk] && ent[dk].flow) || 0);
  }
  const today = _dayKeyLocal();
  return { flows, today: (ent[today] && ent[today].flow) || 0, logged: !!ent[today] };
}
// skincare: passos (tipo/título/produto) das 2 rotinas + o que foi feito hoje
function _slimSkincare(sk, day) {
  if (!sk || !Array.isArray(sk.am) || !Array.isArray(sk.pm)) return null;
  const slim = (arr) => (arr || []).map(x => ({ t: x.type || 'custom', n: x.title || '', p: x.product || '' }));
  const log = (sk.log && sk.log[day]) || {};
  return { am: slim(sk.am), pm: slim(sk.pm), done: { am: !!log.am, pm: !!log.pm } };
}
// financeiro: só o mês corrente (linhas + resumo) pro celular ver/marcar pago
function _slimFin(fin, day) {
  if (!fin || !Array.isArray(fin.rows)) return null;
  const mes = String(day).slice(0, 7); // 'YYYY-MM'
  const rows = fin.rows.filter(r => r.mes === mes).map(r => ({ id: r.id, cat: r.cat, label: r.label || '', valor: Number(r.valor) || 0, status: r.status || 'Previsto', venc: r.venc || null }));
  let tenho = 0, receber = 0, previsto = 0;
  for (const r of rows) { const v = r.valor; if (r.cat === 'Tenho') tenho += v; else if (r.cat === 'Receber') receber += v; else previsto += v; }
  return { mes, rows, sum: { tenho, receber, previsto, sobra: tenho + receber - previsto } };
}
function _ghReq(cfg, method, apiPath, bodyObj) {
  return new Promise((resolve, reject) => {
    const data = bodyObj ? JSON.stringify(bodyObj) : null;
    const req = https.request({
      hostname: 'api.github.com', path: apiPath, method,
      headers: Object.assign({
        'Authorization': 'Bearer ' + cfg.pat,
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'meu-cuidado-sync',
        'X-GitHub-Api-Version': '2022-11-28',
      }, data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}),
    }, res => { let buf = ''; res.on('data', d => buf += d); res.on('end', () => { let j = null; try { j = JSON.parse(buf); } catch (_) {} resolve({ status: res.statusCode, json: j }); }); });
    req.on('error', reject);
    req.setTimeout(15000, () => { req.destroy(new Error('timeout')); });
    if (data) req.write(data);
    req.end();
  });
}
async function _ghPutFile(cfg, file, content) {
  const branch = cfg.branch || 'main';
  const base = '/repos/' + cfg.owner + '/' + cfg.repo + '/contents/' + file;
  let sha = null;
  try { const g = await _ghReq(cfg, 'GET', base + '?ref=' + branch); if (g.status === 200 && g.json && g.json.sha) sha = g.json.sha; } catch (_) {}
  const put = await _ghReq(cfg, 'PUT', base, Object.assign({
    message: 'snapshot ' + new Date().toISOString(),
    content: Buffer.from(content, 'utf8').toString('base64'),
    branch,
  }, sha ? { sha } : {}));
  if (put.status >= 200 && put.status < 300) return true;
  throw new Error('HTTP ' + put.status + (put.json && put.json.message ? ' ' + put.json.message : ''));
}
let _snapTimer = null, _snapPending = null, _lastSnapPush = 0, _lastSnapHash = '';
function schedulePublishSnapshot(state) {
  _snapPending = state;
  if (_snapTimer) return;
  const run = () => { _snapTimer = null; const st = _snapPending; _snapPending = null; _publishSnapshotNow(st); };
  const since = Date.now() - _lastSnapPush;
  if (since >= 10000) run(); else _snapTimer = setTimeout(run, 10000 - since);
}
async function _publishSnapshotNow(state) {
  const cfg = _syncCfg(state);
  if (!cfg) return; // sem PAT/repo → no-op silencioso
  const snap = buildSnapshot(state);
  const body = JSON.stringify(snap);
  // compara o corpo INTEIRO (menos o ts) — assim qualquer mudança (prioridade, nota, café,
  // ciclo, horários) republica, não só xp/água/doneToday.
  const sig = body.replace(/"ts":\d+,?/, '');
  if (sig === _lastSnapHash) return; // nada mudou de fato
  try {
    await _ghPutFile(cfg, 'snapshot.json', body);
    _lastSnapPush = Date.now(); _lastSnapHash = sig;
  } catch (e) { console.error('[sync] publish falhou (não bloqueia):', e.message); }
}
// IPC de teste: força um publish agora (pra validar o canal)
ipcMain.handle('sync:testPublish', () => { try { const st = loadState(); _lastSnapHash = ''; _publishSnapshotNow(st); return { ok: true, cfg: !!_syncCfg(st) }; } catch (e) { return { ok: false, err: String(e) }; } });
const MEU_TREINO_URL = 'https://lucasrobertoooo.github.io/meu-treino-ela/';
let _treinoStatusCache = null, _treinoStatusAt = 0;
async function _ghGetJson(cfg, file) {
  try {
    const r = await _ghReq(cfg, 'GET', '/repos/' + cfg.owner + '/' + cfg.repo + '/contents/' + file + '?ref=' + (cfg.branch || 'main'));
    if (r.status === 200 && r.json && r.json.content) { return JSON.parse(Buffer.from(r.json.content, 'base64').toString('utf8')); }
  } catch (_) {}
  return null;
}
/* ---- Push pro celular: o PRÓPRIO Windows envia (quando ligado) na hora do lembrete ----
 * O celular dela não suporta agendamento local (TimestampTrigger), e o cron do GitHub é lento
 * demais. Então o scheduler preciso do Windows dispara o Web Push direto. Chaves VAPID + inscrições
 * ficam no repo PRIVADO de sync (lidas via PAT). */
let _vapidCache = null;
const PUSH_FRASES = {
  agua: ['Bebe água, humana. Tua criatura cuida melhor de quem se cuida.', 'Um gole agora. As sombras aprovam a hidratação.', 'Psiu… água. Teu cérebro sussurra obrigada.', 'Hora do golinho. Eu vejo tudo — até a sede.'],
  remedio: ['Hora do remédio. Não me faça usar meus poderes sombrios pra lembrar de novo.', 'Teu feitiço diário te espera. Toma o remédio — eu fico de olho.', 'Está na hora do remédio. Obedece a criatura fofa.', 'Remédio agora. Você sã = eu feliz nas sombras.']
};
async function _getVapid(cfg) {
  if (_vapidCache) return _vapidCache;
  const v = await _ghGetJson(cfg, 'vapid.json');
  if (v && v.publicKey && v.privateKey) _vapidCache = v;
  return _vapidCache;
}
async function sendPhonePush(kind) {
  try {
    const cfg = _syncCfg(loadState());
    if (!cfg) return;
    const v = await _getVapid(cfg);
    if (!v) { console.warn('[push] sem VAPID'); return; }
    const subs = await _ghGetJson(cfg, 'push-subs.json');
    if (!Array.isArray(subs) || !subs.length) { console.log('[push] sem inscrições'); return; }
    webpush.setVapidDetails(v.subject || 'mailto:app@meucuidado', v.publicKey, v.privateKey);
    const pool = PUSH_FRASES[kind] || [''];
    const body = pool[Math.floor(Date.now() / 60000) % pool.length];
    const title = kind === 'agua' ? '💧 Hora da água' : '💊 Remédio';
    const payload = JSON.stringify({ title, body, tag: 'mc-' + kind, url: './' });
    let sent = 0;
    for (const sub of subs) {
      try { await webpush.sendNotification(sub, payload, { TTL: 3600, urgency: 'high' }); sent++; }
      catch (e) { console.warn('[push] falha', e && e.statusCode); }
    }
    console.log('[push] enviado', kind, '→', sent, 'de', subs.length);
  } catch (e) { console.warn('[push] erro (não bloqueia):', e.message); }
}
async function readTreinoStatus(force) {
  const cfg = _syncCfg(loadState()); if (!cfg) return null;
  const now = Date.now();
  if (!force && _treinoStatusCache && (now - _treinoStatusAt < 25000)) return _treinoStatusCache;
  const st = await _ghGetJson(cfg, 'treino-status.json');
  if (st) { _treinoStatusCache = st; _treinoStatusAt = now; }
  return st || _treinoStatusCache;
}
ipcMain.handle('sync:getTreinoStatus', async () => { try { return await readTreinoStatus(); } catch (e) { return null; } });
ipcMain.handle('sync:openTreino', () => { try { shell.openExternal(MEU_TREINO_URL); return true; } catch (e) { return false; } });

/* ---- Inbox: check-ins do celular voltam pro Windows (fonte da verdade) ----
 * Cada evento é um arquivo em inbox/. O main lista/lê, entrega ao renderer (que
 * aplica pelo caminho real: addWaterOne/awardHabit, idempotente), e deleta os
 * arquivos consumidos. */
let _inboxTimer = null, _inboxBusy = false, _inboxMeta = {};
async function _deleteInboxFile(cfg, name, sha) {
  try {
    await _ghReq(cfg, 'DELETE', '/repos/' + cfg.owner + '/' + cfg.repo + '/contents/inbox/' + encodeURIComponent(name),
      { message: 'inbox consumido ' + name, sha, branch: cfg.branch || 'main' });
  } catch (_) {}
}
async function pollInbox() {
  if (_inboxBusy) return;
  _inboxBusy = true;
  try {
    const cfg = _syncCfg(loadState());
    if (!cfg) return;
    const list = await _ghReq(cfg, 'GET', '/repos/' + cfg.owner + '/' + cfg.repo + '/contents/inbox?ref=' + (cfg.branch || 'main'));
    if (list.status !== 200 || !Array.isArray(list.json)) return; // 404 = pasta não existe ainda = nada
    const files = list.json.filter(f => f && f.type === 'file' && /\.json$/i.test(f.name));
    if (!files.length) return;
    const events = [];
    _inboxMeta = {};
    for (const f of files) {
      const ev = await _ghGetJson(cfg, 'inbox/' + f.name);
      const valid = ev && ev.id && (
        (ev.type === 'checkin' && ev.habit) ||
        (ev.type === 'priority' && ev.action && ev.pid) ||
        (ev.type === 'note' && ev.action && ev.nid) ||
        (ev.type === 'skincare' && (ev.routine === 'am' || ev.routine === 'pm')) ||
        (ev.type === 'finpay' && ev.rowId)
      );
      if (valid) {
        _inboxMeta[ev.id] = { name: f.name, sha: f.sha };
        events.push(ev);
      } else {
        await _deleteInboxFile(cfg, f.name, f.sha); // arquivo inválido: descarta
      }
    }
    if (events.length && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('inbox:events', events);
    }
  } catch (e) { console.warn('[inbox] poll falhou (não bloqueia):', e.message); }
  finally { _inboxBusy = false; }
}
function startInboxPolling() {
  if (_inboxTimer) return;
  setTimeout(pollInbox, 3000); // logo após abrir
  _inboxTimer = setInterval(pollInbox, 12000); // mais responsivo (era 30s)
}
// renderer confirma quais ids aplicou → deleta os arquivos e republica o snapshot
ipcMain.handle('inbox:consumed', async (_e, ids) => {
  const cfg = _syncCfg(loadState());
  if (!cfg) return false;
  for (const id of (ids || [])) {
    const m = _inboxMeta[id];
    if (m) { await _deleteInboxFile(cfg, m.name, m.sha); delete _inboxMeta[id]; }
  }
  try { _lastSnapHash = ''; _publishSnapshotNow(loadState()); } catch (_) {}
  return true;
});

/* ---- Pluggy (integração bancária · fase 2) ---- */
const { makePluggy } = require('./pluggy');
const pluggy = makePluggy({
  userDataDir, loadState, saveState,
  onUpdated: () => { try { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('fin:changed'); } catch (_) {} }
});
function openConnectWindow(token) {
  const w = new BrowserWindow({ width: 480, height: 720, title: 'Conectar banco',
    autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'src', 'preload-connect.js') } });
  // O login OAuth do banco abre um popup (meu.pluggy.ai) — deixa abrir numa janela.
  w.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\/([a-z0-9-]+\.)?pluggy\.ai/.test(url) || /^https:\/\//.test(url))
      return { action: 'allow', overrideBrowserWindowOptions: { width: 480, height: 720, autoHideMenuBar: true } };
    return { action: 'deny' };
  });
  w.loadFile(path.join(__dirname, 'src', 'pluggy-connect.html'), { search: 't=' + encodeURIComponent(token) });
}
ipcMain.handle('pluggy:hasSecret', () => pluggy.hasSecret());
ipcMain.handle('pluggy:saveSecret', (_e, { clientId, clientSecret }) => { try { pluggy.saveSecret(String(clientId || '').trim(), String(clientSecret || '').trim()); return { ok: true }; } catch (e) { return { ok: false, err: String(e) }; } });
ipcMain.handle('pluggy:connect', async () => {
  try {
    const key = await pluggy.apiKey();
    const r = await fetch('https://api.pluggy.ai/connect_token', { method: 'POST',
      headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' }, body: JSON.stringify({ clientUserId: 'meu-cuidado' }) });
    const j = await r.json();
    if (!j.accessToken) return { ok: false, err: 'sem accessToken' };
    openConnectWindow(j.accessToken);
    return { ok: true };
  } catch (e) { return { ok: false, err: String(e && e.message || e) }; }
});
ipcMain.handle('pluggy:itemConnected', async (_e, itemId) => {
  try { pluggy.addItem(itemId); await pluggy.sync(); if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('fin:changed'); return true; } catch (e) { return false; }
});
ipcMain.handle('pluggy:syncNow', async () => { try { return await pluggy.sync(); } catch (e) { return { ok: false, err: String(e && e.message || e) }; } });
ipcMain.handle('pluggy:status', () => { try { return loadState().pluggy?.status || null; } catch (e) { return null; } });
ipcMain.handle('pluggy:items', () => { try { return pluggy.items(); } catch (e) { return []; } });
ipcMain.handle('pluggy:purge', () => { try { pluggy.purge(); if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('fin:changed'); return true; } catch (e) { return false; } });

/* ============================================================
 * Window + Tray
 * ============================================================ */

// v1.5 · mini virou uma bolha-personagem bem pequena (a esposa fechava o mini 240×150
// por ocupar muito espaço). +8px de folga p/ o halo/badge não serem cortados pela janela.
const MINI_SIZE = { w: 84, h: 84 };
const NORMAL_BOUNDS = { minW: 320, minH: 480, maxW: 720, maxH: 1100, defaultW: 420, defaultH: 760 };

function clampNormalSize(sz) {
  return {
    w: Math.max(NORMAL_BOUNDS.minW, Math.min(NORMAL_BOUNDS.maxW, sz?.w || NORMAL_BOUNDS.defaultW)),
    h: Math.max(NORMAL_BOUNDS.minH, Math.min(NORMAL_BOUNDS.maxH, sz?.h || NORMAL_BOUNDS.defaultH))
  };
}

function detectAnchorFromBounds(x, y, w, h) {
  const display = screen.getDisplayMatching({ x, y, width: w, height: h });
  const wa = display.workArea;
  const dxLeft = Math.max(0, x - wa.x);
  const dxRight = Math.max(0, (wa.x + wa.width) - (x + w));
  const dyTop = Math.max(0, y - wa.y);
  const dyBottom = Math.max(0, (wa.y + wa.height) - (y + h));
  const horiz = dxLeft <= dxRight ? 'l' : 'r';
  const vert = dyTop <= dyBottom ? 't' : 'b';
  const anchor = vert + horiz;
  const offset = {
    x: horiz === 'l' ? dxLeft : dxRight,
    y: vert === 't' ? dyTop : dyBottom
  };
  return { anchor, offset, workArea: wa };
}

function computeAnchoredXY(anchor, offset, w, h, workArea) {
  const wa = workArea || screen.getPrimaryDisplay().workArea;
  const ox = Math.max(8, Math.min(offset?.x ?? 30, wa.width - w - 8));
  const oy = Math.max(8, Math.min(offset?.y ?? 30, wa.height - h - 8));
  let x, y;
  if (anchor === 'tl') { x = wa.x + ox; y = wa.y + oy; }
  else if (anchor === 'tr') { x = wa.x + wa.width - w - ox; y = wa.y + oy; }
  else if (anchor === 'bl') { x = wa.x + ox; y = wa.y + wa.height - h - oy; }
  else { x = wa.x + wa.width - w - ox; y = wa.y + wa.height - h - oy; }
  return { x: Math.round(x), y: Math.round(y) };
}

function applyAnchoredBounds(anchor, offset, w, h) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const [curX] = mainWindow.getPosition();
  const display = screen.getDisplayMatching({ x: curX, y: mainWindow.getPosition()[1], width: w, height: h });
  const { x, y } = computeAnchoredXY(anchor, offset, w, h, display.workArea);
  mainWindow.setBounds({ x, y, width: w, height: h }, false);
}

function createWindow() {
  const iconPath = path.join(__dirname, 'build', 'icon.png');
  const s = loadState();
  // Sanitize: se normalSize do state está fora dos limites (versão antiga, resize bug), reset
  const clamped = clampNormalSize(s.normalSize);
  if (!s.normalSize || s.normalSize.w !== clamped.w || s.normalSize.h !== clamped.h) {
    s.normalSize = { ...clamped, userResized: !!s.normalSize?.userResized };
    saveState(s);
  }
  const isMini = s.uiMode === 'mini';
  // V8.5 · Se user nunca redimensionou manualmente, sempre usa default (Lucas: "manter padrão")
  const useSize = s.normalSize?.userResized
    ? clamped
    : { w: NORMAL_BOUNDS.defaultW, h: NORMAL_BOUNDS.defaultH };
  const initSize = isMini ? MINI_SIZE : useSize;
  const wantsAlwaysTop = isMini || !!s.alwaysOnTopUser;

  mainWindow = new BrowserWindow({
    width: initSize.w,
    height: initSize.h,
    show: false,
    frame: false,
    resizable: !isMini,
    alwaysOnTop: wantsAlwaysTop,
    backgroundColor: '#f4ebda',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  if (wantsAlwaysTop) mainWindow.setAlwaysOnTop(true, 'screen-saver');

  if (isMini) {
    mainWindow.setMinimumSize(MINI_SIZE.w, MINI_SIZE.h);
    mainWindow.setMaximumSize(MINI_SIZE.w, MINI_SIZE.h);
  } else {
    mainWindow.setMinimumSize(NORMAL_BOUNDS.minW, NORMAL_BOUNDS.minH);
    mainWindow.setMaximumSize(NORMAL_BOUNDS.maxW, NORMAL_BOUNDS.maxH);
  }
  applyAnchoredBounds(s.anchor || 'tr', s.anchorOffset || { x: 30, y: 30 }, initSize.w, initSize.h);

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    const wasOpenedAsHidden = app.getLoginItemSettings().wasOpenedAsHidden;
    const hiddenArg = process.argv.includes('--hidden') || process.argv.includes('--openAsHidden');
    if (!wasOpenedAsHidden && !hiddenArg) {
      mainWindow.show();
    }
    if (isDev) mainWindow.webContents.openDevTools({ mode: 'detach' });
  });

  let saveBoundsTimer = null;
  let suppressBoundsSave = false;
  const persistBounds = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (suppressBoundsSave) return;
    clearTimeout(saveBoundsTimer);
    saveBoundsTimer = setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      const cur = loadState();
      const [x, y] = mainWindow.getPosition();
      const [w, h] = mainWindow.getSize();
      const { anchor, offset } = detectAnchorFromBounds(x, y, w, h);
      cur.anchor = anchor;
      cur.anchorOffset = offset;
      if (cur.uiMode !== 'mini') cur.normalSize = { ...clampNormalSize({ w, h }), userResized: true };
      saveState(cur);
    }, 400);
  };
  mainWindow.on('move', persistBounds);
  mainWindow.on('resize', persistBounds);
  mainWindow._suppressBoundsSave = (val) => { suppressBoundsSave = val; };

  mainWindow.on('close', (e) => {
    if (quitting) return;
    const s2 = loadState();
    if (s2.closeBehavior === 'quit') {
      quitting = true;
      return;
    }
    e.preventDefault();
    mainWindow.hide();
  });
}

function applyWindowMode(mode) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const cur = loadState();
  cur.uiMode = mode;
  // Re-detecta o anchor da posição REAL da janela agora (não o salvo, que tem debounce de 400ms
  // e pode estar velho após um drag). Assim o expandir/encolher acontece ONDE a bolha está de
  // verdade — na tela/canto atuais — em vez de pular pro anchor antigo (bug de 2 telas no Mac).
  try {
    const [cx, cy] = mainWindow.getPosition();
    const [cw, ch] = mainWindow.getSize();
    const det = detectAnchorFromBounds(cx, cy, cw, ch);
    cur.anchor = det.anchor;
    cur.anchorOffset = det.offset;
  } catch (e) { /* usa o anchor salvo */ }
  saveState(cur);

  mainWindow._suppressBoundsSave?.(true);
  if (mode === 'mini') {
    mainWindow.setResizable(true);
    mainWindow.setMinimumSize(MINI_SIZE.w, MINI_SIZE.h);
    mainWindow.setMaximumSize(MINI_SIZE.w, MINI_SIZE.h);
    applyAnchoredBounds(cur.anchor || 'tr', cur.anchorOffset || { x: 30, y: 30 }, MINI_SIZE.w, MINI_SIZE.h);
    mainWindow.setResizable(false);
    mainWindow.setAlwaysOnTop(true, 'screen-saver');
  } else {
    mainWindow.setResizable(true);
    // Importante: limpar min/max do mini ANTES de aplicar normais (Win sticky bounds)
    mainWindow.setMinimumSize(NORMAL_BOUNDS.minW, NORMAL_BOUNDS.minH);
    mainWindow.setMaximumSize(NORMAL_BOUNDS.maxW, NORMAL_BOUNDS.maxH);
    if (cur.alwaysOnTopUser) mainWindow.setAlwaysOnTop(true, 'screen-saver');
    else mainWindow.setAlwaysOnTop(false);
    const sz = clampNormalSize(cur.normalSize);
    if (!cur.normalSize || cur.normalSize.w !== sz.w || cur.normalSize.h !== sz.h) {
      cur.normalSize = sz;
      saveState(cur);
    }
    applyAnchoredBounds(cur.anchor || 'tr', cur.anchorOffset || { x: 30, y: 30 }, sz.w, sz.h);
  }
  setTimeout(() => mainWindow._suppressBoundsSave?.(false), 700);
  if (mainWindow.webContents) mainWindow.webContents.send('window:modeChanged', mode);
}

function createTray() {
  const iconPath = path.join(__dirname, 'build', 'tray-icon.png');
  let trayIcon;
  if (fs.existsSync(iconPath)) {
    trayIcon = nativeImage.createFromPath(iconPath);
  } else {
    trayIcon = nativeImage.createEmpty();
  }
  tray = new Tray(trayIcon);
  tray.setToolTip('Meu Cuidado');
  rebuildTrayMenu();
  tray.on('click', () => {
    if (mainWindow.isVisible()) mainWindow.hide();
    else { mainWindow.show(); mainWindow.focus(); }
  });
}

function rebuildTrayMenu() {
  if (!tray) return;
  const state = loadState();
  const next = nextReminderInfo(state);
  const snoozeMs = (state.remindersRuntime?.snoozedUntil || 0) - Date.now();
  const snoozedTxt = snoozeMs > 0
    ? `🔕 pausado por ${Math.ceil(snoozeMs / 60000)} min`
    : null;

  const items = [
    { label: 'Abrir Meu Cuidado', click: () => { mainWindow.show(); mainWindow.focus(); } }
  ];
  if (next) {
    const h = Math.floor(next.delta / 60);
    const m = next.delta % 60;
    const when = h > 0 ? `em ${h}h${String(m).padStart(2,'0')}` : `em ${m}min`;
    items.push({ label: `Próximo: ${next.label} · ${when}`, enabled: false });
  } else {
    items.push({ label: 'Nenhum lembrete ativo', enabled: false });
  }
  items.push({ type: 'separator' });
  if (snoozedTxt) {
    items.push({ label: snoozedTxt, enabled: false });
    items.push({ label: 'Reativar lembretes agora', click: () => snoozeAllMinutes(0) });
  } else {
    items.push({ label: 'Snooze 30 min', click: () => snoozeAllMinutes(30) });
    items.push({ label: 'Snooze 2 horas', click: () => snoozeAllMinutes(120) });
    items.push({ label: 'Snooze até de noite (20h)', click: () => snoozeAllUntilTonight() });
  }
  items.push({ type: 'separator' });
  items.push({ label: 'Testar notificação', click: () => testNotification() });
  items.push({ type: 'separator' });
  items.push({ label: 'Sair', click: () => { quitting = true; app.quit(); } });

  tray.setContextMenu(Menu.buildFromTemplate(items));

  const tooltipLines = ['Meu Cuidado'];
  if (next) {
    const h = Math.floor(next.delta / 60);
    const m = next.delta % 60;
    const when = h > 0 ? `em ${h}h${String(m).padStart(2,'0')}` : `em ${m}min`;
    tooltipLines.push(`Próximo: ${next.label} ${when}`);
  }
  if (snoozedTxt) tooltipLines.push(snoozedTxt);
  tray.setToolTip(tooltipLines.join('\n'));
}

/* ============================================================
 * Scheduler
 * ============================================================ */

function pad2(n) { return String(n).padStart(2, '0'); }
function todayISO() {
  const d = new Date();
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
function nowHHMM() {
  const d = new Date();
  return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}

let checkRemindersBusy = false;
function checkReminders() {
  if (checkRemindersBusy) return;
  checkRemindersBusy = true;
  try {
    return _checkRemindersImpl();
  } finally {
    checkRemindersBusy = false;
  }
}

function _checkRemindersImpl() {
  const state = loadState();
  const today = todayISO();
  const now = new Date();
  const nowTs = now.getTime();
  const runtime = state.remindersRuntime || { firedKeys: [], snoozedUntil: 0, lastCheckedTs: 0 };
  const fired = new Set(runtime.firedKeys || []);

  // Janela de varredura: do último check (ou agora menos 90s na 1ª execução) até agora.
  // Captura lembretes perdidos durante sleep/hibernate sem disparar lembretes muito antigos.
  const MAX_CATCHUP_MS = 2 * 60 * 60 * 1000; // 2h
  const fallback = nowTs - 90 * 1000;
  let lastTs = runtime.lastCheckedTs || fallback;
  if (lastTs > nowTs) lastTs = fallback;
  if (nowTs - lastTs > MAX_CATCHUP_MS) lastTs = nowTs - MAX_CATCHUP_MS;

  const globallySnoozed = runtime.snoozedUntil && nowTs < runtime.snoozedUntil;

  for (const [id, r] of Object.entries(state.reminders || {})) {
    if (!r.enabled) continue;
    if (globallySnoozed && id !== 'remedio') continue;

    for (const t of (r.times || [])) {
      if (typeof t !== 'string' || !/^\d{2}:\d{2}$/.test(t)) continue;
      const [h, m] = t.split(':').map(Number);
      if (h < 0 || h > 23 || m < 0 || m > 59) continue;

      const slot = new Date(now);
      slot.setHours(h, m, 0, 0);
      const slotTs = slot.getTime();

      const key = `${today}:${id}:${t}`;
      if (fired.has(key)) continue;
      if (slotTs > lastTs && slotTs <= nowTs) {
        fired.add(key);
        fireReminderNotif(r, id, state);
      }
    }
  }

  const cleaned = [...fired].filter(k => k.startsWith(today));
  state.remindersRuntime = { ...runtime, firedKeys: cleaned, lastCheckedTs: nowTs };
  saveState(state);
}

function fireReminderNotif(r, id, currentState) {
  if (!Notification.isSupported()) {
    console.warn('[reminder] notifications not supported');
    return;
  }
  console.log('[reminder] firing', r.label, '(id:', id, ')');
  const iconPath = path.join(__dirname, 'build', 'icon.png');
  const opts = {
    title: r.label || 'Meu Cuidado',
    body: r.body || '',
    silent: false
  };
  if (fs.existsSync(iconPath)) opts.icon = iconPath;
  try {
    const n = new Notification(opts);
    n.on('show', () => console.log('[reminder] shown', r.label));
    n.on('failed', (_, err) => console.error('[reminder] failed', r.label, err));
    n.on('click', () => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    });
    n.show();
  } catch (e) {
    console.error('[reminder] threw', r.label, e);
  }

  // (O push pro celular agora é 100% do Worker Cloudflare 24h — o PC não envia mais, pra não duplicar.)

  // Auto-foco do widget pra lembretes "críticos" (água e remédio)
  const s = currentState || loadState();
  const crit = s.criticalReminders || { agua: true, remedio: true };
  const shouldAutoFocus = !!crit[id];
  if (mainWindow && !mainWindow.isDestroyed()) {
    const sendFired = () => {
      try { mainWindow.webContents.send('reminder:fired', { id }); }
      catch (e) { console.warn('[reminder] send failed', e); }
    };
    if (mainWindow.webContents.isLoading()) {
      mainWindow.webContents.once('did-finish-load', sendFired);
    } else {
      sendFired();
    }
    if (shouldAutoFocus) {
      const now = Date.now();
      const sinceLast = now - (mainWindow._lastAutoFocus || 0);
      mainWindow._lastAutoFocus = now;
      if (mainWindow.isMinimized()) mainWindow.restore();
      if (!mainWindow.isVisible()) mainWindow.show();
      mainWindow.focus();
      // pulse alwaysOnTop pra superar SetForegroundWindow restriction sem afetar pin permanente
      if (process.platform === 'win32' && sinceLast > 5000) {
        try {
          mainWindow.flashFrame(true);
          const wasOnTop = mainWindow.isAlwaysOnTop();
          mainWindow.setAlwaysOnTop(true, 'screen-saver');
          setTimeout(() => {
            if (!mainWindow || mainWindow.isDestroyed()) return;
            mainWindow.flashFrame(false);
            if (!wasOnTop) mainWindow.setAlwaysOnTop(false);
          }, 300);
        } catch (_) {}
      }
    }
  }
}

function nextReminderInfo(state) {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  let best = null;
  for (const [id, r] of Object.entries(state.reminders || {})) {
    if (!r.enabled) continue;
    for (const t of (r.times || [])) {
      const [h, m] = t.split(':').map(Number);
      const mins = h * 60 + m;
      const delta = mins >= nowMin ? mins - nowMin : (24 * 60) - nowMin + mins;
      if (best === null || delta < best.delta) best = { id, label: r.label, time: t, delta };
    }
  }
  return best;
}

function startScheduler() {
  if (schedulerTimer) clearInterval(schedulerTimer);
  schedulerTimer = setInterval(checkReminders, 60 * 1000);
  setTimeout(checkReminders, 5000);

  if (trayMenuTimer) clearInterval(trayMenuTimer);
  trayMenuTimer = setInterval(rebuildTrayMenu, 60 * 1000);

  try {
    powerMonitor.on('resume', () => {
      console.log('[powerMonitor] resume — catch-up reminders');
      setTimeout(checkReminders, 1500);
    });
    powerMonitor.on('unlock-screen', () => {
      setTimeout(checkReminders, 1000);
    });
  } catch (e) {
    console.warn('powerMonitor unavailable:', e);
  }
}

function snoozeAllMinutes(minutes) {
  const cur = loadState();
  cur.remindersRuntime = cur.remindersRuntime || {};
  cur.remindersRuntime.snoozedUntil = minutes > 0 ? Date.now() + (minutes * 60 * 1000) : 0;
  saveState(cur);
  rebuildTrayMenu();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('reminders:changed');
  }
}

function snoozeAllUntilTonight() {
  const d = new Date();
  d.setHours(20, 0, 0, 0);
  if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
  const cur = loadState();
  cur.remindersRuntime = cur.remindersRuntime || {};
  cur.remindersRuntime.snoozedUntil = d.getTime();
  saveState(cur);
  rebuildTrayMenu();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('reminders:changed');
  }
}

function testNotification() {
  if (!Notification.isSupported()) {
    console.warn('Notifications not supported on this platform');
    return;
  }
  const n = new Notification({
    title: 'Meu Cuidado',
    body: 'Está tudo funcionando 🌱',
    silent: false
  });
  n.on('click', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });
  n.show();
}

function setupAutoLaunch() {
  if (isDev) return;
  app.setLoginItemSettings({
    openAtLogin: true,
    openAsHidden: true
  });
}

/* ============================================================
 * IPC handlers
 * ============================================================ */

ipcMain.handle('state:get', () => loadState());
// [SAFE-SAVE-2026-07-02] guard em state:set · era saveState(cru) sem validacao nem migration
// Um bug no renderer que passasse null/undefined/parcial apagava tudo em uma chamada.
ipcMain.handle('state:set', (_e, newState) => {
  if (!newState || typeof newState !== 'object' || Array.isArray(newState)) {
    console.error('[SAFE-SAVE] state:set rejeitado · payload nao e objeto (tipo=' + typeof newState + ')');
    return false;
  }
  try {
    return saveState(applyMigrations(newState));
  } catch (e) {
    console.error('[SAFE-SAVE] state:set rejeitado · applyMigrations falhou:', e.message);
    return false;
  }
});
ipcMain.handle('state:patch', (_e, patch) => {
  const current = loadState();
  const next = { ...current, ...patch };
  saveState(next);
  return next;
});
ipcMain.handle('notify', (_e, { title, body }) => {
  const supported = Notification.isSupported();
  console.log('[notify] requested', { title, body, supported, platform: process.platform });
  if (!supported) return { ok: false, reason: 'not-supported' };
  try {
    const n = new Notification({
      title: title || 'Meu Cuidado',
      body: body || '',
      silent: false
    });
    n.on('show', () => console.log('[notify] shown'));
    n.on('click', () => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    });
    n.on('failed', (_, err) => console.error('[notify] failed', err));
    n.show();
    return { ok: true };
  } catch (e) {
    console.error('[notify] threw', e);
    return { ok: false, reason: String(e) };
  }
});

ipcMain.handle('reminders:get', () => {
  const s = loadState();
  return { reminders: s.reminders, runtime: s.remindersRuntime };
});
ipcMain.handle('reminders:set', (_e, reminders) => {
  const cur = loadState();
  cur.reminders = reminders;
  saveState(cur);
  rebuildTrayMenu();
  return cur.reminders;
});
ipcMain.handle('reminders:toggle', (_e, id) => {
  const cur = loadState();
  if (cur.reminders[id]) {
    cur.reminders[id].enabled = !cur.reminders[id].enabled;
    saveState(cur);
    rebuildTrayMenu();
  }
  return cur.reminders;
});
ipcMain.handle('reminders:setTimes', (_e, { id, times }) => {
  const cur = loadState();
  if (cur.reminders[id]) {
    const valid = (Array.isArray(times) ? times : []).filter(t => {
      if (typeof t !== 'string' || !/^\d{2}:\d{2}$/.test(t)) return false;
      const [h, m] = t.split(':').map(Number);
      return h >= 0 && h <= 23 && m >= 0 && m <= 59;
    });
    cur.reminders[id].times = [...new Set(valid)].sort();
    saveState(cur);
    rebuildTrayMenu();
  }
  return cur.reminders;
});
ipcMain.handle('reminders:snoozeAll', (_e, minutes) => {
  snoozeAllMinutes(minutes);
  return Date.now() + (minutes * 60 * 1000);
});
ipcMain.handle('reminders:snoozeUntilTonight', () => {
  snoozeAllUntilTonight();
  return true;
});
ipcMain.handle('reminders:fireNow', (_e, id) => {
  const cur = loadState();
  const r = cur.reminders?.[id];
  if (!r) return false;
  // Grava como fired (igual ao disparo agendado) → o lembrete fica PENDENTE e o morcego
  // pede na fala com botões feito/depois. Sem isso, fireNow só tocava o som (bug do debug).
  const today = todayISO();
  const now = new Date();
  const t = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  const runtime = cur.remindersRuntime || { firedKeys: [], snoozedUntil: 0, lastCheckedTs: 0 };
  const fired = new Set(runtime.firedKeys || []);
  fired.add(`${today}:${id}:${t}`);
  cur.remindersRuntime = { ...runtime, firedKeys: [...fired].filter(k => k.startsWith(today)) };
  saveState(cur);
  fireReminderNotif(r, id, cur);
  return true;
});
// Debug: agenda uma NOTIFICAÇÃO REAL do sistema pra daqui a N segundos (main process, sobrevive
// ao mini). Grava a fired key e dispara pelo caminho real → testa notificação + comportamento no mini.
ipcMain.handle('reminders:testIn', (_e, { id, seconds }) => {
  if (!loadState().reminders?.[id]) return false;
  setTimeout(() => {
    try {
      const cur = loadState();
      const r = cur.reminders?.[id];
      if (!r) return;
      const today = todayISO();
      const now = new Date();
      const t = pad2(now.getHours()) + ':' + pad2(now.getMinutes());
      const runtime = cur.remindersRuntime || { firedKeys: [], snoozedUntil: 0, lastCheckedTs: 0 };
      const fired = new Set(runtime.firedKeys || []);
      fired.add(`${today}:${id}:${t}`);
      cur.remindersRuntime = { ...runtime, firedKeys: [...fired].filter(k => k.startsWith(today)) };
      saveState(cur);
      fireReminderNotif(r, id, cur);
    } catch (e) { console.warn('[reminder] testIn failed', e); }
  }, Math.max(1000, (Number(seconds) || 60) * 1000));
  return true;
});
ipcMain.handle('reminders:nextInfo', () => nextReminderInfo(loadState()));

ipcMain.handle('app:version', () => app.getVersion());
ipcMain.handle('app:openGuide', () => {
  try {
    const w = new BrowserWindow({ width: 820, height: 900, title: 'Guia de configuração', autoHideMenuBar: true });
    w.loadFile(path.join(__dirname, 'src', 'guia-config.html'));
    return true;
  } catch (e) { return false; }
});
ipcMain.handle('app:userDataPath', () => userDataDir);
ipcMain.handle('app:isPackaged', () => app.isPackaged);

ipcMain.handle('behavior:get', () => {
  const s = loadState();
  return {
    autostart: app.getLoginItemSettings().openAtLogin,
    closeBehavior: s.closeBehavior || 'hide'
  };
});
ipcMain.handle('behavior:set', (_e, behavior) => {
  if (typeof behavior.autostart === 'boolean') {
    app.setLoginItemSettings({ openAtLogin: behavior.autostart, openAsHidden: true });
  }
  if (behavior.closeBehavior) {
    const s = loadState();
    s.closeBehavior = behavior.closeBehavior;
    saveState(s);
  }
  return true;
});

ipcMain.handle('window:setMode', (_e, mode) => { applyWindowMode(mode); return mode; });
ipcMain.handle('window:getMode', () => loadState().uiMode || 'normal');
ipcMain.handle('window:setAlwaysOnTop', (_e, val) => {
  const cur = loadState();
  cur.alwaysOnTopUser = !!val;
  saveState(cur);
  if (mainWindow && !mainWindow.isDestroyed()) {
    const on = !!val || cur.uiMode === 'mini';
    mainWindow.setAlwaysOnTop(on, 'screen-saver');
    if (on) mainWindow.moveTop(); // traz pra frente na hora (Windows às vezes não sobe sozinho)
  }
  return !!val;
});
ipcMain.handle('window:getAlwaysOnTop', () => !!loadState().alwaysOnTopUser);
ipcMain.handle('window:close', () => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.close();
});
// v1.5 · drag por JS (o -webkit-app-region: drag não move a janela em frameless — testado quebrado).
// Robusto p/ Windows (DPI): usa screen.getCursorScreenPoint() (mesma unidade DIP da setPosition),
// seguindo o cursor menos o offset da pegada. Sem drift/acúmulo de erro.
let _winDragOffset = null;
ipcMain.on('window:dragStart', (_e, { ox, oy }) => {
  if (!Number.isFinite(ox) || !Number.isFinite(oy)) return;
  _winDragOffset = { x: ox, y: oy };
});
ipcMain.on('window:dragMove', () => {
  if (!_winDragOffset || !mainWindow || mainWindow.isDestroyed()) return;
  const p = screen.getCursorScreenPoint();
  mainWindow.setPosition(Math.round(p.x - _winDragOffset.x), Math.round(p.y - _winDragOffset.y));
});
ipcMain.on('window:dragEnd', () => { _winDragOffset = null; });
ipcMain.handle('window:resetSize', () => {
  const cur = loadState();
  cur.normalSize = { w: NORMAL_BOUNDS.defaultW, h: NORMAL_BOUNDS.defaultH, userResized: false };
  cur.uiMode = 'normal';
  cur.anchor = 'tr';
  cur.anchorOffset = { x: 30, y: 30 };
  saveState(cur);
  applyWindowMode('normal');
  return true;
});

ipcMain.handle('data:clearHistory', () => {
  const s = loadState();
  s.intentsHistory = {};
  saveState(s);
  return true;
});
// [SAFE-SAVE-2026-07-02] endurecimento do data:resetAll
// Antes: chamava saveState(defaultState()) confiando em dois confirm() no renderer.
// Problema 1: window.confirm() em frameless+sandbox pode retornar true sem exibir dialog no Windows.
// Problema 2: nao havia backup permanente pre-reset (backup diario nao cobre porque JA existia antes do reset).
// Agora: confirmacao nativa via dialog.showMessageBoxSync (imune a quirks frameless) + backup permanente pre-reset com rotacao 5.
ipcMain.handle('data:resetAll', () => {
  const choice = dialog.showMessageBoxSync(mainWindow, {
    type: 'warning',
    buttons: ['Cancelar', 'APAGAR TUDO'],
    defaultId: 0,
    cancelId: 0,
    noLink: true,
    title: 'Comecar do zero',
    message: 'Isso vai apagar TUDO?',
    detail: 'XP, prioridades, livros, notas, ciclo, agua, leitura, identidade — nada pode ser desfeito depois.\n\nBackup automatico sera salvo antes.'
  });
  if (choice !== 1) return { ok: false, reason: 'cancelled' };
  // Backup permanente pre-reset (rotacao de 5) antes de aplicar o default
  try {
    if (fs.existsSync(stateFile)) {
      const preReset = stateFile + '.pre-reset.' + Date.now() + '.json';
      fs.copyFileSync(stateFile, preReset);
      try {
        const dir = path.dirname(stateFile);
        const baseName = path.basename(stateFile);
        const resets = fs.readdirSync(dir)
          .filter(f => f.startsWith(baseName + '.pre-reset.') && f.endsWith('.json'))
          .map(f => ({ name: f, mtime: fs.statSync(path.join(dir, f)).mtimeMs }))
          .sort((a, b) => b.mtime - a.mtime);
        for (const old of resets.slice(5)) {
          try { fs.unlinkSync(path.join(dir, old.name)); } catch (_) {}
        }
      } catch (_) { /* cleanup silencioso */ }
    }
  } catch (e) {
    console.error('[SAFE-SAVE] falha copiando backup pre-reset:', e);
  }
  const ok = saveState(defaultState());
  return { ok };
});
ipcMain.handle('data:export', async () => {
  const cur = loadState();
  const json = JSON.stringify(cur, null, 2);
  const defaultName = 'meu-cuidado-backup-' + new Date().toISOString().slice(0,10) + '.json';
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Exportar dados do Meu Cuidado',
    defaultPath: defaultName,
    filters: [{ name: 'JSON', extensions: ['json'] }]
  });
  if (result.canceled || !result.filePath) return { ok: false, reason: 'cancelled' };
  try {
    fs.writeFileSync(result.filePath, json, 'utf-8');
    return { ok: true, path: result.filePath };
  } catch (e) {
    return { ok: false, reason: String(e) };
  }
});
ipcMain.handle('data:import', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Importar backup do Meu Cuidado',
    properties: ['openFile'],
    filters: [{ name: 'JSON', extensions: ['json'] }]
  });
  if (result.canceled || !result.filePaths?.length) return { ok: false, reason: 'cancelled' };
  try {
    const raw = fs.readFileSync(result.filePaths[0], 'utf-8');
    const parsed = JSON.parse(raw);
    // Validação stricter: precisa ter pelo menos 2 dos 4 campos canônicos esperados
    if (typeof parsed !== 'object' || parsed === null) throw new Error('JSON inválido');
    const canonical = ['xp','reminders','schemaVersion','water','cycle','reading'];
    const matches = canonical.filter(k => k in parsed).length;
    if (matches < 2) throw new Error('arquivo não parece ser um backup do Meu Cuidado (faltam campos canônicos)');

    // Cria backup do state atual antes de sobrescrever
    const backupPath = stateFile + '.before-import.' + Date.now() + '.json';
    if (fs.existsSync(stateFile)) {
      fs.copyFileSync(stateFile, backupPath);
    }
    // Rotação: manter só os 5 backups mais recentes
    try {
      const dir = path.dirname(stateFile);
      const baseName = path.basename(stateFile);
      const backups = fs.readdirSync(dir)
        .filter(f => f.startsWith(baseName + '.before-import.') && f.endsWith('.json'))
        .map(f => ({ name: f, mtime: fs.statSync(path.join(dir, f)).mtimeMs }))
        .sort((a, b) => b.mtime - a.mtime);
      for (const old of backups.slice(5)) {
        try { fs.unlinkSync(path.join(dir, old.name)); } catch (_) {}
      }
    } catch (_) { /* cleanup falha silenciosa */ }

    // CRITICAL FIX: aplica migrations ANTES de salvar pra evitar perda de dados.
    // Backup parcial ({xp:1500}) era escrito direto e zerava resto na próxima leitura.
    const migrated = applyMigrations(parsed);
    // [SAFE-SAVE-2026-07-02] checar retorno de saveState · antes retornava ok:true mesmo se disco/AV bloqueou
    const saved = saveState(migrated);
    if (!saved) return { ok: false, reason: 'saveState falhou (AV/OneDrive/disco?)' };
    return { ok: true, backupPath };
  } catch (e) {
    return { ok: false, reason: String(e.message || e) };
  }
});
ipcMain.handle('app:relaunch', () => {
  app.relaunch();
  app.exit(0);
});

/* ============================================================
 * Lifecycle
 * ============================================================ */

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    // [SAFE-SAVE-2026-07-02] cleanup de state.json.tmp orfao antes de criar janela.
    // Se o app crashou/killou entre writeFileSync(tmp) e renameSync, o tmp fica preso e AV pode segurar handle.
    // Proximo saveState tenta writeFileSync no mesmo path e falha com EBUSY. Cleanup preventivo mata o problema.
    try {
      const orphanTmp = stateFile + '.tmp';
      if (fs.existsSync(orphanTmp)) {
        fs.unlinkSync(orphanTmp);
        console.log('[SAFE-SAVE] tmp orfao removido:', orphanTmp);
      }
    } catch (e) {
      console.warn('[SAFE-SAVE] nao consegui limpar tmp orfao (ok, continua):', e.message);
    }
    createWindow();
    createTray();
    setupAutoLaunch();
    startScheduler();
    startInboxPolling();
    try { pluggy.start(); } catch (e) { console.warn('[pluggy] start falhou:', e.message); }
    registerGlobalShortcuts();
    setupAutoUpdater();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
      else mainWindow.show();
    });
  });
}

function registerGlobalShortcuts() {
  const ok = globalShortcut.register('Control+Alt+J', () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible() && mainWindow.isFocused()) mainWindow.hide();
    else { mainWindow.show(); mainWindow.focus(); }
  });
  if (!ok) console.warn('[shortcut] Ctrl+Alt+J já está em uso por outro app');
}

app.on('will-quit', () => globalShortcut.unregisterAll());

app.on('window-all-closed', () => {
  // Se chegou aqui, o close handler permitiu fechar (closeBehavior=quit ou Sair via tray).
  // closeBehavior=hide chama mainWindow.hide() em vez de deixar a janela ser destruída,
  // então este evento nem dispara — a janela continua existindo, só escondida.
  app.quit();
});

app.on('before-quit', () => { quitting = true; });
