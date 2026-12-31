const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {
  db,
  initDb,
  SHOP_CATALOG,
  getOrCreateUser,
  consumeHeart,
  addHeart,
  updateStreakAndRewards,
  grantPurchaseItem,
  createGiftPurchase,
  getUserGifts,
} = require('./db');
const { verifyTelegramInitData, TelegramBotClient } = require('./telegram');
const { enrichGenericLessonQuestions } = require('./duolingo_exercises');

// Загрузка простого .env без сторонних пакетов
function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!(key in process.env)) process.env[key] = val;
  }
}

loadEnv();
initDb();

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const BOT_TOKEN = process.env.BOT_TOKEN || '';
const AUTO_CLOUD_URL =
  process.env.WEBAPP_URL ||
  process.env.RENDER_EXTERNAL_URL ||
  (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : '') ||
  (process.env.KOYEB_PUBLIC_DOMAIN ? `https://${process.env.KOYEB_PUBLIC_DOMAIN}` : '');
const WEBAPP_URL = (AUTO_CLOUD_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
const MINIAPP_URL = (
  process.env.MINIAPP_URL ||
  (WEBAPP_URL.includes('onrender.com') ? 'https://ikromjonovfirdavs12-crypto.github.io/lingofox-telegram-game/' : WEBAPP_URL)
).replace(/\/+$/, '');
const BOT_USERNAME = process.env.BOT_USERNAME || 'LingoFoxPlayBot';
const DEMO_MODE = process.env.DEMO_MODE !== 'false';

const PUBLIC_DIR = path.join(__dirname, 'public');
const UPLOADS_DIR = path.join(PUBLIC_DIR, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ADMIN_IDS = (process.env.ADMIN_IDS || '6314842175')
  .split(',')
  .map((s) => Number(s.trim()))
  .filter(Boolean);
const OWNER_PRO_CODE = (process.env.OWNER_PRO_CODE || 'ТУКИ ТУКУ').trim().toUpperCase();

const bot = new TelegramBotClient({
  token: BOT_TOKEN,
  webappUrl: WEBAPP_URL,
  miniAppUrl: MINIAPP_URL,
  botUsername: BOT_USERNAME,
  adminIds: ADMIN_IDS,
});

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Telegram-Init-Data, X-Demo-User-Id',
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    ...CORS_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 4 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Слишком большой размер запроса (макс. 4 МБ)'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('Некорректный JSON'));
      }
    });
    req.on('error', reject);
  });
}

function resolveUserFromRequest(req) {
  const initData = req.headers['x-telegram-init-data'];
  if (initData && BOT_TOKEN) {
    const tgUser = verifyTelegramInitData(initData, BOT_TOKEN);
    if (tgUser && tgUser.id) {
      return getOrCreateUser({
        id: Number(tgUser.id),
        username: tgUser.username || null,
        first_name: tgUser.first_name || 'Игрок',
      });
    }
    return null;
  }

  if (DEMO_MODE) {
    // Позволяет в браузере переключаться между «Вы» и «Друг» для проверки дуэлей!
    const demoIdHeader = Number(req.headers['x-demo-user-id']);
    const demoId = demoIdHeader === 100002 ? 100002 : 100001;
    const demoName = demoId === 100002 ? 'Алексей (Друг)' : 'Вы (Демо)';
    const demoUsername = demoId === 100002 ? 'alex_friend' : 'demo_player';
    return getOrCreateUser({ id: demoId, username: demoUsername, first_name: demoName });
  }

  return null;
}

function normalizeTextForFuzzy(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/i['’]m\b/g, 'i am')
    .replace(/you['’]re\b/g, 'you are')
    .replace(/it['’]s\b/g, 'it is')
    .replace(/don['’]t\b/g, 'do not')
    .replace(/doesn['’]t\b/g, 'does not')
    .replace(/can['’]t\b/g, 'cannot')
    .replace(/i['’]d\b/g, 'i would')
    .replace(/let['’]s\b/g, 'let us')
    .replace(/[^a-zа-я0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function checkFuzzyTranslation(userText, acceptedList) {
  const normUser = normalizeTextForFuzzy(userText);
  if (!normUser) return { ok: false, almost: false };
  for (const rawAcc of acceptedList) {
    const normAcc = normalizeTextForFuzzy(rawAcc);
    if (!normAcc) continue;
    if (normUser === normAcc) return { ok: true, almost: false };
    const dist = levenshtein(normUser, normAcc);
    const maxAllowed = normAcc.length >= 10 ? 2 : normAcc.length >= 5 ? 1 : 0;
    if (dist <= maxAllowed) return { ok: true, almost: true };
  }
  return { ok: false, almost: false };
}

function checkSpeechMatch(spokenText, targetEn) {
  const spokenWords = new Set(normalizeTextForFuzzy(spokenText).split(' ').filter(Boolean));
  const targetWords = normalizeTextForFuzzy(targetEn).split(' ').filter(Boolean);
  if (!targetWords.length) return true;
  let hits = 0;
  for (const tw of targetWords) {
    if (spokenWords.has(tw)) {
      hits += 1;
    } else {
      for (const sw of spokenWords) {
        if (levenshtein(sw, tw) <= 1) {
          hits += 1;
          break;
        }
      }
    }
  }
  return hits / targetWords.length >= 0.6;
}

function formatQuestionForClient(q, { includeAnswer = false } = {}) {
  const qType = q.q_type || 'choice';
  const meta = q.meta || (q.meta_json ? JSON.parse(q.meta_json) : {});
  const safeMeta = { ...meta };
  if (!includeAnswer) {
    delete safeMeta.accepted;
    delete safeMeta.correct_fix;
    delete safeMeta.wrong_index;
  }
  return {
    id: q.id,
    lesson_id: q.lesson_id,
    q_type: qType,
    prompt: q.prompt,
    hint: q.hint,
    image_url: q.image_url,
    options: Array.isArray(q.options) ? q.options : JSON.parse(q.options_json || '[]'),
    meta: safeMeta,
    is_review: Boolean(q.is_review),
  };
}

async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;
  const method = req.method;

  const user = resolveUserFromRequest(req);
  if (!user) {
    return sendJson(res, 401, { error: 'Не удалось проверить авторизацию Telegram Mini App' });
  }

  try {
    // 1. Профиль и конфигурация
    if (method === 'GET' && pathname === '/api/me') {
      return sendJson(res, 200, {
        user,
        config: {
          demo_mode: !bot.enabled,
          bot_username: BOT_USERNAME,
          webapp_url: WEBAPP_URL,
          referral_url: `https://t.me/${BOT_USERNAME}?start=ref_${user.telegram_id}`,
          is_owner: ADMIN_IDS.includes(Number(user.telegram_id)),
        },
      });
    }

    // Восстановление прогресса игрока из Telegram CloudStorage / localStorage после сна или перезапуска Render Free
    if (method === 'POST' && pathname === '/api/sync/restore') {
      const body = await readJsonBody(req);
      const completedOrders = Array.isArray(body.completed_lessons) ? body.completed_lessons : [];
      const xp = Math.max(0, Math.min(500000, Number(body.xp || 0)));
      const weeklyXp = Math.max(0, Math.min(500000, Number(body.weekly_xp || 0)));
      const coins = Math.max(0, Math.min(500000, Number(body.coins || 0)));
      const streakDays = Math.max(0, Math.min(3650, Number(body.streak_days || 0)));
      const blitzBest = Math.max(0, Math.min(20, Number(body.blitz_best_score || 0)));
      const chessWins = Math.max(0, Math.min(5000, Number(body.chess_wins || 0)));
      const difficulty = ['beginner', 'intermediate', 'pro'].includes(body.difficulty) ? body.difficulty : user.difficulty;
      const activeSkin = ['default', 'astronaut', 'wizard', 'cyber'].includes(body.active_skin_id)
        ? body.active_skin_id
        : user.active_skin_id;

      const now = new Date().toISOString();
      // Восстанавливаем пройденные уроки по order_num
      const findLesson = db.prepare('SELECT id FROM lessons WHERE order_num = ?');
      const upsertProg = db.prepare(`
        INSERT INTO user_progress (user_id, lesson_id, best_score, stars, completed_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(user_id, lesson_id) DO UPDATE SET
          best_score = MAX(best_score, excluded.best_score),
          stars = MAX(stars, excluded.stars)
      `);
      for (const entry of completedOrders) {
        const orderNum = Number(entry.order_num || entry);
        const stars = Math.max(1, Math.min(3, Number(entry.stars || 3)));
        const score = Math.max(1, Math.min(20, Number(entry.best_score || 5)));
        const row = findLesson.get(orderNum);
        if (row) upsertProg.run(user.telegram_id, row.id, score, stars, now);
      }

      // Восстанавливаем пройденные уроки шахмат
      const chessLessons = Array.isArray(body.chess_lessons) ? body.chess_lessons : [];
      for (const num of chessLessons) {
        const n = Number(num);
        if (n >= 1 && n <= 6) {
          db.prepare('INSERT OR IGNORE INTO chess_lesson_progress (user_id, lesson_num, completed_at) VALUES (?, ?, ?)').run(
            user.telegram_id,
            n,
            now
          );
        }
      }

      // Восстанавливаем открытые скины
      const skins = Array.isArray(body.unlocked_skins) ? body.unlocked_skins : [];
      for (const s of skins) {
        if (['default', 'astronaut', 'wizard', 'cyber'].includes(s)) {
          db.prepare('INSERT OR IGNORE INTO user_skins (user_id, skin_id, unlocked_at) VALUES (?, ?, ?)').run(
            user.telegram_id,
            s,
            now
          );
        }
      }

      // Восстанавливаем PRO срок, если он был активен и позже серверного
      let nextProUntil = user.pro_until;
      if (body.pro_until && !Number.isNaN(Date.parse(body.pro_until))) {
        const incomingMs = Date.parse(body.pro_until);
        const currentMs = user.pro_until ? Date.parse(user.pro_until) : 0;
        const maxAllowedMs = Date.now() + 400 * 86400_000;
        if (incomingMs > currentMs && incomingMs <= maxAllowedMs) {
          nextProUntil = new Date(incomingMs).toISOString();
        }
      }

      const actualCompletedCount = db
        .prepare('SELECT COUNT(*) as c FROM user_progress WHERE user_id = ?')
        .get(user.telegram_id).c;

      db.prepare(`
        UPDATE users
        SET xp = MAX(xp, ?),
            weekly_xp = MAX(weekly_xp, ?),
            coins = MAX(coins, ?),
            streak_days = MAX(streak_days, ?),
            blitz_best_score = MAX(blitz_best_score, ?),
            chess_wins = MAX(COALESCE(chess_wins, 0), ?),
            lessons_completed = MAX(lessons_completed, ?),
            difficulty = ?,
            active_skin_id = ?,
            pro_until = ?
        WHERE telegram_id = ?
      `).run(
        xp,
        weeklyXp,
        coins,
        streakDays,
        blitzBest,
        chessWins,
        actualCompletedCount,
        difficulty,
        activeSkin,
        nextProUntil,
        user.telegram_id
      );

      return sendJson(res, 200, {
        restored: true,
        user: getOrCreateUser({ id: user.telegram_id }),
      });
    }

    // Промокод PRO (работает для всех игроков 1 раз на аккаунт: /туки туки или туки туку -> +30 дней PRO)
    if (method === 'POST' && pathname === '/api/profile/redeem-owner-code') {
      const body = await readJsonBody(req);
      const raw = String(body.code || '').trim().toLowerCase().replace(/^\/+/, '').replace(/\s+/g, ' ');
      const validCodes = new Set(['туки туки', 'туки туку', OWNER_PRO_CODE.toLowerCase().replace(/^\/+/, '')]);
      if (!raw || !validCodes.has(raw)) {
        return sendJson(res, 400, { error: 'Неверный промокод' });
      }
      const promoChargeId = `promo_tuki_${user.telegram_id}`;
      const resPro = grantPurchaseItem(user.telegram_id, 'pro_30d', 'PROMO', 0, promoChargeId);
      if (resPro.alreadyProcessed) {
        return sendJson(res, 400, { error: 'Вы уже активировали этот промокод ранее!' });
      }
      return sendJson(res, 200, {
        ok: true,
        days: resPro.item.days || 30,
        user: getOrCreateUser({ id: user.telegram_id }),
      });
    }

    // 2. Карта уровней и уроков (разблокируем первый урок каждого уровня сложности!)
    if (method === 'GET' && pathname === '/api/lessons') {
      const lessons = db.prepare('SELECT * FROM lessons ORDER BY order_num ASC').all();
      const progressRows = db.prepare('SELECT * FROM user_progress WHERE user_id = ?').all(user.telegram_id);
      const progressMap = new Map(progressRows.map((p) => [p.lesson_id, p]));

      const levelDiffMap = { 1: 'beginner', 2: 'intermediate', 3: 'pro' };
      const prevCompletedByLevel = new Map();

      const qCounts = new Map(
        db
          .prepare('SELECT lesson_id, COUNT(*) as c, SUM(CASE WHEN q_type != \'choice\' THEN 1 ELSE 0 END) as custom_c FROM questions GROUP BY lesson_id')
          .all()
          .map((r) => [r.lesson_id, r.custom_c > 0 ? r.c : r.c + 3])
      );

      const enriched = lessons.map((lesson) => {
        const prog = progressMap.get(lesson.id);
        const completed = Boolean(prog);
        const isFirstInLevel = !prevCompletedByLevel.has(lesson.level_num);
        const prevDone = isFirstInLevel ? true : prevCompletedByLevel.get(lesson.level_num);
        const unlocked = prevDone || completed;
        prevCompletedByLevel.set(lesson.level_num, completed);
        return {
          ...lesson,
          difficulty: levelDiffMap[lesson.level_num] || 'beginner',
          question_count: qCounts.get(lesson.id) || 8,
          completed,
          unlocked,
          stars: prog ? prog.stars : 0,
          best_score: prog ? prog.best_score : 0,
        };
      });

      return sendJson(res, 200, { lessons: enriched });
    }

    // 3. Получить вопросы урока (чередование форматов Duolingo + подмешивание сложного слова из ошибок!)
    const lessonQuestionsMatch = pathname.match(/^\/api\/lessons\/(\d+)\/questions$/);
    if (method === 'GET' && lessonQuestionsMatch) {
      const lessonId = Number(lessonQuestionsMatch[1]);
      if (user.hearts <= 0 && !user.is_pro) {
        return sendJson(res, 403, { error: 'Закончились сердечки! Восстановите их в магазине или пройдите тренировку ошибок.' });
      }
      const lesson = db.prepare('SELECT * FROM lessons WHERE id = ?').get(lessonId);
      if (!lesson) return sendJson(res, 404, { error: 'Урок не найден' });

      const rawQuestions = db.prepare('SELECT * FROM questions WHERE lesson_id = ? ORDER BY id ASC').all(lessonId);
      const hasCustomTypes = rawQuestions.some((q) => q.q_type && q.q_type !== 'choice');
      let prepared = hasCustomTypes
        ? rawQuestions.map((q) => formatQuestionForClient(q))
        : enrichGenericLessonQuestions(rawQuestions).map((q) => formatQuestionForClient(q));

      // Повтор сложных слов: подмешиваем 1 вопрос из user_mistakes, если он не из этого же списка
      const existingIds = new Set(prepared.map((q) => q.id));
      const hardMistake = db
        .prepare(`
          SELECT q.* FROM user_mistakes m
          JOIN questions q ON q.id = m.question_id
          WHERE m.user_id = ?
          ORDER BY m.wrong_count DESC, m.updated_at DESC
          LIMIT 5
        `)
        .all(user.telegram_id)
        .find((m) => !existingIds.has(m.id));

      if (hardMistake) {
        prepared.push(formatQuestionForClient({ ...hardMistake, is_review: true }));
      }

      return sendJson(res, 200, {
        lesson,
        questions: prepared,
      });
    }

    // 4. Проверка ответа на вопрос (поддержка всех 9 форматов Duolingo!)
    if (method === 'POST' && pathname === '/api/answer') {
      const body = await readJsonBody(req);
      const questionId = Number(body.question_id);
      const mode = body.mode || 'lesson';
      const clientType = body.q_type || null;

      // Синтетическая карточка match_pairs, teach или speak из обогащённого урока (id < 0)
      if (questionId < 0 && (clientType === 'match_pairs' || clientType === 'teach' || clientType === 'speak')) {
        return sendJson(res, 200, {
          correct: true,
          almost: Boolean(body.skipped),
          correct_index: 0,
          explanation:
            clientType === 'teach'
              ? 'Слова изучены! Переходим к практике.'
              : clientType === 'speak'
                ? 'Отличная тренировка произношения!'
                : 'Отлично! Все пары найдены верно.',
          hearts: user.hearts,
          is_pro: user.is_pro,
        });
      }

      const q = db.prepare('SELECT * FROM questions WHERE id = ?').get(questionId);
      if (!q) return sendJson(res, 404, { error: 'Вопрос не найден' });

      const qType = clientType || q.q_type || 'choice';
      const meta = q.meta_json ? JSON.parse(q.meta_json) : {};
      const opts = JSON.parse(q.options_json || '[]');

      let isCorrect = false;
      let almost = false;
      let correctDisplay = opts[q.correct_index] || '';

      if (qType === 'teach') {
        isCorrect = true;
        correctDisplay = 'Слова изучены';
      } else if (qType === 'word_bank') {
        let expectedWords = meta.answer_words;
        if (!expectedWords) {
          const engQuote = (q.prompt || '').match(/«([A-Za-z0-9\s,'?!.-]+)»/);
          expectedWords = engQuote ? engQuote[1].replace(/[?!.,]/g, '').trim().split(/\s+/) : [];
        }
        const userWords = Array.isArray(body.selected_words) ? body.selected_words : [];
        const normU = normalizeTextForFuzzy(userWords.join(' '));
        const normE = normalizeTextForFuzzy(expectedWords.join(' '));
        isCorrect = Boolean(normE && normU === normE);
        correctDisplay = expectedWords.join(' ');
      } else if (qType === 'match_pairs') {
        isCorrect = Boolean(body.matched_all);
        correctDisplay = 'Все пары собраны';
      } else if (qType === 'fix_error') {
        const pickedWrongIdx = Number(body.wrong_index);
        const pickedFix = String(body.selected_fix || '').trim().toLowerCase();
        isCorrect = pickedWrongIdx === meta.wrong_index && pickedFix === String(meta.correct_fix || '').toLowerCase();
        const fixedSentence = Array.isArray(meta.tokens)
          ? meta.tokens.map((t, i) => (i === meta.wrong_index ? meta.correct_fix : t)).join(' ')
          : meta.correct_fix;
        correctDisplay = fixedSentence;
      } else if (qType === 'free_text') {
        const accepted = Array.isArray(meta.accepted) && meta.accepted.length ? meta.accepted : [opts[q.correct_index] || ''];
        const fuzzy = checkFuzzyTranslation(body.text_answer || '', accepted);
        isCorrect = fuzzy.ok;
        almost = fuzzy.almost;
        correctDisplay = meta.display_answer || opts[q.correct_index] || '';
      } else if (qType === 'speak') {
        if (body.skipped) {
          isCorrect = true;
          almost = true;
        } else {
          isCorrect = checkSpeechMatch(body.spoken_text || '', meta.target_en || opts[0] || '');
        }
        correctDisplay = meta.target_en || opts[0] || '';
      } else {
        // choice | fill_blank | listening | dialogue
        const selectedIndex = Number(body.selected_index);
        isCorrect = selectedIndex === q.correct_index;
      }

      let heartsResult = { hearts: user.hearts, is_pro: user.is_pro };

      if (!isCorrect) {
        if (mode === 'lesson') {
          heartsResult = consumeHeart(user.telegram_id);
        }
        const existingMistake = db
          .prepare('SELECT wrong_count FROM user_mistakes WHERE user_id = ? AND question_id = ?')
          .get(user.telegram_id, questionId);
        const now = new Date().toISOString();
        if (existingMistake) {
          db.prepare('UPDATE user_mistakes SET wrong_count = wrong_count + 1, updated_at = ? WHERE user_id = ? AND question_id = ?').run(
            now,
            user.telegram_id,
            questionId
          );
        } else {
          db.prepare('INSERT INTO user_mistakes (user_id, question_id, wrong_count, updated_at) VALUES (?, ?, 1, ?)').run(
            user.telegram_id,
            questionId,
            now
          );
        }
      } else if (mode === 'mistakes' || body.is_review) {
        db.prepare('DELETE FROM user_mistakes WHERE user_id = ? AND question_id = ?').run(user.telegram_id, questionId);
      }

      return sendJson(res, 200, {
        correct: isCorrect,
        almost,
        correct_index: q.correct_index,
        correct_display: correctDisplay,
        explanation: q.explanation,
        hearts: heartsResult.hearts,
        is_pro: heartsResult.is_pro,
      });
    }

    // 5. Завершение обычного урока
    const lessonCompleteMatch = pathname.match(/^\/api\/lessons\/(\d+)\/complete$/);
    if (method === 'POST' && lessonCompleteMatch) {
      const lessonId = Number(lessonCompleteMatch[1]);
      const body = await readJsonBody(req);
      const correctCount = Number(body.correct_count || 0);
      const totalCount = Math.max(1, Number(body.total_count || 5));

      const lesson = db.prepare('SELECT * FROM lessons WHERE id = ?').get(lessonId);
      if (!lesson) return sendJson(res, 404, { error: 'Урок не найден' });

      const ratio = correctCount / totalCount;
      const stars = ratio >= 0.99 ? 3 : ratio >= 0.7 ? 2 : 1;
      const now = new Date().toISOString();

      const existing = db
        .prepare('SELECT * FROM user_progress WHERE user_id = ? AND lesson_id = ?')
        .get(user.telegram_id, lessonId);

      if (existing) {
        db.prepare(`
          UPDATE user_progress
          SET best_score = MAX(best_score, ?), stars = MAX(stars, ?), completed_at = ?
          WHERE user_id = ? AND lesson_id = ?
        `).run(correctCount, stars, now, user.telegram_id, lessonId);
      } else {
        db.prepare(`
          INSERT INTO user_progress (user_id, lesson_id, best_score, stars, completed_at)
          VALUES (?, ?, ?, ?, ?)
        `).run(user.telegram_id, lessonId, correctCount, stars, now);
      }

      const xpBase = existing ? Math.round(lesson.xp_reward * 0.6) : lesson.xp_reward;
      const coinBase = existing ? Math.round(lesson.coin_reward * 0.5) : lesson.coin_reward;
      const reward = updateStreakAndRewards(user.telegram_id, xpBase, coinBase, { countLesson: !existing });

      return sendJson(res, 200, {
        stars,
        reward,
        user: getOrCreateUser({ id: user.telegram_id }),
      });
    }

    // 6. Режим «Блиц» (60 секунд — только быстрые задания с вариантами)
    if (method === 'GET' && pathname === '/api/modes/blitz') {
      const questions = db
        .prepare("SELECT * FROM questions WHERE COALESCE(q_type, 'choice') IN ('choice', 'fill_blank', 'listening', 'dialogue') ORDER BY RANDOM() LIMIT 20")
        .all();
      return sendJson(res, 200, {
        duration_sec: 60,
        questions: questions.map((q) => ({
          ...formatQuestionForClient(q),
          correct_index: q.correct_index,
        })),
      });
    }

    if (method === 'POST' && pathname === '/api/modes/blitz/finish') {
      const body = await readJsonBody(req);
      const correctCount = Math.max(0, Math.min(20, Number(body.correct_count || 0)));
      const maxCombo = Math.max(0, Math.min(20, Number(body.max_combo || 0)));

      const xpBase = correctCount * 10 + maxCombo * 5;
      const coinBase = Math.round(correctCount * 4);

      if (correctCount > (user.blitz_best_score || 0)) {
        db.prepare('UPDATE users SET blitz_best_score = ? WHERE telegram_id = ?').run(correctCount, user.telegram_id);
      }

      const reward =
        xpBase > 0
          ? updateStreakAndRewards(user.telegram_id, xpBase, coinBase)
          : { earnedXp: 0, earnedCoins: 0, streak: user.streak_days, streakUpdated: false };

      return sendJson(res, 200, {
        correct_count: correctCount,
        max_combo: maxCombo,
        reward,
        user: getOrCreateUser({ id: user.telegram_id }),
      });
    }

    // 7. Режим «Тренировка ошибок»
    if (method === 'GET' && pathname === '/api/modes/mistakes') {
      const rows = db
        .prepare(`
          SELECT q.*, m.wrong_count
          FROM user_mistakes m
          JOIN questions q ON q.id = m.question_id
          WHERE m.user_id = ?
          ORDER BY m.wrong_count DESC, m.updated_at DESC
          LIMIT 10
        `)
        .all(user.telegram_id);

      return sendJson(res, 200, {
        questions: rows.map((q) => ({ ...formatQuestionForClient(q), wrong_count: q.wrong_count })),
      });
    }

    if (method === 'POST' && pathname === '/api/modes/mistakes/complete') {
      const body = await readJsonBody(req);
      const fixedCount = Math.max(0, Number(body.fixed_count || 0));
      let heartRestored = false;
      if (fixedCount > 0 && user.hearts < user.max_hearts) {
        addHeart(user.telegram_id, 1);
        heartRestored = true;
      }
      const reward =
        fixedCount > 0
          ? updateStreakAndRewards(user.telegram_id, fixedCount * 12, fixedCount * 5)
          : { earnedXp: 0, earnedCoins: 0, streak: user.streak_days };

      return sendJson(res, 200, {
        fixed_count: fixedCount,
        heart_restored: heartRestored,
        reward,
        user: getOrCreateUser({ id: user.telegram_id }),
      });
    }

    // 7.5. Режим «Шахматы с Линго» — награда за партию
    if (method === 'POST' && pathname === '/api/modes/chess/finish') {
      const body = await readJsonBody(req);
      const outcome = String(body.outcome || 'win'); // 'win' | 'draw' | 'loss'
      const moves = Math.max(1, Math.min(200, Number(body.moves || 10)));

      let xpBase = 15;
      let coinBase = 10;
      if (outcome === 'win') {
        xpBase = 80;
        coinBase = 50;
        db.prepare('UPDATE users SET chess_wins = COALESCE(chess_wins, 0) + 1 WHERE telegram_id = ?').run(user.telegram_id);
      } else if (outcome === 'draw') {
        xpBase = 35;
        coinBase = 20;
      }

      const reward = updateStreakAndRewards(user.telegram_id, xpBase, coinBase);
      return sendJson(res, 200, {
        outcome,
        moves,
        reward,
        user: getOrCreateUser({ id: user.telegram_id }),
      });
    }

    // 7.6. Шахматный центр (прогресс уроков, побеждённые боты и онлайн PvP матчи с друзьями)
    if (method === 'GET' && pathname === '/api/chess/hub') {
      const completedLessons = db
        .prepare('SELECT lesson_num FROM chess_lesson_progress WHERE user_id = ?')
        .all(user.telegram_id)
        .map((r) => r.lesson_num);

      const botWinsRows = db
        .prepare('SELECT bot_level, wins_count FROM chess_bot_wins WHERE user_id = ?')
        .all(user.telegram_id);
      const botWins = {};
      for (const r of botWinsRows) botWins[r.bot_level] = r.wins_count;

      const games = db
        .prepare(`
          SELECT g.id, g.white_id, g.black_id, g.turn, g.moves_count, g.status, g.winner_id, g.result_reason, g.updated_at,
                 w.first_name as white_name, b.first_name as black_name
          FROM chess_games g
          JOIN users w ON w.telegram_id = g.white_id
          LEFT JOIN users b ON b.telegram_id = g.black_id
          WHERE g.white_id = ? OR g.black_id = ? OR g.status = 'waiting'
          ORDER BY g.updated_at DESC
          LIMIT 20
        `)
        .all(user.telegram_id, user.telegram_id)
        .map((g) => ({
          ...g,
          share_tg_url: `https://t.me/${BOT_USERNAME}?start=chess_${g.id}`,
          share_local_url: `${WEBAPP_URL}/?startapp=chess_${g.id}`,
        }));

      return sendJson(res, 200, {
        completed_lessons: completedLessons,
        bot_wins: botWins,
        games,
      });
    }

    if (method === 'POST' && pathname === '/api/chess/lesson/complete') {
      const body = await readJsonBody(req);
      const lessonNum = Number(body.lesson_num || 0);
      if (lessonNum < 1 || lessonNum > 6) {
        return sendJson(res, 400, { error: 'Некорректный номер урока шахмат' });
      }
      const existing = db
        .prepare('SELECT lesson_num FROM chess_lesson_progress WHERE user_id = ? AND lesson_num = ?')
        .get(user.telegram_id, lessonNum);
      if (!existing) {
        db.prepare('INSERT INTO chess_lesson_progress (user_id, lesson_num, completed_at) VALUES (?, ?, ?)').run(
          user.telegram_id,
          lessonNum,
          new Date().toISOString()
        );
      }
      const reward = updateStreakAndRewards(user.telegram_id, existing ? 20 : 45, existing ? 10 : 25);
      return sendJson(res, 200, { ok: true, reward, user: getOrCreateUser({ id: user.telegram_id }) });
    }

    if (method === 'POST' && pathname === '/api/chess/bot/finish') {
      const body = await readJsonBody(req);
      const botLevel = Math.max(1, Math.min(5, Number(body.bot_level || 1)));
      const outcome = String(body.outcome || 'win');
      const now = new Date().toISOString();

      let xpBase = 15;
      let coinBase = 10;
      if (outcome === 'win') {
        xpBase = 40 + botLevel * 22;
        coinBase = 20 + botLevel * 12;
        db.prepare('UPDATE users SET chess_wins = COALESCE(chess_wins, 0) + 1 WHERE telegram_id = ?').run(user.telegram_id);
        const ex = db
          .prepare('SELECT wins_count FROM chess_bot_wins WHERE user_id = ? AND bot_level = ?')
          .get(user.telegram_id, botLevel);
        if (ex) {
          db.prepare('UPDATE chess_bot_wins SET wins_count = wins_count + 1, updated_at = ? WHERE user_id = ? AND bot_level = ?').run(
            now,
            user.telegram_id,
            botLevel
          );
        } else {
          db.prepare('INSERT INTO chess_bot_wins (user_id, bot_level, wins_count, updated_at) VALUES (?, ?, 1, ?)').run(
            user.telegram_id,
            botLevel,
            now
          );
        }
      } else if (outcome === 'draw') {
        xpBase = 30;
        coinBase = 15;
      }
      const reward = updateStreakAndRewards(user.telegram_id, xpBase, coinBase);
      return sendJson(res, 200, { ok: true, bot_level: botLevel, outcome, reward, user: getOrCreateUser({ id: user.telegram_id }) });
    }

    // Онлайн PvP шахматы: создать матч
    if (method === 'POST' && pathname === '/api/chess/games') {
      const gameId = crypto.randomBytes(3).toString('hex');
      const initialBoard = [
        ['bR', 'bN', 'bB', 'bQ', 'bK', 'bB', 'bN', 'bR'],
        ['bP', 'bP', 'bP', 'bP', 'bP', 'bP', 'bP', 'bP'],
        [null, null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null, null],
        ['wP', 'wP', 'wP', 'wP', 'wP', 'wP', 'wP', 'wP'],
        ['wR', 'wN', 'wB', 'wQ', 'wK', 'wB', 'wN', 'wR'],
      ];
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO chess_games (id, white_id, board_json, turn, moves_count, status, created_at, updated_at)
        VALUES (?, ?, ?, 'w', 0, 'waiting', ?, ?)
      `).run(gameId, user.telegram_id, JSON.stringify(initialBoard), now, now);

      return sendJson(res, 200, {
        game_id: gameId,
        share_tg_url: `https://t.me/${BOT_USERNAME}?start=chess_${gameId}`,
        share_local_url: `${WEBAPP_URL}/?startapp=chess_${gameId}`,
      });
    }

    const chessGameGet = pathname.match(/^\/api\/chess\/games\/([a-zA-Z0-9_-]+)$/);
    if (method === 'GET' && chessGameGet) {
      const gameId = chessGameGet[1];
      const g = db
        .prepare(`
          SELECT g.*, w.first_name as white_name, b.first_name as black_name
          FROM chess_games g
          JOIN users w ON w.telegram_id = g.white_id
          LEFT JOIN users b ON b.telegram_id = g.black_id
          WHERE g.id = ?
        `)
        .get(gameId);
      if (!g) return sendJson(res, 404, { error: 'Шахматная партия не найдена' });
      return sendJson(res, 200, {
        game: {
          ...g,
          board: JSON.parse(g.board_json),
          last_move: g.last_move_json ? JSON.parse(g.last_move_json) : null,
          share_tg_url: `https://t.me/${BOT_USERNAME}?start=chess_${g.id}`,
          share_local_url: `${WEBAPP_URL}/?startapp=chess_${g.id}`,
        },
      });
    }

    const chessGameJoin = pathname.match(/^\/api\/chess\/games\/([a-zA-Z0-9_-]+)\/join$/);
    if (method === 'POST' && chessGameJoin) {
      const gameId = chessGameJoin[1];
      const g = db.prepare('SELECT * FROM chess_games WHERE id = ?').get(gameId);
      if (!g) return sendJson(res, 404, { error: 'Партия не найдена' });

      if (g.white_id !== user.telegram_id && !g.black_id && g.status === 'waiting') {
        const now = new Date().toISOString();
        db.prepare(`UPDATE chess_games SET black_id = ?, status = 'active', updated_at = ? WHERE id = ?`).run(
          user.telegram_id,
          now,
          gameId
        );
        if (bot.enabled) {
          bot.sendMessage(
            g.white_id,
            `♟ <b>${user.first_name} присоединился к вашей партии в шахматы #${gameId}!</b>\nВаш ход (Белые) — заходите в LingoFox!`
          );
        }
      }
      const updated = db
        .prepare(`
          SELECT g.*, w.first_name as white_name, b.first_name as black_name
          FROM chess_games g
          JOIN users w ON w.telegram_id = g.white_id
          LEFT JOIN users b ON b.telegram_id = g.black_id
          WHERE g.id = ?
        `)
        .get(gameId);
      return sendJson(res, 200, {
        game: {
          ...updated,
          board: JSON.parse(updated.board_json),
          last_move: updated.last_move_json ? JSON.parse(updated.last_move_json) : null,
          share_tg_url: `https://t.me/${BOT_USERNAME}?start=chess_${updated.id}`,
          share_local_url: `${WEBAPP_URL}/?startapp=chess_${updated.id}`,
        },
      });
    }

    const chessGameMove = pathname.match(/^\/api\/chess\/games\/([a-zA-Z0-9_-]+)\/move$/);
    if (method === 'POST' && chessGameMove) {
      const gameId = chessGameMove[1];
      const body = await readJsonBody(req);
      const g = db.prepare('SELECT * FROM chess_games WHERE id = ?').get(gameId);
      if (!g) return sendJson(res, 404, { error: 'Партия не найдена' });
      if (g.status === 'finished') return sendJson(res, 400, { error: 'Партия уже завершена' });

      const expectedPlayer = g.turn === 'w' ? g.white_id : g.black_id;
      if (expectedPlayer !== user.telegram_id) {
        return sendJson(res, 403, { error: 'Сейчас ход другого игрока!' });
      }

      const nextBoard = body.board;
      const lastMove = body.last_move || null;
      const nextTurn = g.turn === 'w' ? 'b' : 'w';
      const outcome = body.outcome || null; // 'checkmate' | 'stalemate' | 'resign'
      const now = new Date().toISOString();

      let status = g.black_id ? 'active' : 'waiting';
      let winnerId = null;
      let resultReason = null;

      if (outcome === 'checkmate') {
        status = 'finished';
        winnerId = user.telegram_id;
        resultReason = 'Мат';
      } else if (outcome === 'stalemate') {
        status = 'finished';
        resultReason = 'Пат (Ничья)';
      } else if (outcome === 'resign') {
        status = 'finished';
        winnerId = g.white_id === user.telegram_id ? g.black_id : g.white_id;
        resultReason = 'Сдача';
      }

      db.prepare(`
        UPDATE chess_games
        SET board_json = ?, turn = ?, moves_count = moves_count + 1, last_move_json = ?,
            status = ?, winner_id = ?, result_reason = ?, updated_at = ?
        WHERE id = ?
      `).run(JSON.stringify(nextBoard), nextTurn, JSON.stringify(lastMove), status, winnerId, resultReason, now, gameId);

      if (status === 'finished' && winnerId) {
        db.prepare('UPDATE users SET chess_wins = COALESCE(chess_wins, 0) + 1 WHERE telegram_id = ?').run(winnerId);
        updateStreakAndRewards(winnerId, 100, 60);
      }

      const updated = db
        .prepare(`
          SELECT g.*, w.first_name as white_name, b.first_name as black_name
          FROM chess_games g
          JOIN users w ON w.telegram_id = g.white_id
          LEFT JOIN users b ON b.telegram_id = g.black_id
          WHERE g.id = ?
        `)
        .get(gameId);

      return sendJson(res, 200, {
        game: {
          ...updated,
          board: JSON.parse(updated.board_json),
          last_move: updated.last_move_json ? JSON.parse(updated.last_move_json) : null,
        },
        user: getOrCreateUser({ id: user.telegram_id }),
      });
    }

    // 8. Режим «Дуэли с друзьями»
    if (method === 'GET' && pathname === '/api/duels') {
      const duels = db
        .prepare(`
          SELECT d.*,
                 c.first_name as challenger_name,
                 c.active_skin_id as challenger_skin,
                 o.first_name as opponent_name,
                 o.active_skin_id as opponent_skin
          FROM duels d
          JOIN users c ON c.telegram_id = d.challenger_id
          LEFT JOIN users o ON o.telegram_id = d.opponent_id
          WHERE d.challenger_id = ? OR d.opponent_id = ? OR d.status = 'waiting'
          ORDER BY d.created_at DESC
          LIMIT 15
        `)
        .all(user.telegram_id, user.telegram_id);

      return sendJson(res, 200, { duels });
    }

    if (method === 'POST' && pathname === '/api/duels') {
      const duelId = crypto.randomBytes(3).toString('hex');
      const questions = db
        .prepare("SELECT * FROM questions WHERE COALESCE(q_type, 'choice') IN ('choice', 'fill_blank', 'dialogue') ORDER BY RANDOM() LIMIT 5")
        .all();
      const questionIds = questions.map((q) => q.id);

      db.prepare(`
        INSERT INTO duels (id, challenger_id, question_ids, status, created_at)
        VALUES (?, ?, ?, 'created', ?)
      `).run(duelId, user.telegram_id, JSON.stringify(questionIds), new Date().toISOString());

      return sendJson(res, 200, {
        duel_id: duelId,
        share_tg_url: `https://t.me/${BOT_USERNAME}?start=duel_${duelId}`,
        share_local_url: `${WEBAPP_URL}/?startapp=duel_${duelId}`,
        questions: questions.map((q) => ({ ...formatQuestionForClient(q), correct_index: q.correct_index })),
      });
    }

    const duelGetMatch = pathname.match(/^\/api\/duels\/([a-zA-Z0-9_-]+)$/);
    if (method === 'GET' && duelGetMatch) {
      const duelId = duelGetMatch[1];
      const duel = db
        .prepare(`
          SELECT d.*,
                 c.first_name as challenger_name,
                 o.first_name as opponent_name
          FROM duels d
          JOIN users c ON c.telegram_id = d.challenger_id
          LEFT JOIN users o ON o.telegram_id = d.opponent_id
          WHERE d.id = ?
        `)
        .get(duelId);
      if (!duel) return sendJson(res, 404, { error: 'Дуэль не найдена' });

      const qIds = JSON.parse(duel.question_ids);
      const placeholders = qIds.map(() => '?').join(',');
      const qRows = db.prepare(`SELECT * FROM questions WHERE id IN (${placeholders})`).all(...qIds);
      const qMap = new Map(qRows.map((q) => [q.id, q]));
      const orderedQuestions = qIds
        .map((id) => qMap.get(id))
        .filter(Boolean)
        .map((q) => ({ ...formatQuestionForClient(q), correct_index: q.correct_index }));

      return sendJson(res, 200, {
        duel,
        questions: orderedQuestions,
        share_tg_url: `https://t.me/${BOT_USERNAME}?start=duel_${duelId}`,
        share_local_url: `${WEBAPP_URL}/?startapp=duel_${duelId}`,
      });
    }

    const duelSubmitMatch = pathname.match(/^\/api\/duels\/([a-zA-Z0-9_-]+)\/submit$/);
    if (method === 'POST' && duelSubmitMatch) {
      const duelId = duelSubmitMatch[1];
      const body = await readJsonBody(req);
      const score = Math.max(0, Math.min(5, Number(body.score || 0)));
      const timeMs = Math.max(500, Number(body.time_ms || 15000));

      const duel = db.prepare('SELECT * FROM duels WHERE id = ?').get(duelId);
      if (!duel) return sendJson(res, 404, { error: 'Дуэль не найдена' });

      if (duel.challenger_id === user.telegram_id) {
        db.prepare(`
          UPDATE duels SET challenger_score = ?, challenger_time = ?, status = 'waiting'
          WHERE id = ?
        `).run(score, timeMs, duelId);
        const reward = updateStreakAndRewards(user.telegram_id, 25 + score * 8, 15);
        return sendJson(res, 200, {
          status: 'waiting',
          duel: db.prepare('SELECT * FROM duels WHERE id = ?').get(duelId),
          share_tg_url: `https://t.me/${BOT_USERNAME}?start=duel_${duelId}`,
          share_local_url: `${WEBAPP_URL}/?startapp=duel_${duelId}`,
          reward,
          user: getOrCreateUser({ id: user.telegram_id }),
        });
      }

      if (duel.status === 'finished') {
        return sendJson(res, 400, { error: 'Эта дуэль уже завершена' });
      }

      let winnerId = null;
      if (score > (duel.challenger_score || 0)) {
        winnerId = user.telegram_id;
      } else if (score < (duel.challenger_score || 0)) {
        winnerId = duel.challenger_id;
      } else if (timeMs < (duel.challenger_time || 999999)) {
        winnerId = user.telegram_id;
      } else if (timeMs > (duel.challenger_time || 0)) {
        winnerId = duel.challenger_id;
      }

      db.prepare(`
        UPDATE duels
        SET opponent_id = ?, opponent_score = ?, opponent_time = ?, winner_id = ?, status = 'finished'
        WHERE id = ?
      `).run(user.telegram_id, score, timeMs, winnerId, duelId);

      if (winnerId) {
        db.prepare('UPDATE users SET duels_won = duels_won + 1 WHERE telegram_id = ?').run(winnerId);
        updateStreakAndRewards(winnerId, 60, 40);
      }
      const reward = updateStreakAndRewards(user.telegram_id, 25 + score * 8, 15);

      // Если подключён реальный бот — уведомляем создателя дуэли в Telegram
      if (bot.enabled) {
        const resultText =
          winnerId === duel.challenger_id
            ? '🏆 Вы победили!'
            : winnerId === user.telegram_id
              ? `⚡ Победил ${user.first_name}!`
              : '🤝 Ничья!';
        bot.sendMessage(
          duel.challenger_id,
          `⚔️ <b>Дуэль #${duelId} завершена!</b>\nСоперник: ${user.first_name}\nСчёт: ${duel.challenger_score} : ${score}\n${resultText}`
        );
      }

      const updatedDuel = db
        .prepare(`
          SELECT d.*, c.first_name as challenger_name, o.first_name as opponent_name
          FROM duels d
          JOIN users c ON c.telegram_id = d.challenger_id
          LEFT JOIN users o ON o.telegram_id = d.opponent_id
          WHERE d.id = ?
        `)
        .get(duelId);

      return sendJson(res, 200, {
        status: 'finished',
        duel: updatedDuel,
        reward,
        user: getOrCreateUser({ id: user.telegram_id }),
      });
    }

    // 9. Таблица лидеров
    if (method === 'GET' && pathname === '/api/leaderboard') {
      const top = db
        .prepare(`
          SELECT telegram_id, first_name, username, xp, weekly_xp, streak_days, active_skin_id, custom_avatar_url, pro_until
          FROM users
          ORDER BY weekly_xp DESC, xp DESC
          LIMIT 30
        `)
        .all()
        .map((row, index) => ({
          rank: index + 1,
          ...row,
          is_pro: Boolean(row.pro_until && new Date(row.pro_until).getTime() > Date.now()),
          is_me: row.telegram_id === user.telegram_id,
        }));

      const myRankRow = db
        .prepare('SELECT COUNT(*) + 1 as rank FROM users WHERE weekly_xp > ?')
        .get(user.weekly_xp);

      return sendJson(res, 200, {
        leaderboard: top,
        my_rank: myRankRow.rank,
      });
    }

    // 10. Магазин и покупки (подписка на месяц / год + подарки друзьям)
    if (method === 'GET' && pathname === '/api/shop') {
      const gifts = getUserGifts(user.telegram_id).map((g) => ({
        ...g,
        gift_url: `https://t.me/${BOT_USERNAME}?start=gift_${g.code}`,
      }));
      return sendJson(res, 200, {
        items: Object.values(SHOP_CATALOG),
        gifts,
        stars_live: bot.enabled,
      });
    }

    if (method === 'POST' && pathname === '/api/shop/buy-coins') {
      const body = await readJsonBody(req);
      const item = SHOP_CATALOG[body.item_code];
      if (!item || !item.coins) {
        return sendJson(res, 400, { error: 'Этот товар можно купить только за Telegram Stars ⭐' });
      }
      if (item.type === 'skin' && user.unlocked_skins.includes(item.skinId)) {
        return sendJson(res, 400, { error: 'Этот скин уже куплен!' });
      }
      if (user.coins < item.coins) {
        return sendJson(res, 400, { error: `Недостаточно монет (нужно ${item.coins})` });
      }

      db.prepare('UPDATE users SET coins = coins - ? WHERE telegram_id = ?').run(item.coins, user.telegram_id);
      grantPurchaseItem(user.telegram_id, item.code, 'COINS', item.coins, `coins_${Date.now()}_${user.telegram_id}`);
      return sendJson(res, 200, {
        ok: true,
        item,
        user: getOrCreateUser({ id: user.telegram_id }),
      });
    }

    if (method === 'POST' && pathname === '/api/payments/create-invoice') {
      const body = await readJsonBody(req);
      const item = SHOP_CATALOG[body.item_code];
      if (!item) return sendJson(res, 404, { error: 'Подписка не найдена' });

      const isGift = Boolean(body.is_gift);
      const recipientUsername = String(body.recipient_username || '').replace(/^@/, '').trim();

      if (bot.enabled) {
        const invoiceUrl = await bot.createStarsInvoiceLink(item.code, user.telegram_id, {
          isGift,
          recipientUsername,
        });
        return sendJson(res, 200, { mode: 'telegram_live', invoice_url: invoiceUrl, item, is_gift: isGift });
      }

      return sendJson(res, 200, {
        mode: 'demo_stars',
        payload: isGift ? `${item.code}:${user.telegram_id}:gift:${recipientUsername}` : `${item.code}:${user.telegram_id}:self`,
        item,
        is_gift: isGift,
        recipient_username: recipientUsername,
      });
    }

    if (method === 'POST' && pathname === '/api/payments/demo-confirm') {
      if (bot.enabled) {
        return sendJson(res, 403, { error: 'Демо-оплата отключена в боевом режиме' });
      }
      const body = await readJsonBody(req);
      const item = SHOP_CATALOG[body.item_code];
      if (!item) return sendJson(res, 404, { error: 'Подписка не найдена' });

      const fakeChargeId = `demo_xtr_${crypto.randomBytes(6).toString('hex')}`;
      if (body.is_gift) {
        const resGift = createGiftPurchase(
          user.telegram_id,
          item.code,
          item.stars,
          fakeChargeId,
          body.recipient_username || ''
        );
        return sendJson(res, 200, {
          ok: true,
          charge_id: fakeChargeId,
          is_gift: true,
          delivered_direct: resGift.deliveredDirect,
          gift_url: `https://t.me/${BOT_USERNAME}?start=gift_${resGift.gift.code}`,
          item,
          user: getOrCreateUser({ id: user.telegram_id }),
        });
      }

      grantPurchaseItem(user.telegram_id, item.code, 'XTR', item.stars, fakeChargeId);
      return sendJson(res, 200, {
        ok: true,
        charge_id: fakeChargeId,
        is_gift: false,
        item,
        user: getOrCreateUser({ id: user.telegram_id }),
      });
    }

    if (method === 'POST' && pathname === '/api/profile/equip-skin') {
      const body = await readJsonBody(req);
      const skinId = String(body.skin_id || 'default');
      if (!user.unlocked_skins.includes(skinId)) {
        return sendJson(res, 403, { error: 'Сначала откройте этот образ в магазине' });
      }
      db.prepare('UPDATE users SET active_skin_id = ?, custom_avatar_url = NULL WHERE telegram_id = ?').run(
        skinId,
        user.telegram_id
      );
      return sendJson(res, 200, { user: getOrCreateUser({ id: user.telegram_id }) });
    }

    if (method === 'POST' && pathname === '/api/profile/difficulty') {
      const body = await readJsonBody(req);
      const difficulty = String(body.difficulty || 'beginner');
      if (!['beginner', 'intermediate', 'pro'].includes(difficulty)) {
        return sendJson(res, 400, { error: 'Допустимые уровни: beginner, intermediate, pro' });
      }
      db.prepare('UPDATE users SET difficulty = ? WHERE telegram_id = ?').run(difficulty, user.telegram_id);
      return sendJson(res, 200, { user: getOrCreateUser({ id: user.telegram_id }) });
    }

    // 11. Загрузка своих картинок (персонаж или обложка урока) — демонстрация работы со своими ассетами!
    if (method === 'POST' && pathname === '/api/media/upload') {
      const body = await readJsonBody(req);
      const target = body.target; // 'avatar' | 'lesson_cover'
      const lessonId = Number(body.lesson_id || 0);
      const dataUrl = String(body.data_url || '');

      const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
      if (!match) {
        return sendJson(res, 400, { error: 'Поддерживаются только изображения PNG, JPG или WebP' });
      }

      const extMap = { png: 'png', jpeg: 'jpg', jpg: 'jpg', webp: 'webp' };
      const ext = extMap[match[1].toLowerCase()];
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 2 * 1024 * 1024) {
        return sendJson(res, 400, { error: 'Файл больше 2 МБ' });
      }

      const filename = `${target}_${user.telegram_id}_${Date.now()}.${ext}`;
      fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
      const publicUrl = `/uploads/${filename}`;

      if (target === 'avatar') {
        db.prepare('UPDATE users SET custom_avatar_url = ? WHERE telegram_id = ?').run(publicUrl, user.telegram_id);
      } else if (target === 'lesson_cover' && lessonId > 0) {
        db.prepare('UPDATE lessons SET cover_url = ? WHERE id = ?').run(publicUrl, lessonId);
      } else {
        return sendJson(res, 400, { error: 'Укажите target: avatar или lesson_cover + lesson_id' });
      }

      return sendJson(res, 200, {
        url: publicUrl,
        user: getOrCreateUser({ id: user.telegram_id }),
      });
    }

    return sendJson(res, 404, { error: 'API маршрут не найден' });
  } catch (err) {
    console.error('[API Error]', err);
    return sendJson(res, 500, { error: err.message || 'Внутренняя ошибка сервера' });
  }
}

function serveStatic(req, res, pathname) {
  let cleanPath = pathname === '/' ? '/index.html' : pathname;
  try {
    cleanPath = decodeURIComponent(cleanPath);
  } catch {
    res.writeHead(400);
    return res.end('Bad Request');
  }

  const filePath = path.normalize(path.join(PUBLIC_DIR, cleanPath));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    const stat = fs.statSync(filePath);
    const mime = MIME_TYPES[ext] || 'application/octet-stream';

    // Поддержка HTTP Range-запросов (обязательно для воспроизведения MP3 в iOS/Safari Telegram!)
    const range = req.headers.range;
    if (range && ext === '.mp3') {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10) || 0;
      const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': mime,
        'Cache-Control': 'public, max-age=86400',
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    const noCache = ext === '.html' || ext === '.js' || ext === '.css';
    res.writeHead(200, {
      'Content-Type': mime,
      'Content-Length': stat.size,
      'Accept-Ranges': 'bytes',
      'Cache-Control': noCache ? 'no-cache, no-store, must-revalidate' : 'public, max-age=3600',
    });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  // SPA fallback
  const indexHtml = path.join(PUBLIC_DIR, 'index.html');
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  fs.createReadStream(indexHtml).pipe(res);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS);
    return res.end();
  }
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (urlObj.pathname === '/health') {
    return sendJson(res, 200, { ok: true, bot_live: bot.enabled, bot_mode: bot.mode, webapp_url: WEBAPP_URL, miniapp_url: MINIAPP_URL });
  }
  if (req.method === 'POST' && urlObj.pathname === '/telegram-webhook') {
    const headerSecret = req.headers['x-telegram-bot-api-secret-token'] || '';
    if (bot.webhookSecret && headerSecret !== bot.webhookSecret) {
      return sendJson(res, 403, { error: 'Invalid webhook secret' });
    }
    try {
      const upd = await readJsonBody(req);
      // Отвечаем Telegram мгновенно (200 OK), обработку запускаем сразу же
      sendJson(res, 200, { ok: true });
      bot.handleWebhookUpdate(upd);
    } catch (err) {
      sendJson(res, 400, { error: err.message });
    }
    return;
  }
  if (urlObj.pathname.startsWith('/api/')) {
    return handleApi(req, res, urlObj);
  }
  return serveStatic(req, res, urlObj.pathname);
});

server.listen(PORT, HOST, () => {
  console.log(`\n🦊 LingoFox Telegram Mini App запущен!`);
  console.log(`🌐 Локальный адрес: http://localhost:${PORT}`);
  console.log(`🌍 Публичный WEBAPP_URL: ${WEBAPP_URL}`);
  console.log(`🗄️  База SQLite: ${path.join(process.env.DATA_DIR || path.join(__dirname, 'data'), 'game.db')}`);
  console.log(`⭐ Режим Telegram Stars: ${bot.enabled ? 'LIVE (реальный бот)' : 'DEMO (симулятор оплаты)'}\n`);
  bot.startPolling();
});
