/* LingoFox Instant Offline-First Engine (0ms boot on GitHub Pages + seamless Render Cloud Sync) */
(function () {
  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  const LOCAL_STATE_KEY = 'lingofox_instant_state_v1';

  function normText(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/i['’]m\b/g, 'i am')
      .replace(/you['’]re\b/g, 'you are')
      .replace(/it['’]s\b/g, 'it is')
      .replace(/don['’]t\b/g, 'do not')
      .replace(/i['’]d\b/g, 'i would')
      .replace(/[^a-zа-я0-9\s]/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function lev(a, b) {
    const m = a.length;
    const n = b.length;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const c = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + c);
      }
    }
    return dp[m][n];
  }

  function fuzzyCheck(userTxt, accepted) {
    const u = normText(userTxt);
    if (!u) return { ok: false, almost: false };
    for (const a of accepted) {
      const na = normText(a);
      if (!na) continue;
      if (u === na) return { ok: true, almost: false };
      const maxD = na.length >= 10 ? 2 : na.length >= 5 ? 1 : 0;
      if (lev(u, na) <= maxD) return { ok: true, almost: true };
    }
    return { ok: false, almost: false };
  }

  function speechCheck(spoken, target) {
    const sw = new Set(normText(spoken).split(' ').filter(Boolean));
    const tw = normText(target).split(' ').filter(Boolean);
    if (!tw.length) return true;
    let hits = 0;
    for (const t of tw) {
      if (sw.has(t)) hits += 1;
      else {
        for (const s of sw) {
          if (lev(s, t) <= 1) {
            hits += 1;
            break;
          }
        }
      }
    }
    return hits / tw.length >= 0.6;
  }

  function getTgUser() {
    const u = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
    if (u && u.id) {
      return { id: Number(u.id), username: u.username || null, first_name: u.first_name || 'Игрок' };
    }
    return { id: 100001, username: 'player', first_name: 'Игрок' };
  }

  function loadStore() {
    const tgU = getTgUser();
    let s = null;
    try {
      const raw = localStorage.getItem(LOCAL_STATE_KEY);
      if (raw) s = JSON.parse(raw);
    } catch {}
    if (!s || Number(s.telegram_id) !== tgU.id) {
      // Try importing from CloudBackup key if present
      let backup = null;
      try {
        backup = JSON.parse(localStorage.getItem('lingofox_progress_v1') || 'null');
      } catch {}
      s = {
        telegram_id: tgU.id,
        username: tgU.username,
        first_name: tgU.first_name,
        xp: backup ? backup.xp || 0 : 0,
        weekly_xp: backup ? backup.weekly_xp || 0 : 0,
        coins: backup ? backup.coins || 150 : 150,
        hearts: 5,
        hearts_updated_at: null,
        streak_days: backup ? backup.streak_days || 0 : 0,
        streak_freezes: 1,
        last_lesson_date: null,
        pro_until: backup ? backup.pro_until || null : null,
        active_skin_id: backup ? backup.active_skin_id || 'default' : 'default',
        difficulty: backup ? backup.difficulty || 'beginner' : 'beginner',
        custom_avatar_url: null,
        unlocked_skins: backup && Array.isArray(backup.unlocked_skins) ? backup.unlocked_skins : ['default'],
        blitz_best_score: backup ? backup.blitz_best_score || 0 : 0,
        duels_won: 0,
        chess_wins: backup ? backup.chess_wins || 0 : 0,
        referrals_count: 0,
        progress: {},
        mistakes: {},
        chess_lessons: [],
        chess_bot_wins: {},
        promo_used: false,
        purchases: [],
      };
      if (backup && Array.isArray(backup.completed_lessons)) {
        for (const cl of backup.completed_lessons) {
          s.progress[String(cl.order_num)] = { stars: cl.stars || 3, best_score: cl.best_score || 5 };
        }
      }
    } else {
      s.first_name = tgU.first_name || s.first_name;
      s.username = tgU.username || s.username;
    }
    return s;
  }

  function saveStore(s) {
    try {
      localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(s));
    } catch {}
    // Also mirror to Telegram CloudStorage so progress survives device switch & Render sleep!
    const snap = {
      uid: s.telegram_id,
      xp: s.xp,
      weekly_xp: s.weekly_xp,
      coins: s.coins,
      streak_days: s.streak_days,
      blitz_best_score: s.blitz_best_score,
      chess_wins: s.chess_wins,
      difficulty: s.difficulty,
      active_skin_id: s.active_skin_id,
      unlocked_skins: s.unlocked_skins,
      pro_until: s.pro_until,
      chess_lessons: s.chess_lessons || [],
      completed_lessons: Object.entries(s.progress || {}).map(([ord, v]) => ({
        order_num: Number(ord),
        stars: v.stars || 3,
        best_score: v.best_score || 5,
      })),
      saved_at: Date.now(),
    };
    const json = JSON.stringify(snap);
    try {
      localStorage.setItem('lingofox_progress_v1', json);
    } catch {}
    if (tg && tg.CloudStorage && typeof tg.CloudStorage.setItem === 'function') {
      try {
        tg.CloudStorage.setItem('lingofox_progress_v1', json);
      } catch {}
    }
  }

  function isPro(s) {
    return Boolean(s.pro_until && Date.parse(s.pro_until) > Date.now());
  }

  function syncHearts(s) {
    if (isPro(s)) {
      s.hearts = 5;
      s.next_heart_in_sec = 0;
      return;
    }
    if (s.hearts < 5 && s.hearts_updated_at) {
      const interval = 15 * 60 * 1000;
      const elapsed = Date.now() - Date.parse(s.hearts_updated_at);
      const gained = Math.floor(elapsed / interval);
      if (gained > 0) {
        s.hearts = Math.min(5, s.hearts + gained);
        s.hearts_updated_at = s.hearts >= 5 ? null : new Date(Date.parse(s.hearts_updated_at) + gained * interval).toISOString();
      }
      s.next_heart_in_sec = s.hearts < 5 && s.hearts_updated_at ? Math.max(1, Math.ceil((Date.parse(s.hearts_updated_at) + interval - Date.now()) / 1000)) : 0;
    } else {
      s.next_heart_in_sec = 0;
    }
  }

  function formatUser(s) {
    syncHearts(s);
    const pro = isPro(s);
    const lessonsCompleted = Object.keys(s.progress || {}).length;
    const mistakesCount = Object.keys(s.mistakes || {}).length;
    const badges = [
      { id: 'first_lesson', title: 'Первый шаг', desc: 'Завершите первый урок', icon: './assets/badge-first.svg', unlocked: lessonsCompleted >= 1 },
      { id: 'streak_3', title: 'В огне', desc: 'Стрик 3 дня подряд', icon: './assets/badge-streak.svg', unlocked: s.streak_days >= 3 },
      { id: 'blitz_master', title: 'Молния', desc: 'Наберите 5+ ответов в Блице', icon: './assets/badge-blitz.svg', unlocked: s.blitz_best_score >= 5 },
      { id: 'duel_champ', title: 'Дуэлянт', desc: 'Победите в дуэли с другом', icon: './assets/badge-duel.svg', unlocked: s.duels_won >= 1 },
      { id: 'collector', title: 'Стиляга', desc: 'Откройте дополнительный скин', icon: './assets/badge-skin.svg', unlocked: (s.unlocked_skins || []).length >= 2 },
    ];
    return {
      ...s,
      is_pro: pro,
      max_hearts: 5,
      lessons_completed: lessonsCompleted,
      mistakes_count: mistakesCount,
      badges,
    };
  }

  function addRewards(s, baseXp, baseCoins) {
    const pro = isPro(s);
    const earnedXp = pro ? Math.round(baseXp * 1.25) : baseXp;
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400_000).toISOString().slice(0, 10);
    if (s.last_lesson_date !== today) {
      s.streak_days = !s.last_lesson_date || s.last_lesson_date === yesterday ? (s.streak_days || 0) + 1 : 1;
      s.last_lesson_date = today;
    }
    s.xp = (s.xp || 0) + earnedXp;
    s.weekly_xp = (s.weekly_xp || 0) + earnedXp;
    s.coins = (s.coins || 0) + baseCoins;
    saveStore(s);
    return { earnedXp, earnedCoins: baseCoins, streak: s.streak_days, proBonus: pro };
  }

  function handleLocalApi(url, options = {}) {
    const bundle = window.LINGOFOX_BUNDLE;
    if (!bundle) return null;

    const method = (options.method || 'GET').toUpperCase();
    const body = options.body ? JSON.parse(options.body) : {};
    const s = loadStore();

    if (method === 'GET' && url === '/api/me') {
      return {
        user: formatUser(s),
        config: {
          demo_mode: false,
          bot_username: 'LingoFoxPlayBot',
          webapp_url: window.location.origin + window.location.pathname,
          referral_url: `https://t.me/LingoFoxPlayBot?start=ref_${s.telegram_id}`,
          is_owner: Number(s.telegram_id) === 6314842175,
        },
      };
    }

    if (method === 'GET' && url === '/api/lessons') {
      const prevByLvl = new Map();
      const lessons = bundle.lessons.map((l) => {
        const p = s.progress[String(l.order_num)];
        const completed = Boolean(p);
        const isFirst = !prevByLvl.has(l.level_num);
        const unlocked = (isFirst ? true : prevByLvl.get(l.level_num)) || completed;
        prevByLvl.set(l.level_num, completed);
        return {
          ...l,
          completed,
          unlocked,
          stars: p ? p.stars : 0,
          best_score: p ? p.best_score : 0,
        };
      });
      return { lessons };
    }

    const lq = url.match(/^\/api\/lessons\/(\d+)\/questions$/);
    if (method === 'GET' && lq) {
      syncHearts(s);
      if (s.hearts <= 0 && !isPro(s)) {
        throw new Error('Закончились сердечки! Восстановите их в магазине или пройдите тренировку ошибок.');
      }
      const lid = Number(lq[1]);
      const lesson = bundle.lessons.find((l) => l.id === lid);
      if (!lesson) throw new Error('Урок не найден');
      const questions = (bundle.questionsByLesson[String(lid)] || []).map((q) => ({ ...q }));
      // Interleave 1 mistake if any
      const mIds = Object.keys(s.mistakes || {}).map(Number);
      const qIds = new Set(questions.map((x) => x.id));
      const reviewId = mIds.find((id) => !qIds.has(id) && bundle.questionById[String(id)]);
      if (reviewId) {
        questions.push({ ...bundle.questionById[String(reviewId)], is_review: true });
      }
      return { lesson, questions };
    }

    if (method === 'POST' && url === '/api/answer') {
      const qid = Number(body.question_id);
      const qType = body.q_type || 'choice';
      if (qid < 0 && (qType === 'match_pairs' || qType === 'teach' || qType === 'speak')) {
        return {
          correct: true,
          almost: Boolean(body.skipped),
          correct_index: 0,
          explanation: qType === 'speak' ? 'Отличная тренировка произношения!' : 'Отлично!',
          hearts: s.hearts,
          is_pro: isPro(s),
        };
      }
      const q = bundle.questionById[String(qid)];
      if (!q) throw new Error('Вопрос не найден');
      const meta = q.meta || {};
      let correct = false;
      let almost = false;
      let correctDisplay = (q.options && q.options[q.correct_index]) || '';

      if (qType === 'teach') {
        correct = true;
      } else if (qType === 'word_bank') {
        const exp = meta.answer_words || [];
        correct = normText((body.selected_words || []).join(' ')) === normText(exp.join(' '));
        correctDisplay = exp.join(' ');
      } else if (qType === 'match_pairs') {
        correct = Boolean(body.matched_all);
      } else if (qType === 'fix_error') {
        correct = Number(body.wrong_index) === meta.wrong_index && String(body.selected_fix || '').toLowerCase() === String(meta.correct_fix || '').toLowerCase();
        correctDisplay = (meta.tokens || []).map((t, i) => (i === meta.wrong_index ? meta.correct_fix : t)).join(' ');
      } else if (qType === 'free_text') {
        const fz = fuzzyCheck(body.text_answer || '', meta.accepted || [correctDisplay]);
        correct = fz.ok;
        almost = fz.almost;
        correctDisplay = meta.display_answer || correctDisplay;
      } else if (qType === 'speak') {
        correct = body.skipped ? true : speechCheck(body.spoken_text || '', meta.target_en || correctDisplay);
        almost = Boolean(body.skipped);
        correctDisplay = meta.target_en || correctDisplay;
      } else {
        correct = Number(body.selected_index) === q.correct_index;
      }

      if (!correct) {
        if (body.mode !== 'mistakes' && !isPro(s)) {
          if (s.hearts === 5) s.hearts_updated_at = new Date().toISOString();
          s.hearts = Math.max(0, s.hearts - 1);
        }
        s.mistakes[String(qid)] = (s.mistakes[String(qid)] || 0) + 1;
      } else if (body.mode === 'mistakes' || body.is_review) {
        delete s.mistakes[String(qid)];
      }
      saveStore(s);
      return { correct, almost, correct_index: q.correct_index, correct_display: correctDisplay, explanation: q.explanation, hearts: s.hearts, is_pro: isPro(s) };
    }

    const lc = url.match(/^\/api\/lessons\/(\d+)\/complete$/);
    if (method === 'POST' && lc) {
      const lid = Number(lc[1]);
      const lesson = bundle.lessons.find((l) => l.id === lid);
      const ratio = Number(body.correct_count || 0) / Math.max(1, Number(body.total_count || 5));
      const stars = ratio >= 0.99 ? 3 : ratio >= 0.7 ? 2 : 1;
      const key = String(lesson.order_num);
      const prev = s.progress[key];
      s.progress[key] = {
        stars: Math.max(stars, prev ? prev.stars : 0),
        best_score: Math.max(Number(body.correct_count || 0), prev ? prev.best_score : 0),
      };
      const reward = addRewards(s, prev ? Math.round(lesson.xp_reward * 0.6) : lesson.xp_reward, prev ? Math.round(lesson.coin_reward * 0.5) : lesson.coin_reward);
      return { stars, reward, user: formatUser(s) };
    }

    if (method === 'GET' && url === '/api/modes/blitz') {
      const fast = Object.values(bundle.questionById)
        .filter((q) => ['choice', 'fill_blank', 'listening', 'dialogue'].includes(q.q_type))
        .sort(() => Math.random() - 0.5)
        .slice(0, 20);
      return { duration_sec: 60, questions: fast };
    }

    if (method === 'POST' && url === '/api/modes/blitz/finish') {
      const cnt = Math.max(0, Math.min(20, Number(body.correct_count || 0)));
      const combo = Math.max(0, Math.min(20, Number(body.max_combo || 0)));
      if (cnt > (s.blitz_best_score || 0)) s.blitz_best_score = cnt;
      const reward = cnt > 0 ? addRewards(s, cnt * 10 + combo * 5, cnt * 4) : { earnedXp: 0, earnedCoins: 0, streak: s.streak_days };
      return { correct_count: cnt, max_combo: combo, reward, user: formatUser(s) };
    }

    if (method === 'GET' && url === '/api/modes/mistakes') {
      const qs = Object.keys(s.mistakes || {})
        .map((id) => bundle.questionById[id])
        .filter(Boolean)
        .slice(0, 10);
      return { questions: qs };
    }

    if (method === 'POST' && url === '/api/modes/mistakes/complete') {
      const cnt = Math.max(0, Number(body.fixed_count || 0));
      let restored = false;
      if (cnt > 0 && s.hearts < 5) {
        s.hearts = Math.min(5, s.hearts + 1);
        if (s.hearts >= 5) s.hearts_updated_at = null;
        restored = true;
      }
      const reward = cnt > 0 ? addRewards(s, cnt * 12, cnt * 5) : { earnedXp: 0, earnedCoins: 0, streak: s.streak_days };
      return { fixed_count: cnt, heart_restored: restored, reward, user: formatUser(s) };
    }

    if (method === 'GET' && url === '/api/chess/hub') {
      return { completed_lessons: s.chess_lessons || [], bot_wins: s.chess_bot_wins || {}, games: [] };
    }

    if (method === 'POST' && url === '/api/chess/lesson/complete') {
      const n = Number(body.lesson_num || 1);
      if (!s.chess_lessons.includes(n)) s.chess_lessons.push(n);
      const reward = addRewards(s, 45, 25);
      return { ok: true, reward, user: formatUser(s) };
    }

    if (method === 'POST' && url === '/api/chess/bot/finish') {
      const lvl = Math.max(1, Math.min(5, Number(body.bot_level || 1)));
      let xp = 15;
      let coins = 10;
      if (body.outcome === 'win') {
        xp = 40 + lvl * 22;
        coins = 20 + lvl * 12;
        s.chess_wins = (s.chess_wins || 0) + 1;
        s.chess_bot_wins[lvl] = (s.chess_bot_wins[lvl] || 0) + 1;
      } else if (body.outcome === 'draw') {
        xp = 30;
        coins = 15;
      }
      const reward = addRewards(s, xp, coins);
      return { ok: true, bot_level: lvl, outcome: body.outcome, reward, user: formatUser(s) };
    }

    if (method === 'GET' && url === '/api/shop') {
      return { items: bundle.shopItems, gifts: [], stars_live: true };
    }

    if (method === 'GET' && url === '/api/leaderboard') {
      const all = [
        ...bundle.demoLeaderboard,
        {
          telegram_id: s.telegram_id,
          first_name: s.first_name,
          username: s.username,
          xp: s.xp,
          weekly_xp: s.weekly_xp,
          streak_days: s.streak_days,
          active_skin_id: s.active_skin_id,
          custom_avatar_url: s.custom_avatar_url,
          is_pro: isPro(s),
          is_me: true,
        },
      ].sort((a, b) => b.weekly_xp - a.weekly_xp || b.xp - a.xp);
      const ranked = all.map((r, i) => ({ rank: i + 1, ...r }));
      const meRow = ranked.find((r) => r.is_me);
      return { leaderboard: ranked, my_rank: meRow ? meRow.rank : 1 };
    }

    if (method === 'GET' && url === '/api/duels') {
      return { duels: [] };
    }

    if (method === 'POST' && url === '/api/profile/difficulty') {
      if (['beginner', 'intermediate', 'pro'].includes(body.difficulty)) {
        s.difficulty = body.difficulty;
        saveStore(s);
      }
      return { user: formatUser(s) };
    }

    if (method === 'POST' && url === '/api/profile/equip-skin') {
      if ((s.unlocked_skins || []).includes(body.skin_id)) {
        s.active_skin_id = body.skin_id;
        s.custom_avatar_url = null;
        saveStore(s);
      }
      return { user: formatUser(s) };
    }

    if (method === 'POST' && url === '/api/profile/redeem-owner-code') {
      const raw = String(body.code || '').trim().toLowerCase().replace(/^\/+/, '').replace(/\s+/g, ' ');
      if (raw !== 'туки туки' && raw !== 'туки туку') {
        throw new Error('Неверный промокод');
      }
      if (s.promo_used) {
        throw new Error('Вы уже активировали этот промокод ранее!');
      }
      s.promo_used = true;
      const baseMs = s.pro_until && Date.parse(s.pro_until) > Date.now() ? Date.parse(s.pro_until) : Date.now();
      s.pro_until = new Date(baseMs + 30 * 86400_000).toISOString();
      s.hearts = 5;
      s.unlocked_skins = ['default', 'astronaut', 'wizard', 'cyber'];
      saveStore(s);
      return { ok: true, days: 30, user: formatUser(s) };
    }

    return null;
  }

  function mergeFromCloudBackup(snap) {
    if (!snap) return;
    const s = loadStore();
    if (snap.uid && Number(snap.uid) !== Number(s.telegram_id)) return;
    s.xp = Math.max(s.xp || 0, snap.xp || 0);
    s.weekly_xp = Math.max(s.weekly_xp || 0, snap.weekly_xp || 0);
    s.coins = Math.max(s.coins || 150, snap.coins || 150);
    s.streak_days = Math.max(s.streak_days || 0, snap.streak_days || 0);
    s.blitz_best_score = Math.max(s.blitz_best_score || 0, snap.blitz_best_score || 0);
    s.chess_wins = Math.max(s.chess_wins || 0, snap.chess_wins || 0);
    if (snap.difficulty) s.difficulty = snap.difficulty;
    if (snap.active_skin_id) s.active_skin_id = snap.active_skin_id;
    if (Array.isArray(snap.unlocked_skins)) {
      s.unlocked_skins = Array.from(new Set([...(s.unlocked_skins || ['default']), ...snap.unlocked_skins]));
    }
    if (snap.pro_until && (!s.pro_until || Date.parse(snap.pro_until) > Date.parse(s.pro_until))) {
      s.pro_until = snap.pro_until;
    }
    if (Array.isArray(snap.completed_lessons)) {
      for (const cl of snap.completed_lessons) {
        const k = String(cl.order_num);
        const cur = s.progress[k];
        s.progress[k] = {
          stars: Math.max(cl.stars || 3, cur ? cur.stars : 0),
          best_score: Math.max(cl.best_score || 5, cur ? cur.best_score : 0),
        };
      }
    }
    if (Array.isArray(snap.chess_lessons)) {
      s.chess_lessons = Array.from(new Set([...(s.chess_lessons || []), ...snap.chess_lessons]));
    }
    saveStore(s);
  }

  window.LingoOfflineEngine = {
    handleLocalApi,
    mergeFromCloudBackup,
    getSnapshotForServer: () => {
      const s = loadStore();
      return {
        xp: s.xp,
        weekly_xp: s.weekly_xp,
        coins: s.coins,
        streak_days: s.streak_days,
        blitz_best_score: s.blitz_best_score,
        chess_wins: s.chess_wins,
        difficulty: s.difficulty,
        active_skin_id: s.active_skin_id,
        unlocked_skins: s.unlocked_skins,
        pro_until: s.pro_until,
        chess_lessons: s.chess_lessons || [],
        completed_lessons: Object.entries(s.progress || {}).map(([ord, v]) => ({
          order_num: Number(ord),
          stars: v.stars || 3,
          best_score: v.best_score || 5,
        })),
      };
    },
  };
})();
