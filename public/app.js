/* LingoFox — Duolingo-style Telegram Mini App Frontend (3D Art + Real Vector Icons) */
const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;

const state = {
  user: null,
  config: { demo_mode: true, bot_username: 'LingoFoxPlayBot', webapp_url: window.location.origin },
  lessons: [],
  shopItems: [],
  leaderboard: [],
  myRank: 1,
  duels: [],
  activeTab: 'learn',
  demoUserId: Number(localStorage.getItem('lingofox_demo_uid') || '100001'),
  soundOn: localStorage.getItem('lingofox_sound') !== 'off',
  heartTimerInterval: null,
  blitzInterval: null,
};

/* Праздничное конфетти при победе или покупке */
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

/* Синтезатор игровых звуков */
const SoundFX = {
  ctx: null,
  play(type) {
    if (!state.soundOn) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) this.ctx = new AudioCtx();
      const now = this.ctx.currentTime;
      const playTone = (freq, start, dur, wave = 'sine', gainVal = 0.14) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now + start);
        gain.gain.setValueAtTime(gainVal, now + start);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur);
      };
      if (type === 'correct') {
        playTone(523.25, 0, 0.14, 'triangle', 0.16);
        playTone(659.25, 0.08, 0.22, 'triangle', 0.18);
      } else if (type === 'wrong') {
        playTone(230, 0, 0.16, 'sawtooth', 0.09);
        playTone(175, 0.11, 0.24, 'sawtooth', 0.09);
      } else if (type === 'win') {
        playTone(523.25, 0, 0.14, 'triangle', 0.15);
        playTone(659.25, 0.11, 0.14, 'triangle', 0.15);
        playTone(783.99, 0.22, 0.18, 'triangle', 0.16);
        playTone(1046.5, 0.34, 0.35, 'triangle', 0.18);
      } else if (type === 'coin') {
        playTone(880, 0, 0.09, 'sine', 0.13);
        playTone(1318.5, 0.07, 0.18, 'sine', 0.15);
      }
    } catch {
      // ignore
    }
  },
};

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
  if (!user) return '/assets/mascot-default.jpg';
  if (user.custom_avatar_url) return user.custom_avatar_url;
  const skin = user.active_skin_id || 'default';
  return `/assets/mascot-${skin}.jpg`;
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

async function apiFetch(url, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (tg && tg.initData) {
    headers['X-Telegram-Init-Data'] = tg.initData;
  } else {
    headers['X-Demo-User-Id'] = String(state.demoUserId);
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Ошибка сервера (${res.status})`);
  }
  return data;
}

function formatTimer(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function renderStarsIcons(count, total = 3) {
  let html = '<span class="stars-row">';
  for (let i = 0; i < total; i++) {
    html += `<img src="/assets/icon-star.svg" class="mini-star ${i < count ? '' : 'empty'}" alt="" />`;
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
    soundIcon.src = state.soundOn ? '/assets/icon-sound-on.svg' : '/assets/icon-sound-off.svg';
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
  updateHud();
}

async function loadAllData() {
  const [meRes, lessonsRes, shopRes, lbRes, duelsRes] = await Promise.all([
    apiFetch('/api/me'),
    apiFetch('/api/lessons'),
    apiFetch('/api/shop'),
    apiFetch('/api/leaderboard'),
    apiFetch('/api/duels'),
  ]);
  state.user = meRes.user;
  state.config = meRes.config;
  state.lessons = lessonsRes.lessons;
  state.shopItems = shopRes.items;
  state.leaderboard = lbRes.leaderboard;
  state.myRank = lbRes.my_rank;
  state.duels = duelsRes.duels;
  updateHud();
  renderCurrentTab();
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

/* ==================== TAB 1: LEARN (DUOLINGO PATH) ==================== */
function renderLearnTab() {
  const u = state.user;
  const completedCount = state.lessons.filter((l) => l.completed).length;
  const dailyGoalPct = Math.min(100, Math.round(((u.weekly_xp % 100) / 100) * 100) || (u.weekly_xp >= 100 ? 100 : 12));

  const levelsMap = new Map();
  for (const lesson of state.lessons) {
    if (!levelsMap.has(lesson.level_num)) {
      levelsMap.set(lesson.level_num, { title: lesson.level_title, lessons: [] });
    }
    levelsMap.get(lesson.level_num).lessons.push(lesson);
  }

  let sectionsHtml = '';
  for (const [lvlNum, group] of levelsMap.entries()) {
    const cardsHtml = group.lessons
      .map((l) => {
        const isCurrent = l.unlocked && !l.completed;
        const cls = l.completed ? 'completed' : isCurrent ? 'current' : 'locked';
        const cta = l.completed
          ? `<div class="lesson-cta done"><img src="/assets/icon-check.svg" alt="Пройдено" /></div>`
          : l.unlocked
            ? `<div class="lesson-cta go"><img src="/assets/icon-play.svg" alt="Играть" /></div>`
            : `<div class="lesson-cta lock"><img src="/assets/icon-lock.svg" alt="Закрыто" /></div>`;

        return `
          <div class="lesson-card ${cls}" data-lesson-id="${l.id}" data-unlocked="${l.unlocked}">
            ${isCurrent ? '<div class="start-float-badge">СТАРТ</div>' : ''}
            <img src="${escapeHtml(l.cover_url)}" alt="${escapeHtml(l.title)}" class="lesson-cover" />
            <div class="lesson-meta">
              <h3>${escapeHtml(l.title)}</h3>
              <p>${escapeHtml(l.subtitle)}</p>
              <div class="lesson-tags">
                <span class="tag-xp">+${l.xp_reward} XP</span>
                ${l.completed ? renderStarsIcons(l.stars, 3) : '<span style="color:var(--text-muted)">5 вопросов</span>'}
              </div>
            </div>
            ${cta}
          </div>
        `;
      })
      .join('');

    sectionsHtml += `
      <section class="level-section">
        <div class="level-header lvl-${lvlNum}">
          <span>${escapeHtml(group.title)}</span>
          <span class="level-pill">${group.lessons.filter((x) => x.completed).length} / ${group.lessons.length}</span>
        </div>
        <div class="path-nodes">${cardsHtml}</div>
      </section>
    `;
  }

  const main = document.getElementById('mainContent');
  main.innerHTML = `
    <div class="hero-banner">
      <img src="/assets/bot-welcome.jpg" alt="LingoFox" class="hero-cover-img" />
      <div class="hero-overlay-body">
        <img src="${escapeHtml(getMascotUrl(u))}" alt="Линго" class="hero-mascot" />
        <div class="hero-info">
          <h2>Привет, ${escapeHtml(u.first_name)}!${u.is_pro ? '<span class="pro-pill">PRO</span>' : ''}</h2>
          <p>Уроков пройдено: <b>${completedCount} из ${state.lessons.length}</b> • Стрик: <b>${u.streak_days} дн.</b></p>
          <div class="daily-goal-wrap" title="Прогресс до следующей награды">
            <div class="daily-goal-fill" style="width:${dailyGoalPct}%"></div>
          </div>
        </div>
      </div>
    </div>
    ${sectionsHtml}
  `;

  main.querySelectorAll('.lesson-card').forEach((card) => {
    card.addEventListener('click', () => {
      if (card.dataset.unlocked !== 'true') {
        showToast('Сначала пройдите предыдущий урок', 'error');
        haptic('error');
        return;
      }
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
    <h2 class="section-title"><img src="/assets/nav-modes.svg" class="title-icon" alt="" /> Игровые режимы</h2>

    <div class="card mode-card">
      <div class="mode-top">
        <img src="/assets/icon-blitz.svg" class="mode-icon blitz" alt="Блиц" />
        <div>
          <h3>Блиц на время (60 сек)</h3>
          <p>Отвечайте максимально быстро! Копите комбо и зарабатывайте бонусный XP. Сердечки не тратятся. Рекорд: <b>${u.blitz_best_score}</b></p>
        </div>
      </div>
      <button id="startBlitzBtn" class="btn btn-orange">
        <img src="/assets/icon-blitz.svg" class="btn-icon" alt="" /> Начать Блиц
      </button>
    </div>

    <div class="card mode-card">
      <div class="mode-top">
        <img src="/assets/icon-target.svg" class="mode-icon mistakes" alt="Ошибки" />
        <div>
          <h3>Тренировка ошибок (${u.mistakes_count})</h3>
          <p>Исправьте вопросы, в которых ошиблись ранее, и восстановите <b>+1 сердечко</b> бесплатно!</p>
        </div>
      </div>
      <button id="startMistakesBtn" class="btn btn-green" ${u.mistakes_count === 0 ? 'disabled' : ''}>
        <img src="/assets/icon-heart.svg" class="btn-icon" alt="" />
        ${u.mistakes_count > 0 ? `Разобрать ошибки (${u.mistakes_count})` : 'Ошибок пока нет — всё идеально!'}
      </button>
    </div>

    <div class="card mode-card">
      <div class="mode-top">
        <img src="/assets/icon-duel.svg" class="mode-icon duel" alt="Дуэль" />
        <div>
          <h3>Дуэль с друзьями</h3>
          <p>Пройдите 5 случайных вопросов и отправьте ссылку другу в Telegram — победитель получит +60 XP и 40 монет!</p>
        </div>
      </div>
      <button id="createDuelBtn" class="btn btn-blue">
        <img src="/assets/icon-duel.svg" class="btn-icon" alt="" /> Создать вызов
      </button>
      <div class="duel-list">${duelsHtml}</div>
    </div>
  `;

  document.getElementById('startBlitzBtn').addEventListener('click', startBlitzMode);
  document.getElementById('startMistakesBtn').addEventListener('click', startMistakesMode);
  document.getElementById('createDuelBtn').addEventListener('click', startNewDuel);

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

  const getAvatar = (p) => p.custom_avatar_url || `/assets/mascot-${p.active_skin_id || 'default'}.jpg`;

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
                ${num === 1 ? '<img src="/assets/icon-crown.svg" class="podium-crown" alt="" />' : ''}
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
              <img src="/assets/icon-flame.svg" alt="" /> Стрик: ${p.streak_days} дн. • Всего ${p.xp} XP
            </div>
          </div>
          <div class="lb-xp">${p.weekly_xp} XP</div>
        </div>
      `;
    })
    .join('');

  document.getElementById('mainContent').innerHTML = `
    <h2 class="section-title"><img src="/assets/nav-leaderboard.svg" class="title-icon" alt="" /> Изумрудная лига</h2>
    <div class="card" style="background:linear-gradient(135deg,#fef3c7,#fde68a);border-color:#f59e0b;margin-bottom:14px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
        <div>
          <strong style="font-size:16px">Ваше место в лиге: #${state.myRank}</strong>
          <div style="font-size:12.5px;font-weight:700;color:#78350f">Зарабатывайте XP в уроках, блице и дуэлях, чтобы попасть на пьедестал!</div>
        </div>
        <img src="/assets/icon-crown.svg" style="width:44px;height:44px;flex-shrink:0" alt="" />
      </div>
    </div>
    ${podiumHtml}
    ${rowsHtml}
  `;
}

/* ==================== TAB 4: SHOP (TELEGRAM STARS + COINS) ==================== */
function renderShopTab() {
  const u = state.user;
  const itemsHtml = state.shopItems
    .map((item) => {
      const ownedSkin = item.type === 'skin' && u.unlocked_skins.includes(item.skinId);
      const starsBtn = ownedSkin
        ? `<button class="btn btn-outline btn-sm" disabled>Уже в коллекции</button>`
        : `<button class="btn btn-stars btn-sm buy-stars-btn" data-code="${item.code}">
             <img src="/assets/icon-star.svg" class="btn-icon" alt="" /> ${item.stars} Stars
           </button>`;

      const coinsBtn =
        item.coins && !ownedSkin
          ? `<button class="btn btn-outline btn-sm buy-coins-btn" data-code="${item.code}">
               <img src="/assets/icon-coin.svg" class="btn-icon" alt="" /> ${item.coins}
             </button>`
          : '';

      return `
        <div class="card shop-item">
          <div class="shop-item-head">
            <img src="${escapeHtml(item.icon)}" alt="" class="shop-item-icon" />
            <div class="shop-item-info">
              <h3>${escapeHtml(item.title)}</h3>
              <p>${escapeHtml(item.description)}</p>
            </div>
          </div>
          <div class="shop-actions ${coinsBtn ? '' : 'single'}">
            ${starsBtn}
            ${coinsBtn}
          </div>
        </div>
      `;
    })
    .join('');

  const main = document.getElementById('mainContent');
  main.innerHTML = `
    <h2 class="section-title"><img src="/assets/nav-shop.svg" class="title-icon" alt="" /> Магазин LingoFox</h2>
    <div class="card" style="background:var(--blue-soft);border-color:#7dd3fc">
      <div style="font-size:13px;font-weight:700;line-height:1.45">
        <b>Оплата Telegram Stars (XTR):</b> ${
          state.config.demo_mode
            ? 'демо-симулятор для браузера. Внутри Telegram открывается нативное окно оплаты Stars!'
            : 'подключена настоящая оплата внутри Telegram в 1 клик!'
        }
      </div>
    </div>
    <div class="shop-grid">${itemsHtml}</div>
  `;

  main.querySelectorAll('.buy-stars-btn').forEach((btn) => {
    btn.addEventListener('click', () => handleStarsPurchase(btn.dataset.code));
  });
  main.querySelectorAll('.buy-coins-btn').forEach((btn) => {
    btn.addEventListener('click', () => handleCoinsPurchase(btn.dataset.code));
  });
}

/* ==================== TAB 5: PROFILE & CUSTOM ASSETS STUDIO ==================== */
function renderProfileTab() {
  const u = state.user;
  const allSkins = [
    { id: 'default', label: 'Классика' },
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
          <img src="/assets/mascot-${s.id}.jpg" alt="${s.label}" />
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
        Заморозок стрика: <b>${u.streak_freezes}</b>${
          u.is_pro ? ` • PRO до ${new Date(u.pro_until).toLocaleDateString('ru-RU')}` : ''
        }
      </div>
    </div>

    <div class="stats-grid">
      <div class="stat-box"><img src="/assets/icon-star.svg" alt="" /><div><div class="num">${u.xp}</div><div class="lbl">Всего XP</div></div></div>
      <div class="stat-box"><img src="/assets/icon-flame.svg" alt="" /><div><div class="num">${u.streak_days}</div><div class="lbl">Стрик (дней)</div></div></div>
      <div class="stat-box"><img src="/assets/icon-blitz.svg" alt="" /><div><div class="num">${u.blitz_best_score}</div><div class="lbl">Рекорд Блица</div></div></div>
      <div class="stat-box"><img src="/assets/icon-duel.svg" alt="" /><div><div class="num">${u.duels_won}</div><div class="lbl">Побед в дуэлях</div></div></div>
    </div>

    <div class="card">
      <h3 style="margin:0 0 10px;font-size:16px;font-weight:900">3D-скины персонажа</h3>
      <div class="skins-grid">${skinsHtml}</div>
    </div>

    <div class="card">
      <h3 style="margin:0 0 6px;font-size:16px;font-weight:900">Свои иконки и картинки</h3>
      <p style="margin:0 0 10px;font-size:12.5px;font-weight:700;color:var(--text-muted)">
        Загрузите свой PNG / JPG / WebP / SVG файл — он сохранится на сервере и сразу появится в игре!
      </p>
      <div class="upload-row">
        <label class="btn btn-blue btn-sm" style="cursor:pointer">
          <img src="/assets/icon-upload.svg" class="btn-icon" alt="" /> Загрузить своё фото персонажа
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

  main.querySelectorAll('.skin-tile').forEach((tile) => {
    tile.addEventListener('click', async () => {
      if (tile.dataset.unlocked !== 'true') {
        showToast('Откройте этот скин в магазине', 'info');
        return;
      }
      try {
        const res = await apiFetch('/api/profile/equip-skin', {
          method: 'POST',
          body: JSON.stringify({ skin_id: tile.dataset.skin }),
        });
        state.user = res.user;
        SoundFX.play('coin');
        showToast('3D-скин применён!', 'success');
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
      SoundFX.play('win');
      launchConfetti();
      showToast(target === 'avatar' ? 'Новое фото персонажа сохранено!' : 'Обложка урока обновлена!', 'success');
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

function runQuizSession({ mode, lesson, questions }) {
  let idx = 0;
  let correctCount = 0;
  let answered = false;

  const overlay = document.getElementById('gameOverlay');
  overlay.classList.remove('hidden');

  function renderQuestion() {
    answered = false;
    const q = questions[idx];
    const progressPct = Math.round((idx / questions.length) * 100);
    const letters = ['A', 'B', 'C', 'D'];
    const heartsDisplay = state.user.is_pro ? 'PRO' : state.user.hearts;

    overlay.innerHTML = `
      <div class="game-container">
        <div class="game-top">
          <button id="exitGameBtn" class="close-game-btn">✕</button>
          <div class="progress-track"><div class="progress-fill" style="width:${progressPct}%"></div></div>
          <div class="hud-stat" style="padding:4px 9px">
            <img src="/assets/icon-heart.svg" class="hud-icon" alt="" />
            <span id="gameHearts" class="hud-val hearts">${heartsDisplay}</span>
          </div>
        </div>
        <div class="game-body">
          <div style="font-size:12px;font-weight:900;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.5px">
            ${escapeHtml(lesson.title)} • Вопрос ${idx + 1} из ${questions.length}
          </div>
          <div class="mascot-dialogue">
            <img id="quizMascot" src="${escapeHtml(getMascotUrl(state.user))}" alt="Линго" />
            <div class="speech-bubble">
              <h3>${escapeHtml(q.prompt)}</h3>
              ${q.hint ? `<small>Подсказка: ${escapeHtml(q.hint)}</small>` : ''}
            </div>
          </div>
          <div class="options-list">
            ${q.options
              .map(
                (opt, i) => `
                <button class="option-btn" data-index="${i}">
                  <span class="option-letter">${letters[i] || i + 1}</span>
                  <span>${escapeHtml(opt)}</span>
                </button>
              `
              )
              .join('')}
          </div>
        </div>
        <div id="feedbackSlot"></div>
      </div>
    `;

    document.getElementById('exitGameBtn').addEventListener('click', () => {
      overlay.classList.add('hidden');
      loadAllData();
    });

    overlay.querySelectorAll('.option-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (answered) return;
        answered = true;
        const selectedIndex = Number(btn.dataset.index);

        try {
          const res = await apiFetch('/api/answer', {
            method: 'POST',
            body: JSON.stringify({ question_id: q.id, selected_index: selectedIndex, mode }),
          });

          state.user.hearts = res.hearts;
          document.getElementById('gameHearts').textContent = res.is_pro ? 'PRO' : res.hearts;

          const mascot = document.getElementById('quizMascot');
          overlay.querySelectorAll('.option-btn').forEach((b, i) => {
            b.disabled = true;
            if (i === res.correct_index) b.classList.add('correct');
            if (i === selectedIndex && !res.correct) b.classList.add('wrong');
          });

          if (res.correct) {
            correctCount += 1;
            mascot.classList.add('happy');
            SoundFX.play('correct');
            haptic('success');
          } else {
            mascot.classList.add('sad');
            SoundFX.play('wrong');
            haptic('error');
          }

          const outOfHearts = mode === 'lesson' && !res.is_pro && res.hearts <= 0;
          const slot = document.getElementById('feedbackSlot');
          slot.innerHTML = `
            <div class="feedback-drawer ${res.correct ? 'correct' : 'wrong'}">
              <div class="feedback-title">${res.correct ? 'Верно! Отличная работа' : 'Не совсем так'}</div>
              <p class="feedback-text">${escapeHtml(res.explanation)}</p>
              <button id="nextStepBtn" class="btn ${res.correct ? 'btn-green' : 'btn-orange'}">
                ${outOfHearts ? 'Жизни закончились' : idx + 1 < questions.length ? 'Далее →' : 'Завершить урок'}
              </button>
            </div>
          `;

          document.getElementById('nextStepBtn').addEventListener('click', async () => {
            if (outOfHearts) {
              overlay.classList.add('hidden');
              await loadAllData();
              openModal(`
                <img src="/assets/icon-heart.svg" style="width:68px;height:68px" alt="" />
                <h2>Закончились жизни!</h2>
                <p>Восстановите сердечки в магазине за Telegram Stars или монеты, либо пройдите «Тренировку ошибок», чтобы получить +1 сердечко бесплатно.</p>
                <button class="btn btn-stars" id="goShopFromHearts">
                  <img src="/assets/icon-star.svg" class="btn-icon" alt="" /> Перейти в магазин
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
              renderQuestion();
            } else {
              overlay.classList.add('hidden');
              await finishQuizSession({ mode, lesson, correctCount, totalCount: questions.length });
            }
          });
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  renderQuestion();
}

async function finishQuizSession({ mode, lesson, correctCount, totalCount }) {
  try {
    SoundFX.play('win');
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
          <span class="reward-pill"><img src="/assets/icon-star.svg" alt="" /> +${res.reward.earnedXp} XP</span>
          <span class="reward-pill"><img src="/assets/icon-coin.svg" alt="" /> +${res.reward.earnedCoins}</span>
          <span class="reward-pill"><img src="/assets/icon-flame.svg" alt="" /> ${res.reward.streak} дн.</span>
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
        <img src="/assets/icon-heart.svg" style="width:72px;height:72px" alt="" />
        <h2>Ошибки проработаны!</h2>
        <p>Исправлено вопросов: <b>${correctCount}</b>${res.heart_restored ? '<br/>Вы восстановили +1 сердечко!' : ''}</p>
        <div class="reward-pills">
          <span class="reward-pill"><img src="/assets/icon-star.svg" alt="" /> +${res.reward.earnedXp} XP</span>
          <span class="reward-pill"><img src="/assets/icon-coin.svg" alt="" /> +${res.reward.earnedCoins}</span>
        </div>
        <button class="btn btn-green" id="closeModalBtn">Отлично!</button>
      `);
      document.getElementById('closeModalBtn').addEventListener('click', closeModal);
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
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
        <img src="/assets/icon-blitz.svg" style="width:74px;height:74px" alt="" />
        <h2>Блиц завершён!</h2>
        <p>Верных ответов: <b>${score}</b> • Макс. комбо: <b>x${maxCombo}</b></p>
        <div class="reward-pills">
          <span class="reward-pill"><img src="/assets/icon-star.svg" alt="" /> +${res.reward.earnedXp} XP</span>
          <span class="reward-pill"><img src="/assets/icon-coin.svg" alt="" /> +${res.reward.earnedCoins}</span>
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
            SoundFX.play('correct');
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
        if (timeLeft <= 10) el.classList.add('urgent');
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
          SoundFX.play('correct');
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
                <img src="/assets/icon-duel.svg" style="width:74px;height:74px" alt="" />
                <h2>${won ? 'Вы победили!' : tie ? 'Ничья!' : 'Соперник оказался быстрее'}</h2>
                <p><b>${escapeHtml(d.challenger_name)}</b> (${d.challenger_score}/5) vs <b>${escapeHtml(d.opponent_name)}</b> (${d.opponent_score}/5)</p>
                <div class="reward-pills">
                  <span class="reward-pill"><img src="/assets/icon-star.svg" alt="" /> +${res.reward.earnedXp + (won ? 60 : 0)} XP</span>
                  <span class="reward-pill"><img src="/assets/icon-coin.svg" alt="" /> +${res.reward.earnedCoins + (won ? 40 : 0)}</span>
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
    <img src="/assets/icon-duel.svg" style="width:70px;height:70px" alt="" />
    <h2>Вызов #${escapeHtml(duelId)} готов!</h2>
    <p>Ваш результат: <b>${score} из 5</b>. Отправьте эту ссылку другу в Telegram:</p>
    <div class="share-box">${escapeHtml(activeUrl)}</div>
    <button class="btn btn-blue" id="shareDuelActionBtn">
      <img src="/assets/icon-share.svg" class="btn-icon" alt="" /> Поделиться вызовом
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
    showToast(err.message, 'error');
    haptic('error');
  }
}

async function handleStarsPurchase(itemCode) {
  try {
    const inv = await apiFetch('/api/payments/create-invoice', {
      method: 'POST',
      body: JSON.stringify({ item_code: itemCode }),
    });

    if (inv.mode === 'telegram_live' && tg && tg.openInvoice) {
      tg.openInvoice(inv.invoice_url, async (status) => {
        if (status === 'paid') {
          SoundFX.play('win');
          launchConfetti();
          haptic('success');
          showToast('Оплата Stars прошла успешно!', 'success');
          await loadAllData();
        } else if (status === 'cancelled') {
          showToast('Оплата отменена', 'info');
        }
      });
      return;
    }

    openModal(`
      <img src="/assets/icon-star.svg" style="width:64px;height:64px" alt="Stars" />
      <h2>Оплата Telegram Stars</h2>
      <p><b>${escapeHtml(inv.item.title)}</b><br/>${escapeHtml(inv.item.description)}</p>
      <div class="stars-sheet-code">
        method: createInvoiceLink<br/>
        currency: "XTR" (Telegram Stars)<br/>
        provider_token: ""<br/>
        amount: ${inv.item.stars} Stars<br/>
        payload: "${escapeHtml(inv.payload)}"
      </div>
      <button class="btn btn-stars" id="confirmDemoStarsBtn">
        <img src="/assets/icon-star.svg" class="btn-icon" alt="" /> Оплатить ${inv.item.stars} Stars (Тест)
      </button>
      <button class="btn btn-outline" style="margin-top:8px" id="closeModalBtn">Отмена</button>
    `);

    document.getElementById('confirmDemoStarsBtn').addEventListener('click', async () => {
      try {
        const conf = await apiFetch('/api/payments/demo-confirm', {
          method: 'POST',
          body: JSON.stringify({ item_code: itemCode }),
        });
        closeModal();
        SoundFX.play('win');
        launchConfetti();
        showToast(`Покупка зачислена! Charge ID: ${conf.charge_id}`, 'success');
        await loadAllData();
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
  document.getElementById('modalBackdrop').classList.add('hidden');
}

/* ==================== BOOTSTRAP ==================== */
async function init() {
  if (tg) {
    tg.ready();
    tg.expand();
  }

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      haptic('light');
      renderCurrentTab();
    });
  });

  document.getElementById('switchUserBtn').addEventListener('click', async () => {
    state.demoUserId = state.demoUserId === 100001 ? 100002 : 100001;
    localStorage.setItem('lingofox_demo_uid', String(state.demoUserId));
    showToast(
      state.demoUserId === 100001 ? 'Переключено на: Вы (Демо)' : 'Переключено на: Алексей (Друг)',
      'info'
    );
    await loadAllData();
  });

  document.getElementById('soundToggleBtn').addEventListener('click', () => {
    state.soundOn = !state.soundOn;
    localStorage.setItem('lingofox_sound', state.soundOn ? 'on' : 'off');
    updateHud();
  });

  await loadAllData();
  startHeartRegenTicker();

  const startParam =
    (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) ||
    new URLSearchParams(window.location.search).get('startapp');

  if (startParam && startParam.startsWith('duel_')) {
    const duelId = startParam.replace('duel_', '');
    state.activeTab = 'modes';
    renderCurrentTab();
    acceptDuel(duelId);
  }
}

init().catch((err) => {
  document.getElementById('mainContent').innerHTML = `
    <div class="card">
      <h3>Ошибка запуска</h3>
      <p>${escapeHtml(err.message)}</p>
    </div>
  `;
});
