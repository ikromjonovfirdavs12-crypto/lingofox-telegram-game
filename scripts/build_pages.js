/* Сборщик мгновенной версии Mini App для GitHub Pages (docs/) — 0мс загрузка без сна Render! */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const DOCS_DIR = path.join(ROOT, 'docs');
const TMP_DATA = path.join(ROOT, '.tmp_build_db');

// 1. Генерируем полный чистый снимок всех 15 уроков, 9 форматов Duolingo и магазина из db.js
fs.rmSync(TMP_DATA, { recursive: true, force: true });
process.env.DATA_DIR = TMP_DATA;
const { db, initDb, SHOP_CATALOG } = require('../db');
const { enrichGenericLessonQuestions } = require('../duolingo_exercises');
initDb();

const levelDiffMap = { 1: 'beginner', 2: 'intermediate', 3: 'pro' };
const lessons = db
  .prepare('SELECT * FROM lessons ORDER BY order_num ASC')
  .all()
  .map((l) => ({
    ...l,
    difficulty: levelDiffMap[l.level_num] || 'beginner',
    cover_url: l.cover_url.startsWith('/assets/') ? '.' + l.cover_url : l.cover_url,
  }));

const questionsByLesson = {};
const questionById = {};
for (const l of lessons) {
  const raw = db.prepare('SELECT * FROM questions WHERE lesson_id = ? ORDER BY id ASC').all(l.id);
  const hasCustom = raw.some((q) => q.q_type && q.q_type !== 'choice');
  const prepared = hasCustom
    ? raw.map((q) => ({
        id: q.id,
        lesson_id: q.lesson_id,
        q_type: q.q_type || 'choice',
        prompt: q.prompt,
        hint: q.hint,
        options: JSON.parse(q.options_json || '[]'),
        correct_index: q.correct_index,
        explanation: q.explanation,
        meta: q.meta_json ? JSON.parse(q.meta_json) : {},
      }))
    : enrichGenericLessonQuestions(raw).map((q) => ({
        ...q,
        lesson_id: l.id,
      }));

  questionsByLesson[String(l.id)] = prepared;
  l.question_count = prepared.length;
  for (const q of prepared) {
    questionById[String(q.id)] = q;
  }
}

const shopItems = Object.values(SHOP_CATALOG).map((it) => ({
  ...it,
  icon: it.icon.startsWith('/assets/') ? '.' + it.icon : it.icon,
}));

const demoLeaderboard = db
  .prepare('SELECT telegram_id, first_name, username, xp, weekly_xp, streak_days, active_skin_id, pro_until FROM users WHERE telegram_id >= 900001')
  .all()
  .map((r) => ({
    ...r,
    is_pro: Boolean(r.pro_until && Date.parse(r.pro_until) > Date.now()),
    is_me: false,
  }));

const bundleObj = { lessons, questionsByLesson, questionById, shopItems, demoLeaderboard };

// 2. Копируем public/ -> docs/ и переводим пути на относительные (./assets/...) для GitHub Pages!
fs.rmSync(DOCS_DIR, { recursive: true, force: true });
fs.mkdirSync(DOCS_DIR, { recursive: true });

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === 'uploads') continue;
    const sPath = path.join(src, entry.name);
    const dPath = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copyDir(sPath, dPath);
    } else {
      fs.copyFileSync(sPath, dPath);
    }
  }
}

copyDir(PUBLIC_DIR, DOCS_DIR);
fs.writeFileSync(path.join(DOCS_DIR, '.nojekyll'), '');
fs.writeFileSync(path.join(DOCS_DIR, 'lessons_bundle.js'), `window.LINGOFOX_BUNDLE = ${JSON.stringify(bundleObj)};\n`);

// Переписываем абсолютные пути /assets/ -> ./assets/ во всех HTML/CSS/JS файлах внутри docs/
for (const fname of ['index.html', 'styles.css', 'app.js', 'chess.js', 'offline_engine.js']) {
  const fpath = path.join(DOCS_DIR, fname);
  if (!fs.existsSync(fpath)) continue;
  let txt = fs.readFileSync(fpath, 'utf8');
  txt = txt
    .replaceAll('"/assets/', '"./assets/')
    .replaceAll("'/assets/", "'./assets/")
    .replaceAll('`/assets/', '`./assets/')
    .replaceAll('href="/styles.css', 'href="./styles.css')
    .replaceAll('src="/chess.js', 'src="./chess.js')
    .replaceAll('src="/app.js', 'src="./app.js')
    .replaceAll('src="/offline_engine.js', 'src="./offline_engine.js');

  if (fname === 'index.html') {
    txt = txt.replace(
      '<script src="./chess.js',
      `<script>window.LINGOFOX_API_BASE = 'https://lingofox-telegram-game.onrender.com'; window.LINGOFOX_STATIC_HOST = true;</script>\n  <script src="./lessons_bundle.js?v=13"></script>\n  <script src="./offline_engine.js?v=13"></script>\n  <script src="./chess.js`
    );
  }
  fs.writeFileSync(fpath, txt, 'utf8');
}

db.close();
fs.rmSync(TMP_DATA, { recursive: true, force: true });
console.log('DOCS_BUILD_OK', { lessons: lessons.length, totalQuestions: Object.keys(questionById).length });
