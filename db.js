const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { buildDuolingoLessonsPatch } = require('./duolingo_exercises');
const { getExtraCurriculumLessons } = require('./curriculum_pack');

const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'game.db');
const db = new DatabaseSync(DB_PATH);

const MAX_HEARTS = 5;
const HEART_REGEN_MINUTES = 15;

const SHOP_CATALOG = {
  pro_30d: {
    code: 'pro_30d',
    type: 'subscription',
    days: 30,
    periodLabel: '1 месяц (30 дней)',
    title: 'LingoFox PRO — 1 месяц',
    description: 'PRO на 30 дней: жизни не тратятся, +25% к XP, все скины Линго и значок PRO',
    stars: 125,
    badge: null,
    coins: null,
    icon: '/assets/icon-crown.svg',
    perks: [
      'Жизни не тратятся на весь срок подписки',
      '+25% бонус к XP за каждый урок и блиц',
      'Открываются все скины маскота (Космонавт, Маг, Киберпанк)',
      'Золотой значок PRO в Изумрудной лиге',
    ],
  },
  pro_365d: {
    code: 'pro_365d',
    type: 'subscription',
    days: 365,
    periodLabel: '1 год (365 дней)',
    title: 'LingoFox PRO — 1 год',
    description: 'PRO на целый год (выгода 34%): жизни не тратятся, +25% к XP, все скины и значок PRO',
    stars: 990,
    badge: 'Выгода −34%',
    coins: null,
    icon: '/assets/icon-crown.svg',
    perks: [
      'Полный год PRO (365 дней вместо 1500 ⭐)',
      'Жизни не тратятся на весь год',
      '+25% бонус к XP и все скины Линго',
      'Золотой значок PRO в Изумрудной лиге',
    ],
  },
};

function initDb() {
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      telegram_id       INTEGER PRIMARY KEY,
      username          TEXT,
      first_name        TEXT NOT NULL,
      xp                INTEGER DEFAULT 0,
      weekly_xp         INTEGER DEFAULT 0,
      coins             INTEGER DEFAULT 150,
      hearts            INTEGER DEFAULT 5,
      hearts_updated_at TEXT,
      streak_days       INTEGER DEFAULT 0,
      streak_freezes    INTEGER DEFAULT 1,
      last_lesson_date  TEXT,
      pro_until         TEXT,
      active_skin_id    TEXT DEFAULT 'default',
      difficulty        TEXT DEFAULT 'beginner',
      custom_avatar_url TEXT,
      last_start_msg_id INTEGER,
      lessons_completed INTEGER DEFAULT 0,
      blitz_best_score  INTEGER DEFAULT 0,
      duels_won         INTEGER DEFAULT 0,
      chess_wins        INTEGER DEFAULT 0,
      referred_by       INTEGER,
      referrals_count   INTEGER DEFAULT 0,
      created_at        TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lessons (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      level_num   INTEGER NOT NULL,
      level_title TEXT NOT NULL,
      order_num   INTEGER NOT NULL,
      title       TEXT NOT NULL,
      subtitle    TEXT NOT NULL,
      cover_url   TEXT NOT NULL,
      xp_reward   INTEGER DEFAULT 50,
      coin_reward INTEGER DEFAULT 25
    );

    CREATE TABLE IF NOT EXISTS questions (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      lesson_id     INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      q_type        TEXT DEFAULT 'choice',
      prompt        TEXT NOT NULL,
      hint          TEXT,
      image_url     TEXT,
      options_json  TEXT NOT NULL,
      correct_index INTEGER NOT NULL,
      explanation   TEXT NOT NULL,
      meta_json     TEXT
    );

    CREATE TABLE IF NOT EXISTS user_progress (
      user_id      INTEGER NOT NULL REFERENCES users(telegram_id) ON DELETE CASCADE,
      lesson_id    INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      best_score   INTEGER DEFAULT 0,
      stars        INTEGER DEFAULT 1,
      completed_at TEXT NOT NULL,
      PRIMARY KEY (user_id, lesson_id)
    );

    CREATE TABLE IF NOT EXISTS user_mistakes (
      user_id     INTEGER NOT NULL REFERENCES users(telegram_id) ON DELETE CASCADE,
      question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      wrong_count INTEGER DEFAULT 1,
      updated_at  TEXT NOT NULL,
      PRIMARY KEY (user_id, question_id)
    );

    CREATE TABLE IF NOT EXISTS user_skins (
      user_id     INTEGER NOT NULL REFERENCES users(telegram_id) ON DELETE CASCADE,
      skin_id     TEXT NOT NULL,
      unlocked_at TEXT NOT NULL,
      PRIMARY KEY (user_id, skin_id)
    );

    CREATE TABLE IF NOT EXISTS duels (
      id               TEXT PRIMARY KEY,
      challenger_id    INTEGER NOT NULL REFERENCES users(telegram_id),
      opponent_id      INTEGER REFERENCES users(telegram_id),
      question_ids     TEXT NOT NULL,
      challenger_score INTEGER,
      challenger_time  INTEGER,
      opponent_score   INTEGER,
      opponent_time    INTEGER,
      winner_id        INTEGER,
      status           TEXT DEFAULT 'waiting',
      created_at       TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS purchases (
      id                 INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id            INTEGER NOT NULL REFERENCES users(telegram_id),
      item_code          TEXT NOT NULL,
      currency           TEXT NOT NULL,
      amount             INTEGER NOT NULL,
      telegram_charge_id TEXT UNIQUE,
      created_at         TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS gifts (
      code               TEXT PRIMARY KEY,
      sender_id          INTEGER NOT NULL REFERENCES users(telegram_id),
      recipient_id       INTEGER REFERENCES users(telegram_id),
      recipient_username TEXT,
      item_code          TEXT NOT NULL,
      days               INTEGER NOT NULL,
      status             TEXT DEFAULT 'available',
      telegram_charge_id TEXT UNIQUE,
      created_at         TEXT NOT NULL,
      claimed_at         TEXT
    );

    CREATE TABLE IF NOT EXISTS chess_games (
      id             TEXT PRIMARY KEY,
      white_id       INTEGER NOT NULL REFERENCES users(telegram_id),
      black_id       INTEGER REFERENCES users(telegram_id),
      board_json     TEXT NOT NULL,
      turn           TEXT DEFAULT 'w',
      moves_count    INTEGER DEFAULT 0,
      last_move_json TEXT,
      status         TEXT DEFAULT 'waiting', -- waiting | active | finished
      winner_id      INTEGER,
      result_reason  TEXT,
      created_at     TEXT NOT NULL,
      updated_at     TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS chess_lesson_progress (
      user_id      INTEGER NOT NULL REFERENCES users(telegram_id) ON DELETE CASCADE,
      lesson_num   INTEGER NOT NULL,
      completed_at TEXT NOT NULL,
      PRIMARY KEY (user_id, lesson_num)
    );

    CREATE TABLE IF NOT EXISTS chess_bot_wins (
      user_id    INTEGER NOT NULL REFERENCES users(telegram_id) ON DELETE CASCADE,
      bot_level  INTEGER NOT NULL,
      wins_count INTEGER DEFAULT 1,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, bot_level)
    );
  `);

  ensureMigrations();
  seedLessonsAndQuestions();
  seedExtraLessons();
  upgradeQuestionsToDuolingoFormats();
  upgradeLessonCoversToRealPhotos();
  seedDemoLeaderboardUsers();
}

function ensureMigrations() {
  const cols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!cols.includes('difficulty')) {
    db.exec("ALTER TABLE users ADD COLUMN difficulty TEXT DEFAULT 'beginner'");
  }
  if (!cols.includes('last_start_msg_id')) {
    db.exec('ALTER TABLE users ADD COLUMN last_start_msg_id INTEGER');
  }
  if (!cols.includes('referred_by')) {
    db.exec('ALTER TABLE users ADD COLUMN referred_by INTEGER');
  }
  if (!cols.includes('referrals_count')) {
    db.exec('ALTER TABLE users ADD COLUMN referrals_count INTEGER DEFAULT 0');
  }
  if (!cols.includes('chess_wins')) {
    db.exec('ALTER TABLE users ADD COLUMN chess_wins INTEGER DEFAULT 0');
  }

  const qCols = db.prepare('PRAGMA table_info(questions)').all().map((c) => c.name);
  if (!qCols.includes('q_type')) {
    db.exec("ALTER TABLE questions ADD COLUMN q_type TEXT DEFAULT 'choice'");
  }
  if (!qCols.includes('meta_json')) {
    db.exec('ALTER TABLE questions ADD COLUMN meta_json TEXT');
  }
}

function upgradeQuestionsToDuolingoFormats() {
  // Проверяем, применена ли последняя версия с обучающими карточками 'teach' для A1 с нуля
  const hasTeach = db.prepare("SELECT COUNT(*) as c FROM questions WHERE q_type = 'teach'").get().c;
  if (hasTeach > 0) return;

  const patch = buildDuolingoLessonsPatch();
  const findLessonByOrder = db.prepare('SELECT id FROM lessons WHERE order_num = ?');
  const delQuestions = db.prepare('DELETE FROM questions WHERE lesson_id = ?');
  const insQuestion = db.prepare(`
    INSERT INTO questions (lesson_id, q_type, prompt, hint, options_json, correct_index, explanation, meta_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const [orderStr, items] of Object.entries(patch)) {
    const lessonRow = findLessonByOrder.get(Number(orderStr));
    if (!lessonRow) continue;
    delQuestions.run(lessonRow.id);
    for (const item of items) {
      insQuestion.run(
        lessonRow.id,
        item.q_type || 'choice',
        item.prompt,
        item.hint || null,
        JSON.stringify(item.options || []),
        item.correct_index || 0,
        item.explanation || '',
        item.meta ? JSON.stringify(item.meta) : null
      );
    }
  }
}

function seedExtraLessons() {
  const existingOrders = new Set(db.prepare('SELECT order_num FROM lessons').all().map((r) => r.order_num));

  const extraLessons = [
    // ===== НОВИЧОК (A1-A2): Уроки 3, 4, 5 =====
    {
      level_num: 1,
      level_title: 'Новичок • A1–A2',
      order_num: 7,
      title: 'Семья и дом',
      subtitle: 'Родственники, комнаты и быт',
      cover_url: '/assets/photos/lesson-greetings.jpg',
      xp_reward: 65,
      coin_reward: 30,
      questions: [
        {
          prompt: 'Как переводится «My older brother»?',
          hint: 'Член семьи',
          options: ['Мой старший брат', 'Мой младший брат', 'Мой двоюродный брат', 'Мой лучший друг'],
          correct_index: 0,
          explanation: '«Older brother» — старший брат, «younger brother» — младший брат.',
        },
        {
          prompt: 'Что такое «Living room»?',
          hint: 'Комната в квартире',
          options: ['Кухня', 'Гостиная', 'Ванная комната', 'Балкон'],
          correct_index: 1,
          explanation: '«Living room» — гостиная, где отдыхает вся семья.',
        },
        {
          prompt: 'Выберите перевод слова «Parents»:',
          hint: 'Мама и папа вместе',
          options: ['Дедушка и бабушка', 'Соседи', 'Родители', 'Дети'],
          correct_index: 2,
          explanation: '«Parents» — родители (mother and father).',
        },
        {
          prompt: 'Как сказать «Я живу в квартире»?',
          hint: 'Простая фраза о себе',
          options: ['I work in a shop', 'I sleep in a park', 'I go to school', 'I live in an apartment'],
          correct_index: 3,
          explanation: '«I live in an apartment» (или «in a flat» в Британии).',
        },
        {
          prompt: 'Переведите: «Kitchen table»',
          hint: 'Предмет мебели',
          options: ['Кухонный стол', 'Книжный шкаф', 'Мягкий диван', 'Входная дверь'],
          correct_index: 0,
          explanation: '«Kitchen» — кухня, «table» — стол.',
        },
      ],
    },
    {
      level_num: 1,
      level_title: 'Новичок • A1–A2',
      order_num: 8,
      title: 'Время и дни недели',
      subtitle: 'Расписание, часы и планы',
      cover_url: '/assets/photos/lesson-food.jpg',
      xp_reward: 70,
      coin_reward: 35,
      questions: [
        {
          prompt: 'Какой день недели называется «Wednesday»?',
          hint: 'Середина рабочей недели',
          options: ['Вторник', 'Среда', 'Четверг', 'Суббота'],
          correct_index: 1,
          explanation: '«Wednesday» — среда (читается как «уэнздей», буква d не произносится).',
        },
        {
          prompt: 'Как спросить «Который час?»',
          hint: 'Самый частый вопрос о времени',
          options: ['How old are you?', 'Where is the clock?', 'What time is it?', 'When is Monday?'],
          correct_index: 2,
          explanation: '«What time is it?» — стандартный вопрос «Который час?».',
        },
        {
          prompt: 'Что означает «Half past seven»?',
          hint: 'Половина после семи',
          options: ['7:30', '6:30', '7:15', '7:45'],
          correct_index: 0,
          explanation: '«Half past seven» буквально «половина после семи», то есть 7:30.',
        },
        {
          prompt: 'Переведите: «See you tomorrow»',
          hint: 'Прощание',
          options: ['Увидимся вчера', 'Доброй ночи', 'Хороших выходных', 'Увидимся завтра'],
          correct_index: 3,
          explanation: '«Tomorrow» — завтра, «today» — сегодня, «yesterday» — вчера.',
        },
        {
          prompt: 'Что такое «Weekend»?',
          hint: 'Любимая часть недели',
          options: ['Выходные', 'Понедельник', 'Утро', 'Обеденный перерыв'],
          correct_index: 0,
          explanation: '«Weekend» — выходные (суббота и воскресенье).',
        },
      ],
    },
    {
      level_num: 1,
      level_title: 'Новичок • A1–A2',
      order_num: 9,
      title: 'Покупки и одежда',
      subtitle: 'Цены, размеры и примерочная',
      cover_url: '/assets/photos/lesson-city.jpg',
      xp_reward: 75,
      coin_reward: 35,
      questions: [
        {
          prompt: 'Как спросить в магазине «Сколько это стоит?»',
          hint: 'Вопрос о цене',
          options: ['How much is it?', 'What size is it?', 'Where is the exit?', 'Can I help you?'],
          correct_index: 0,
          explanation: '«How much is it?» — «Сколько это стоит?».',
        },
        {
          prompt: 'Что означает «Can I try this on?»',
          hint: 'В магазине одежды',
          options: ['Можно оплатить картой?', 'Можно это примерить?', 'Есть ли скидка?', 'Где касса?'],
          correct_index: 1,
          explanation: 'Фразовый глагол «try on» означает «примерять одежду».',
        },
        {
          prompt: 'Переведите слово «Discount»:',
          hint: 'Приятное слово на ценнике',
          options: ['Чек', 'Возврат', 'Скидка', 'Доставка'],
          correct_index: 2,
          explanation: '«Discount» — скидка, а «Sale» — распродажа.',
        },
        {
          prompt: 'Что такое «Fitting room»?',
          hint: 'Место с зеркалом',
          options: ['Касса', 'Склад', 'Витрина', 'Примерочная'],
          correct_index: 3,
          explanation: '«Fitting room» (или «Changing room») — примерочная.',
        },
        {
          prompt: 'Как сказать «Я заплачу картой»?',
          hint: 'На кассе',
          options: ['I will pay by card', 'I have no bag', 'It is too big', 'Give me cash'],
          correct_index: 0,
          explanation: '«Pay by card» — оплатить картой, «pay in cash» — наличными.',
        },
      ],
    },

    // ===== СРЕДНИЙ (B1-B2): Уроки 3, 4, 5 =====
    {
      level_num: 2,
      level_title: 'Средний • B1–B2',
      order_num: 10,
      title: 'Здоровье и спорт',
      subtitle: 'Самочувствие, врач и тренировки',
      cover_url: '/assets/photos/lesson-greetings.jpg',
      xp_reward: 80,
      coin_reward: 40,
      questions: [
        {
          prompt: 'Как переводится «I have a headache»?',
          hint: 'Симптом',
          options: ['У меня болит голова', 'У меня болит горло', 'Я выспался', 'Я иду в зал'],
          correct_index: 0,
          explanation: '«Head» (голова) + «ache» (боль) = головная боль.',
        },
        {
          prompt: 'Что означает глагол «Work out»?',
          hint: 'Про фитнес',
          options: ['Уволиться', 'Тренироваться в зале', 'Работать из дома', 'Отдыхать на пляже'],
          correct_index: 1,
          explanation: '«To work out» — заниматься спортом / тренироваться.',
        },
        {
          prompt: 'Как сказать «Мне нужно записаться к врачу»?',
          hint: 'Слово appointment',
          options: ['I lost my pharmacy', 'I feel great today', 'I need to make a doctor appointment', 'Take a deep breath'],
          correct_index: 2,
          explanation: '«Make an appointment» — записаться на приём.',
        },
        {
          prompt: 'Переведите: «Stay hydrated»',
          hint: 'Совет тренера',
          options: ['Ложись спать раньше', 'Беги быстрее', 'Не ешь сладкое', 'Пей достаточно воды'],
          correct_index: 3,
          explanation: '«Stay hydrated» — поддерживать водный баланс, пить больше воды.',
        },
        {
          prompt: 'Что такое «Pharmacy»?',
          hint: 'Где покупают лекарства',
          options: ['Аптека', 'Спортзал', 'Стадион', 'Столовая'],
          correct_index: 0,
          explanation: '«Pharmacy» (или «Drugstore» в США / «Chemist» в Британии) — аптека.',
        },
      ],
    },
    {
      level_num: 2,
      level_title: 'Средний • B1–B2',
      order_num: 11,
      title: 'Работа и собеседование',
      subtitle: 'Опыт, навыки и резюме',
      cover_url: '/assets/photos/lesson-tech.jpg',
      xp_reward: 85,
      coin_reward: 45,
      questions: [
        {
          prompt: 'Что означает «Remote work»?',
          hint: 'Формат занятости',
          options: ['Ночная смена', 'Удалённая работа', 'Стажировка', 'Командировка'],
          correct_index: 1,
          explanation: '«Remote work» — удалённая работа (из дома или любой точки мира).',
        },
        {
          prompt: 'Как переводится «Strengths and weaknesses»?',
          hint: 'Классический вопрос HR',
          options: ['Зарплата и бонусы', 'График и отпуск', 'Сильные и слабые стороны', 'Офис и команда'],
          correct_index: 2,
          explanation: '«Strengths» — сильные стороны, «weaknesses» — слабые стороны.',
        },
        {
          prompt: 'Что такое «Job offer»?',
          hint: 'Финал успешного собеседования',
          options: ['Предложение о работе', 'Заявление об уходе', 'Тестовое задание', 'Список контактов'],
          correct_index: 0,
          explanation: '«Job offer» — официальное предложение о приёме на работу.',
        },
        {
          prompt: 'Переведите: «Team player»',
          hint: 'Качество сотрудника',
          options: ['Начальник отдела', 'Фрилансер', 'Новичок', 'Командный игрок'],
          correct_index: 3,
          explanation: '«Team player» — человек, который умеет эффективно работать в команде.',
        },
        {
          prompt: 'Что означает «I am looking forward to hearing from you»?',
          hint: 'Вежливая концовка письма',
          options: ['С нетерпением жду вашего ответа', 'Я передумал насчёт вакансии', 'Позвоните мне прямо сейчас', 'Отправьте мне новый ноутбук'],
          correct_index: 0,
          explanation: 'Стандартная деловая фраза в конце письма после собеседования.',
        },
      ],
    },
    {
      level_num: 2,
      level_title: 'Средний • B1–B2',
      order_num: 12,
      title: 'Кино, музыка и хобби',
      subtitle: 'Обсуждаем любимые фильмы и игры',
      cover_url: '/assets/photos/lesson-idioms.jpg',
      xp_reward: 90,
      coin_reward: 45,
      questions: [
        {
          prompt: 'Что означает «Plot twist» в фильме?',
          hint: 'Элемент сюжета',
          options: ['Финальные титры', 'Неожиданный поворот сюжета', 'Главный саундтрек', 'Съёмки за кадром'],
          correct_index: 1,
          explanation: '«Plot twist» — неожиданный сюжетный поворот.',
        },
        {
          prompt: 'Как переводится «Binge-watch a series»?',
          hint: 'На выходных с Netflix',
          options: ['Посмотреть трейлер', 'Выключить телевизор', 'Смотреть сериал запоем (серию за серией)', 'Написать рецензию'],
          correct_index: 2,
          explanation: '«Binge-watch» — смотреть несколько серий подряд без остановки.',
        },
        {
          prompt: 'Что значит «It is worth watching»?',
          hint: 'Рекомендация фильма',
          options: ['Этот фильм стоит посмотреть', 'Фильм слишком длинный', 'Я его не понял', 'Он выйдет в следующем году'],
          correct_index: 0,
          explanation: 'Конструкция «worth + V-ing» означает «стоит того, чтобы...».',
        },
        {
          prompt: 'Переведите: «In my spare time»',
          hint: 'Про досуг',
          options: ['Во время работы', 'Вчера вечером', 'Через час', 'В моё свободное время'],
          correct_index: 3,
          explanation: '«Spare time» (или «free time») — свободное время.',
        },
        {
          prompt: 'Что такое «Catchy melody»?',
          hint: 'Про песню',
          options: ['Запоминающаяся мелодия', 'Очень тихая песня', 'Классический концерт', 'Сломанный динамик'],
          correct_index: 0,
          explanation: '«Catchy» — цепляющая, легко запоминающаяся мелодия.',
        },
      ],
    },

    // ===== ПРОФИ (C1): Уроки 3, 4, 5 =====
    {
      level_num: 3,
      level_title: 'Профи • C1',
      order_num: 13,
      title: 'Переговоры и бизнес',
      subtitle: 'Сделки, аргументы и презентации',
      cover_url: '/assets/photos/lesson-travel.jpg',
      xp_reward: 105,
      coin_reward: 55,
      questions: [
        {
          prompt: 'Что означает деловое выражение «Win-win situation»?',
          hint: 'Идеальный итог переговоров',
          options: ['Взаимовыгодное решение', 'Отказ от контракта', 'Риск потерять бюджет', 'Перенос встречи'],
          correct_index: 0,
          explanation: '«Win-win» — ситуация, в которой выигрывают обе стороны.',
        },
        {
          prompt: 'Как переводится «Let us touch base next week»?',
          hint: 'Бизнес-идиома',
          options: ['Давайте отменим проект', 'Давайте созвонимся/спишемся на следующей неделе', 'Давайте подпишем договор сегодня', 'Давайте сменим офис'],
          correct_index: 1,
          explanation: '«Touch base» — коротко связаться, чтобы сверить статусы.',
        },
        {
          prompt: 'Что значит «Think outside the box»?',
          hint: 'О креативности',
          options: ['Строго следовать инструкции', 'Сократить расходы', 'Мыслить нестандартно', 'Закрыть презентацию'],
          correct_index: 2,
          explanation: '«Think outside the box» — искать креативные, нестандартные решения.',
        },
        {
          prompt: 'Переведите: «The bottom line is...»',
          hint: 'Подведение итога',
          options: ['В начале года...', 'По нашему старому плану...', 'На всякий случай...', 'Суть / главный итог в том, что...'],
          correct_index: 3,
          explanation: '«The bottom line» — ключевой вывод, суть дела (или чистая прибыль).',
        },
        {
          prompt: 'Что означает «Get the ball rolling»?',
          hint: 'Старт проекта',
          options: ['Запустить процесс / сдвинуть дело с мёртвой точки', 'Отложить задачу на месяц', 'Подвести финансовые итоги', 'Завершить встречу'],
          correct_index: 0,
          explanation: '«Get the ball rolling» — начать активные действия по проекту.',
        },
      ],
    },
    {
      level_num: 3,
      level_title: 'Профи • C1',
      order_num: 14,
      title: 'Сленг и соцсети',
      subtitle: 'Как реально говорят носители в 2026',
      cover_url: '/assets/photos/lesson-city.jpg',
      xp_reward: 110,
      coin_reward: 55,
      questions: [
        {
          prompt: 'Что означает сленговое «No cap»?',
          hint: 'Популярно в TikTok и чатах',
          options: ['Без шуток / абсолютно серьёзно', 'Без шапки', 'Слишком дорого', 'Никогда не пробовал'],
          correct_index: 0,
          explanation: '«No cap» = «не вру / реально, без преувеличения».',
        },
        {
          prompt: 'Что значит фраза «It slaps!» о музыке или еде?',
          hint: 'Высшая похвала',
          options: ['Это ужасно', 'Это просто огонь / потрясающе!', 'Это слишком громко', 'Это скучно'],
          correct_index: 1,
          explanation: '«This song slaps!» — «Эта песня просто пушка!».',
        },
        {
          prompt: 'Переведите: «To ghost someone»',
          hint: 'В переписке',
          options: ['Пошутить над другом', 'Подарить подписку', 'Внезапно перестать отвечать и пропасть', 'Позвать на встречу'],
          correct_index: 2,
          explanation: '«Ghosting» — внезапное прекращение общения без объяснений.',
        },
        {
          prompt: 'Что означает аббревиатура «IMO» в чате?',
          hint: '3 слова',
          options: ['Я уже в пути', 'Напиши мне позже', 'Мне всё равно', 'По моему мнению (In My Opinion)'],
          correct_index: 3,
          explanation: 'IMO = In My Opinion («по моему мнению»), IMHO — «по моему скромному мнению».',
        },
        {
          prompt: 'Что значит «Low-key» в предложении «I low-key love this game»?',
          hint: 'Мягкое признание',
          options: ['По правде говоря / втайне', 'Очень громко', 'Почти никогда', 'С большим трудом'],
          correct_index: 0,
          explanation: '«Low-key» — «на самом деле, слегка, по-тихому».',
        },
      ],
    },
    {
      level_num: 3,
      level_title: 'Профи • C1',
      order_num: 15,
      title: 'Тонкости грамматики C1',
      subtitle: 'Инверсия, условные наклонения и нюансы',
      cover_url: '/assets/photos/lesson-idioms.jpg',
      xp_reward: 120,
      coin_reward: 65,
      questions: [
        {
          prompt: 'Выберите грамматически верный вариант C1: «Had I known about the traffic, ...»',
          hint: '3-й тип условного предложения с инверсией',
          options: ['I would have left earlier', 'I will leave earlier', 'I left earlier', 'I am leaving earlier'],
          correct_index: 0,
          explanation: '«Had I known...» = «If I had known...», в главной части используется «would have + V3».',
        },
        {
          prompt: 'Завершите фразу с инверсией: «Not only ___ the code, but she also deployed it.»',
          hint: 'После Not only идёт обратный порядок слов',
          options: ['she wrote', 'did she write', 'she did write', 'wrote she'],
          correct_index: 1,
          explanation: 'После отрицательного наречия в начале предложения («Not only») требуется инверсия: «did she write».',
        },
        {
          prompt: 'Какой предлог нужен: «I am not used ___ waking up at 5 AM»?',
          hint: 'Конструкция be used to + V-ing',
          options: ['for', 'with', 'to', 'at'],
          correct_index: 2,
          explanation: '«Be used to + герундий (-ing)» — иметь привычку к чему-либо.',
        },
        {
          prompt: 'Что означает «I wish I had studied harder»?',
          hint: 'Сожаление о прошлом',
          options: ['Я буду учиться усерднее', 'Я учусь прямо сейчас', 'Я рад, что всё сдал', 'Жаль, что я не учился усерднее (в прошлом)'],
          correct_index: 3,
          explanation: '«I wish + Past Perfect (had + V3)» выражает сожаление о прошлом.',
        },
        {
          prompt: 'Выберите точное значение «By the time we arrive, the train will have left»:',
          hint: 'Future Perfect',
          options: ['К моменту нашего приезда поезд уже уйдёт', 'Поезд уйдёт после нашего приезда', 'Поезд уходит прямо сейчас', 'Поезд опоздал вчера'],
          correct_index: 0,
          explanation: 'Future Perfect («will have + V3») описывает действие, которое завершится ДО определённого момента в будущем.',
        },
      ],
    },
  ];

  const allExtraLessons = [...extraLessons, ...getExtraCurriculumLessons()];

  const insertLesson = db.prepare(`
    INSERT INTO lessons (level_num, level_title, order_num, title, subtitle, cover_url, xp_reward, coin_reward)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertQuestion = db.prepare(`
    INSERT INTO questions (lesson_id, q_type, prompt, hint, options_json, correct_index, explanation, meta_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const lesson of allExtraLessons) {
    if (existingOrders.has(lesson.order_num)) continue;
    const info = insertLesson.run(
      lesson.level_num,
      lesson.level_title,
      lesson.order_num,
      lesson.title,
      lesson.subtitle,
      lesson.cover_url,
      lesson.xp_reward,
      lesson.coin_reward
    );
    const lessonId = Number(info.lastInsertRowid);
    for (const q of lesson.questions) {
      insertQuestion.run(
        lessonId,
        q.q_type || 'choice',
        q.prompt,
        q.hint || null,
        JSON.stringify(q.options),
        q.correct_index,
        q.explanation,
        q.meta ? JSON.stringify(q.meta) : null
      );
    }
  }
}

function upgradeLessonCoversToRealPhotos() {
  const updates = [
    [1, 'Новичок • A1–A2', '/assets/photos/lesson-greetings.jpg'],
    [2, 'Новичок • A1–A2', '/assets/photos/lesson-food.jpg'],
    [3, 'Средний • B1–B2', '/assets/photos/lesson-travel.jpg'],
    [4, 'Средний • B1–B2', '/assets/photos/lesson-city.jpg'],
    [5, 'Профи • C1', '/assets/photos/lesson-tech.jpg'],
    [6, 'Профи • C1', '/assets/photos/lesson-idioms.jpg'],
  ];
  const stmt = db.prepare(`
    UPDATE lessons
    SET level_title = ?, cover_url = ?
    WHERE order_num = ? AND cover_url NOT LIKE '/uploads/%'
  `);
  for (const [orderNum, levelTitle, coverUrl] of updates) {
    stmt.run(levelTitle, coverUrl, orderNum);
  }
}

function seedLessonsAndQuestions() {
  const count = db.prepare('SELECT COUNT(*) as c FROM lessons').get().c;
  if (count > 0) return;

  const lessonsData = [
    {
      level_num: 1,
      level_title: 'Уровень 1 • Основы',
      order_num: 1,
      title: 'Приветствия',
      subtitle: 'Первые фразы и знакомство',
      cover_url: '/assets/cover-greetings.svg',
      xp_reward: 50,
      coin_reward: 25,
      questions: [
        {
          prompt: 'Как переводится «Good morning»?',
          hint: 'Используется до 12:00 дня',
          options: ['Доброе утро', 'Добрый вечер', 'Спокойной ночи', 'До скорой встречи'],
          correct_index: 0,
          explanation: '«Good morning» — классическое утреннее приветствие «Доброе утро».',
        },
        {
          prompt: 'Выберите верный перевод: «Nice to meet you»',
          hint: 'Говорят при первом знакомстве',
          options: ['Как твои дела?', 'Приятно познакомиться', 'Откуда ты?', 'Увидимся завтра'],
          correct_index: 1,
          explanation: '«Nice to meet you» буквально означает «Приятно с тобой познакомиться».',
        },
        {
          prompt: 'Как по-английски сказать «Спасибо большое»?',
          hint: 'Самая вежливая фраза',
          options: ['Excuse me', 'You are welcome', 'Thank you very much', 'See you soon'],
          correct_index: 2,
          explanation: '«Thank you very much» (или «Thanks a lot») — «Спасибо большое».',
        },
        {
          prompt: 'Что отвечает собеседник на «Thank you»?',
          hint: 'Означает «Пожалуйста / Не за что»',
          options: ['Good luck', 'I am sorry', 'See you later', 'You are welcome'],
          correct_index: 3,
          explanation: '«You are welcome» — стандартный вежливый ответ «Пожалуйста / Не за что».',
        },
        {
          prompt: 'Как спросить «Как у тебя дела?»',
          hint: 'Самый частый вопрос после «Hello»',
          options: ['How are you?', 'Where are you?', 'Who are you?', 'What time is it?'],
          correct_index: 0,
          explanation: '«How are you?» — «Как дела?». Ответить можно: «I am fine, thanks!».',
        },
      ],
    },
    {
      level_num: 1,
      level_title: 'Уровень 1 • Основы',
      order_num: 2,
      title: 'Еда и кафе',
      subtitle: 'Заказ кофе и любимых блюд',
      cover_url: '/assets/cover-food.svg',
      xp_reward: 60,
      coin_reward: 30,
      questions: [
        {
          prompt: 'Как переводится «I would like a cup of coffee»?',
          hint: 'Вежливая форма заказа',
          options: ['Я не люблю кофе', 'Я бы хотел чашку кофе', 'Где здесь кофейня?', 'Принесите счёт, пожалуйста'],
          correct_index: 1,
          explanation: '«I would like...» — вежливая конструкция «Я бы хотел(а)...».',
        },
        {
          prompt: 'Что означает слово «Delicious»?',
          hint: 'Комплимент шеф-повару',
          options: ['Слишком острый', 'Холодный', 'Очень вкусный', 'Дорогой'],
          correct_index: 2,
          explanation: '«Delicious» — «очень вкусный, восхитительный».',
        },
        {
          prompt: 'Как попросить счёт в ресторане?',
          hint: 'В США говорят check, в Британии bill',
          options: ['The menu, please', 'The bill, please', 'A table for two', 'Water without ice'],
          correct_index: 1,
          explanation: '«The bill, please» (или «Check, please») — «Счёт, пожалуйста».',
        },
        {
          prompt: 'Переведите: «Breakfast»',
          hint: 'Первый приём пищи',
          options: ['Ужин', 'Обед', 'Перекус', 'Завтрак'],
          correct_index: 3,
          explanation: '«Breakfast» — завтрак, «Lunch» — обед, «Dinner» — ужин.',
        },
        {
          prompt: 'Что такое «Sparkling water»?',
          hint: 'С пузырьками',
          options: ['Газированная вода', 'Тёплая вода', 'Минеральный сок', 'Вода со льдом'],
          correct_index: 0,
          explanation: '«Sparkling water» — газированная вода, а без газа — «Still water».',
        },
      ],
    },
    {
      level_num: 2,
      level_title: 'Уровень 2 • Путешествия',
      order_num: 3,
      title: 'Аэропорт и отель',
      subtitle: 'Посадка, багаж и заселение',
      cover_url: '/assets/cover-travel.svg',
      xp_reward: 70,
      coin_reward: 35,
      questions: [
        {
          prompt: 'Что такое «Boarding pass»?',
          hint: 'Без него не пустят в самолёт',
          options: ['Загранпаспорт', 'Посадочный талон', 'Багажная бирка', 'Таможенная декларация'],
          correct_index: 1,
          explanation: '«Boarding pass» — посадочный талон с номером выхода (gate) и места.',
        },
        {
          prompt: 'Как переводится «Flight delayed»?',
          hint: 'Не самая приятная надпись на табло',
          options: ['Посадка открыта', 'Рейс прибыл', 'Рейс задержан', 'Регистрация закрыта'],
          correct_index: 2,
          explanation: '«Delayed» означает «задержан», а «Cancelled» — «отменён».',
        },
        {
          prompt: 'Что вы скажете на ресепшене при заселении?',
          hint: 'Фразовый глагол регистрации',
          options: ['I want to check in', 'I want to take off', 'I lost my ticket', 'Where is the exit?'],
          correct_index: 0,
          explanation: '«Check in» — заселиться в отель (или зарегистрироваться на рейс), «Check out» — выехать.',
        },
        {
          prompt: 'Переведите: «Luggage claim»',
          hint: 'Место после прилёта',
          options: ['Камера хранения', 'Паспортный контроль', 'Зал ожидания', 'Выдача багажа'],
          correct_index: 3,
          explanation: '«Luggage claim» (или «Baggage claim») — зона выдачи багажа.',
        },
        {
          prompt: 'Как спросить «Включён ли завтрак?»',
          hint: 'Простая фраза в отеле',
          options: ['Is Wi-Fi fast?', 'Is breakfast included?', 'Where is the pool?', 'Can I pay by cash?'],
          correct_index: 1,
          explanation: '«Is breakfast included?» — «Завтрак включён?».',
        },
      ],
    },
    {
      level_num: 2,
      level_title: 'Уровень 2 • Путешествия',
      order_num: 4,
      title: 'Ориентация в городе',
      subtitle: 'Маршруты, транспорт и помощь',
      cover_url: '/assets/cover-city.svg',
      xp_reward: 75,
      coin_reward: 40,
      questions: [
        {
          prompt: 'Что означает «Turn left at the traffic light»?',
          hint: 'Подсказка маршрута',
          options: ['Идите прямо до парка', 'Поверните направо на перекрёстке', 'Поверните налево на светофоре', 'Перейдите дорогу по мосту'],
          correct_index: 2,
          explanation: '«Turn left» — повернуть налево, «traffic light» — светофор.',
        },
        {
          prompt: 'Как спросить «Далеко ли до станции метро?»',
          hint: 'Используем «How far...»',
          options: ['How far is the subway station?', 'How much is the subway ticket?', 'When does the train leave?', 'Where is the bus stop?'],
          correct_index: 0,
          explanation: '«How far is...» — удобная формула «Как далеко находится...».',
        },
        {
          prompt: 'Переведите: «Go straight ahead»',
          hint: 'Направление движения',
          options: ['Вернитесь назад', 'Идите прямо вперёд', 'Обойдите здание', 'Подождите здесь'],
          correct_index: 1,
          explanation: '«Go straight ahead» — «Идите прямо».',
        },
        {
          prompt: 'Что значит «Round-trip ticket»?',
          hint: 'Билет на поезд или автобус',
          options: ['Билет в один конец', 'Детский билет', 'Проездной на месяц', 'Билет туда и обратно'],
          correct_index: 3,
          explanation: '«Round-trip ticket» (или «Return ticket») — билет туда и обратно.',
        },
        {
          prompt: 'Как вежливо остановить прохожего, чтобы спросить дорогу?',
          hint: 'Начало фразы',
          options: ['Excuse me, could you help me?', 'Hey, stop right now!', 'Give me a map!', 'I do not know you'],
          correct_index: 0,
          explanation: '«Excuse me, could you help me?» — самая вежливая и естественная просьба о помощи.',
        },
      ],
    },
    {
      level_num: 3,
      level_title: 'Уровень 3 • IT и Общение',
      order_num: 5,
      title: 'Английский для IT',
      subtitle: 'Термины разработчиков и команд',
      cover_url: '/assets/cover-tech.svg',
      xp_reward: 90,
      coin_reward: 45,
      questions: [
        {
          prompt: 'Что в разработке означает «Deadline»?',
          hint: 'Знакомо каждому программисту',
          options: ['Ошибка в коде', 'Крайний срок сдачи', 'Резервная копия', 'Запуск сервера'],
          correct_index: 1,
          explanation: '«Deadline» — крайний срок, к которому задача должна быть выполнена.',
        },
        {
          prompt: 'Как переводится «Deploy to production»?',
          hint: 'Финальный этап релиза',
          options: ['Удалить базу данных', 'Написать документацию', 'Выкатить проект на рабочий сервер', 'Провести собеседование'],
          correct_index: 2,
          explanation: '«Deploy to production» — развернуть код на боевом (рабочем) сервере.',
        },
        {
          prompt: 'Что означает фраза «Fix a bug»?',
          hint: 'Ежедневная рутина разработчика',
          options: ['Исправить ошибку в программе', 'Создать новую ветку', 'Ускорить интернет', 'Обновить дизайн'],
          correct_index: 0,
          explanation: '«Bug» — программная ошибка, «to fix» — исправить.',
        },
        {
          prompt: 'Переведите: «User-friendly interface»',
          hint: 'Качество хорошего Mini App',
          options: ['Закрытый доступ', 'Тёмная тема', 'Высокая нагрузка', 'Удобный и понятный интерфейс'],
          correct_index: 3,
          explanation: '«User-friendly» — дружелюбный и интуитивно понятный для пользователя.',
        },
        {
          prompt: 'Что означает «Feedback»?',
          hint: 'Важно после релиза игры',
          options: ['Обратная связь / отзыв', 'Быстрый возврат', 'Подписка на новости', 'Скрытая функция'],
          correct_index: 0,
          explanation: '«Feedback» — обратная связь, комментарии и впечатления пользователей.',
        },
      ],
    },
    {
      level_num: 3,
      level_title: 'Уровень 3 • IT и Общение',
      order_num: 6,
      title: 'Живые идиомы',
      subtitle: 'Фразы носителей языка',
      cover_url: '/assets/cover-idioms.svg',
      xp_reward: 100,
      coin_reward: 50,
      questions: [
        {
          prompt: 'Что означает идиома «Piece of cake»?',
          hint: 'Не про десерт!',
          options: ['Очень вкусно', 'Проще простого', 'Слишком дорого', 'Сложная загадка'],
          correct_index: 1,
          explanation: '«It is a piece of cake!» — говорят о чём-то очень лёгком («пара пустяков»).',
        },
        {
          prompt: 'Что значит пожелание «Break a leg!»?',
          hint: 'Часто говорят перед выступлением',
          options: ['Будь осторожен на льду', 'Сделай перерыв', 'Ни пуха ни пера! (Удачи!)', 'Беги быстрее'],
          correct_index: 2,
          explanation: '«Break a leg!» — аналог русского «Ни пуха ни пера!», пожелание большой удачи.',
        },
        {
          prompt: 'Переведите идиому «Once in a blue moon»',
          hint: 'Про частоту событий',
          options: ['Очень редко', 'Каждую ночь', 'Ровно в полночь', 'Навсегда'],
          correct_index: 0,
          explanation: '«Once in a blue moon» — «раз в сто лет / крайне редко».',
        },
        {
          prompt: 'Что означает «Under the weather»?',
          hint: 'О самочувствии',
          options: ['Попасть под дождь', 'Любить путешествия', 'Быть в восторге', 'Плохо себя чувствовать / приболеть'],
          correct_index: 3,
          explanation: '«I feel a bit under the weather» — «Я немного неважно себя чувствую».',
        },
        {
          prompt: 'Что значит «Hit the books»?',
          hint: 'Любимая фраза студентов',
          options: ['Засесть за учёбу', 'Закрыть библиотеку', 'Купить подарок', 'Пойти гулять'],
          correct_index: 0,
          explanation: '«Hit the books» — «усердно учиться, засесть за учебники».',
        },
      ],
    },
  ];

  const insertLesson = db.prepare(`
    INSERT INTO lessons (level_num, level_title, order_num, title, subtitle, cover_url, xp_reward, coin_reward)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertQuestion = db.prepare(`
    INSERT INTO questions (lesson_id, prompt, hint, options_json, correct_index, explanation)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const lesson of lessonsData) {
    const info = insertLesson.run(
      lesson.level_num,
      lesson.level_title,
      lesson.order_num,
      lesson.title,
      lesson.subtitle,
      lesson.cover_url,
      lesson.xp_reward,
      lesson.coin_reward
    );
    const lessonId = Number(info.lastInsertRowid);
    for (const q of lesson.questions) {
      insertQuestion.run(
        lessonId,
        q.prompt,
        q.hint || null,
        JSON.stringify(q.options),
        q.correct_index,
        q.explanation
      );
    }
  }
}

function seedDemoLeaderboardUsers() {
  const bots = [
    { id: 900001, username: 'anna_lingo', name: 'Анна', xp: 840, weekly_xp: 420, streak: 14, skin: 'wizard', pro: 1 },
    { id: 900002, username: 'max_dev', name: 'Максим', xp: 690, weekly_xp: 310, streak: 9, skin: 'cyber', pro: 1 },
    { id: 900003, username: 'sofia_sky', name: 'София', xp: 520, weekly_xp: 245, streak: 7, skin: 'astronaut', pro: 0 },
    { id: 900004, username: 'dima_play', name: 'Дмитрий', xp: 390, weekly_xp: 180, streak: 5, skin: 'default', pro: 0 },
    { id: 900005, username: 'kate_star', name: 'Екатерина', xp: 260, weekly_xp: 120, streak: 4, skin: 'astronaut', pro: 0 },
    { id: 900006, username: 'artem_go', name: 'Артём', xp: 140, weekly_xp: 75, streak: 2, skin: 'default', pro: 0 },
    { id: 900007, username: 'mila_fox', name: 'Мила', xp: 80, weekly_xp: 40, streak: 1, skin: 'default', pro: 0 },
  ];

  const now = new Date().toISOString();
  const proFuture = new Date(Date.now() + 30 * 86400_000).toISOString();
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO users (
      telegram_id, username, first_name, xp, weekly_xp, coins, hearts,
      streak_days, pro_until, active_skin_id, lessons_completed, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 5, ?, ?, ?, ?, ?)
  `);

  for (const b of bots) {
    stmt.run(
      b.id,
      b.username,
      b.name,
      b.xp,
      b.weekly_xp,
      200,
      b.streak,
      b.pro ? proFuture : null,
      b.skin,
      Math.min(6, Math.floor(b.xp / 120)),
      now
    );
  }
}

function isUserPro(user) {
  if (!user || !user.pro_until) return false;
  return new Date(user.pro_until).getTime() > Date.now();
}

function syncUserHearts(user) {
  if (!user) return user;
  if (isUserPro(user)) {
    return { ...user, hearts: MAX_HEARTS, next_heart_in_sec: 0, is_pro: true };
  }

  let hearts = user.hearts;
  let updatedAt = user.hearts_updated_at ? new Date(user.hearts_updated_at).getTime() : null;
  let nextHeartInSec = 0;

  if (hearts < MAX_HEARTS && updatedAt) {
    const elapsedMs = Date.now() - updatedAt;
    const intervalMs = HEART_REGEN_MINUTES * 60 * 1000;
    const gained = Math.floor(elapsedMs / intervalMs);
    if (gained > 0) {
      hearts = Math.min(MAX_HEARTS, hearts + gained);
      const newUpdatedAt = hearts >= MAX_HEARTS ? null : new Date(updatedAt + gained * intervalMs).toISOString();
      db.prepare('UPDATE users SET hearts = ?, hearts_updated_at = ? WHERE telegram_id = ?').run(
        hearts,
        newUpdatedAt,
        user.telegram_id
      );
      updatedAt = newUpdatedAt ? new Date(newUpdatedAt).getTime() : null;
    }
    if (hearts < MAX_HEARTS && updatedAt) {
      nextHeartInSec = Math.max(1, Math.ceil((updatedAt + intervalMs - Date.now()) / 1000));
    }
  }

  return {
    ...user,
    hearts,
    hearts_updated_at: updatedAt ? new Date(updatedAt).toISOString() : null,
    next_heart_in_sec: nextHeartInSec,
    is_pro: false,
  };
}

function getOrCreateUser({ id, username = null, first_name = 'Игрок' }) {
  let user = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(id);
  const now = new Date().toISOString();
  if (!user) {
    db.prepare(`
      INSERT INTO users (telegram_id, username, first_name, created_at)
      VALUES (?, ?, ?, ?)
    `).run(id, username, first_name, now);
    db.prepare('INSERT OR IGNORE INTO user_skins (user_id, skin_id, unlocked_at) VALUES (?, ?, ?)').run(
      id,
      'default',
      now
    );
    user = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(id);
  } else if (username && user.username !== username) {
    db.prepare('UPDATE users SET username = ?, first_name = ? WHERE telegram_id = ?').run(
      username,
      first_name || user.first_name,
      id
    );
    user = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(id);
  }

  const synced = syncUserHearts(user);
  const skins = db
    .prepare('SELECT skin_id FROM user_skins WHERE user_id = ?')
    .all(id)
    .map((r) => r.skin_id);
  const mistakesCount = db.prepare('SELECT COUNT(*) as c FROM user_mistakes WHERE user_id = ?').get(id).c;
  const purchases = db
    .prepare('SELECT item_code, currency, amount, telegram_charge_id, created_at FROM purchases WHERE user_id = ? ORDER BY id DESC LIMIT 15')
    .all(id);

  // Badges / Awards calculation
  const badges = [
    {
      id: 'first_lesson',
      title: 'Первый шаг',
      desc: 'Завершите первый урок',
      icon: '/assets/badge-first.svg',
      unlocked: synced.lessons_completed >= 1,
    },
    {
      id: 'streak_3',
      title: 'В огне',
      desc: 'Стрик 3 дня подряд',
      icon: '/assets/badge-streak.svg',
      unlocked: synced.streak_days >= 3,
    },
    {
      id: 'blitz_master',
      title: 'Молния',
      desc: 'Наберите 5+ ответов в Блице',
      icon: '/assets/badge-blitz.svg',
      unlocked: synced.blitz_best_score >= 5,
    },
    {
      id: 'duel_champ',
      title: 'Дуэлянт',
      desc: 'Победите в дуэли с другом',
      icon: '/assets/badge-duel.svg',
      unlocked: synced.duels_won >= 1,
    },
    {
      id: 'collector',
      title: 'Стиляга',
      desc: 'Откройте дополнительный скин',
      icon: '/assets/badge-skin.svg',
      unlocked: skins.length >= 2,
    },
  ];

  return {
    ...synced,
    unlocked_skins: skins.length ? skins : ['default'],
    mistakes_count: mistakesCount,
    purchases,
    badges,
    max_hearts: MAX_HEARTS,
  };
}

function consumeHeart(userId) {
  const raw = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(userId);
  const user = syncUserHearts(raw);
  if (user.is_pro) {
    return { hearts: MAX_HEARTS, is_pro: true };
  }
  if (user.hearts <= 0) {
    return { hearts: 0, is_pro: false };
  }
  const nextHearts = Math.max(0, user.hearts - 1);
  const updatedAt = user.hearts === MAX_HEARTS ? new Date().toISOString() : user.hearts_updated_at || new Date().toISOString();
  db.prepare('UPDATE users SET hearts = ?, hearts_updated_at = ? WHERE telegram_id = ?').run(
    nextHearts,
    updatedAt,
    userId
  );
  return { hearts: nextHearts, is_pro: false };
}

function addHeart(userId, amount = 1) {
  const raw = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(userId);
  const user = syncUserHearts(raw);
  const nextHearts = Math.min(MAX_HEARTS, user.hearts + amount);
  const updatedAt = nextHearts >= MAX_HEARTS ? null : user.hearts_updated_at;
  db.prepare('UPDATE users SET hearts = ?, hearts_updated_at = ? WHERE telegram_id = ?').run(
    nextHearts,
    updatedAt,
    userId
  );
  return nextHearts;
}

function getTodayDateStr() {
  return new Date().toISOString().slice(0, 10);
}

function getYesterdayDateStr() {
  return new Date(Date.now() - 86400_000).toISOString().slice(0, 10);
}

function updateStreakAndRewards(userId, baseXp, baseCoins, { countLesson = false } = {}) {
  const user = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(userId);
  const pro = isUserPro(user);
  const earnedXp = pro ? Math.round(baseXp * 1.25) : baseXp;
  const earnedCoins = baseCoins;

  const today = getTodayDateStr();
  const yesterday = getYesterdayDateStr();
  let streak = user.streak_days || 0;
  let freezes = user.streak_freezes || 0;
  let streakUpdated = false;
  let freezeUsed = false;

  if (user.last_lesson_date !== today) {
    if (!user.last_lesson_date || user.last_lesson_date === yesterday) {
      streak += 1;
      streakUpdated = true;
    } else {
      // Missed a day: check if streak freeze saves it
      if (freezes > 0 && streak > 0) {
        freezes -= 1;
        streak += 1;
        freezeUsed = true;
        streakUpdated = true;
      } else {
        streak = 1;
        streakUpdated = true;
      }
    }
  }

  const nextLessonsCompleted = (user.lessons_completed || 0) + (countLesson ? 1 : 0);

  db.prepare(`
    UPDATE users
    SET xp = xp + ?,
        weekly_xp = weekly_xp + ?,
        coins = coins + ?,
        streak_days = ?,
        streak_freezes = ?,
        last_lesson_date = ?,
        lessons_completed = ?
    WHERE telegram_id = ?
  `).run(earnedXp, earnedXp, earnedCoins, streak, freezes, today, nextLessonsCompleted, userId);

  return { earnedXp, earnedCoins, streak, streakUpdated, freezeUsed, proBonus: pro };
}

function activateProForUser(userId, days) {
  const now = new Date().toISOString();
  const user = db.prepare('SELECT pro_until FROM users WHERE telegram_id = ?').get(userId);
  const baseTime =
    user && user.pro_until && new Date(user.pro_until).getTime() > Date.now()
      ? new Date(user.pro_until).getTime()
      : Date.now();
  const nextProUntil = new Date(baseTime + days * 86400_000).toISOString();
  db.prepare('UPDATE users SET pro_until = ?, hearts = ?, hearts_updated_at = NULL WHERE telegram_id = ?').run(
    nextProUntil,
    MAX_HEARTS,
    userId
  );
  for (const skinId of ['astronaut', 'wizard', 'cyber']) {
    db.prepare('INSERT OR IGNORE INTO user_skins (user_id, skin_id, unlocked_at) VALUES (?, ?, ?)').run(
      userId,
      skinId,
      now
    );
  }
  return nextProUntil;
}

function grantPurchaseItem(userId, itemCode, currency, amount, chargeId = null) {
  const item = SHOP_CATALOG[itemCode];
  if (!item) throw new Error('Неизвестный товар');

  // Idempotency check by chargeId
  if (chargeId) {
    const existing = db.prepare('SELECT id FROM purchases WHERE telegram_charge_id = ?').get(chargeId);
    if (existing) {
      return { alreadyProcessed: true, item };
    }
  }

  const now = new Date().toISOString();

  if (item.type === 'hearts') {
    db.prepare('UPDATE users SET hearts = ?, hearts_updated_at = NULL WHERE telegram_id = ?').run(MAX_HEARTS, userId);
  } else if (item.type === 'freeze') {
    db.prepare('UPDATE users SET streak_freezes = streak_freezes + 1 WHERE telegram_id = ?').run(userId);
  } else if (item.type === 'subscription') {
    activateProForUser(userId, item.days || 30);
  } else if (item.type === 'skin') {
    db.prepare('INSERT OR IGNORE INTO user_skins (user_id, skin_id, unlocked_at) VALUES (?, ?, ?)').run(
      userId,
      item.skinId,
      now
    );
    db.prepare('UPDATE users SET active_skin_id = ? WHERE telegram_id = ?').run(item.skinId, userId);
  }

  db.prepare(`
    INSERT INTO purchases (user_id, item_code, currency, amount, telegram_charge_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(userId, itemCode, currency, amount, chargeId, now);

  return { alreadyProcessed: false, item };
}

function createGiftPurchase(senderId, itemCode, amount, chargeId, recipientUsername = '') {
  const item = SHOP_CATALOG[itemCode];
  if (!item || item.type !== 'subscription') throw new Error('Подарить можно только подписку PRO');

  if (chargeId) {
    const existingGift = db.prepare('SELECT * FROM gifts WHERE telegram_charge_id = ?').get(chargeId);
    if (existingGift) {
      return { alreadyProcessed: true, gift: existingGift, item, deliveredDirect: existingGift.status === 'claimed' };
    }
  }

  const now = new Date().toISOString();
  const cleanUsername = String(recipientUsername || '').replace(/^@/, '').trim();
  const code = require('node:crypto').randomBytes(4).toString('hex');

  let recipient = null;
  if (cleanUsername) {
    recipient = db.prepare('SELECT * FROM users WHERE LOWER(username) = LOWER(?)').get(cleanUsername);
  }

  if (recipient && recipient.telegram_id !== senderId) {
    activateProForUser(recipient.telegram_id, item.days || 30);
    db.prepare(`
      INSERT INTO gifts (code, sender_id, recipient_id, recipient_username, item_code, days, status, telegram_charge_id, created_at, claimed_at)
      VALUES (?, ?, ?, ?, ?, ?, 'claimed', ?, ?, ?)
    `).run(code, senderId, recipient.telegram_id, cleanUsername, itemCode, item.days || 30, chargeId, now, now);

    db.prepare(`
      INSERT INTO purchases (user_id, item_code, currency, amount, telegram_charge_id, created_at)
      VALUES (?, ?, 'XTR', ?, ?, ?)
    `).run(senderId, `gift_${itemCode}`, amount, chargeId, now);

    return {
      alreadyProcessed: false,
      item,
      deliveredDirect: true,
      recipient,
      gift: db.prepare('SELECT * FROM gifts WHERE code = ?').get(code),
    };
  }

  db.prepare(`
    INSERT INTO gifts (code, sender_id, recipient_username, item_code, days, status, telegram_charge_id, created_at)
    VALUES (?, ?, ?, ?, ?, 'available', ?, ?)
  `).run(code, senderId, cleanUsername || null, itemCode, item.days || 30, chargeId, now);

  db.prepare(`
    INSERT INTO purchases (user_id, item_code, currency, amount, telegram_charge_id, created_at)
    VALUES (?, ?, 'XTR', ?, ?, ?)
  `).run(senderId, `gift_${itemCode}`, amount, chargeId, now);

  return {
    alreadyProcessed: false,
    item,
    deliveredDirect: false,
    recipient: null,
    gift: db.prepare('SELECT * FROM gifts WHERE code = ?').get(code),
  };
}

function claimGiftCode(code, recipientUser) {
  const gift = db
    .prepare(`
      SELECT g.*, s.first_name as sender_name, s.username as sender_username
      FROM gifts g
      JOIN users s ON s.telegram_id = g.sender_id
      WHERE g.code = ?
    `)
    .get(code);

  if (!gift) return { ok: false, error: 'Подарочный код не найден' };
  if (gift.status !== 'available') {
    return { ok: false, error: 'Этот подарок уже был активирован ранее' };
  }

  const now = new Date().toISOString();
  const proUntil = activateProForUser(recipientUser.telegram_id, gift.days || 30);
  db.prepare(`
    UPDATE gifts
    SET recipient_id = ?, recipient_username = COALESCE(?, recipient_username), status = 'claimed', claimed_at = ?
    WHERE code = ?
  `).run(recipientUser.telegram_id, recipientUser.username || null, now, code);

  return {
    ok: true,
    gift: { ...gift, status: 'claimed', recipient_id: recipientUser.telegram_id },
    proUntil,
  };
}

function getUserGifts(userId) {
  return db
    .prepare(`
      SELECT g.*, r.first_name as recipient_name
      FROM gifts g
      LEFT JOIN users r ON r.telegram_id = g.recipient_id
      WHERE g.sender_id = ?
      ORDER BY g.created_at DESC
      LIMIT 15
    `)
    .all(userId);
}

/**
 * Реферальная программа: пригласи друга — оба получают LingoFox PRO на 7 дней!
 */
function applyReferralBonus(inviterId, invitedUserId) {
  const invId = Number(inviterId);
  const newId = Number(invitedUserId);
  if (!invId || !newId || invId === newId) {
    return { applied: false, reason: 'self_or_invalid' };
  }

  const inviter = db.prepare('SELECT telegram_id, first_name, username FROM users WHERE telegram_id = ?').get(invId);
  const invited = db.prepare('SELECT telegram_id, first_name, referred_by FROM users WHERE telegram_id = ?').get(newId);
  if (!inviter || !invited) {
    return { applied: false, reason: 'user_not_found' };
  }
  if (invited.referred_by) {
    return { applied: false, reason: 'already_referred' };
  }

  db.prepare('UPDATE users SET referred_by = ? WHERE telegram_id = ?').run(invId, newId);
  db.prepare('UPDATE users SET referrals_count = COALESCE(referrals_count, 0) + 1 WHERE telegram_id = ?').run(invId);

  const inviterProUntil = activateProForUser(invId, 7);
  const invitedProUntil = activateProForUser(newId, 7);

  return {
    applied: true,
    days: 7,
    inviter,
    invited,
    inviterProUntil,
    invitedProUntil,
  };
}

module.exports = {
  db,
  initDb,
  SHOP_CATALOG,
  MAX_HEARTS,
  HEART_REGEN_MINUTES,
  getOrCreateUser,
  consumeHeart,
  addHeart,
  updateStreakAndRewards,
  grantPurchaseItem,
  createGiftPurchase,
  claimGiftCode,
  getUserGifts,
  applyReferralBonus,
};
