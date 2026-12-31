/* LingoFox — Duolingo-style Telegram Mini App (Real Photos + 3 Difficulty Levels + Calm Music + Rich SFX) */
const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;

const DIFFICULTY_META = {
  beginner: { label: 'Новичок', cefr: 'A1–A2', levelNum: 1 },
  intermediate: { label: 'Средний', cefr: 'B1–B2', levelNum: 2 },
  pro: { label: 'Профи', cefr: 'C1', levelNum: 3 },
};

const SKIN_PHOTO_MAP = {
  default: './assets/mascot-default.jpg',
  astronaut: './assets/mascot-astronaut.jpg',
  wizard: './assets/mascot-wizard.jpg',
  cyber: './assets/mascot-cyber.jpg',
};

const state = {
  user: null,
  config: { demo_mode: true, bot_username: 'LingoFoxPlayBot', webapp_url: window.location.origin },
  lessons: [],
  shopItems: [],
  myGifts: [],
  shopGiftMode: false,
  selectedPlanCode: 'pro_30d',
  leaderboard: [],
  myRank: 1,
  duels: [],
  activeTab: 'learn',
  selectedDifficulty: 'beginner',
  demoUserId: Number(localStorage.getItem('lingofox_demo_uid') || '100001'),
  soundOn: localStorage.getItem('lingofox_sound') !== 'off',
  musicOn: localStorage.getItem('lingofox_music') !== 'off',
  heartTimerInterval: null,
  blitzInterval: null,
};

/* Праздничное конфетти */
function launchConfetti() {
  const canvas = document.getElementById('confettiCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const colors = ['#58cc02', '#ffc800', '#1cb0f6', '#ff4b4b', '#a855f7', '#ff9600'];
  const pieces = Array.from({ length: 70 }, () => ({
    x: canvas.width * (0.15 + Math.random() * 0.7),
    y: -15 - Math.random() * 60,
    w: 7 + Math.random() * 7,
    h: 5 + Math.random() * 6,
    color: colors[Math.floor(Math.random() * colors.length)],
    vx: (Math.random() - 0.5) * 6,
    vy: 3 + Math.random() * 5.5,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.2,
  }));

  let frame = 0;
  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of pieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12;
      p.rot += p.vrot;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    frame += 1;
    if (frame < 110) {
      requestAnimationFrame(tick);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }
  requestAnimationFrame(tick);
}

/* ==================== AUDIO ENGINE: REAL CALM PIANO MP3 + CLEAN DUOLINGO-STYLE SFX ==================== */
let sharedAudioCtx = null;

function getAudioCtx() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/* Живая спокойная фортепианная музыка (реальная аудиозапись MP3, мгновенное выключение без сбоев) */
const MusicEngine = {
  audio: null,
  fadeTimer: null,
  targetVolume: 0.25,

  _ensureAudio() {
    if (!this.audio) {
      this.audio = new Audio('./assets/audio/calm-music.mp3');
      this.audio.loop = true;
      this.audio.preload = 'auto';
      this.audio.volume = 0;
    }
    return this.audio;
  },

  start() {
    if (!state.musicOn || document.hidden) {
      this.stop();
      return;
    }
    const el = this._ensureAudio();
    el.muted = false;
    if (!el.paused) return;
    el.volume = 0.02;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          // Если пользователь успел выключить музыку пока промис запускался — немедленно стоп!
          if (!state.musicOn || document.hidden) {
            this.stop();
            return;
          }
          if (this.fadeTimer) clearInterval(this.fadeTimer);
          this.fadeTimer = setInterval(() => {
            if (!state.musicOn || el.paused || el.muted) {
              clearInterval(this.fadeTimer);
              this.fadeTimer = null;
              return;
            }
            el.volume = Math.min(this.targetVolume, +(el.volume + 0.03).toFixed(3));
            if (el.volume >= this.targetVolume) {
              clearInterval(this.fadeTimer);
              this.fadeTimer = null;
            }
          }, 80);
        })
        .catch(() => {
          // Браузер ждёт первого клика пользователя
        });
    }
  },

  stop() {
    if (this.fadeTimer) {
      clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
    if (this.audio) {
      this.audio.muted = true;
      this.audio.volume = 0;
      this.audio.pause();
    }
  },
};

/* Мягкие, чистые и приятные звуки (маримба/колокольчик, БЕЗ резких пил и квадратов!) */
const SoundFX = {
  play(type, combo = 0) {
    if (!state.soundOn) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;

      // Чистая нота маримбы/колокольчика: мягкая синусоида + тихий 2-й обертон через тёплый фильтр
      const chime = (freq, start, dur, vol = 0.14, slideTo = null) => {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2400, now + start);
        filter.connect(ctx.destination);

        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const g1 = ctx.createGain();
        const g2 = ctx.createGain();

        osc1.type = 'sine';
        osc2.type = 'sine';
        osc1.frequency.setValueAtTime(freq, now + start);
        osc2.frequency.setValueAtTime(freq * 2, now + start);

        if (slideTo) {
          osc1.frequency.exponentialRampToValueAtTime(slideTo, now + start + dur);
          osc2.frequency.exponentialRampToValueAtTime(slideTo * 2, now + start + dur);
        }

        // Мягкая атака (8 мс) и естественное затухание без щелчков
        g1.gain.setValueAtTime(0.0001, now + start);
        g1.gain.linearRampToValueAtTime(vol, now + start + 0.008);
        g1.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);

        g2.gain.setValueAtTime(0.0001, now + start);
        g2.gain.linearRampToValueAtTime(vol * 0.22, now + start + 0.006);
        g2.gain.exponentialRampToValueAtTime(0.0001, now + start + dur * 0.55);

        osc1.connect(g1);
        osc2.connect(g2);
        g1.connect(filter);
        g2.connect(filter);

        osc1.start(now + start);
        osc2.start(now + start);
        osc1.stop(now + start + dur + 0.03);
        osc2.stop(now + start + dur + 0.03);
      };

      if (type === 'click') {
        // Нежный короткий деревянный «тап»
        chime(640, 0, 0.045, 0.06, 460);
      } else if (type === 'levelSwitch') {
        // Лёгкий воздушный переход между уровнями
        chime(440, 0, 0.14, 0.09);
        chime(587.33, 0.06, 0.2, 0.1);
      } else if (type === 'correct') {
        // Фирменный приятный «динь-динь» (как в Duolingo), чуть выше при серии
        const semi = Math.min(combo, 5);
        const mult = Math.pow(2, semi / 24);
        chime(523.25 * mult, 0, 0.18, 0.14);
        chime(659.25 * mult, 0.085, 0.28, 0.16);
        if (combo >= 3) {
          chime(783.99 * mult, 0.17, 0.3, 0.12);
        }
      } else if (type === 'wrong') {
        // Мягкий спокойный двойной «тук-тук» без резкого жужжания
        chime(311.13, 0, 0.16, 0.12, 277.18);
        chime(246.94, 0.13, 0.24, 0.11, 220.0);
      } else if (type === 'win') {
        // Тёплый мажорный аккорд победы на маримбе
        chime(523.25, 0, 0.24, 0.13);
        chime(659.25, 0.09, 0.26, 0.14);
        chime(783.99, 0.18, 0.3, 0.15);
        chime(1046.5, 0.28, 0.55, 0.16);
      } else if (type === 'coin') {
        // Чистый нежный звон монеты
        chime(880, 0, 0.12, 0.1);
        chime(1174.66, 0.07, 0.26, 0.12);
      } else if (type === 'stars') {
        // Перелив арфы для Telegram Stars
        [523.25, 659.25, 783.99, 987.77, 1318.51].forEach((f, i) => {
          chime(f, i * 0.065, 0.35, 0.11);
        });
      } else if (type === 'tick') {
        // Мягкий деревянный метроном (без противного писка)
        chime(760, 0, 0.035, 0.045, 620);
      } else if (type === 'heart') {
        // Тёплый звук восстановления сердечка
        chime(440, 0, 0.18, 0.11);
        chime(554.37, 0.09, 0.22, 0.12);
        chime(659.25, 0.18, 0.32, 0.13);
      }
    } catch {
      // ignore
    }
  },
};

/* Английская озвучка фраз (нормальная и медленная скорость) */
function extractEnglishPhrase(question) {
  const quoteMatch = (question.prompt || '').match(/«([A-Za-z0-9\s,'?!.-]+)»/);
  if (quoteMatch && quoteMatch[1]) return quoteMatch[1].trim();
  const engOpt = (question.options || []).find((o) => /^[A-Za-z0-9\s,'?!.-]+$/.test(o));
  return engOpt || null;
}

function speakEnglish(text, slow = false) {
  if (!text || !('speechSynthesis' in window)) {
    showToast('Озвучка недоступна на этом устройстве', 'info');
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = slow ? 0.65 : 0.95;
    window.speechSynthesis.speak(u);
  } catch {
    // ignore
  }
}

function haptic(type = 'light') {
  try {
    if (!tg || !tg.HapticFeedback) return;
    if (type === 'success' || type === 'error') {
      tg.HapticFeedback.notificationOccurred(type);
    } else {
      tg.HapticFeedback.impactOccurred(type);
    }
  } catch {
    // ignore
  }
}

function getMascotUrl(user) {
  if (!user) return SKIN_PHOTO_MAP.default;
  if (user.custom_avatar_url) return user.custom_avatar_url;
  return SKIN_PHOTO_MAP[user.active_skin_id] || SKIN_PHOTO_MAP.default;
}

function escapeHtml(str) {
  return String(str || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 2900);
}

const API_BASE = window.LINGOFOX_API_BASE || '';
let renderCloudReady = !window.LINGOFOX_STATIC_HOST;

async function apiFetch(url, options = {}) {
  const isStaticHost = Boolean(window.LINGOFOX_STATIC_HOST && window.LingoOfflineEngine);
  const needsLiveCloud =
    url.startsWith('/api/payments/') ||
    url.startsWith('/api/duels') ||
    url.startsWith('/api/chess/games') ||
    url.startsWith('/api/media/') ||
    url.startsWith('/api/sync/');

  // На GitHub Pages (мгновенный режим 0.2 сек без сна Render!):
  // Все уроки, 9 форматов Duolingo, Шахматы с ботами/уроками, Блиц, Профиль и Промокод работают МГНОВЕННО локально + синхронизируются с облаком!
  if (isStaticHost && !needsLiveCloud) {
    const localRes = window.LingoOfflineEngine.handleLocalApi(url, options);
    if (localRes !== null) {
      if (renderCloudReady && (options.method === 'POST' || url.includes('/complete') || url.includes('/finish'))) {
        syncLocalProgressToRender();
      }
      return localRes;
    }
  }

  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (tg && tg.initData) {
    headers['X-Telegram-Init-Data'] = tg.initData;
  } else {
    headers['X-Demo-User-Id'] = String(state.demoUserId);
  }

  const targetUrl = url.startsWith('http') ? url : `${API_BASE}${url}`;
  try {
    const res = await fetch(targetUrl, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Ошибка сервера (${res.status})`);
    }
    return data;
  } catch (err) {
    if (isStaticHost && !needsLiveCloud) {
      const fallback = window.LingoOfflineEngine.handleLocalApi(url, options);
      if (fallback !== null) return fallback;
    }
    if (isStaticHost && url === '/api/duels' && (!options.method || options.method === 'GET')) {
      return { duels: [] };
    }
    throw err;
  }
}

let lastCloudSyncAt = 0;
async function syncLocalProgressToRender() {
  if (!window.LINGOFOX_STATIC_HOST || !window.LingoOfflineEngine || !API_BASE) return;
  if (Date.now() - lastCloudSyncAt < 4000) return;
  lastCloudSyncAt = Date.now();
  try {
    const snap = window.LingoOfflineEngine.getSnapshotForServer();
    const headers = { 'Content-Type': 'application/json' };
    if (tg && tg.initData) headers['X-Telegram-Init-Data'] = tg.initData;
    else headers['X-Demo-User-Id'] = String(state.demoUserId);
    await fetch(`${API_BASE}/api/sync/restore`, {
      method: 'POST',
      headers,
      body: JSON.stringify(snap),
    });
  } catch {
    // ignore background sync error
  }
}

function wakeRenderSilentlyInBackground() {
  if (!window.LINGOFOX_STATIC_HOST || !API_BASE) return;
  fetch(`${API_BASE}/health`)
    .then((r) => {
      if (r.ok) {
        renderCloudReady = true;
        syncLocalProgressToRender();
      }
    })
    .catch(() => {});
}

function formatTimer(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function renderStarsIcons(count, total = 3) {
  let html = '<span class="stars-row">';
  for (let i = 0; i < total; i++) {
    html += `<img src="./assets/icon-star.svg" class="mini-star ${i < count ? '' : 'empty'}" alt="" />`;
  }
  return html + '</span>';
}

function updateHud() {
  const u = state.user;
  if (!u) return;
  document.getElementById('hudStreak').textContent = u.streak_days;
  document.getElementById('hudXp').textContent = `${u.xp}`;
  document.getElementById('hudCoins').textContent = u.coins;

  const heartsEl = document.getElementById('hudHearts');
  if (u.is_pro) {
    heartsEl.textContent = 'PRO';
  } else if (u.hearts < u.max_hearts && u.next_heart_in_sec > 0) {
    heartsEl.textContent = `${u.hearts} (${formatTimer(u.next_heart_in_sec)})`;
  } else {
    heartsEl.textContent = `${u.hearts}`;
  }

  const demoBar = document.getElementById('demoBar');
  if (state.config.demo_mode && !(tg && tg.initData)) {
    demoBar.classList.remove('hidden');
    document.getElementById('switchUserBtn').textContent =
      state.demoUserId === 100001 ? 'Игрок: Вы (Демо)' : 'Игрок: Алексей (Друг)';
  } else {
    demoBar.classList.add('hidden');
  }

  const soundIcon = document.getElementById('soundToggleIcon');
  if (soundIcon) {
    soundIcon.src = state.soundOn ? './assets/icon-sound-on.svg' : './assets/icon-sound-off.svg';
  }
  const musicBtn = document.getElementById('musicToggleBtn');
  const musicIcon = document.getElementById('musicToggleIcon');
  if (musicIcon && musicBtn) {
    musicIcon.src = state.musicOn ? './assets/icon-music-on.svg' : './assets/icon-music-off.svg';
    musicBtn.classList.toggle('active', state.musicOn);
  }
}

function startHeartRegenTicker() {
  if (state.heartTimerInterval) clearInterval(state.heartTimerInterval);
  state.heartTimerInterval = setInterval(() => {
    if (!state.user || state.user.is_pro) return;
    if (state.user.hearts < state.user.max_hearts && state.user.next_heart_in_sec > 0) {
      state.user.next_heart_in_sec -= 1;
      updateHud();
      if (state.user.next_heart_in_sec <= 0) refreshUser();
    }
  }, 1000);
}

async function refreshUser() {
  const data = await apiFetch('/api/me');
  state.user = data.user;
  state.config = data.config;
  state.selectedDifficulty = data.user.difficulty || 'beginner';
  updateHud();
}

/* ==================== PERMANENT PROGRESS SYNC (TELEGRAM CLOUDSTORAGE + LOCALSTORAGE) ==================== */
const BACKUP_KEY = 'lingofox_progress_v1';

const CloudBackup = {
  read() {
    return new Promise((resolve) => {
      const fromLocal = () => {
        try {
          const raw = localStorage.getItem(BACKUP_KEY);
          return raw ? JSON.parse(raw) : null;
        } catch {
          return null;
        }
      };

      if (tg && tg.CloudStorage && typeof tg.CloudStorage.getItem === 'function') {
        try {
          tg.CloudStorage.getItem(BACKUP_KEY, (err, value) => {
            if (!err && value) {
              try {
                return resolve(JSON.parse(value));
              } catch {
                // fallback
              }
            }
            resolve(fromLocal());
          });
          return;
        } catch {
          // fallback
        }
      }
      resolve(fromLocal());
    });
  },

  save() {
    if (!state.user) return;
    const u = state.user;
    const completed = (state.lessons || [])
      .filter((l) => l.completed)
      .map((l) => ({ order_num: l.order_num, stars: l.stars || 3, best_score: l.best_score || 5 }));

    const snapshot = {
      uid: u.telegram_id,
      xp: u.xp || 0,
      weekly_xp: u.weekly_xp || 0,
      coins: u.coins || 150,
      streak_days: u.streak_days || 0,
      blitz_best_score: u.blitz_best_score || 0,
      chess_wins: u.chess_wins || 0,
      difficulty: u.difficulty || 'beginner',
      active_skin_id: u.active_skin_id || 'default',
      unlocked_skins: u.unlocked_skins || ['default'],
      pro_until: u.pro_until || null,
      completed_lessons: completed,
      saved_at: Date.now(),
    };

    const json = JSON.stringify(snapshot);
    try {
      localStorage.setItem(BACKUP_KEY, json);
    } catch {
      // ignore
    }
    if (tg && tg.CloudStorage && typeof tg.CloudStorage.setItem === 'function') {
      try {
        tg.CloudStorage.setItem(BACKUP_KEY, json);
      } catch {
        // ignore
      }
    }
  },

  async restoreIfNeeded() {
    if (!state.user) return false;
    const snap = await this.read();
    if (!snap || (snap.uid && Number(snap.uid) !== Number(state.user.telegram_id))) return false;

    const serverCompleted = (state.lessons || []).filter((l) => l.completed).length;
    const snapCompleted = Array.isArray(snap.completed_lessons) ? snap.completed_lessons.length : 0;
    const snapHasMore =
      snapCompleted > serverCompleted ||
      (snap.xp || 0) > (state.user.xp || 0) ||
      (snap.pro_until && (!state.user.pro_until || Date.parse(snap.pro_until) > Date.parse(state.user.pro_until)));

    if (!snapHasMore) return false;

    try {
      await apiFetch('/api/sync/restore', {
        method: 'POST',
        body: JSON.stringify(snap),
      });
      return true;
    } catch {
      return false;
    }
  },
};

async function loadAllData({ skipBackupSave = false } = {}) {
  const [meRes, lessonsRes, shopRes, lbRes, duelsRes] = await Promise.all([
    apiFetch('/api/me'),
    apiFetch('/api/lessons'),
    apiFetch('/api/shop'),
    apiFetch('/api/leaderboard'),
    apiFetch('/api/duels'),
  ]);
  state.user = meRes.user;
  state.config = meRes.config;
  state.selectedDifficulty = meRes.user.difficulty || 'beginner';
  state.lessons = lessonsRes.lessons;
  state.shopItems = shopRes.items;
  state.myGifts = shopRes.gifts || [];
  state.leaderboard = lbRes.leaderboard;
  state.myRank = lbRes.my_rank;
  state.duels = duelsRes.duels;
  updateHud();
  renderCurrentTab();
  if (!skipBackupSave) CloudBackup.save();
}

function renderCurrentTab() {
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === state.activeTab);
  });

  if (state.activeTab === 'learn') renderLearnTab();
  else if (state.activeTab === 'modes') renderModesTab();
  else if (state.activeTab === 'leaderboard') renderLeaderboardTab();
  else if (state.activeTab === 'shop') renderShopTab();
  else if (state.activeTab === 'profile') renderProfileTab();
}

async function selectDifficulty(diff) {
  if (state.selectedDifficulty === diff) return;
  state.selectedDifficulty = diff;
  SoundFX.play('levelSwitch');
  haptic('medium');
  renderLearnTab();
  try {
    const res = await apiFetch('/api/profile/difficulty', {
      method: 'POST',
      body: JSON.stringify({ difficulty: diff }),
    });
    state.user = res.user;
    showToast(`Выбран уровень: ${DIFFICULTY_META[diff].label} (${DIFFICULTY_META[diff].cefr})`, 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* ==================== TAB 1: LEARN (DIFFICULTY + REAL PHOTOS) ==================== */
function renderLearnTab() {
  const u = state.user;
  const activeDiff = state.selectedDifficulty || 'beginner';
  const diffMeta = DIFFICULTY_META[activeDiff] || DIFFICULTY_META.beginner;

  const filteredLessons = state.lessons.filter((l) => l.level_num === diffMeta.levelNum);
  const completedCount = state.lessons.filter((l) => l.completed).length;
  const dailyGoalPct = Math.min(100, Math.round(((u.weekly_xp % 100) / 100) * 100) || (u.weekly_xp >= 100 ? 100 : 12));

  const cardsHtml = filteredLessons
    .map((l, idx) => {
      const isCurrent = l.unlocked && !l.completed;
      const cls = l.completed ? 'completed' : isCurrent ? 'current' : 'locked';
      const cta = l.completed
        ? `<div class="lesson-cta done"><img src="./assets/icon-check.svg" alt="Пройдено" /></div>`
        : l.unlocked
          ? `<div class="lesson-cta go"><img src="./assets/icon-play.svg" alt="Играть" /></div>`
          : `<div class="lesson-cta lock"><img src="./assets/icon-lock.svg" alt="Закрыто" /></div>`;
      const qCount = l.question_count || 8;

      return `
        <div class="lesson-card ${cls}" data-lesson-id="${l.id}" data-unlocked="${l.unlocked}">
          ${isCurrent ? '<div class="start-float-badge">СТАРТ</div>' : ''}
          <img src="${escapeHtml(l.cover_url)}" alt="${escapeHtml(l.title)}" class="lesson-cover" />
          <div class="lesson-meta">
            <h3>${idx + 1}. ${escapeHtml(l.title)}</h3>
            <p>${escapeHtml(l.subtitle)}</p>
            <div class="lesson-tags">
              <span class="tag-xp">+${l.xp_reward} XP</span>
              ${l.completed ? renderStarsIcons(l.stars, 3) : `<span style="color:var(--text-muted)">${qCount} заданий</span>`}
            </div>
          </div>
          ${cta}
        </div>
      `;
    })
    .join('');

  const main = document.getElementById('mainContent');
  main.innerHTML = `
    <div class="hero-banner">
      <img src="./assets/photos/hero-study.jpg" alt="LingoFox" class="hero-cover-img" />
      <div class="hero-overlay-body">
        <img src="${escapeHtml(getMascotUrl(u))}" alt="Линго" class="hero-mascot" />
        <div class="hero-info">
          <h2>Привет, ${escapeHtml(u.first_name)}!${u.is_pro ? '<span class="pro-pill">PRO</span>' : ''}</h2>
          <p>Уровень: <b>${diffMeta.label} (${diffMeta.cefr})</b> • Пройдено: <b>${completedCount}/${state.lessons.length}</b></p>
          <div class="daily-goal-wrap" title="Прогресс до следующей награды">
            <div class="daily-goal-fill" style="width:${dailyGoalPct}%"></div>
          </div>
        </div>
      </div>
    </div>

    <div class="difficulty-switcher" role="tablist" aria-label="Выбор уровня сложности">
      <button class="diff-btn beginner ${activeDiff === 'beginner' ? 'active' : ''}" data-diff="beginner">
        <strong>Новичок</strong>
        <span>A1–A2</span>
      </button>
      <button class="diff-btn intermediate ${activeDiff === 'intermediate' ? 'active' : ''}" data-diff="intermediate">
        <strong>Средний</strong>
        <span>B1–B2</span>
      </button>
      <button class="diff-btn pro ${activeDiff === 'pro' ? 'active' : ''}" data-diff="pro">
        <strong>Профи</strong>
        <span>C1</span>
      </button>
    </div>

    <section class="level-section">
      <div class="level-header lvl-${diffMeta.levelNum}">
        <span>${diffMeta.label} • ${diffMeta.cefr}</span>
        <span class="level-pill">${filteredLessons.filter((x) => x.completed).length} / ${filteredLessons.length}</span>
      </div>
      <div class="path-nodes">${cardsHtml}</div>
    </section>
  `;

  main.querySelectorAll('.diff-btn').forEach((btn) => {
    btn.addEventListener('click', () => selectDifficulty(btn.dataset.diff));
  });

  main.querySelectorAll('.lesson-card').forEach((card) => {
    card.addEventListener('click', () => {
      if (card.dataset.unlocked !== 'true') {
        SoundFX.play('wrong');
        showToast('Сначала пройдите предыдущий урок этого уровня', 'error');
        haptic('error');
        return;
      }
      SoundFX.play('click');
      startLesson(Number(card.dataset.lessonId));
    });
  });
}

/* ==================== TAB 2: GAME MODES ==================== */
function renderModesTab() {
  const u = state.user;
  const duelsHtml = state.duels.length
    ? state.duels
        .map((d) => {
          const isMine = d.challenger_id === u.telegram_id;
          let actionBtn = '';
          if (d.status === 'waiting' && !isMine) {
            actionBtn = `<button class="btn btn-blue btn-sm accept-duel-btn" data-id="${d.id}" style="width:auto">Принять</button>`;
          } else if (d.status === 'waiting' && isMine) {
            actionBtn = `<button class="btn btn-outline btn-sm share-duel-btn" data-id="${d.id}" style="width:auto">Ссылка</button>`;
          } else if (d.status === 'finished') {
            const winText =
              d.winner_id === u.telegram_id ? 'Победа' : d.winner_id ? 'Поражение' : 'Ничья';
            actionBtn = `<span style="font-weight:900;font-size:13px;color:${
              d.winner_id === u.telegram_id ? 'var(--green-dark)' : 'var(--text-muted)'
            }">${winText}</span>`;
          }

          return `
            <div class="duel-row">
              <div class="duel-row-info">
                <strong>#${escapeHtml(d.id)} • ${escapeHtml(d.challenger_name)}${
                  d.opponent_name ? ' vs ' + escapeHtml(d.opponent_name) : ''
                }</strong>
                <span>${
                  d.status === 'finished'
                    ? `Счёт: ${d.challenger_score} : ${d.opponent_score}`
                    : `Результат автора: ${d.challenger_score ?? 0}/5`
                }</span>
                <span class="duel-badge ${d.status}">${
                  d.status === 'finished' ? 'Завершена' : 'Ждёт соперника'
                }</span>
              </div>
              ${actionBtn}
            </div>
          `;
        })
        .join('')
    : '<p style="margin:6px 0 0;font-size:13px;color:var(--text-muted);font-weight:700">Пока нет дуэлей — создайте первый вызов и отправьте ссылку другу в Telegram!</p>';

  const main = document.getElementById('mainContent');
  main.innerHTML = `
    <h2 class="section-title"><img src="./assets/nav-modes.svg" class="title-icon" alt="" /> Игровые режимы</h2>

    <div class="card mode-card">
      <div class="mode-top">
        <img src="./assets/icon-chess.svg" class="mode-icon" style="background:linear-gradient(135deg,#dcfce7,#bbf7d0)" alt="Шахматы" />
        <div>
          <h3>Шахматный клуб LingoFox</h3>
          <p><b>6 уровней обучения</b>, <b>5 ботов (ELO 400–2000)</b>, <b>онлайн-партии с друзьями</b> и плавные анимации ходов! Побед: <b>${u.chess_wins || 0}</b></p>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:7px">
        <button id="chessLearnBtn" class="btn btn-green btn-sm">Учиться</button>
        <button id="chessBotsBtn" class="btn btn-orange btn-sm">Боты (5)</button>
        <button id="chessPvpBtn" class="btn btn-blue btn-sm">С людьми</button>
      </div>
    </div>

    <div class="card mode-card">
      <div class="mode-top">
        <img src="./assets/icon-blitz.svg" class="mode-icon blitz" alt="Блиц" />
        <div>
          <h3>Блиц на время (60 сек)</h3>
          <p>Отвечайте максимально быстро! Копите комбо и зарабатывайте бонусный XP. Сердечки не тратятся. Рекорд: <b>${u.blitz_best_score}</b></p>
        </div>
      </div>
      <button id="startBlitzBtn" class="btn btn-orange">
        <img src="./assets/icon-blitz.svg" class="btn-icon" alt="" /> Начать Блиц
      </button>
    </div>

    <div class="card mode-card">
      <div class="mode-top">
        <img src="./assets/icon-target.svg" class="mode-icon mistakes" alt="Ошибки" />
        <div>
          <h3>Тренировка ошибок (${u.mistakes_count})</h3>
          <p>Исправьте вопросы, в которых ошиблись ранее, и восстановите <b>+1 сердечко</b> бесплатно!</p>
        </div>
      </div>
      <button id="startMistakesBtn" class="btn btn-green" ${u.mistakes_count === 0 ? 'disabled' : ''}>
        <img src="./assets/icon-heart.svg" class="btn-icon" alt="" />
        ${u.mistakes_count > 0 ? `Разобрать ошибки (${u.mistakes_count})` : 'Ошибок пока нет — всё идеально!'}
      </button>
    </div>

    <div class="card mode-card">
      <div class="mode-top">
        <img src="./assets/icon-duel.svg" class="mode-icon duel" alt="Дуэль" />
        <div>
          <h3>Дуэль с друзьями</h3>
          <p>Пройдите 5 случайных вопросов и отправьте ссылку другу в Telegram — победитель получит +60 XP и 40 монет!</p>
        </div>
      </div>
      <button id="createDuelBtn" class="btn btn-blue">
        <img src="./assets/icon-duel.svg" class="btn-icon" alt="" /> Создать вызов
      </button>
      <div class="duel-list">${duelsHtml}</div>
    </div>
  `;

  document.getElementById('chessLearnBtn').addEventListener('click', () => {
    SoundFX.play('click');
    window.LingoChess.openChessHub('learn');
  });
  document.getElementById('chessBotsBtn').addEventListener('click', () => {
    SoundFX.play('click');
    window.LingoChess.openChessHub('bots');
  });
  document.getElementById('chessPvpBtn').addEventListener('click', () => {
    SoundFX.play('click');
    window.LingoChess.openChessHub('pvp');
  });
  document.getElementById('startBlitzBtn').addEventListener('click', () => {
    SoundFX.play('click');
    startBlitzMode();
  });
  document.getElementById('startMistakesBtn').addEventListener('click', () => {
    SoundFX.play('click');
    startMistakesMode();
  });
  document.getElementById('createDuelBtn').addEventListener('click', () => {
    SoundFX.play('click');
    startNewDuel();
  });

  main.querySelectorAll('.accept-duel-btn').forEach((btn) => {
    btn.addEventListener('click', () => acceptDuel(btn.dataset.id));
  });
  main.querySelectorAll('.share-duel-btn').forEach((btn) => {
    btn.addEventListener('click', () => openDuelShareModal(btn.dataset.id));
  });
}

/* ==================== TAB 3: LEADERBOARD (PODIUM) ==================== */
function renderLeaderboardTab() {
  const top3 = state.leaderboard.slice(0, 3);
  const rest = state.leaderboard.slice(3);

  const getAvatar = (p) => p.custom_avatar_url || SKIN_PHOTO_MAP[p.active_skin_id] || SKIN_PHOTO_MAP.default;

  const podiumOrder = [
    { item: top3[1], cls: 'second', num: 2 },
    { item: top3[0], cls: 'first', num: 1 },
    { item: top3[2], cls: 'third', num: 3 },
  ];

  const podiumHtml =
    top3.length >= 3
      ? `
      <div class="podium">
        ${podiumOrder
          .map(
            ({ item, cls, num }) => `
            <div class="podium-slot ${cls}">
              <div class="podium-avatar-wrap">
                ${num === 1 ? '<img src="./assets/icon-crown.svg" class="podium-crown" alt="" />' : ''}
                <img src="${escapeHtml(getAvatar(item))}" class="podium-avatar" alt="" />
              </div>
              <div class="podium-name">${escapeHtml(item.first_name)}</div>
              <div class="podium-xp">${item.weekly_xp} XP</div>
              <div class="podium-block">${num}</div>
            </div>
          `
          )
          .join('')}
      </div>
    `
      : '';

  const rowsSource = top3.length >= 3 ? rest : state.leaderboard;
  const rowsHtml = rowsSource
    .map((p) => {
      return `
        <div class="lb-row ${p.is_me ? 'me' : ''}">
          <div class="lb-rank">#${p.rank}</div>
          <img src="${escapeHtml(getAvatar(p))}" alt="" class="lb-avatar" />
          <div class="lb-info">
            <div class="lb-name">${escapeHtml(p.first_name)}${p.is_me ? ' (Вы)' : ''}${
              p.is_pro ? '<span class="pro-pill">PRO</span>' : ''
            }</div>
            <div class="lb-sub">
              <img src="./assets/icon-flame.svg" alt="" /> Стрик: ${p.streak_days} дн. • Всего ${p.xp} XP
            </div>
          </div>
          <div class="lb-xp">${p.weekly_xp} XP</div>
        </div>
      `;
    })
    .join('');

  document.getElementById('mainContent').innerHTML = `
    <h2 class="section-title"><img src="./assets/nav-leaderboard.svg" class="title-icon" alt="" /> Изумрудная лига</h2>
    <div class="card" style="background:linear-gradient(135deg,#fef3c7,#fde68a);border-color:#f59e0b;margin-bottom:14px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
        <div>
          <strong style="font-size:16px">Ваше место в лиге: #${state.myRank}</strong>
          <div style="font-size:12.5px;font-weight:700;color:#78350f">Зарабатывайте XP в уроках, блице и дуэлях, чтобы попасть на пьедестал!</div>
        </div>
        <img src="./assets/icon-crown.svg" style="width:44px;height:44px;flex-shrink:0" alt="" />
      </div>
    </div>
    ${podiumHtml}
    ${rowsHtml}
  `;
}

/* ==================== TAB 4: SHOP (MONTH 125⭐ / YEAR 990⭐ + GIFT TO FRIEND) ==================== */
function renderShopTab() {
  const u = state.user;
  const items = state.shopItems;
  if (!items.length) return;

  const selectedPlan = items.find((x) => x.code === state.selectedPlanCode) || items[0];
  const isGift = state.shopGiftMode;

  const plansHtml = items
    .map((p) => {
      const active = p.code === selectedPlan.code;
      return `
        <button type="button" class="plan-tile ${active ? 'active' : ''}" data-code="${p.code}">
          ${p.badge ? `<span class="plan-badge">${escapeHtml(p.badge)}</span>` : ''}
          <strong>${escapeHtml(p.periodLabel)}</strong>
          <div class="plan-price">
            <img src="./assets/icon-star.svg" alt="" />
            <span>${p.stars} Stars</span>
          </div>
        </button>
      `;
    })
    .join('');

  const perksHtml = (selectedPlan.perks || [])
    .map(
      (perk) => `
      <div style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:800;padding:5px 0">
        <img src="./assets/icon-check.svg" style="width:18px;height:18px;background:var(--green);border-radius:50%;padding:3px;flex-shrink:0" alt="" />
        <span>${escapeHtml(perk)}</span>
      </div>
    `
    )
    .join('');

  const giftsListHtml = state.myGifts.length
    ? `
      <div class="card">
        <h3 style="margin:0 0 10px;font-size:16px;font-weight:900">Ваши подарочные сертификаты</h3>
        <div class="duel-list">
          ${state.myGifts
            .map((g) => {
              const period = g.days >= 365 ? '1 год (365 дн.)' : `${g.days} дн.`;
              const statusBadge =
                g.status === 'claimed'
                  ? `<span class="duel-badge finished">Активирован${g.recipient_name ? ': ' + escapeHtml(g.recipient_name) : ''}</span>`
                  : `<span class="duel-badge waiting">Ждёт получателя</span>`;
              const shareBtn =
                g.status === 'available'
                  ? `<button class="btn btn-blue btn-sm share-gift-btn" data-url="${escapeHtml(g.gift_url)}" data-days="${g.days}" style="width:auto">Отправить</button>`
                  : '';
              return `
                <div class="duel-row">
                  <div class="duel-row-info">
                    <strong>LingoFox PRO • ${period}</strong>
                    ${statusBadge}
                  </div>
                  ${shareBtn}
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `
    : '';

  const main = document.getElementById('mainContent');
  main.innerHTML = `
    <h2 class="section-title"><img src="./assets/icon-crown.svg" class="title-icon" alt="" /> Подписка LingoFox PRO</h2>

    <div class="gift-toggle">
      <button type="button" class="gift-toggle-btn ${!isGift ? 'active' : ''}" data-gift="0">Для себя</button>
      <button type="button" class="gift-toggle-btn ${isGift ? 'active' : ''}" data-gift="1">Подарить другу</button>
    </div>

    <div class="card" style="background:linear-gradient(180deg,#fffbeb 0%,#ffffff 55%);border-color:#f59e0b;border-bottom-color:#d97706;padding:18px 16px">
      <div style="text-align:center;margin-bottom:14px">
        <img src="./assets/icon-crown.svg" style="width:60px;height:60px;margin-bottom:4px" alt="PRO" />
        <h3 style="margin:0 0 4px;font-size:19px;font-weight:900">
          ${isGift ? 'Подарите LingoFox PRO другу' : 'Выберите срок подписки'}
        </h3>
        <p style="margin:0;font-size:12.5px;font-weight:700;color:var(--text-muted)">
          ${
            !isGift && u.is_pro
              ? `Активна до <b>${new Date(u.pro_until).toLocaleDateString('ru-RU')}</b> • При продлении дни суммируются`
              : isGift
                ? 'Укажите @username друга или отправьте готовую подарочную ссылку в Telegram'
                : 'Подписка действует ровно выбранный срок (30 дней или 1 год)'
          }
        </p>
      </div>

      <div class="plans-grid">${plansHtml}</div>

      ${
        isGift
          ? `<div style="margin-bottom:14px">
               <input
                 type="text"
                 id="giftRecipientInput"
                 class="select-input"
                 placeholder="@username друга (необязательно — иначе выдадим ссылку)"
               />
             </div>`
          : ''
      }

      <div style="background:var(--surface);border:2px solid #fde68a;border-radius:16px;padding:10px 13px;margin-bottom:15px">
        ${perksHtml}
      </div>

      <button class="btn btn-stars buy-stars-btn" data-code="${selectedPlan.code}" style="font-size:15.5px;padding:14px 16px">
        <img src="./assets/icon-star.svg" class="btn-icon" alt="" />
        ${
          isGift
            ? `Подарить (${selectedPlan.days >= 365 ? '1 год' : '1 месяц'}) — ${selectedPlan.stars} Stars`
            : `${u.is_pro ? 'Продлить' : 'Купить'} (${selectedPlan.days >= 365 ? '1 год' : '1 месяц'}) — ${selectedPlan.stars} Stars`
        }
      </button>
    </div>

    ${giftsListHtml}

    <div class="card">
      <h3 style="margin:0 0 10px;font-size:16px;font-weight:900">Звук и музыка</h3>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <button id="profileMusicToggleBtn" class="btn ${state.musicOn ? 'btn-green' : 'btn-outline'} btn-sm">
          <img src="${state.musicOn ? './assets/icon-music-on.svg' : './assets/icon-music-off.svg'}" class="btn-icon" alt="" />
          Музыка: ${state.musicOn ? 'ВКЛ' : 'ВЫКЛ'}
        </button>
        <button id="profileSoundToggleBtn" class="btn ${state.soundOn ? 'btn-blue' : 'btn-outline'} btn-sm">
          <img src="${state.soundOn ? './assets/icon-sound-on.svg' : './assets/icon-sound-off.svg'}" class="btn-icon" alt="" />
          Звуки: ${state.soundOn ? 'ВКЛ' : 'ВЫКЛ'}
        </button>
      </div>
    </div>

    <div class="card" style="background:linear-gradient(135deg,#fffbeb,#fef3c7);border-color:#f59e0b">
      <h3 style="margin:0 0 6px;font-size:16px;font-weight:900">Активировать промокод PRO</h3>
      <p style="margin:0 0 10px;font-size:12.5px;font-weight:700;color:#78350f">
        Есть секретный промокод? Введите его ниже (или отправьте прямо в чат боту):
      </p>
      <div style="display:flex;gap:8px">
        <input type="text" id="ownerProCodeInput" class="select-input" placeholder="Например: /туки туки" />
        <button id="redeemOwnerProBtn" class="btn btn-stars btn-sm" style="width:auto;white-space:nowrap">Активировать</button>
      </div>
      <div id="promoStatusMsg" style="margin-top:8px;font-size:12.5px;font-weight:800;color:${u.is_pro ? 'var(--green-dark)' : 'var(--text-muted)'}">
        ${u.is_pro ? `✅ PRO уже активен до ${new Date(u.pro_until).toLocaleDateString('ru-RU')}` : ''}
      </div>
    </div>

    <div class="referral-card">
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px">
        <img src="./assets/icon-crown.svg" style="width:46px;height:46px;flex-shrink:0" alt="" />
        <div>
          <h3 style="margin:0 0 3px;font-size:16px;font-weight:900">Пригласи друга = +7 дней PRO обоим!</h3>
          <p style="margin:0;font-size:12.5px;font-weight:700;color:#1e3a8a">
            Отправь свою ссылку другу — когда он зайдёт в бота, <b>вы оба получите LingoFox PRO на неделю бесплатно</b>! Приглашено друзей: <b>${u.referrals_count || 0}</b>
          </p>
        </div>
      </div>
      <button id="shareReferralShopBtn" class="btn btn-blue btn-sm">
        <img src="./assets/icon-share.svg" class="btn-icon" alt="" /> Пригласить друга (+7 дней PRO)
      </button>
    </div>
  `;

  document.getElementById('shareReferralShopBtn').addEventListener('click', shareReferralLink);

  main.querySelectorAll('.gift-toggle-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.shopGiftMode = btn.dataset.gift === '1';
      SoundFX.play('click');
      renderShopTab();
    });
  });

  main.querySelectorAll('.plan-tile').forEach((tile) => {
    tile.addEventListener('click', () => {
      state.selectedPlanCode = tile.dataset.code;
      SoundFX.play('levelSwitch');
      renderShopTab();
    });
  });

  main.querySelector('.buy-stars-btn').addEventListener('click', () => {
    const input = document.getElementById('giftRecipientInput');
    const recipientUsername = input ? input.value.trim() : '';
    handleStarsPurchase(selectedPlan.code, { isGift: state.shopGiftMode, recipientUsername });
  });

  main.querySelectorAll('.share-gift-btn').forEach((btn) => {
    btn.addEventListener('click', () => shareGiftLink(btn.dataset.url, Number(btn.dataset.days || 30)));
  });
}

function shareReferralLink() {
  const refUrl = state.config.referral_url || `https://t.me/${state.config.bot_username}?start=ref_${state.user.telegram_id}`;
  SoundFX.play('click');
  if (tg && tg.openTelegramLink && tg.initData) {
    const share = `https://t.me/share/url?url=${encodeURIComponent(refUrl)}&text=${encodeURIComponent(
      'Заходи в LingoFox — обучающую игру в стиле Duolingo с блицем и шахматами! По моей ссылке мы оба получим PRO на 7 дней бесплатно!'
    )}`;
    tg.openTelegramLink(share);
  } else {
    navigator.clipboard.writeText(refUrl).catch(() => {});
    showToast('Реферальная ссылка скопирована! Отправьте другу в Telegram', 'success');
  }
}

function shareGiftLink(giftUrl, days) {
  const period = days >= 365 ? '1 год' : '1 месяц';
  if (tg && tg.openTelegramLink && tg.initData) {
    const share = `https://t.me/share/url?url=${encodeURIComponent(giftUrl)}&text=${encodeURIComponent(
      `Дарю тебе подписку LingoFox PRO на ${period}! Нажми на ссылку, чтобы активировать.`
    )}`;
    tg.openTelegramLink(share);
  } else {
    navigator.clipboard.writeText(giftUrl).catch(() => {});
    showToast('Подарочная ссылка скопирована!', 'success');
  }
}

/* ==================== TAB 5: PROFILE & CUSTOM PHOTOS ==================== */
function renderProfileTab() {
  const u = state.user;
  const diffMeta = DIFFICULTY_META[u.difficulty || 'beginner'] || DIFFICULTY_META.beginner;
  const allSkins = [
    { id: 'default', label: 'Линго' },
    { id: 'astronaut', label: 'Космос' },
    { id: 'wizard', label: 'Маг' },
    { id: 'cyber', label: 'Кибер' },
  ];

  const skinsHtml = allSkins
    .map((s) => {
      const unlocked = u.unlocked_skins.includes(s.id);
      const active = !u.custom_avatar_url && u.active_skin_id === s.id;
      return `
        <div class="skin-tile ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-skin="${s.id}" data-unlocked="${unlocked}">
          <img src="${SKIN_PHOTO_MAP[s.id]}" alt="${s.label}" />
          <span>${s.label}</span>
        </div>
      `;
    })
    .join('');

  const badgesHtml = (u.badges || [])
    .map(
      (b) => `
      <div class="badge-tile ${b.unlocked ? '' : 'locked'}">
        <img src="${escapeHtml(b.icon)}" alt="" />
        <strong>${escapeHtml(b.title)}</strong>
        <small>${escapeHtml(b.desc)}</small>
      </div>
    `
    )
    .join('');

  const lessonOptions = state.lessons
    .map((l) => `<option value="${l.id}">Урок ${l.order_num}: ${escapeHtml(l.title)}</option>`)
    .join('');

  const purchasesHtml = (u.purchases || []).length
    ? u.purchases
        .map(
          (p) => `
          <div style="display:flex;justify-content:space-between;font-size:12.5px;font-weight:700;padding:7px 0;border-bottom:1px solid var(--border)">
            <span><b>${escapeHtml(p.item_code)}</b> (${p.currency === 'XTR' ? 'Stars' : 'Монеты'}: ${p.amount})</span>
            <span style="color:var(--text-muted)">${new Date(p.created_at).toLocaleDateString('ru-RU')}</span>
          </div>
        `
        )
        .join('')
    : '<p style="font-size:12.5px;color:var(--text-muted);font-weight:700;margin:0">Покупок пока не было.</p>';

  const main = document.getElementById('mainContent');
  main.innerHTML = `
    <div class="card profile-header">
      <img src="${escapeHtml(getMascotUrl(u))}" alt="Аватар" class="profile-avatar" />
      <h2 style="margin:0 0 4px;font-weight:900">${escapeHtml(u.first_name)}${u.is_pro ? '<span class="pro-pill">PRO</span>' : ''}</h2>
      <div style="font-size:13px;font-weight:700;color:var(--text-muted)">
        Уровень: <b>${diffMeta.label} (${diffMeta.cefr})</b> • Заморозок стрика: <b>${u.streak_freezes}</b>
      </div>
    </div>

    <div class="stats-grid">
      <div class="stat-box"><img src="./assets/icon-star.svg" alt="" /><div><div class="num">${u.xp}</div><div class="lbl">Всего XP</div></div></div>
      <div class="stat-box"><img src="./assets/icon-flame.svg" alt="" /><div><div class="num">${u.streak_days}</div><div class="lbl">Стрик (дней)</div></div></div>
      <div class="stat-box"><img src="./assets/icon-blitz.svg" alt="" /><div><div class="num">${u.blitz_best_score}</div><div class="lbl">Рекорд Блица</div></div></div>
      <div class="stat-box"><img src="./assets/icon-duel.svg" alt="" /><div><div class="num">${u.duels_won}</div><div class="lbl">Побед в дуэлях</div></div></div>
    </div>

    <div class="card">
      <h3 style="margin:0 0 10px;font-size:16px;font-weight:900">Звук и музыка</h3>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <button id="profileMusicToggleBtn" class="btn ${state.musicOn ? 'btn-green' : 'btn-outline'} btn-sm">
          <img src="${state.musicOn ? './assets/icon-music-on.svg' : './assets/icon-music-off.svg'}" class="btn-icon" alt="" />
          Музыка: ${state.musicOn ? 'ВКЛ' : 'ВЫКЛ'}
        </button>
        <button id="profileSoundToggleBtn" class="btn ${state.soundOn ? 'btn-blue' : 'btn-outline'} btn-sm">
          <img src="${state.soundOn ? './assets/icon-sound-on.svg' : './assets/icon-sound-off.svg'}" class="btn-icon" alt="" />
          Звуки: ${state.soundOn ? 'ВКЛ' : 'ВЫКЛ'}
        </button>
      </div>
    </div>

    <div class="card" style="background:linear-gradient(135deg,#fffbeb,#fef3c7);border-color:#f59e0b">
      <h3 style="margin:0 0 6px;font-size:16px;font-weight:900">Активировать промокод PRO</h3>
      <p style="margin:0 0 10px;font-size:12.5px;font-weight:700;color:#78350f">
        Есть секретный промокод? Введите его ниже (или отправьте прямо в чат боту):
      </p>
      <div style="display:flex;gap:8px">
        <input type="text" id="ownerProCodeInput" class="select-input" placeholder="Например: /туки туки" />
        <button id="redeemOwnerProBtn" class="btn btn-stars btn-sm" style="width:auto;white-space:nowrap">Активировать</button>
      </div>
      <div id="promoStatusMsg" style="margin-top:8px;font-size:12.5px;font-weight:800;color:${u.is_pro ? 'var(--green-dark)' : 'var(--text-muted)'}">
        ${u.is_pro ? `✅ PRO уже активен до ${new Date(u.pro_until).toLocaleDateString('ru-RU')}` : ''}
      </div>
    </div>

    <div class="referral-card">
      <h3 style="margin:0 0 5px;font-size:16px;font-weight:900">Пригласи друга — оба получите PRO на неделю!</h3>
      <p style="margin:0 0 10px;font-size:12.5px;font-weight:700;color:#1e3a8a">
        Приглашено друзей: <b>${u.referrals_count || 0}</b> • За каждого нового друга и вы, и друг получаете <b>+7 дней LingoFox PRO</b>!
      </p>
      <button id="shareReferralProfileBtn" class="btn btn-blue btn-sm">
        <img src="./assets/icon-share.svg" class="btn-icon" alt="" /> Поделиться ссылкой (+7 дней PRO)
      </button>
    </div>

    <div class="card">
      <h3 style="margin:0 0 10px;font-size:16px;font-weight:900">Скины маскота Линго</h3>
      <div class="skins-grid">${skinsHtml}</div>
    </div>

    <div class="card">
      <h3 style="margin:0 0 6px;font-size:16px;font-weight:900">Свои фото и обложки</h3>
      <p style="margin:0 0 10px;font-size:12.5px;font-weight:700;color:var(--text-muted)">
        Загрузите своё фото (PNG / JPG / WebP) — оно сохранится на сервере и сразу обновится в игре!
      </p>
      <div class="upload-row">
        <label class="btn btn-blue btn-sm" style="cursor:pointer">
          <img src="./assets/icon-upload.svg" class="btn-icon" alt="" /> Загрузить своё фото профиля
          <input type="file" id="avatarUploadInput" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden />
        </label>
        <div style="display:flex;gap:8px;align-items:center">
          <select id="coverLessonSelect" class="select-input">${lessonOptions}</select>
          <label class="btn btn-outline btn-sm" style="width:auto;white-space:nowrap;cursor:pointer">
            Обложка
            <input type="file" id="coverUploadInput" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden />
          </label>
        </div>
      </div>
    </div>

    <div class="card">
      <h3 style="margin:0 0 10px;font-size:16px;font-weight:900">Награды и достижения</h3>
      <div class="badges-grid">${badgesHtml}</div>
    </div>

    <div class="card">
      <h3 style="margin:0 0 8px;font-size:16px;font-weight:900">История покупок</h3>
      ${purchasesHtml}
    </div>
  `;

  document.getElementById('profileMusicToggleBtn').addEventListener('click', () => {
    toggleMusic();
    renderProfileTab();
  });
  document.getElementById('profileSoundToggleBtn').addEventListener('click', () => {
    toggleSound();
    renderProfileTab();
  });

  const redeemBtn = document.getElementById('redeemOwnerProBtn');
  if (redeemBtn) {
    redeemBtn.addEventListener('click', async () => {
      const code = (document.getElementById('ownerProCodeInput').value || '').trim();
      const statusEl = document.getElementById('promoStatusMsg');
      if (!code) {
        if (statusEl) {
          statusEl.style.color = 'var(--red-dark)';
          statusEl.textContent = '❌ Сначала введите промокод';
        }
        showToast('Введите промокод', 'error');
        return;
      }
      try {
        const res = await apiFetch('/api/profile/redeem-owner-code', {
          method: 'POST',
          body: JSON.stringify({ code }),
        });
        state.user = res.user;
        SoundFX.play('stars');
        launchConfetti();
        if (statusEl) {
          statusEl.style.color = 'var(--green-dark)';
          statusEl.textContent = `✅ Промокод активирован! PRO на ${res.days} дней!`;
        }
        showToast(`✅ Промокод активирован! PRO на ${res.days} дней!`, 'success');
        await loadAllData();
      } catch (err) {
        SoundFX.play('wrong');
        if (statusEl) {
          statusEl.style.color = 'var(--red-dark)';
          statusEl.textContent = `❌ ${err.message}`;
        }
        showToast(err.message, 'error');
      }
    });
  }

  document.getElementById('shareReferralProfileBtn').addEventListener('click', shareReferralLink);

  main.querySelectorAll('.skin-tile').forEach((tile) => {
    tile.addEventListener('click', async () => {
      if (tile.dataset.unlocked !== 'true') {
        SoundFX.play('click');
        showToast('Все скины открываются с подпиской LingoFox PRO!', 'info');
        return;
      }
      try {
        const res = await apiFetch('/api/profile/equip-skin', {
          method: 'POST',
          body: JSON.stringify({ skin_id: tile.dataset.skin }),
        });
        state.user = res.user;
        SoundFX.play('coin');
        showToast('Образ профиля обновлён!', 'success');
        renderProfileTab();
      } catch (e) {
        showToast(e.message, 'error');
      }
    });
  });

  document.getElementById('avatarUploadInput').addEventListener('change', (e) => {
    handleImageUpload(e.target.files[0], 'avatar');
  });
  document.getElementById('coverUploadInput').addEventListener('change', (e) => {
    const lessonId = Number(document.getElementById('coverLessonSelect').value);
    handleImageUpload(e.target.files[0], 'lesson_cover', lessonId);
  });
}

function handleImageUpload(file, target, lessonId = 0) {
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    showToast('Файл должен быть меньше 2 МБ', 'error');
    return;
  }
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      await apiFetch('/api/media/upload', {
        method: 'POST',
        body: JSON.stringify({ target, lesson_id: lessonId, data_url: reader.result }),
      });
      SoundFX.play('stars');
      launchConfetti();
      showToast(target === 'avatar' ? 'Новое фото профиля сохранено!' : 'Обложка урока обновлена!', 'success');
      await loadAllData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };
  reader.readAsDataURL(file);
}

/* ==================== GAME ENGINE: LESSON & MISTAKES ==================== */
async function startLesson(lessonId) {
  try {
    const data = await apiFetch(`/api/lessons/${lessonId}/questions`);
    runQuizSession({
      mode: 'lesson',
      lesson: data.lesson,
      questions: data.questions,
    });
  } catch (err) {
    showToast(err.message, 'error');
    haptic('error');
  }
}

async function startMistakesMode() {
  try {
    const data = await apiFetch('/api/modes/mistakes');
    if (!data.questions.length) {
      showToast('Ошибок нет — вы молодец!', 'success');
      return;
    }
    runQuizSession({
      mode: 'mistakes',
      lesson: { title: 'Тренировка ошибок' },
      questions: data.questions,
    });
  } catch (err) {
    showToast(err.message, 'error');
  }
}

const QTYPE_LABELS = {
  teach: 'Новые слова',
  choice: 'Выбор перевода',
  word_bank: 'Собери фразу',
  fill_blank: 'Пропуск слова',
  match_pairs: 'Найди пару',
  listening: 'Аудирование',
  dialogue: 'Мини-диалог',
  fix_error: 'Исправь ошибку',
  free_text: 'Свободный перевод',
  speak: 'Голосовой ответ',
};

function renderTextWithWordHints(text, wordHints) {
  if (!text) return '';
  if (!wordHints || !Object.keys(wordHints).length) return escapeHtml(text);
  const keys = Object.keys(wordHints);
  return text
    .split(/(\s+)/)
    .map((part) => {
      const clean = part.replace(/[^A-Za-z'-]/g, '');
      const matchedKey = keys.find((k) => k.toLowerCase() === clean.toLowerCase());
      if (matchedKey) {
        return `<span class="word-hint-token" data-word="${escapeHtml(clean)}" data-tr="${escapeHtml(wordHints[matchedKey])}">${escapeHtml(part)}</span>`;
      }
      return escapeHtml(part);
    })
    .join('');
}

function runQuizSession({ mode, lesson, questions }) {
  const sessionKey = mode === 'lesson' && lesson && lesson.id ? `lingofox_lesson_step_${lesson.id}` : null;
  let idx = 0;
  let correctCount = 0;
  let combo = 0;
  let answered = false;

  // Если игрок вышел посередине урока и зашёл снова — продолжаем с того же шага!
  if (sessionKey) {
    try {
      const saved = JSON.parse(localStorage.getItem(sessionKey) || 'null');
      if (saved && saved.idx > 0 && saved.idx < questions.length) {
        idx = saved.idx;
        correctCount = saved.correctCount || 0;
      }
    } catch {
      // ignore
    }
  }

  function saveStepProgress() {
    if (!sessionKey) return;
    try {
      localStorage.setItem(sessionKey, JSON.stringify({ idx, correctCount }));
    } catch {
      // ignore
    }
  }

  function clearStepProgress() {
    if (!sessionKey) return;
    try {
      localStorage.removeItem(sessionKey);
    } catch {
      // ignore
    }
  }

  const overlay = document.getElementById('gameOverlay');
  overlay.classList.remove('hidden');

  function showFeedback(res, q) {
    state.user.hearts = res.hearts;
    const hEl = document.getElementById('gameHearts');
    if (hEl) hEl.textContent = res.is_pro ? 'PRO' : res.hearts;

    const mascot = document.getElementById('quizMascot');
    if (res.correct) {
      correctCount += 1;
      combo += 1;
      if (mascot) mascot.classList.add('happy');
      SoundFX.play('correct', combo);
      haptic('success');
    } else {
      combo = 0;
      if (mascot) mascot.classList.add('sad');
      SoundFX.play('wrong');
      haptic('error');
    }

    const outOfHearts = mode === 'lesson' && !res.is_pro && res.hearts <= 0;
    const title = res.correct
      ? res.almost
        ? 'Засчитано! (небольшая опечатка / пропуск)'
        : combo >= 3
          ? `Супер! Серия x${combo}`
          : 'Верно! Отличная работа'
      : 'Не совсем так';

    const answerHint = !res.correct && res.correct_display
      ? `<div style="margin-bottom:5px;font-weight:900;font-size:13.5px">Правильный ответ: <u>${escapeHtml(res.correct_display)}</u></div>`
      : res.almost && res.correct_display
        ? `<div style="margin-bottom:5px;font-weight:800;font-size:13px">Идеальный вариант: <b>${escapeHtml(res.correct_display)}</b></div>`
        : '';

    const slot = document.getElementById('feedbackSlot');
    slot.innerHTML = `
      <div class="feedback-drawer ${res.correct ? 'correct' : 'wrong'}">
        <div class="feedback-title">${title}</div>
        ${answerHint}
        <p class="feedback-text">${escapeHtml(res.explanation || q.explanation || '')}</p>
        <button id="nextStepBtn" class="btn ${res.correct ? 'btn-green' : 'btn-orange'}">
          ${outOfHearts ? 'Жизни закончились' : idx + 1 < questions.length ? 'Далее →' : 'Завершить урок'}
        </button>
      </div>
    `;

    document.getElementById('nextStepBtn').addEventListener('click', async () => {
      SoundFX.play('click');
      if (outOfHearts) {
        overlay.classList.add('hidden');
        await loadAllData();
        openModal(`
          <img src="./assets/icon-heart.svg" style="width:68px;height:68px" alt="" />
          <h2>Закончились жизни!</h2>
          <p>Восстановите сердечки в магазине с подпиской PRO или пройдите «Тренировку ошибок», чтобы получить +1 сердечко бесплатно.</p>
          <button class="btn btn-stars" id="goShopFromHearts">
            <img src="./assets/icon-star.svg" class="btn-icon" alt="" /> Оформить PRO
          </button>
          <button class="btn btn-outline" style="margin-top:8px" id="closeModalBtn">Позже</button>
        `);
        document.getElementById('goShopFromHearts').addEventListener('click', () => {
          closeModal();
          state.activeTab = 'shop';
          renderCurrentTab();
        });
        document.getElementById('closeModalBtn').addEventListener('click', closeModal);
        return;
      }

      idx += 1;
      if (idx < questions.length) {
        saveStepProgress();
        renderQuestion();
      } else {
        clearStepProgress();
        overlay.classList.add('hidden');
        await finishQuizSession({ mode, lesson, correctCount, totalCount: questions.length });
      }
    });
  }

  async function submitAnswer(q, payload) {
    if (answered) return null;
    answered = true;
    try {
      const res = await apiFetch('/api/answer', {
        method: 'POST',
        body: JSON.stringify({
          question_id: q.id,
          q_type: q.q_type || 'choice',
          mode,
          is_review: Boolean(q.is_review),
          ...payload,
        }),
      });
      showFeedback(res, q);
      return res;
    } catch (err) {
      answered = false;
      showToast(err.message, 'error');
      return null;
    }
  }

  function wireWordHints(container) {
    const popSlot = container.querySelector('#wordHintPopoverSlot');
    if (!popSlot) return;
    container.querySelectorAll('.word-hint-token').forEach((tok) => {
      tok.addEventListener('click', () => {
        container.querySelectorAll('.word-hint-token').forEach((t) => t.classList.remove('active'));
        tok.classList.add('active');
        SoundFX.play('click');
        popSlot.innerHTML = `<div class="word-hint-popover">«${escapeHtml(tok.dataset.word)}» — ${escapeHtml(tok.dataset.tr)}</div>`;
      });
    });
  }

  function renderQuestion() {
    answered = false;
    const q = questions[idx];
    const qType = q.q_type || 'choice';
    const meta = q.meta || {};
    const progressPct = Math.round((idx / questions.length) * 100);
    const letters = ['A', 'B', 'C', 'D'];
    const heartsDisplay = state.user.is_pro ? 'PRO' : state.user.hearts;
    const engPhrase = meta.phrase_en || meta.audio_text || meta.target_en || extractEnglishPhrase(q);

    let exerciseHtml = '';

    if (qType === 'teach') {
      const cards = meta.cards || [];
      exerciseHtml = `
        <div class="mascot-dialogue">
          <img id="quizMascot" src="${escapeHtml(getMascotUrl(state.user))}" alt="Линго" />
          <div class="speech-bubble">
            <h3>${escapeHtml(q.prompt)}</h3>
            <p class="teach-intro">${escapeHtml(meta.intro || 'Сначала познакомимся со словами, а потом закрепим их!')}</p>
          </div>
        </div>
        <div class="teach-list">
          ${cards
            .map(
              (c) => `
              <div class="teach-card">
                <div>
                  <div>
                    <span class="teach-en">${escapeHtml(c.en)}</span>
                    ${c.tr ? `<span class="teach-tr">[${escapeHtml(c.tr)}]</span>` : ''}
                  </div>
                  <div class="teach-ru">${escapeHtml(c.ru)}</div>
                </div>
                <button type="button" class="teach-speak-btn" data-speak-en="${escapeHtml(c.en)}" title="Послушать">
                  <img src="./assets/icon-speak.svg" alt="Слушать" />
                </button>
              </div>
            `
            )
            .join('')}
        </div>
        <button id="teachContinueBtn" class="btn btn-green">Запомнил! Перейти к практике →</button>
      `;
    } else if (qType === 'word_bank') {
      const bank = meta.bank_words || q.options || [];
      exerciseHtml = `
        <div class="mascot-dialogue">
          <img id="quizMascot" src="${escapeHtml(getMascotUrl(state.user))}" alt="Линго" />
          <div class="speech-bubble">
            <h3>${escapeHtml(q.prompt)}</h3>
            ${q.hint ? `<small>Подсказка: ${escapeHtml(q.hint)}</small>` : ''}
          </div>
        </div>
        <div id="wordTray" class="word-tray"><span style="color:var(--text-muted);font-size:13px;font-weight:700">Нажимайте слова ниже по порядку...</span></div>
        <div id="wordBankPool" class="word-bank-pool">
          ${bank.map((w, i) => `<button type="button" class="word-chip" data-bank-idx="${i}" data-word="${escapeHtml(w)}">${escapeHtml(w)}</button>`).join('')}
        </div>
        <button id="checkWordBankBtn" class="btn btn-green" disabled>Проверить фразу</button>
      `;
    } else if (qType === 'fill_blank') {
      const before = renderTextWithWordHints(meta.sentence_before || '', meta.word_hints);
      const after = renderTextWithWordHints(meta.sentence_after || '', meta.word_hints);
      exerciseHtml = `
        <div class="mascot-dialogue">
          <img id="quizMascot" src="${escapeHtml(getMascotUrl(state.user))}" alt="Линго" />
          <div class="speech-bubble">
            <h3>Вставьте пропущенное слово</h3>
            ${q.hint ? `<small>Подсказка: ${escapeHtml(q.hint)}</small>` : ''}
          </div>
        </div>
        <div class="blank-card">
          ${before}<span id="blankSlot" class="blank-slot">____</span>${after}
          <div id="wordHintPopoverSlot"></div>
        </div>
        <div class="options-list">
          ${q.options.map((opt, i) => `
            <button class="option-btn" data-index="${i}">
              <span class="option-letter">${letters[i] || i + 1}</span>
              <span>${escapeHtml(opt)}</span>
            </button>
          `).join('')}
        </div>
      `;
    } else if (qType === 'match_pairs') {
      const pairs = meta.pairs || [];
      const leftItems = pairs.map((p, i) => ({ id: i, text: p[0] }));
      const rightItems = pairs.map((p, i) => ({ id: i, text: p[1] })).sort(() => Math.random() - 0.5);
      exerciseHtml = `
        <div class="mascot-dialogue">
          <img id="quizMascot" src="${escapeHtml(getMascotUrl(state.user))}" alt="Линго" />
          <div class="speech-bubble">
            <h3>${escapeHtml(q.prompt)}</h3>
            <small>Соедините все ${pairs.length} пары — нажмите слово слева, затем перевод справа</small>
          </div>
        </div>
        <div class="match-grid">
          <div class="match-col">
            ${leftItems.map((it) => `<button type="button" class="match-btn" data-side="L" data-pair-id="${it.id}">${escapeHtml(it.text)}</button>`).join('')}
          </div>
          <div class="match-col">
            ${rightItems.map((it) => `<button type="button" class="match-btn" data-side="R" data-pair-id="${it.id}">${escapeHtml(it.text)}</button>`).join('')}
          </div>
        </div>
      `;
    } else if (qType === 'listening') {
      exerciseHtml = `
        <div class="mascot-dialogue">
          <img id="quizMascot" src="${escapeHtml(getMascotUrl(state.user))}" alt="Линго" />
          <div class="speech-bubble">
            <h3>${escapeHtml(q.prompt)}</h3>
            ${q.hint ? `<small>${escapeHtml(q.hint)}</small>` : ''}
          </div>
        </div>
        <div class="listen-hero">
          <button type="button" class="listen-big-btn" id="listenBigBtn" title="Послушать">
            <img src="./assets/icon-speak.svg" alt="Слушать" />
          </button>
          <button type="button" class="speak-chip" id="listenSlowBtn" style="padding:10px 14px;font-size:13px">
            0.7x Медленно
          </button>
        </div>
        <div class="options-list">
          ${q.options.map((opt, i) => `
            <button class="option-btn" data-index="${i}">
              <span class="option-letter">${letters[i] || i + 1}</span>
              <span>${escapeHtml(opt)}</span>
            </button>
          `).join('')}
        </div>
      `;
    } else if (qType === 'dialogue') {
      const line = (meta.lines && meta.lines[0]) || { en: q.prompt, ru: '' };
      exerciseHtml = `
        <div class="mascot-dialogue">
          <img id="quizMascot" src="${escapeHtml(getMascotUrl(state.user))}" alt="Линго" />
          <div class="dialogue-box" style="flex:1">
            <div class="dialogue-speaker">${escapeHtml(meta.speaker || 'Собеседник')}</div>
            <div class="dialogue-line-en">${renderTextWithWordHints(line.en, meta.word_hints)}</div>
            ${line.ru ? `<div class="dialogue-line-ru">${escapeHtml(line.ru)}</div>` : ''}
            <div id="wordHintPopoverSlot"></div>
            <div class="speak-bar">
              <button type="button" class="speak-chip" id="speakDialogueBtn">
                <img src="./assets/icon-speak.svg" alt="" /> Послушать реплику
              </button>
            </div>
          </div>
        </div>
        <div style="font-size:13px;font-weight:900;color:var(--text-muted)">Выберите ваш ответ в диалоге:</div>
        <div class="options-list">
          ${q.options.map((opt, i) => `
            <button class="option-btn" data-index="${i}">
              <span class="option-letter">${letters[i] || i + 1}</span>
              <span>${escapeHtml(opt)}</span>
            </button>
          `).join('')}
        </div>
      `;
    } else if (qType === 'fix_error') {
      const tokens = meta.tokens || [];
      const fixOpts = meta.fix_options || q.options || [];
      exerciseHtml = `
        <div class="mascot-dialogue">
          <img id="quizMascot" src="${escapeHtml(getMascotUrl(state.user))}" alt="Линго" />
          <div class="speech-bubble">
            <h3>${escapeHtml(q.prompt)}</h3>
            <small>Шаг 1: нажмите на слово с ошибкой. Шаг 2: выберите исправление.</small>
          </div>
        </div>
        <div class="error-tokens" id="errorTokens">
          ${tokens.map((t, i) => `<button type="button" class="error-token-btn" data-tok-idx="${i}">${escapeHtml(t)}</button>`).join('')}
        </div>
        <div id="fixChoiceBlock" class="hidden">
          <div style="font-size:13px;font-weight:900;color:var(--text-muted);margin-bottom:8px">На какое слово заменить?</div>
          <div class="options-list">
            ${fixOpts.map((f, i) => `
              <button type="button" class="option-btn fix-opt-btn" data-fix="${escapeHtml(f)}">
                <span class="option-letter">${i + 1}</span>
                <span>${escapeHtml(f)}</span>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    } else if (qType === 'free_text') {
      exerciseHtml = `
        <div class="mascot-dialogue">
          <img id="quizMascot" src="${escapeHtml(getMascotUrl(state.user))}" alt="Линго" />
          <div class="speech-bubble">
            <h3>${escapeHtml(q.prompt)}</h3>
            ${q.hint ? `<small>${escapeHtml(q.hint)}</small>` : ''}
          </div>
        </div>
        <textarea id="freeTextInput" class="free-text-area" placeholder="Напечатайте перевод здесь..."></textarea>
        <button id="checkFreeTextBtn" class="btn btn-green">Проверить перевод</button>
      `;
    } else if (qType === 'speak') {
      const targetEn = meta.target_en || q.options[0] || '';
      exerciseHtml = `
        <div class="mascot-dialogue">
          <img id="quizMascot" src="${escapeHtml(getMascotUrl(state.user))}" alt="Линго" />
          <div class="speech-bubble">
            <h3>${escapeHtml(q.prompt)}</h3>
            <small>${escapeHtml(meta.translation_ru || '')}</small>
          </div>
        </div>
        <div class="speak-mic-card">
          <div style="font-size:19px;font-weight:900;color:var(--text)">«${escapeHtml(targetEn)}»</div>
          <div class="speak-bar" style="justify-content:center">
            <button type="button" class="speak-chip" id="speakModelNormal">
              <img src="./assets/icon-speak.svg" alt="" /> Послушать образец
            </button>
            <button type="button" class="speak-chip" id="speakModelSlow">0.7x Медленно</button>
          </div>
          <button type="button" id="recordMicBtn" class="mic-btn">🎙️ Нажать и произнести вслух</button>
          <div id="speechHeardText" style="font-size:12.5px;font-weight:800;color:var(--text-muted)"></div>
          <button type="button" id="skipSpeakBtn" class="btn btn-outline btn-sm">Не могу говорить сейчас (пропустить)</button>
        </div>
      `;
    } else {
      // choice (Выбор перевода + контекстные подсказки + озвучка)
      exerciseHtml = `
        <div class="mascot-dialogue">
          <img id="quizMascot" src="${escapeHtml(getMascotUrl(state.user))}" alt="Линго" />
          <div class="speech-bubble">
            <h3>${escapeHtml(q.prompt)}</h3>
            ${meta.phrase_en && meta.word_hints ? `<div class="hint-sentence">${renderTextWithWordHints(meta.phrase_en, meta.word_hints)}</div><div id="wordHintPopoverSlot"></div>` : ''}
            ${q.hint ? `<small>Подсказка: ${escapeHtml(q.hint)}</small>` : ''}
            ${
              engPhrase
                ? `<div class="speak-bar">
                     <button type="button" class="speak-chip" id="speakNormalBtn">
                       <img src="./assets/icon-speak.svg" alt="" /> Озвучить
                     </button>
                     <button type="button" class="speak-chip" id="speakSlowBtn">0.7x Медленно</button>
                   </div>`
                : ''
            }
          </div>
        </div>
        <div class="options-list">
          ${q.options.map((opt, i) => `
            <button class="option-btn" data-index="${i}">
              <span class="option-letter">${letters[i] || i + 1}</span>
              <span>${escapeHtml(opt)}</span>
            </button>
          `).join('')}
        </div>
      `;
    }

    overlay.innerHTML = `
      <div class="game-container">
        <div class="game-top">
          <button id="exitGameBtn" class="close-game-btn">✕</button>
          <div class="progress-track"><div class="progress-fill" style="width:${progressPct}%"></div></div>
          <div class="hud-stat" style="padding:4px 9px">
            <img src="./assets/icon-heart.svg" class="hud-icon" alt="" />
            <span id="gameHearts" class="hud-val hearts">${heartsDisplay}</span>
          </div>
        </div>
        <div class="game-body">
          <div class="q-type-row">
            <span class="q-type-badge">${QTYPE_LABELS[qType] || 'Задание'} • ${idx + 1}/${questions.length}</span>
            ${q.is_review ? '<span class="q-review-badge">Повтор сложного слова</span>' : ''}
          </div>
          ${exerciseHtml}
        </div>
        <div id="feedbackSlot"></div>
      </div>
    `;

    wireWordHints(overlay);

    document.getElementById('exitGameBtn').addEventListener('click', () => {
      SoundFX.play('click');
      overlay.classList.add('hidden');
      loadAllData();
    });

    // === Обработчики для каждого типа задания ===
    if (qType === 'teach') {
      overlay.querySelectorAll('.teach-speak-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          SoundFX.play('click');
          speakEnglish(btn.dataset.speakEn, false);
        });
      });
      document.getElementById('teachContinueBtn').addEventListener('click', () => {
        SoundFX.play('levelSwitch');
        correctCount += 1;
        idx += 1;
        saveStepProgress();
        if (idx < questions.length) {
          renderQuestion();
        } else {
          clearStepProgress();
          overlay.classList.add('hidden');
          finishQuizSession({ mode, lesson, correctCount, totalCount: questions.length });
        }
      });
    } else if (qType === 'word_bank') {
      const chosen = [];
      const trayEl = document.getElementById('wordTray');
      const checkBtn = document.getElementById('checkWordBankBtn');

      function renderTray() {
        if (!chosen.length) {
          trayEl.innerHTML = '<span style="color:var(--text-muted);font-size:13px;font-weight:700">Нажимайте слова ниже по порядку...</span>';
          checkBtn.disabled = true;
          return;
        }
        checkBtn.disabled = false;
        trayEl.innerHTML = chosen
          .map((item, pos) => `<button type="button" class="word-chip in-tray" data-pos="${pos}">${escapeHtml(item.word)}</button>`)
          .join('');
        trayEl.querySelectorAll('.in-tray').forEach((b) => {
          b.addEventListener('click', () => {
            if (answered) return;
            const pos = Number(b.dataset.pos);
            const removed = chosen.splice(pos, 1)[0];
            const orig = overlay.querySelector(`.word-chip[data-bank-idx="${removed.bankIdx}"]`);
            if (orig) orig.classList.remove('used');
            SoundFX.play('click');
            renderTray();
          });
        });
      }

      overlay.querySelectorAll('#wordBankPool .word-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          if (answered || chip.classList.contains('used')) return;
          chip.classList.add('used');
          chosen.push({ bankIdx: chip.dataset.bankIdx, word: chip.dataset.word });
          SoundFX.play('click');
          renderTray();
        });
      });

      checkBtn.addEventListener('click', () => {
        if (answered || !chosen.length) return;
        checkBtn.disabled = true;
        submitAnswer(q, { selected_words: chosen.map((c) => c.word) });
      });
    } else if (qType === 'match_pairs') {
      let pickedL = null;
      let pickedR = null;
      let matchedCount = 0;
      const totalPairs = (meta.pairs || []).length;

      function tryMatch() {
        if (!pickedL || !pickedR) return;
        if (pickedL.dataset.pairId === pickedR.dataset.pairId) {
          pickedL.classList.remove('selected');
          pickedR.classList.remove('selected');
          pickedL.classList.add('matched');
          pickedR.classList.add('matched');
          matchedCount += 1;
          SoundFX.play('correct', matchedCount);
          pickedL = null;
          pickedR = null;
          if (matchedCount >= totalPairs) {
            submitAnswer(q, { matched_all: true });
          }
        } else {
          const a = pickedL;
          const b = pickedR;
          pickedL = null;
          pickedR = null;
          a.classList.remove('selected');
          b.classList.remove('selected');
          a.classList.add('shake-wrong');
          b.classList.add('shake-wrong');
          SoundFX.play('wrong');
          setTimeout(() => {
            a.classList.remove('shake-wrong');
            b.classList.remove('shake-wrong');
          }, 420);
        }
      }

      overlay.querySelectorAll('.match-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (answered || btn.classList.contains('matched')) return;
          SoundFX.play('click');
          if (btn.dataset.side === 'L') {
            if (pickedL) pickedL.classList.remove('selected');
            pickedL = btn;
            btn.classList.add('selected');
          } else {
            if (pickedR) pickedR.classList.remove('selected');
            pickedR = btn;
            btn.classList.add('selected');
          }
          tryMatch();
        });
      });
    } else if (qType === 'fix_error') {
      let pickedTokIdx = null;
      const fixBlock = document.getElementById('fixChoiceBlock');

      overlay.querySelectorAll('.error-token-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (answered) return;
          overlay.querySelectorAll('.error-token-btn').forEach((b) => b.classList.remove('picked'));
          btn.classList.add('picked');
          pickedTokIdx = Number(btn.dataset.tokIdx);
          fixBlock.classList.remove('hidden');
          SoundFX.play('click');
        });
      });

      overlay.querySelectorAll('.fix-opt-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (answered || pickedTokIdx === null) return;
          overlay.querySelectorAll('.fix-opt-btn').forEach((b) => (b.disabled = true));
          const res = await submitAnswer(q, { wrong_index: pickedTokIdx, selected_fix: btn.dataset.fix });
          if (res) {
            btn.classList.add(res.correct ? 'correct' : 'wrong');
          }
        });
      });
    } else if (qType === 'free_text') {
      const input = document.getElementById('freeTextInput');
      const btn = document.getElementById('checkFreeTextBtn');
      const doSubmit = () => {
        if (answered) return;
        const val = (input.value || '').trim();
        if (!val) {
          showToast('Напечатайте перевод', 'error');
          return;
        }
        btn.disabled = true;
        input.disabled = true;
        submitAnswer(q, { text_answer: val });
      };
      btn.addEventListener('click', doSubmit);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          doSubmit();
        }
      });
    } else if (qType === 'speak') {
      const targetEn = meta.target_en || q.options[0] || '';
      document.getElementById('speakModelNormal').addEventListener('click', () => speakEnglish(targetEn, false));
      document.getElementById('speakModelSlow').addEventListener('click', () => speakEnglish(targetEn, true));
      document.getElementById('skipSpeakBtn').addEventListener('click', () => {
        submitAnswer(q, { skipped: true });
      });

      const micBtn = document.getElementById('recordMicBtn');
      const heardEl = document.getElementById('speechHeardText');
      micBtn.addEventListener('click', () => {
        if (answered) return;
        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRec) {
          heardEl.textContent = 'Распознавание голоса не поддерживается в этом браузере — нажмите «Пропустить» или проверьте на телефоне.';
          showToast('Микрофон недоступен в этом WebView — можно пропустить без потери жизней', 'info');
          return;
        }
        try {
          const rec = new SpeechRec();
          rec.lang = 'en-US';
          rec.interimResults = false;
          rec.maxAlternatives = 2;
          micBtn.classList.add('recording');
          micBtn.textContent = '🔴 Слушаю... говорите по-английски';
          heardEl.textContent = '';

          rec.onresult = (ev) => {
            micBtn.classList.remove('recording');
            micBtn.textContent = '🎙️ Нажать и произнести вслух';
            const transcript = ev.results[0][0].transcript || '';
            heardEl.textContent = `Услышано: «${transcript}»`;
            submitAnswer(q, { spoken_text: transcript });
          };
          rec.onerror = () => {
            micBtn.classList.remove('recording');
            micBtn.textContent = '🎙️ Нажать и произнести вслух';
            heardEl.textContent = 'Не удалось распознать речь — попробуйте снова или нажмите «Пропустить».';
          };
          rec.onend = () => {
            micBtn.classList.remove('recording');
          };
          rec.start();
        } catch {
          micBtn.classList.remove('recording');
          showToast('Нет доступа к микрофону — нажмите «Пропустить»', 'info');
        }
      });
    } else {
      // choice | fill_blank | listening | dialogue
      if (qType === 'listening' && meta.audio_text) {
        const playNorm = () => speakEnglish(meta.audio_text, false);
        const playSlow = () => speakEnglish(meta.audio_text, true);
        document.getElementById('listenBigBtn').addEventListener('click', playNorm);
        document.getElementById('listenSlowBtn').addEventListener('click', playSlow);
        setTimeout(playNorm, 280);
      }
      if (qType === 'dialogue' && meta.lines && meta.lines[0]) {
        document.getElementById('speakDialogueBtn').addEventListener('click', () => speakEnglish(meta.lines[0].en, false));
      }
      if (qType === 'choice' && engPhrase) {
        const sn = document.getElementById('speakNormalBtn');
        const ss = document.getElementById('speakSlowBtn');
        if (sn) sn.addEventListener('click', () => speakEnglish(engPhrase, false));
        if (ss) ss.addEventListener('click', () => speakEnglish(engPhrase, true));
      }

      overlay.querySelectorAll('.option-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (answered) return;
          const selectedIndex = Number(btn.dataset.index);
          if (qType === 'fill_blank') {
            const slotEl = document.getElementById('blankSlot');
            if (slotEl) slotEl.textContent = q.options[selectedIndex];
          }
          const res = await submitAnswer(q, { selected_index: selectedIndex });
          if (res) {
            overlay.querySelectorAll('.option-btn').forEach((b, i) => {
              b.disabled = true;
              if (i === res.correct_index) b.classList.add('correct');
              if (i === selectedIndex && !res.correct) b.classList.add('wrong');
            });
          }
        });
      });
    }
  }

  renderQuestion();
}

async function finishQuizSession({ mode, lesson, correctCount, totalCount }) {
  try {
    SoundFX.play(mode === 'mistakes' ? 'heart' : 'win');
    launchConfetti();
    haptic('success');
    if (mode === 'lesson') {
      const res = await apiFetch(`/api/lessons/${lesson.id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ correct_count: correctCount, total_count: totalCount }),
      });
      await loadAllData();
      openModal(`
        <img src="${escapeHtml(getMascotUrl(state.user))}" style="width:94px;height:94px;border-radius:50%;object-fit:cover;border:4px solid var(--green)" alt="" />
        <h2>Урок пройден!</h2>
        <div style="margin:6px 0 8px">${renderStarsIcons(res.stars, 3)}</div>
        <p>Правильных ответов: <b>${correctCount} из ${totalCount}</b></p>
        <div class="reward-pills">
          <span class="reward-pill"><img src="./assets/icon-star.svg" alt="" /> +${res.reward.earnedXp} XP</span>
          <span class="reward-pill"><img src="./assets/icon-coin.svg" alt="" /> +${res.reward.earnedCoins}</span>
          <span class="reward-pill"><img src="./assets/icon-flame.svg" alt="" /> ${res.reward.streak} дн.</span>
        </div>
        <button class="btn btn-green" id="closeModalBtn">Супер! Продолжить</button>
      `);
      document.getElementById('closeModalBtn').addEventListener('click', closeModal);
    } else {
      const res = await apiFetch('/api/modes/mistakes/complete', {
        method: 'POST',
        body: JSON.stringify({ fixed_count: correctCount }),
      });
      await loadAllData();
      openModal(`
        <img src="./assets/icon-heart.svg" style="width:72px;height:72px" alt="" />
        <h2>Ошибки проработаны!</h2>
        <p>Исправлено вопросов: <b>${correctCount}</b>${res.heart_restored ? '<br/>Вы восстановили +1 сердечко!' : ''}</p>
        <div class="reward-pills">
          <span class="reward-pill"><img src="./assets/icon-star.svg" alt="" /> +${res.reward.earnedXp} XP</span>
          <span class="reward-pill"><img src="./assets/icon-coin.svg" alt="" /> +${res.reward.earnedCoins}</span>
        </div>
        <button class="btn btn-green" id="closeModalBtn">Отлично!</button>
      `);
      document.getElementById('closeModalBtn').addEventListener('click', closeModal);
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* ==================== GAME ENGINE: PLAYABLE CHESS (ENGLISH CHESS VS LINGO AI) ==================== */
const CHESS_GLYPHS = {
  wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
  bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟',
};

const CHESS_ENGLISH = {
  K: { en: 'King', ru: 'Король' },
  Q: { en: 'Queen', ru: 'Ферзь' },
  R: { en: 'Rook', ru: 'Ладья' },
  B: { en: 'Bishop', ru: 'Слон' },
  N: { en: 'Knight', ru: 'Конь' },
  P: { en: 'Pawn', ru: 'Пешка' },
};

const PIECE_VALUE = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };

function createInitialChessBoard() {
  return [
    ['bR', 'bN', 'bB', 'bQ', 'bK', 'bB', 'bN', 'bR'],
    ['bP', 'bP', 'bP', 'bP', 'bP', 'bP', 'bP', 'bP'],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    ['wP', 'wP', 'wP', 'wP', 'wP', 'wP', 'wP', 'wP'],
    ['wR', 'wN', 'wB', 'wQ', 'wK', 'wB', 'wN', 'wR'],
  ];
}

function cloneBoard(b) {
  return b.map((row) => row.slice());
}

function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function getPseudoMoves(board, r, c) {
  const piece = board[r][c];
  if (!piece) return [];
  const color = piece[0];
  const type = piece[1];
  const enemy = color === 'w' ? 'b' : 'w';
  const moves = [];

  const slide = (dirs) => {
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        const t = board[nr][nc];
        if (!t) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc });
        } else {
          if (t[0] === enemy) moves.push({ fr: r, fc: c, tr: nr, tc: nc });
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  };

  if (type === 'P') {
    const dir = color === 'w' ? -1 : 1;
    const startRow = color === 'w' ? 6 : 1;
    if (inBounds(r + dir, c) && !board[r + dir][c]) {
      moves.push({ fr: r, fc: c, tr: r + dir, tc: c });
      if (r === startRow && !board[r + 2 * dir][c]) {
        moves.push({ fr: r, fc: c, tr: r + 2 * dir, tc: c });
      }
    }
    for (const dc of [-1, 1]) {
      if (inBounds(r + dir, c + dc) && board[r + dir][c + dc] && board[r + dir][c + dc][0] === enemy) {
        moves.push({ fr: r, fc: c, tr: r + dir, tc: c + dc });
      }
    }
  } else if (type === 'N') {
    for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc) && (!board[nr][nc] || board[nr][nc][0] === enemy)) {
        moves.push({ fr: r, fc: c, tr: nr, tc: nc });
      }
    }
  } else if (type === 'B') {
    slide([[-1, -1], [-1, 1], [1, -1], [1, 1]]);
  } else if (type === 'R') {
    slide([[-1, 0], [1, 0], [0, -1], [0, 1]]);
  } else if (type === 'Q') {
    slide([[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]]);
  } else if (type === 'K') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc) && (!board[nr][nc] || board[nr][nc][0] === enemy)) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc });
        }
      }
    }
  }
  return moves;
}

function applyChessMove(board, move) {
  const next = cloneBoard(board);
  let p = next[move.fr][move.fc];
  if (p === 'wP' && move.tr === 0) p = 'wQ';
  if (p === 'bP' && move.tr === 7) p = 'bQ';
  next[move.tr][move.tc] = p;
  next[move.fr][move.fc] = null;
  return next;
}

function isKingInCheck(board, color) {
  let kr = -1;
  let kc = -1;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === color + 'K') {
        kr = r;
        kc = c;
      }
    }
  }
  if (kr === -1) return true;
  const enemy = color === 'w' ? 'b' : 'w';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] && board[r][c][0] === enemy) {
        const ms = getPseudoMoves(board, r, c);
        if (ms.some((m) => m.tr === kr && m.tc === kc)) return true;
      }
    }
  }
  return false;
}

function getAllLegalMoves(board, color) {
  const legal = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] && board[r][c][0] === color) {
        for (const m of getPseudoMoves(board, r, c)) {
          const next = applyChessMove(board, m);
          if (!isKingInCheck(next, color)) legal.push(m);
        }
      }
    }
  }
  return legal;
}

function evaluateBoardForBlack(board) {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const centerBonus = (3.5 - Math.abs(3.5 - r)) * 4 + (3.5 - Math.abs(3.5 - c)) * 4;
      const val = (PIECE_VALUE[p[1]] || 0) + centerBonus;
      score += p[0] === 'b' ? val : -val;
    }
  }
  return score;
}

function pickAiChessMove(board, difficulty) {
  const moves = getAllLegalMoves(board, 'b');
  if (!moves.length) return null;

  if (difficulty === 'beginner') {
    const captures = moves.filter((m) => board[m.tr][m.tc]);
    if (captures.length && Math.random() < 0.45) {
      return captures[Math.floor(Math.random() * captures.length)];
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }

  let bestMove = moves[0];
  let bestScore = -Infinity;
  for (const m of moves) {
    const b1 = applyChessMove(board, m);
    let score = evaluateBoardForBlack(b1) + Math.random() * 14;
    if (difficulty === 'pro') {
      // 2-ply lookahead: assume white picks best reply
      const replies = getAllLegalMoves(b1, 'w');
      if (!replies.length) {
        score = isKingInCheck(b1, 'w') ? 999999 : 0;
      } else {
        let worstForBlack = Infinity;
        for (const rMove of replies) {
          const s2 = evaluateBoardForBlack(applyChessMove(b1, rMove));
          if (s2 < worstForBlack) worstForBlack = s2;
        }
        score = worstForBlack + Math.random() * 8;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestMove = m;
    }
  }
  return bestMove;
}

function startChessMode() {
  let board = createInitialChessBoard();
  let history = [];
  let selected = null;
  let legalForSelected = [];
  let turn = 'w';
  let lastMove = null;
  let moveCount = 0;
  let gameOver = false;
  let aiDifficulty = state.selectedDifficulty || 'beginner';
  let lastEnglishTip = { en: 'White moves first! Tap a piece', ru: 'Белые ходят первыми! Выберите фигуру' };

  const overlay = document.getElementById('gameOverlay');
  overlay.classList.remove('hidden');

  async function finishChess(outcome, title, subtitle) {
    gameOver = true;
    renderChess();
    try {
      const res = await apiFetch('/api/modes/chess/finish', {
        method: 'POST',
        body: JSON.stringify({ outcome, moves: moveCount }),
      });
      if (outcome === 'win') {
        SoundFX.play('win');
        launchConfetti();
      } else {
        SoundFX.play('levelSwitch');
      }
      await loadAllData();
      openModal(`
        <img src="./assets/icon-chess.svg" style="width:72px;height:72px" alt="" />
        <h2>${title}</h2>
        <p>${subtitle}</p>
        <div class="reward-pills">
          <span class="reward-pill"><img src="./assets/icon-star.svg" alt="" /> +${res.reward.earnedXp} XP</span>
          <span class="reward-pill"><img src="./assets/icon-coin.svg" alt="" /> +${res.reward.earnedCoins}</span>
        </div>
        <button class="btn btn-green" id="closeModalBtn">Отлично!</button>
      `);
      document.getElementById('closeModalBtn').addEventListener('click', closeModal);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function checkGameEnd(nextColor) {
    const moves = getAllLegalMoves(board, nextColor);
    const inCheck = isKingInCheck(board, nextColor);
    if (!moves.length) {
      if (inCheck) {
        if (nextColor === 'b') {
          finishChess('win', 'Checkmate! Вы победили!', 'Блестящий мат за ' + moveCount + ' ходов!');
        } else {
          finishChess('loss', 'Checkmate — Мат от Линго', 'Отличная тренировка! Попробуйте ещё раз.');
        }
      } else {
        finishChess('draw', 'Stalemate — Пат (Ничья)', 'Ничья за ' + moveCount + ' ходов.');
      }
      return true;
    }
    return false;
  }

  function renderChess() {
    const whiteCheck = isKingInCheck(board, 'w');
    const blackCheck = isKingInCheck(board, 'b');

    let squaresHtml = '';
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        const isLight = (r + c) % 2 === 0;
        const isSel = selected && selected.r === r && selected.c === c;
        const isLast = lastMove && ((lastMove.fr === r && lastMove.fc === c) || (lastMove.tr === r && lastMove.tc === c));
        const isLegalTarget = legalForSelected.some((m) => m.tr === r && m.tc === c);
        const isKingCheckSq = (piece === 'wK' && whiteCheck) || (piece === 'bK' && blackCheck);

        const cls = [
          'chess-sq',
          isLight ? 'light' : 'dark',
          isSel ? 'selected' : '',
          isLast ? 'last-move' : '',
          isKingCheckSq ? 'in-check' : '',
          isLegalTarget ? (piece ? 'legal-capture' : 'legal-move') : '',
        ]
          .filter(Boolean)
          .join(' ');

        const pieceHtml = piece
          ? `<span class="chess-piece ${piece[0] === 'w' ? 'white' : 'black'}">${CHESS_GLYPHS[piece]}</span>`
          : '';

        squaresHtml += `<div class="${cls}" data-r="${r}" data-c="${c}">${pieceHtml}</div>`;
      }
    }

    const statusText = gameOver
      ? 'Партия завершена'
      : turn === 'w'
        ? whiteCheck
          ? 'Шах! Ваш ход (Белые)'
          : 'Ваш ход (Белые)'
        : 'Линго думает...';

    overlay.innerHTML = `
      <div class="game-container">
        <div class="game-top">
          <button id="exitChessBtn" class="close-game-btn">✕</button>
          <div style="flex:1;font-weight:900;font-size:15px">Шахматы с Линго</div>
          <select id="chessDiffSel" class="select-input" style="width:auto;padding:6px 10px;font-size:12px">
            <option value="beginner" ${aiDifficulty === 'beginner' ? 'selected' : ''}>Новичок</option>
            <option value="intermediate" ${aiDifficulty === 'intermediate' ? 'selected' : ''}>Средний</option>
            <option value="pro" ${aiDifficulty === 'pro' ? 'selected' : ''}>Профи</option>
          </select>
        </div>
        <div class="game-body" style="padding:12px 14px;gap:11px">
          <div class="chess-wrap">
            <div class="chess-status-bar">
              <span>${statusText}</span>
              <span style="color:var(--text-muted)">Ход #${moveCount + 1}</span>
            </div>
            <div class="chess-board" id="chessBoard">${squaresHtml}</div>
            <div class="chess-english-tip">
              <span><b>${escapeHtml(lastEnglishTip.en)}</b> — ${escapeHtml(lastEnglishTip.ru)}</span>
              <button type="button" class="speak-chip" id="speakChessWordBtn" style="padding:4px 9px">
                <img src="./assets/icon-speak.svg" alt="" /> Озвучить
              </button>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <button id="undoChessBtn" class="btn btn-outline btn-sm" ${history.length === 0 || gameOver ? 'disabled' : ''}>Отменить ход</button>
              <button id="restartChessBtn" class="btn btn-blue btn-sm">Новая партия</button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('exitChessBtn').addEventListener('click', () => {
      SoundFX.play('click');
      overlay.classList.add('hidden');
    });

    document.getElementById('chessDiffSel').addEventListener('change', (e) => {
      aiDifficulty = e.target.value;
      SoundFX.play('levelSwitch');
    });

    document.getElementById('speakChessWordBtn').addEventListener('click', () => {
      speakEnglish(lastEnglishTip.en, false);
    });

    document.getElementById('undoChessBtn').addEventListener('click', () => {
      if (!history.length || gameOver) return;
      board = history.pop();
      selected = null;
      legalForSelected = [];
      turn = 'w';
      moveCount = Math.max(0, moveCount - 1);
      SoundFX.play('click');
      renderChess();
    });

    document.getElementById('restartChessBtn').addEventListener('click', () => {
      board = createInitialChessBoard();
      history = [];
      selected = null;
      legalForSelected = [];
      turn = 'w';
      lastMove = null;
      moveCount = 0;
      gameOver = false;
      lastEnglishTip = { en: 'New Game! White moves first', ru: 'Новая партия! Белые ходят первыми' };
      SoundFX.play('levelSwitch');
      renderChess();
    });

    overlay.querySelectorAll('.chess-sq').forEach((sq) => {
      sq.addEventListener('click', () => {
        if (gameOver || turn !== 'w') return;
        const r = Number(sq.dataset.r);
        const c = Number(sq.dataset.c);
        const clickedPiece = board[r][c];

        // Выполнить ход на выделенную доступную клетку
        const move = legalForSelected.find((m) => m.tr === r && m.tc === c);
        if (move) {
          history.push(cloneBoard(board));
          const movedPiece = board[move.fr][move.fc];
          const captured = board[move.tr][move.tc];
          board = applyChessMove(board, move);
          lastMove = move;
          moveCount += 1;
          selected = null;
          legalForSelected = [];

          const word = CHESS_ENGLISH[movedPiece[1]];
          if (isKingInCheck(board, 'b')) {
            lastEnglishTip = { en: `Check! (${word.en})`, ru: `Шах! (${word.ru})` };
            SoundFX.play('correct', 2);
          } else if (captured) {
            const capWord = CHESS_ENGLISH[captured[1]];
            lastEnglishTip = { en: `${word.en} captures ${capWord.en}`, ru: `${word.ru} забирает фигуру (${capWord.ru})` };
            SoundFX.play('coin');
          } else {
            lastEnglishTip = { en: word.en, ru: word.ru };
            SoundFX.play('click');
          }

          if (checkGameEnd('b')) return;

          turn = 'b';
          renderChess();

          setTimeout(() => {
            if (gameOver) return;
            const aiMove = pickAiChessMove(board, aiDifficulty);
            if (!aiMove) {
              checkGameEnd('b');
              return;
            }
            const aiCaptured = board[aiMove.tr][aiMove.tc];
            board = applyChessMove(board, aiMove);
            lastMove = aiMove;
            turn = 'w';
            SoundFX.play(aiCaptured ? 'wrong' : 'click');
            if (!checkGameEnd('w')) renderChess();
          }, 420);
          return;
        }

        // Выбрать свою белую фигуру
        if (clickedPiece && clickedPiece[0] === 'w') {
          selected = { r, c };
          legalForSelected = getAllLegalMoves(board, 'w').filter((m) => m.fr === r && m.fc === c);
          const word = CHESS_ENGLISH[clickedPiece[1]];
          lastEnglishTip = { en: word.en, ru: word.ru };
          SoundFX.play('click');
          renderChess();
        } else {
          selected = null;
          legalForSelected = [];
          renderChess();
        }
      });
    });
  }

  renderChess();
}

/* ==================== GAME ENGINE: BLITZ (60 SEC) ==================== */
async function startBlitzMode() {
  try {
    const data = await apiFetch('/api/modes/blitz');
    const questions = data.questions;
    let idx = 0;
    let score = 0;
    let combo = 0;
    let maxCombo = 0;
    let timeLeft = data.duration_sec;

    const overlay = document.getElementById('gameOverlay');
    overlay.classList.remove('hidden');

    async function endBlitz() {
      if (state.blitzInterval) clearInterval(state.blitzInterval);
      overlay.classList.add('hidden');
      const res = await apiFetch('/api/modes/blitz/finish', {
        method: 'POST',
        body: JSON.stringify({ correct_count: score, max_combo: maxCombo }),
      });
      SoundFX.play('win');
      launchConfetti();
      await loadAllData();
      openModal(`
        <img src="./assets/icon-blitz.svg" style="width:74px;height:74px" alt="" />
        <h2>Блиц завершён!</h2>
        <p>Верных ответов: <b>${score}</b> • Макс. комбо: <b>x${maxCombo}</b></p>
        <div class="reward-pills">
          <span class="reward-pill"><img src="./assets/icon-star.svg" alt="" /> +${res.reward.earnedXp} XP</span>
          <span class="reward-pill"><img src="./assets/icon-coin.svg" alt="" /> +${res.reward.earnedCoins}</span>
        </div>
        <button class="btn btn-orange" id="closeModalBtn">Отлично!</button>
      `);
      document.getElementById('closeModalBtn').addEventListener('click', closeModal);
    }

    function renderBlitzQuestion() {
      if (idx >= questions.length) {
        endBlitz();
        return;
      }
      const q = questions[idx];
      const letters = ['A', 'B', 'C', 'D'];
      overlay.innerHTML = `
        <div class="game-container">
          <div class="game-top">
            <button id="exitBlitzBtn" class="close-game-btn">✕</button>
            <div style="flex:1;font-weight:900;font-size:15px">Счёт: ${score} ${combo >= 2 ? `<span style="color:var(--orange)">Комбо x${combo}</span>` : ''}</div>
            <div id="blitzTimer" class="blitz-timer ${timeLeft <= 10 ? 'urgent' : ''}">${timeLeft} сек</div>
          </div>
          <div class="game-body">
            <div class="mascot-dialogue">
              <img src="${escapeHtml(getMascotUrl(state.user))}" alt="" />
              <div class="speech-bubble"><h3>${escapeHtml(q.prompt)}</h3></div>
            </div>
            <div class="options-list">
              ${q.options
                .map(
                  (opt, i) => `
                  <button class="option-btn" data-index="${i}">
                    <span class="option-letter">${letters[i]}</span>
                    <span>${escapeHtml(opt)}</span>
                  </button>
                `
                )
                .join('')}
            </div>
          </div>
        </div>
      `;

      document.getElementById('exitBlitzBtn').addEventListener('click', () => {
        if (state.blitzInterval) clearInterval(state.blitzInterval);
        overlay.classList.add('hidden');
      });

      overlay.querySelectorAll('.option-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const picked = Number(btn.dataset.index);
          const isRight = picked === q.correct_index;
          overlay.querySelectorAll('.option-btn').forEach((b) => (b.disabled = true));
          if (isRight) {
            btn.classList.add('correct');
            score += 1;
            combo += 1;
            if (combo > maxCombo) maxCombo = combo;
            SoundFX.play('correct', combo);
            haptic('success');
          } else {
            btn.classList.add('wrong');
            combo = 0;
            SoundFX.play('wrong');
            haptic('error');
          }
          setTimeout(() => {
            idx += 1;
            renderBlitzQuestion();
          }, 300);
        });
      });
    }

    if (state.blitzInterval) clearInterval(state.blitzInterval);
    state.blitzInterval = setInterval(() => {
      timeLeft -= 1;
      const el = document.getElementById('blitzTimer');
      if (el) {
        el.textContent = `${timeLeft} сек`;
        if (timeLeft <= 10 && timeLeft > 0) {
          el.classList.add('urgent');
          SoundFX.play('tick');
        }
      }
      if (timeLeft <= 0) endBlitz();
    }, 1000);

    renderBlitzQuestion();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* ==================== GAME ENGINE: FRIEND DUELS ==================== */
async function startNewDuel() {
  try {
    const data = await apiFetch('/api/duels', { method: 'POST' });
    runDuelRound({ duelId: data.duel_id, questions: data.questions, isChallenger: true });
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function acceptDuel(duelId) {
  try {
    const data = await apiFetch(`/api/duels/${duelId}`);
    if (data.duel.status === 'finished') {
      showToast('Эта дуэль уже завершена!', 'info');
      return;
    }
    if (data.duel.challenger_id === state.user.telegram_id) {
      openDuelShareModal(duelId);
      return;
    }
    runDuelRound({
      duelId,
      questions: data.questions,
      isChallenger: false,
      challengerName: data.duel.challenger_name,
    });
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function runDuelRound({ duelId, questions, isChallenger, challengerName }) {
  let idx = 0;
  let score = 0;
  const startedAt = Date.now();
  const overlay = document.getElementById('gameOverlay');
  overlay.classList.remove('hidden');

  function renderDuelQ() {
    const q = questions[idx];
    const letters = ['A', 'B', 'C', 'D'];
    const pct = Math.round((idx / questions.length) * 100);
    overlay.innerHTML = `
      <div class="game-container">
        <div class="game-top">
          <button id="exitDuelBtn" class="close-game-btn">✕</button>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
          <div style="font-weight:900;font-size:13px;color:var(--blue-dark)">${idx + 1}/5</div>
        </div>
        <div class="game-body">
          <div style="font-size:12px;font-weight:900;color:var(--blue-dark)">
            ${isChallenger ? `Дуэль #${duelId} • Вы задаёте планку!` : `Дуэль против ${escapeHtml(challengerName)}`}
          </div>
          <div class="mascot-dialogue">
            <img src="${escapeHtml(getMascotUrl(state.user))}" alt="" />
            <div class="speech-bubble"><h3>${escapeHtml(q.prompt)}</h3></div>
          </div>
          <div class="options-list">
            ${q.options
              .map(
                (opt, i) => `
                <button class="option-btn" data-index="${i}">
                  <span class="option-letter">${letters[i]}</span>
                  <span>${escapeHtml(opt)}</span>
                </button>
              `
              )
              .join('')}
          </div>
        </div>
      </div>
    `;

    document.getElementById('exitDuelBtn').addEventListener('click', () => {
      overlay.classList.add('hidden');
    });

    overlay.querySelectorAll('.option-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const picked = Number(btn.dataset.index);
        const isRight = picked === q.correct_index;
        overlay.querySelectorAll('.option-btn').forEach((b) => (b.disabled = true));
        if (isRight) {
          btn.classList.add('correct');
          score += 1;
          SoundFX.play('correct', score);
        } else {
          btn.classList.add('wrong');
          SoundFX.play('wrong');
        }

        setTimeout(async () => {
          idx += 1;
          if (idx < questions.length) {
            renderDuelQ();
          } else {
            overlay.classList.add('hidden');
            const timeMs = Date.now() - startedAt;
            const res = await apiFetch(`/api/duels/${duelId}/submit`, {
              method: 'POST',
              body: JSON.stringify({ score, time_ms: timeMs }),
            });
            SoundFX.play('win');
            launchConfetti();
            await loadAllData();
            if (res.status === 'waiting') {
              showDuelShareDialog(duelId, score, res.share_tg_url, res.share_local_url);
            } else {
              const d = res.duel;
              const won = d.winner_id === state.user.telegram_id;
              const tie = !d.winner_id;
              openModal(`
                <img src="./assets/icon-duel.svg" style="width:74px;height:74px" alt="" />
                <h2>${won ? 'Вы победили!' : tie ? 'Ничья!' : 'Соперник оказался быстрее'}</h2>
                <p><b>${escapeHtml(d.challenger_name)}</b> (${d.challenger_score}/5) vs <b>${escapeHtml(d.opponent_name)}</b> (${d.opponent_score}/5)</p>
                <div class="reward-pills">
                  <span class="reward-pill"><img src="./assets/icon-star.svg" alt="" /> +${res.reward.earnedXp + (won ? 60 : 0)} XP</span>
                  <span class="reward-pill"><img src="./assets/icon-coin.svg" alt="" /> +${res.reward.earnedCoins + (won ? 40 : 0)}</span>
                </div>
                <button class="btn btn-blue" id="closeModalBtn">Отлично!</button>
              `);
              document.getElementById('closeModalBtn').addEventListener('click', closeModal);
            }
          }
        }, 360);
      });
    });
  }

  renderDuelQ();
}

async function openDuelShareModal(duelId) {
  const data = await apiFetch(`/api/duels/${duelId}`);
  showDuelShareDialog(duelId, data.duel.challenger_score, data.share_tg_url, data.share_local_url);
}

function showDuelShareDialog(duelId, score, tgUrl, localUrl) {
  const activeUrl = tg && tg.initData ? tgUrl : localUrl;
  openModal(`
    <img src="./assets/icon-duel.svg" style="width:70px;height:70px" alt="" />
    <h2>Вызов #${escapeHtml(duelId)} готов!</h2>
    <p>Ваш результат: <b>${score} из 5</b>. Отправьте эту ссылку другу в Telegram:</p>
    <div class="share-box">${escapeHtml(activeUrl)}</div>
    <button class="btn btn-blue" id="shareDuelActionBtn">
      <img src="./assets/icon-share.svg" class="btn-icon" alt="" /> Поделиться вызовом
    </button>
    <button class="btn btn-outline" style="margin-top:8px" id="closeModalBtn">Закрыть</button>
  `);

  document.getElementById('shareDuelActionBtn').addEventListener('click', async () => {
    if (tg && tg.openTelegramLink && tg.initData) {
      const share = `https://t.me/share/url?url=${encodeURIComponent(tgUrl)}&text=${encodeURIComponent(
        'Вызываю тебя на дуэль в LingoFox! Сможешь побить мой счёт?'
      )}`;
      tg.openTelegramLink(share);
    } else {
      await navigator.clipboard.writeText(activeUrl).catch(() => {});
      showToast('Ссылка скопирована!', 'success');
    }
  });
  document.getElementById('closeModalBtn').addEventListener('click', closeModal);
}

/* ==================== PAYMENTS: TELEGRAM STARS & COINS ==================== */
async function handleCoinsPurchase(itemCode) {
  try {
    const res = await apiFetch('/api/shop/buy-coins', {
      method: 'POST',
      body: JSON.stringify({ item_code: itemCode }),
    });
    state.user = res.user;
    SoundFX.play('coin');
    launchConfetti();
    haptic('success');
    showToast(`Куплено: ${res.item.title}!`, 'success');
    updateHud();
    renderCurrentTab();
  } catch (err) {
    SoundFX.play('wrong');
    showToast(err.message, 'error');
    haptic('error');
  }
}

async function handleStarsPurchase(itemCode, { isGift = false, recipientUsername = '' } = {}) {
  try {
    const inv = await apiFetch('/api/payments/create-invoice', {
      method: 'POST',
      body: JSON.stringify({ item_code: itemCode, is_gift: isGift, recipient_username: recipientUsername }),
    });

    if (inv.mode === 'telegram_live' && tg && tg.openInvoice) {
      tg.openInvoice(inv.invoice_url, async (status) => {
        if (status === 'paid') {
          SoundFX.play('stars');
          launchConfetti();
          haptic('success');
          showToast(isGift ? 'Подарок оплачен! Ссылка уже в чате и ниже!' : 'Подписка PRO активирована!', 'success');
          await loadAllData();
          setTimeout(() => loadAllData().catch(() => {}), 1500);
        } else if (status === 'cancelled') {
          showToast('Оплата отменена', 'info');
        }
      });
      return;
    }

    openModal(`
      <img src="./assets/icon-star.svg" style="width:64px;height:64px" alt="Stars" />
      <h2>${isGift ? 'Подарок за Telegram Stars' : 'Оплата Telegram Stars'}</h2>
      <p><b>${escapeHtml(inv.item.title)}</b><br/>${
        isGift
          ? recipientUsername
            ? `Получатель: @${escapeHtml(recipientUsername.replace(/^@/, ''))}`
            : 'Будет создана подарочная ссылка для друга'
          : escapeHtml(inv.item.description)
      }</p>
      <div class="stars-sheet-code">
        method: createInvoiceLink<br/>
        currency: "XTR" (Telegram Stars)<br/>
        provider_token: ""<br/>
        amount: ${inv.item.stars} Stars<br/>
        payload: "${escapeHtml(inv.payload)}"
      </div>
      <button class="btn btn-stars" id="confirmDemoStarsBtn">
        <img src="./assets/icon-star.svg" class="btn-icon" alt="" /> Оплатить ${inv.item.stars} Stars (Тест)
      </button>
      <button class="btn btn-outline" style="margin-top:8px" id="closeModalBtn">Отмена</button>
    `);

    document.getElementById('confirmDemoStarsBtn').addEventListener('click', async () => {
      try {
        const conf = await apiFetch('/api/payments/demo-confirm', {
          method: 'POST',
          body: JSON.stringify({ item_code: itemCode, is_gift: isGift, recipient_username: recipientUsername }),
        });
        closeModal();
        SoundFX.play('stars');
        launchConfetti();
        await loadAllData();
        if (conf.is_gift && !conf.delivered_direct && conf.gift_url) {
          openModal(`
            <img src="./assets/icon-crown.svg" style="width:68px;height:68px" alt="" />
            <h2>Подарочная ссылка готова!</h2>
            <p>Отправьте эту ссылку другу — подписка активируется автоматически:</p>
            <div class="share-box">${escapeHtml(conf.gift_url)}</div>
            <button class="btn btn-blue" id="shareNewGiftBtn">
              <img src="./assets/icon-share.svg" class="btn-icon" alt="" /> Отправить другу
            </button>
            <button class="btn btn-outline" style="margin-top:8px" id="closeModalBtn">Закрыть</button>
          `);
          document.getElementById('shareNewGiftBtn').addEventListener('click', () => {
            shareGiftLink(conf.gift_url, inv.item.days);
          });
          document.getElementById('closeModalBtn').addEventListener('click', closeModal);
        } else {
          showToast(conf.is_gift ? 'Подарок доставлен другу!' : 'Подписка PRO активирована!', 'success');
        }
      } catch (e) {
        showToast(e.message, 'error');
      }
    });
    document.getElementById('closeModalBtn').addEventListener('click', closeModal);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* ==================== MODAL HELPERS ==================== */
function openModal(html) {
  const backdrop = document.getElementById('modalBackdrop');
  backdrop.innerHTML = `<div class="modal-card">${html}</div>`;
  backdrop.classList.remove('hidden');
}

function closeModal() {
  SoundFX.play('click');
  document.getElementById('modalBackdrop').classList.add('hidden');
}

function toggleMusic() {
  state.musicOn = !state.musicOn;
  localStorage.setItem('lingofox_music', state.musicOn ? 'on' : 'off');
  updateHud();
  if (state.musicOn) {
    MusicEngine.start();
    showToast('Спокойная музыка включена', 'info');
  } else {
    MusicEngine.stop();
    showToast('Музыка выключена', 'info');
  }
}

function toggleSound() {
  state.soundOn = !state.soundOn;
  localStorage.setItem('lingofox_sound', state.soundOn ? 'on' : 'off');
  updateHud();
  if (state.soundOn) SoundFX.play('click');
  showToast(state.soundOn ? 'Игровые звуки включены' : 'Игровые звуки выключены', 'info');
}

function exitMiniAppCleanly() {
  MusicEngine.stop();
  if (state.blitzInterval) clearInterval(state.blitzInterval);
  if (tg && typeof tg.close === 'function') {
    tg.close();
  } else {
    showToast('В Telegram эта кнопка закрывает игру и возвращает в чат бота', 'info');
  }
}

function syncTelegramBackButton() {
  if (!tg || !tg.BackButton) return;
  const overlayOpen = !document.getElementById('gameOverlay').classList.contains('hidden');
  const modalOpen = !document.getElementById('modalBackdrop').classList.contains('hidden');
  if (overlayOpen || modalOpen) {
    tg.BackButton.show();
  } else {
    tg.BackButton.hide();
  }
}

/* ==================== BOOTSTRAP ==================== */
async function init() {
  if (tg) {
    tg.ready();
    tg.expand();
    if (typeof tg.disableClosingConfirmation === 'function') {
      tg.disableClosingConfirmation();
    }
    if (tg.BackButton) {
      tg.BackButton.onClick(() => {
        const modal = document.getElementById('modalBackdrop');
        if (!modal.classList.contains('hidden')) {
          closeModal();
          return;
        }
        const overlay = document.getElementById('gameOverlay');
        if (!overlay.classList.contains('hidden')) {
          if (state.blitzInterval) clearInterval(state.blitzInterval);
          overlay.classList.add('hidden');
          loadAllData();
          return;
        }
        exitMiniAppCleanly();
      });
    }
    if (typeof tg.onEvent === 'function') {
      tg.onEvent('deactivated', () => MusicEngine.stop());
    }
  }

  // Автоматически показываем системную кнопку «Назад» Telegram, когда открыт урок/шахматы/окно
  const overlayEl = document.getElementById('gameOverlay');
  const modalEl = document.getElementById('modalBackdrop');
  const obs = new MutationObserver(syncTelegramBackButton);
  obs.observe(overlayEl, { attributes: true, attributeFilter: ['class'] });
  obs.observe(modalEl, { attributes: true, attributeFilter: ['class'] });
  syncTelegramBackButton();

  // Первый клик пользователя разблокирует аудиоконтекст (игнорируем клик по самой кнопке выключения музыки!)
  const unlockAudioOnce = (ev) => {
    window.removeEventListener('pointerdown', unlockAudioOnce);
    if (ev && ev.target && ev.target.closest && ev.target.closest('#musicToggleBtn, #profileMusicToggleBtn, #exitMiniAppBtn')) {
      return;
    }
    getAudioCtx();
    if (state.musicOn) MusicEngine.start();
  };
  window.addEventListener('pointerdown', unlockAudioOnce, { passive: true });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) MusicEngine.stop();
    else if (state.musicOn) MusicEngine.start();
  });
  window.addEventListener('pagehide', () => MusicEngine.stop());
  window.addEventListener('beforeunload', () => MusicEngine.stop());

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      SoundFX.play('click');
      haptic('light');
      renderCurrentTab();
    });
  });

  document.getElementById('switchUserBtn').addEventListener('click', async () => {
    state.demoUserId = state.demoUserId === 100001 ? 100002 : 100001;
    localStorage.setItem('lingofox_demo_uid', String(state.demoUserId));
    SoundFX.play('click');
    showToast(
      state.demoUserId === 100001 ? 'Переключено на: Вы (Демо)' : 'Переключено на: Алексей (Друг)',
      'info'
    );
    await loadAllData();
  });

  document.getElementById('soundToggleBtn').addEventListener('click', toggleSound);
  document.getElementById('musicToggleBtn').addEventListener('click', toggleMusic);
  document.getElementById('exitMiniAppBtn').addEventListener('click', exitMiniAppCleanly);

  if (window.LINGOFOX_STATIC_HOST && window.LingoOfflineEngine) {
    // Сначала подгружаем вечный прогресс из Telegram CloudStorage, затем мгновенно рисуем всю игру!
    const cloudSnap = await CloudBackup.read();
    if (cloudSnap) window.LingoOfflineEngine.mergeFromCloudBackup(cloudSnap);
    await loadAllData();
    wakeRenderSilentlyInBackground();
  } else {
    await loadAllData({ skipBackupSave: true });
    const restored = await CloudBackup.restoreIfNeeded();
    if (restored) {
      await loadAllData();
    } else {
      CloudBackup.save();
    }
  }
  startHeartRegenTicker();

  const startParam =
    (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) ||
    new URLSearchParams(window.location.search).get('startapp');

  if (startParam && startParam.startsWith('duel_')) {
    const duelId = startParam.replace('duel_', '');
    state.activeTab = 'modes';
    renderCurrentTab();
    acceptDuel(duelId);
  } else if (startParam && startParam.startsWith('chess_')) {
    const chessId = startParam.replace('chess_', '');
    state.activeTab = 'modes';
    renderCurrentTab();
    window.LingoChess.openOnlineChessMatch(chessId, false);
  }
}

// Экспорт хелперов для модуля public/chess.js
window.LingoApp = {
  apiFetch,
  escapeHtml,
  showToast,
  loadAllData,
  openModal,
  closeModal,
  launchConfetti,
  speakEnglish,
  getUser: () => state.user,
  playSfx: (type, combo) => SoundFX.play(type, combo),
};

init().catch((err) => {
  document.getElementById('mainContent').innerHTML = `
    <div class="card">
      <h3>Ошибка запуска</h3>
      <p>${escapeHtml(err.message)}</p>
    </div>
  `;
});
