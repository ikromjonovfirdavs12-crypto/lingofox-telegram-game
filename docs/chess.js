/* LingoFox Chess Hub — 6 Learning Levels, 5 Bot Levels (ELO 400–2000), Online PvP with Friends & Smooth Glide Animations */
(function () {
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

  const CHESS_BOTS = [
    {
      level: 1,
      name: 'Линго-Новичок',
      elo: 250,
      avatar: './assets/mascot-default.jpg',
      desc: 'Очень лёгкий учебный бот — играет мягко, часто пропускает взятия и даёт учиться.',
      xp: 62,
      color: '#58cc02',
    },
    {
      level: 2,
      name: 'Космонавт',
      elo: 600,
      avatar: './assets/mascot-astronaut.jpg',
      desc: 'Лёгкий соперник — иногда забирает фигуры, но часто допускает ошибки.',
      xp: 84,
      color: '#1cb0f6',
    },
    {
      level: 3,
      name: 'Маг Тактики',
      elo: 1000,
      avatar: './assets/mascot-wizard.jpg',
      desc: 'Средний уровень — следит за фигурами и борется за центр доски.',
      xp: 106,
      color: '#a855f7',
    },
    {
      level: 4,
      name: 'Кибер-Стратег',
      elo: 1450,
      avatar: './assets/mascot-cyber.jpg',
      desc: 'Сложный соперник — просчитывает комбинации и наказывает за зевки.',
      xp: 128,
      color: '#0ea5e9',
    },
    {
      level: 5,
      name: 'Гроссмейстер Линго',
      elo: 1900,
      avatar: './assets/icon-crown.svg',
      desc: 'Максимальный уровень! Глубокий расчёт ходов — настоящий босс для профи.',
      xp: 150,
      color: '#f59e0b',
    },
  ];

  // 6 интерактивных уровней обучения шахматам (решаются прямо на доске!)
  function emptyBoard() {
    return Array.from({ length: 8 }, () => Array(8).fill(null));
  }

  function buildBoard(entries) {
    const b = emptyBoard();
    for (const [r, c, p] of entries) b[r][c] = p;
    return b;
  }

  const CHESS_LESSONS = [
    {
      num: 1,
      title: 'Уровень 1 • Ход Ладьи (Rook)',
      subtitle: 'Ладья ходит по прямой — вперёд, назад и в стороны',
      goalText: 'Заберите чёрную пешку на вершине вертикали одним ходом Ладьи!',
      hint: 'Нажмите на белую Ладью (♖) и двигайте её прямо вверх на чёрную пешку.',
      goalType: 'capture_target',
      target: { r: 1, c: 3 },
      setup: () => buildBoard([[7, 4, 'wK'], [0, 7, 'bK'], [6, 3, 'wR'], [1, 3, 'bP']]),
    },
    {
      num: 2,
      title: 'Уровень 2 • Ход Слона (Bishop)',
      subtitle: 'Слон скользит на любое расстояние по диагоналям',
      goalText: 'Сделайте точный удар белым Слоном (♗) и заберите чёрную Ладью!',
      hint: 'Белый Слон стоит на одной диагонали с чёрной Ладьёй — заберите её!',
      goalType: 'capture_target',
      target: { r: 2, c: 6 },
      setup: () => buildBoard([[7, 0, 'wK'], [0, 0, 'bK'], [6, 2, 'wB'], [2, 6, 'bR']]),
    },
    {
      num: 3,
      title: 'Уровень 3 • Прыжок Коня (Knight)',
      subtitle: 'Конь ходит буквой «Г» и умеет перепрыгивать фигуры',
      goalText: 'Перепрыгните пешки белым Конём (♘) и заберите чёрного Ферзя!',
      hint: 'Конь прыгает на 2 клетки вверх и 1 вправо прямо на чёрного Ферзя (♛).',
      goalType: 'capture_target',
      target: { r: 3, c: 4 },
      setup: () =>
        buildBoard([
          [7, 4, 'wK'], [0, 4, 'bK'],
          [5, 3, 'wN'], [4, 3, 'wP'], [4, 4, 'bP'], [3, 4, 'bQ'],
        ]),
    },
    {
      num: 4,
      title: 'Уровень 4 • Сила Ферзя (Queen)',
      subtitle: 'Ферзь объединяет силу Ладьи и Слона — ходит куда угодно',
      goalText: 'Заберите незащищённого чёрного Слона (♝) на краю доски!',
      hint: 'Белый Ферзь (♕) достаёт до чёрного Слона по диагонали.',
      goalType: 'capture_target',
      target: { r: 1, c: 6 },
      setup: () => buildBoard([[7, 4, 'wK'], [0, 0, 'bK'], [5, 2, 'wQ'], [1, 6, 'bB']]),
    },
    {
      num: 5,
      title: 'Уровень 5 • Мат в 1 ход (Ладья)',
      subtitle: 'Классический «мат по последней горизонтали» (Back-Rank Mate)',
      goalText: 'Поставьте МАТ чёрному королю за 1 ход белой Ладьёй (♖)!',
      hint: 'Чёрный король заперт собственными пешками — поднимите Ладью на самый верхний ряд!',
      goalType: 'checkmate',
      setup: () =>
        buildBoard([
          [0, 6, 'bK'], [1, 5, 'bP'], [1, 6, 'bP'], [1, 7, 'bP'],
          [7, 6, 'wK'], [7, 3, 'wR'],
        ]),
    },
    {
      num: 6,
      title: 'Уровень 6 • Мат Ферзём и Слоном',
      subtitle: 'Взаимодействие фигур — король не может забрать защищённого Ферзя',
      goalText: 'Поставьте МАТ в 1 ход белым Ферзём (♕) под защитой Слона (♗)!',
      hint: 'Поставьте Ферзя прямо перед чёрным королём на клетку рядом с ним — Слон защищает Ферзя!',
      goalType: 'checkmate',
      setup: () =>
        buildBoard([
          [0, 4, 'bK'], [0, 3, 'bR'], [0, 5, 'bR'], [1, 3, 'bP'], [1, 5, 'bP'],
          [4, 1, 'wB'], [4, 4, 'wQ'], [7, 4, 'wK'],
        ]),
    },
  ];

  function createInitialBoard() {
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

  function applyMove(board, move) {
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
          if (getPseudoMoves(board, r, c).some((m) => m.tr === kr && m.tc === kc)) return true;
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
            if (!isKingInCheck(applyMove(board, m), color)) legal.push(m);
          }
        }
      }
    }
    return legal;
  }

  function evalBlack(board) {
    let score = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p) continue;
        const center = (3.5 - Math.abs(3.5 - r)) * 6 + (3.5 - Math.abs(3.5 - c)) * 6;
        const advance = p[1] === 'P' ? (p[0] === 'b' ? r * 8 : (7 - r) * 8) : 0;
        const val = (PIECE_VALUE[p[1]] || 0) + center + advance;
        score += p[0] === 'b' ? val : -val;
      }
    }
    return score;
  }

  function minimax(board, depth, alpha, beta, maximizingBlack) {
    const color = maximizingBlack ? 'b' : 'w';
    const moves = getAllLegalMoves(board, color);
    if (!moves.length) {
      if (isKingInCheck(board, color)) return maximizingBlack ? -50000 - depth * 100 : 50000 + depth * 100;
      return 0;
    }
    if (depth === 0) return evalBlack(board);

    // Move ordering: captures first for fast alpha-beta pruning
    moves.sort((a, b) => (board[b.tr][b.tc] ? 1 : 0) - (board[a.tr][a.tc] ? 1 : 0));

    if (maximizingBlack) {
      let best = -Infinity;
      for (const m of moves) {
        const val = minimax(applyMove(board, m), depth - 1, alpha, beta, false);
        if (val > best) best = val;
        if (val > alpha) alpha = val;
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = Infinity;
      for (const m of moves) {
        const val = minimax(applyMove(board, m), depth - 1, alpha, beta, true);
        if (val < best) best = val;
        if (val < beta) beta = val;
        if (beta <= alpha) break;
      }
      return best;
    }
  }

  function pickBotMove(board, botLevel) {
    const moves = getAllLegalMoves(board, 'b');
    if (!moves.length) return null;

    // Уровень 1 (ELO 250 — очень лёгкий): старается делать тихие простые ходы и почти не забирает ваши фигуры
    if (botLevel === 1) {
      const quiet = moves.filter((m) => !board[m.tr][m.tc]);
      if (quiet.length && Math.random() < 0.85) {
        // Предпочитает пассивные ходы (с небольшой вероятностью даже подставляет фигуры)
        quiet.sort((a, b) => evalBlack(applyMove(board, a)) - evalBlack(applyMove(board, b)));
        const pool = quiet.slice(0, Math.max(3, Math.ceil(quiet.length * 0.6)));
        return pool[Math.floor(Math.random() * pool.length)];
      }
      return moves[Math.floor(Math.random() * moves.length)];
    }

    // Уровень 2 (ELO 600 — лёгкий): иногда берёт фигуры, но часто делает случайные ходы
    if (botLevel === 2) {
      if (Math.random() < 0.5) {
        return moves[Math.floor(Math.random() * moves.length)];
      }
      let best = moves[0];
      let bestS = -Infinity;
      for (const m of moves) {
        const s = evalBlack(applyMove(board, m)) + Math.random() * 340;
        if (s > bestS) {
          bestS = s;
          best = m;
        }
      }
      return best;
    }

    // Уровень 3 (ELO 1000 — средний): 1-ходовая оценка с живыми человеческими неточностями
    if (botLevel === 3) {
      if (Math.random() < 0.22) {
        return moves[Math.floor(Math.random() * moves.length)];
      }
      let best = moves[0];
      let bestS = -Infinity;
      for (const m of moves) {
        const s = evalBlack(applyMove(board, m)) + Math.random() * 140;
        if (s > bestS) {
          bestS = s;
          best = m;
        }
      }
      return best;
    }

    // Уровень 4 (ELO 1450) и Уровень 5 (ELO 1900): alpha-beta minimax
    const depth = botLevel === 4 ? 2 : 3;
    const jitter = botLevel === 4 ? 45 : 4;
    moves.sort((a, b) => (board[b.tr][b.tc] ? 1 : 0) - (board[a.tr][a.tc] ? 1 : 0));

    let best = moves[0];
    let bestScore = -Infinity;
    for (const m of moves) {
      const score = minimax(applyMove(board, m), depth - 1, -Infinity, Infinity, false) + Math.random() * jitter;
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    return best;
  }

  /* ==================== ПЛАВНАЯ АНИМАЦИЯ ДВИЖЕНИЯ ФИГУРЫ ПО ДОСКЕ ==================== */
  function animatePieceGlide(boardEl, pieceCode, move, onDone) {
    if (!boardEl || !pieceCode || !move) {
      onDone();
      return;
    }
    const fromSq = boardEl.querySelector(`.chess-sq[data-r="${move.fr}"][data-c="${move.fc}"]`);
    const toSq = boardEl.querySelector(`.chess-sq[data-r="${move.tr}"][data-c="${move.tc}"]`);
    if (!fromSq || !toSq) {
      onDone();
      return;
    }

    const fromRect = fromSq.getBoundingClientRect();
    const toRect = toSq.getBoundingClientRect();
    const boardRect = boardEl.getBoundingClientRect();

    // Скрываем оригинал на время полёта
    const origPiece = fromSq.querySelector('.chess-piece');
    if (origPiece) origPiece.style.opacity = '0';

    const ghost = document.createElement('div');
    ghost.className = `chess-flying-piece ${pieceCode[0] === 'w' ? 'white' : 'black'}`;
    ghost.textContent = CHESS_GLYPHS[pieceCode] || '';
    ghost.style.left = `${fromRect.left - boardRect.left}px`;
    ghost.style.top = `${fromRect.top - boardRect.top}px`;
    ghost.style.width = `${fromRect.width}px`;
    ghost.style.height = `${fromRect.height}px`;
    boardEl.appendChild(ghost);

    const dx = toRect.left - fromRect.left;
    const dy = toRect.top - fromRect.top;

    // Принудительный reflow перед запуском CSS-анимации
    void ghost.offsetWidth;
    ghost.style.transform = `translate(${dx}px, ${dy}px) scale(1.14)`;

    setTimeout(() => {
      ghost.remove();
      onDone();
    }, 250);
  }

  /* ==================== CHESS HUB OVERLAY (УЧИТЬСЯ / БОТЫ / С ЛЮДЬМИ) ==================== */
  let hubState = {
    subtab: 'bots', // 'learn' | 'bots' | 'pvp'
    completedLessons: [],
    botWins: {},
    games: [],
    pvpPollTimer: null,
  };

  function stopPvpPolling() {
    if (hubState.pvpPollTimer) {
      clearInterval(hubState.pvpPollTimer);
      hubState.pvpPollTimer = null;
    }
  }

  async function refreshHubData() {
    const data = await window.LingoApp.apiFetch('/api/chess/hub');
    hubState.completedLessons = data.completed_lessons || [];
    hubState.botWins = data.bot_wins || {};
    hubState.games = data.games || [];
  }

  async function openChessHub(initialTab = 'bots') {
    stopPvpPolling();
    hubState.subtab = initialTab;
    const overlay = document.getElementById('gameOverlay');
    overlay.classList.remove('hidden');
    overlay.innerHTML = `<div class="game-container"><div class="loading-state"><p>Загружаем Шахматный клуб...</p></div></div>`;
    try {
      await refreshHubData();
      renderChessHub();
    } catch (err) {
      window.LingoApp.showToast(err.message, 'error');
      overlay.classList.add('hidden');
    }
  }

  function renderChessHub() {
    const overlay = document.getElementById('gameOverlay');
    const u = window.LingoApp.getUser();
    const esc = window.LingoApp.escapeHtml;

    let bodyHtml = '';

    if (hubState.subtab === 'learn') {
      const doneSet = new Set(hubState.completedLessons);
      let prevDone = true;
      const cards = CHESS_LESSONS.map((les) => {
        const done = doneSet.has(les.num);
        const unlocked = prevDone || done;
        prevDone = done;
        const cls = done ? 'completed' : unlocked ? 'current' : 'locked';
        return `
          <div class="lesson-card ${cls} chess-lesson-row" data-num="${les.num}" data-unlocked="${unlocked}" style="width:100%">
            <div class="chess-lvl-badge">${done ? '★' : les.num}</div>
            <div class="lesson-meta">
              <h3>${esc(les.title)}</h3>
              <p>${esc(les.subtitle)}</p>
              <div class="lesson-tags">
                <span class="tag-xp">+45 XP</span>
                <span style="color:var(--text-muted)">${done ? 'Пройдено' : unlocked ? 'Интерактивная задача' : 'Закрыто'}</span>
              </div>
            </div>
            <div class="lesson-cta ${done ? 'done' : unlocked ? 'go' : 'lock'}">
              <img src="./assets/icon-${done ? 'check' : unlocked ? 'play' : 'lock'}.svg" alt="" />
            </div>
          </div>
        `;
      }).join('');

      bodyHtml = `
        <div class="card" style="background:var(--green-soft);border-color:#86efac;padding:12px 14px">
          <div style="font-size:13px;font-weight:800;color:#14532d">
            Пройдено уроков шахмат: <b>${hubState.completedLessons.length} из ${CHESS_LESSONS.length}</b>. Решайте задачи прямо на доске с подсказками!
          </div>
        </div>
        <div class="path-nodes">${cards}</div>
      `;
    } else if (hubState.subtab === 'bots') {
      const botCards = CHESS_BOTS.map((bot) => {
        const wins = hubState.botWins[bot.level] || 0;
        return `
          <div class="card chess-bot-card">
            <div class="chess-bot-top">
              <img src="${bot.avatar}" alt="${esc(bot.name)}" class="chess-bot-avatar" style="border-color:${bot.color}" />
              <div style="flex:1;min-width:0">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                  <strong style="font-size:16px;font-weight:900">${esc(bot.name)}</strong>
                  <span class="elo-pill" style="background:${bot.color}">ELO ${bot.elo}</span>
                </div>
                <p style="margin:4px 0 0;font-size:12.5px;font-weight:700;color:var(--text-muted)">${esc(bot.desc)}</p>
                <div style="margin-top:5px;font-size:12px;font-weight:800;color:var(--blue-dark)">
                  Награда: +${bot.xp} XP ${wins > 0 ? `• Побед: ${wins} 🏆` : ''}
                </div>
              </div>
            </div>
            <button class="btn btn-green btn-sm play-bot-btn" data-level="${bot.level}">
              <img src="./assets/icon-play.svg" class="btn-icon" alt="" /> Играть против Ур. ${bot.level}
            </button>
          </div>
        `;
      }).join('');
      bodyHtml = botCards;
    } else {
      // PvP с людьми + на одном экране
      const gamesHtml = hubState.games.length
        ? hubState.games
            .map((g) => {
              const isMine = g.white_id === u.telegram_id || g.black_id === u.telegram_id;
              const myColor = g.white_id === u.telegram_id ? 'w' : g.black_id === u.telegram_id ? 'b' : null;
              const statusTxt =
                g.status === 'finished'
                  ? `Завершена (${g.result_reason || 'Финал'})`
                  : g.status === 'waiting'
                    ? 'Ждёт соперника'
                    : myColor === g.turn
                      ? 'Ваш ход!'
                      : 'Ход соперника';
              const btnLabel =
                g.status === 'waiting' && !isMine ? 'Присоединиться' : g.status === 'finished' ? 'Посмотреть' : 'Открыть';

              return `
                <div class="duel-row">
                  <div class="duel-row-info">
                    <strong>#${esc(g.id)} • ${esc(g.white_name)} vs ${g.black_name ? esc(g.black_name) : '...'}</strong>
                    <span>Ходов: ${g.moves_count}</span>
                    <span class="duel-badge ${g.status === 'finished' ? 'finished' : 'waiting'}">${statusTxt}</span>
                  </div>
                  <button class="btn btn-blue btn-sm open-pvp-btn" data-id="${g.id}" style="width:auto">${btnLabel}</button>
                </div>
              `;
            })
            .join('')
        : '<p style="margin:6px 0 0;font-size:13px;color:var(--text-muted);font-weight:700">Активных партий пока нет — создайте матч и пригласите друга!</p>';

      bodyHtml = `
        <div class="card mode-card">
          <h3 style="margin:0;font-size:17px;font-weight:900">Онлайн-партия с другом в Telegram</h3>
          <p style="margin:0;font-size:13px;font-weight:700;color:var(--text-muted)">
            Создайте партию — бот выдаст ссылку-приглашение. Друг откроет её и сразу начнёт играть чёрными! Победителю +100 XP и 60 монет.
          </p>
          <button id="createPvpChessBtn" class="btn btn-blue">
            <img src="./assets/icon-share.svg" class="btn-icon" alt="" /> Создать онлайн-матч с другом
          </button>
          <button id="localTwoPlayersBtn" class="btn btn-outline btn-sm">
            Играть вдвоём на одном экране
          </button>
        </div>
        <div class="card">
          <h3 style="margin:0 0 8px;font-size:16px;font-weight:900">Лобби и ваши партии</h3>
          <div class="duel-list">${gamesHtml}</div>
        </div>
      `;
    }

    overlay.innerHTML = `
      <div class="game-container">
        <div class="game-top">
          <button id="closeChessHubBtn" class="close-game-btn">✕</button>
          <div style="flex:1;font-weight:900;font-size:16px">Шахматный клуб LingoFox</div>
        </div>
        <div class="chess-hub-tabs">
          <button class="chess-tab-btn ${hubState.subtab === 'learn' ? 'active' : ''}" data-sub="learn">Учиться (6)</button>
          <button class="chess-tab-btn ${hubState.subtab === 'bots' ? 'active' : ''}" data-sub="bots">Боты (5)</button>
          <button class="chess-tab-btn ${hubState.subtab === 'pvp' ? 'active' : ''}" data-sub="pvp">С людьми</button>
        </div>
        <div class="game-body" style="padding:14px">${bodyHtml}</div>
      </div>
    `;

    document.getElementById('closeChessHubBtn').addEventListener('click', () => {
      stopPvpPolling();
      window.LingoApp.playSfx('click');
      overlay.classList.add('hidden');
      window.LingoApp.loadAllData();
    });

    overlay.querySelectorAll('.chess-tab-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        hubState.subtab = btn.dataset.sub;
        window.LingoApp.playSfx('levelSwitch');
        if (hubState.subtab === 'pvp') await refreshHubData().catch(() => {});
        renderChessHub();
      });
    });

    overlay.querySelectorAll('.chess-lesson-row').forEach((row) => {
      row.addEventListener('click', () => {
        if (row.dataset.unlocked !== 'true') {
          window.LingoApp.playSfx('wrong');
          window.LingoApp.showToast('Сначала пройдите предыдущий урок шахмат', 'error');
          return;
        }
        window.LingoApp.playSfx('click');
        startChessLesson(Number(row.dataset.num));
      });
    });

    overlay.querySelectorAll('.play-bot-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.LingoApp.playSfx('click');
        startBotChessMatch(Number(btn.dataset.level));
      });
    });

    const createPvpBtn = document.getElementById('createPvpChessBtn');
    if (createPvpBtn) {
      createPvpBtn.addEventListener('click', async () => {
        try {
          window.LingoApp.playSfx('click');
          const res = await window.LingoApp.apiFetch('/api/chess/games', { method: 'POST' });
          openOnlineChessMatch(res.game_id, true);
        } catch (err) {
          window.LingoApp.showToast(err.message, 'error');
        }
      });
    }

    const local2pBtn = document.getElementById('localTwoPlayersBtn');
    if (local2pBtn) {
      local2pBtn.addEventListener('click', () => {
        window.LingoApp.playSfx('click');
        startLocalTwoPlayerChess();
      });
    }

    overlay.querySelectorAll('.open-pvp-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.LingoApp.playSfx('click');
        openOnlineChessMatch(btn.dataset.id, false);
      });
    });
  }

  /* ==================== HELPER: RENDER BOARD HTML (SUPPORTS FLIP FOR BLACK) ==================== */
  function buildBoardHtml(board, { flip = false, selected = null, legal = [], lastMove = null }) {
    const whiteCheck = isKingInCheck(board, 'w');
    const blackCheck = isKingInCheck(board, 'b');
    let html = '';

    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const r = flip ? 7 - vr : vr;
        const c = flip ? 7 - vc : vc;
        const piece = board[r][c];
        const isLight = (r + c) % 2 === 0;
        const isSel = selected && selected.r === r && selected.c === c;
        const isLast = lastMove && ((lastMove.fr === r && lastMove.fc === c) || (lastMove.tr === r && lastMove.tc === c));
        const isLegal = legal.some((m) => m.tr === r && m.tc === c);
        const isCheckSq = (piece === 'wK' && whiteCheck) || (piece === 'bK' && blackCheck);

        const cls = [
          'chess-sq',
          isLight ? 'light' : 'dark',
          isSel ? 'selected' : '',
          isLast ? 'last-move' : '',
          isCheckSq ? 'in-check' : '',
          isLegal ? (piece ? 'legal-capture' : 'legal-move') : '',
        ]
          .filter(Boolean)
          .join(' ');

        const pieceHtml = piece
          ? `<span class="chess-piece ${piece[0] === 'w' ? 'white' : 'black'}">${CHESS_GLYPHS[piece]}</span>`
          : '';

        html += `<div class="${cls}" data-r="${r}" data-c="${c}">${pieceHtml}</div>`;
      }
    }
    return html;
  }

  /* ==================== MODE A: INTERACTIVE CHESS LESSON (6 LEVELS) ==================== */
  function startChessLesson(lessonNum) {
    const les = CHESS_LESSONS.find((l) => l.num === lessonNum);
    if (!les) return;

    let board = les.setup();
    let selected = null;
    let legal = [];
    let lastMove = null;
    let animating = false;
    let solved = false;
    let showHint = false;

    const overlay = document.getElementById('gameOverlay');
    const esc = window.LingoApp.escapeHtml;

    function render() {
      overlay.innerHTML = `
        <div class="game-container">
          <div class="game-top">
            <button id="backHubBtn" class="close-game-btn">←</button>
            <div style="flex:1;font-weight:900;font-size:14.5px">${esc(les.title)}</div>
          </div>
          <div class="game-body" style="padding:12px 14px;gap:11px">
            <div class="card" style="margin:0;padding:11px 13px;background:#f0fdf4;border-color:#86efac">
              <div style="font-size:13.5px;font-weight:900;color:#14532d">${esc(les.goalText)}</div>
              ${showHint ? `<div style="margin-top:6px;font-size:12.5px;font-weight:700;color:#15803d">Подсказка: ${esc(les.hint)}</div>` : ''}
            </div>
            <div class="chess-board" id="chessBoard">${buildBoardHtml(board, { selected, legal, lastMove })}</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <button id="hintChessLesBtn" class="btn btn-outline btn-sm">Подсказка</button>
              <button id="resetChessLesBtn" class="btn btn-blue btn-sm">Сначала</button>
            </div>
          </div>
        </div>
      `;

      document.getElementById('backHubBtn').addEventListener('click', () => openChessHub('learn'));
      document.getElementById('hintChessLesBtn').addEventListener('click', () => {
        showHint = true;
        window.LingoApp.playSfx('click');
        render();
      });
      document.getElementById('resetChessLesBtn').addEventListener('click', () => {
        board = les.setup();
        selected = null;
        legal = [];
        lastMove = null;
        solved = false;
        window.LingoApp.playSfx('levelSwitch');
        render();
      });

      const boardEl = document.getElementById('chessBoard');
      boardEl.querySelectorAll('.chess-sq').forEach((sq) => {
        sq.addEventListener('click', () => {
          if (animating || solved) return;
          const r = Number(sq.dataset.r);
          const c = Number(sq.dataset.c);
          const move = legal.find((m) => m.tr === r && m.tc === c);

          if (move) {
            const movedPiece = board[move.fr][move.fc];
            animating = true;
            window.LingoApp.playSfx('click');
            animatePieceGlide(boardEl, movedPiece, move, async () => {
              board = applyMove(board, move);
              lastMove = move;
              selected = null;
              legal = [];
              animating = false;

              let isWin = false;
              if (les.goalType === 'capture_target') {
                isWin = move.tr === les.target.r && move.tc === les.target.c;
              } else if (les.goalType === 'checkmate') {
                isWin = isKingInCheck(board, 'b') && getAllLegalMoves(board, 'b').length === 0;
              }

              render();

              if (isWin) {
                solved = true;
                window.LingoApp.playSfx('win');
                window.LingoApp.launchConfetti();
                const res = await window.LingoApp.apiFetch('/api/chess/lesson/complete', {
                  method: 'POST',
                  body: JSON.stringify({ lesson_num: les.num }),
                });
                await window.LingoApp.loadAllData();
                window.LingoApp.openModal(`
                  <img src="./assets/icon-chess.svg" style="width:70px;height:70px" alt="" />
                  <h2>Задача решена!</h2>
                  <p>${esc(les.title)} пройден блестяще!</p>
                  <div class="reward-pills">
                    <span class="reward-pill"><img src="./assets/icon-star.svg" alt="" /> +${res.reward.earnedXp} XP</span>
                    <span class="reward-pill"><img src="./assets/icon-coin.svg" alt="" /> +${res.reward.earnedCoins}</span>
                  </div>
                  <button class="btn btn-green" id="nextChessLesBtn">${les.num < CHESS_LESSONS.length ? 'Следующий урок →' : 'К списку уроков'}</button>
                `);
                document.getElementById('nextChessLesBtn').addEventListener('click', () => {
                  window.LingoApp.closeModal();
                  if (les.num < CHESS_LESSONS.length) startChessLesson(les.num + 1);
                  else openChessHub('learn');
                });
              } else {
                window.LingoApp.playSfx('wrong');
                window.LingoApp.showToast('Не тот ход! Попробуйте ещё раз или нажмите «Подсказка»', 'error');
                setTimeout(() => {
                  board = les.setup();
                  lastMove = null;
                  render();
                }, 650);
              }
            });
            return;
          }

          const p = board[r][c];
          if (p && p[0] === 'w') {
            selected = { r, c };
            legal = getAllLegalMoves(board, 'w').filter((m) => m.fr === r && m.fc === c);
            window.LingoApp.playSfx('click');
            render();
          } else {
            selected = null;
            legal = [];
            render();
          }
        });
      });
    }

    render();
  }

  /* ==================== MODE B: PLAY VS 5 BOT LEVELS (ELO 400–2000) ==================== */
  function startBotChessMatch(botLevel) {
    const bot = CHESS_BOTS.find((b) => b.level === botLevel) || CHESS_BOTS[0];
    let board = createInitialBoard();
    let history = [];
    let selected = null;
    let legal = [];
    let turn = 'w';
    let lastMove = null;
    let moveCount = 0;
    let gameOver = false;
    let animating = false;
    let tip = { en: 'White moves first', ru: 'Вы играете белыми — сделайте первый ход!' };

    const overlay = document.getElementById('gameOverlay');
    const esc = window.LingoApp.escapeHtml;

    async function endMatch(outcome, title, sub) {
      gameOver = true;
      render();
      const res = await window.LingoApp.apiFetch('/api/chess/bot/finish', {
        method: 'POST',
        body: JSON.stringify({ bot_level: bot.level, outcome }),
      });
      if (outcome === 'win') {
        window.LingoApp.playSfx('win');
        window.LingoApp.launchConfetti();
      } else {
        window.LingoApp.playSfx('levelSwitch');
      }
      await window.LingoApp.loadAllData();
      window.LingoApp.openModal(`
        <img src="${bot.avatar}" style="width:78px;height:78px;border-radius:50%;object-fit:cover;border:3px solid ${bot.color}" alt="" />
        <h2>${title}</h2>
        <p>${sub}</p>
        <div class="reward-pills">
          <span class="reward-pill"><img src="./assets/icon-star.svg" alt="" /> +${res.reward.earnedXp} XP</span>
          <span class="reward-pill"><img src="./assets/icon-coin.svg" alt="" /> +${res.reward.earnedCoins}</span>
        </div>
        <button class="btn btn-green" id="closeChessResBtn">К выбору ботов</button>
      `);
      document.getElementById('closeChessResBtn').addEventListener('click', () => {
        window.LingoApp.closeModal();
        openChessHub('bots');
      });
    }

    function checkEnd(nextColor) {
      const ms = getAllLegalMoves(board, nextColor);
      const chk = isKingInCheck(board, nextColor);
      if (!ms.length) {
        if (chk) {
          if (nextColor === 'b') endMatch('win', 'Checkmate! Вы победили!', `Вы обыграли «${bot.name}» (ELO ${bot.elo}) за ${moveCount} ходов!`);
          else endMatch('loss', 'Мат от бота', `${bot.name} оказался сильнее в этой партии.`);
        } else {
          endMatch('draw', 'Пат — Ничья!', `Ничья против ${bot.name}.`);
        }
        return true;
      }
      return false;
    }

    function render() {
      const statusTxt = gameOver
        ? 'Партия завершена'
        : turn === 'w'
          ? isKingInCheck(board, 'w')
            ? 'Шах! Ваш ход'
            : 'Ваш ход (Белые)'
          : `${bot.name} думает...`;

      overlay.innerHTML = `
        <div class="game-container">
          <div class="game-top">
            <button id="backBotsBtn" class="close-game-btn">←</button>
            <img src="${bot.avatar}" style="width:34px;height:34px;border-radius:50%;object-fit:cover;border:2px solid ${bot.color}" alt="" />
            <div style="flex:1;min-width:0">
              <div style="font-weight:900;font-size:14px">${esc(bot.name)}</div>
              <div style="font-size:11px;font-weight:800;color:var(--text-muted)">Уровень ${bot.level} • ELO ${bot.elo}</div>
            </div>
          </div>
          <div class="game-body" style="padding:12px 14px;gap:10px">
            <div class="chess-status-bar">
              <span>${esc(statusTxt)}</span>
              <span style="color:var(--text-muted)">Ход #${moveCount + 1}</span>
            </div>
            <div class="chess-board" id="chessBoard">${buildBoardHtml(board, { selected, legal, lastMove })}</div>
            <div class="chess-english-tip">
              <span><b>${esc(tip.en)}</b> — ${esc(tip.ru)}</span>
              <button type="button" class="speak-chip" id="speakChessBtn" style="padding:4px 9px">
                <img src="./assets/icon-speak.svg" alt="" /> Озвучить
              </button>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <button id="undoBotChessBtn" class="btn btn-outline btn-sm" ${history.length === 0 || gameOver ? 'disabled' : ''}>Отменить ход</button>
              <button id="restartBotChessBtn" class="btn btn-blue btn-sm">Заново</button>
            </div>
          </div>
        </div>
      `;

      document.getElementById('backBotsBtn').addEventListener('click', () => openChessHub('bots'));
      document.getElementById('speakChessBtn').addEventListener('click', () => window.LingoApp.speakEnglish(tip.en, false));
      document.getElementById('undoBotChessBtn').addEventListener('click', () => {
        if (!history.length || gameOver || animating) return;
        board = history.pop();
        selected = null;
        legal = [];
        turn = 'w';
        moveCount = Math.max(0, moveCount - 1);
        window.LingoApp.playSfx('click');
        render();
      });
      document.getElementById('restartBotChessBtn').addEventListener('click', () => startBotChessMatch(bot.level));

      const boardEl = document.getElementById('chessBoard');
      boardEl.querySelectorAll('.chess-sq').forEach((sq) => {
        sq.addEventListener('click', () => {
          if (gameOver || animating || turn !== 'w') return;
          const r = Number(sq.dataset.r);
          const c = Number(sq.dataset.c);
          const move = legal.find((m) => m.tr === r && m.tc === c);

          if (move) {
            history.push(cloneBoard(board));
            const movedPiece = board[move.fr][move.fc];
            const cap = board[move.tr][move.tc];
            animating = true;

            animatePieceGlide(boardEl, movedPiece, move, () => {
              board = applyMove(board, move);
              lastMove = move;
              moveCount += 1;
              selected = null;
              legal = [];
              animating = false;

              const w = CHESS_ENGLISH[movedPiece[1]];
              if (isKingInCheck(board, 'b')) {
                tip = { en: `Check! (${w.en})`, ru: `Шах! (${w.ru})` };
                window.LingoApp.playSfx('correct', 2);
              } else if (cap) {
                tip = { en: `${w.en} captures ${CHESS_ENGLISH[cap[1]].en}`, ru: `${w.ru} забирает фигуру` };
                window.LingoApp.playSfx('coin');
              } else {
                tip = { en: w.en, ru: w.ru };
                window.LingoApp.playSfx('click');
              }

              if (checkEnd('b')) return;
              turn = 'b';
              render();

              setTimeout(() => {
                if (gameOver) return;
                const aiMove = pickBotMove(board, bot.level);
                if (!aiMove) {
                  checkEnd('b');
                  return;
                }
                const aiPiece = board[aiMove.fr][aiMove.fc];
                const aiCap = board[aiMove.tr][aiMove.tc];
                const curBoardEl = document.getElementById('chessBoard');
                animating = true;
                animatePieceGlide(curBoardEl, aiPiece, aiMove, () => {
                  board = applyMove(board, aiMove);
                  lastMove = aiMove;
                  turn = 'w';
                  animating = false;
                  window.LingoApp.playSfx(aiCap ? 'wrong' : 'click');
                  if (!checkEnd('w')) render();
                });
              }, 340);
            });
            return;
          }

          const p = board[r][c];
          if (p && p[0] === 'w') {
            selected = { r, c };
            legal = getAllLegalMoves(board, 'w').filter((m) => m.fr === r && m.fc === c);
            tip = CHESS_ENGLISH[p[1]];
            window.LingoApp.playSfx('click');
            render();
          } else {
            selected = null;
            legal = [];
            render();
          }
        });
      });
    }

    render();
  }

  /* ==================== MODE C: ONLINE PVP CHESS WITH FRIENDS ==================== */
  async function openOnlineChessMatch(gameId, autoShare = false) {
    stopPvpPolling();
    const overlay = document.getElementById('gameOverlay');
    overlay.classList.remove('hidden');

    let gameData;
    try {
      const joinRes = await window.LingoApp.apiFetch(`/api/chess/games/${gameId}/join`, { method: 'POST' });
      gameData = joinRes.game;
    } catch (err) {
      window.LingoApp.showToast(err.message, 'error');
      return openChessHub('pvp');
    }

    const me = window.LingoApp.getUser();
    const esc = window.LingoApp.escapeHtml;
    let selected = null;
    let legal = [];
    let animating = false;

    const shareMatch = () => {
      const tg = window.Telegram && window.Telegram.WebApp;
      const url = tg && tg.initData ? gameData.share_tg_url : gameData.share_local_url;
      if (tg && tg.openTelegramLink && tg.initData) {
        tg.openTelegramLink(
          `https://t.me/share/url?url=${encodeURIComponent(gameData.share_tg_url)}&text=${encodeURIComponent(
            `Приглашаю тебя сыграть в Шахматы в LingoFox! Партия #${gameId}`
          )}`
        );
      } else {
        navigator.clipboard.writeText(url).catch(() => {});
        window.LingoApp.showToast('Ссылка на партию скопирована!', 'success');
      }
    };

    function renderPvp() {
      const myColor = gameData.white_id === me.telegram_id ? 'w' : gameData.black_id === me.telegram_id ? 'b' : null;
      const flip = myColor === 'b';
      const isMyTurn = gameData.status !== 'finished' && myColor === gameData.turn;

      const statusText =
        gameData.status === 'finished'
          ? gameData.winner_id === me.telegram_id
            ? 'Победа! (+100 XP)'
            : gameData.winner_id
              ? `Партия завершена (${gameData.result_reason || 'Финал'})`
              : 'Ничья!'
          : gameData.status === 'waiting'
            ? 'Ждём друга (можно уже сделать первый ход белыми!)'
            : isMyTurn
              ? `Ваш ход (${myColor === 'w' ? 'Белые' : 'Чёрные'})`
              : `Ход соперника (${gameData.turn === 'w' ? gameData.white_name : gameData.black_name || '...'})`;

      overlay.innerHTML = `
        <div class="game-container">
          <div class="game-top">
            <button id="backPvpBtn" class="close-game-btn">←</button>
            <div style="flex:1;min-width:0">
              <div style="font-weight:900;font-size:14px">Онлайн Шахматы #${esc(gameData.id)}</div>
              <div style="font-size:11.5px;font-weight:800;color:var(--text-muted)">
                ${esc(gameData.white_name)} (Белые) vs ${esc(gameData.black_name || 'Ожидание...')} (Чёрные)
              </div>
            </div>
            <button id="sharePvpTopBtn" class="btn btn-blue btn-sm" style="width:auto;padding:7px 11px">Ссылка</button>
          </div>
          <div class="game-body" style="padding:12px 14px;gap:10px">
            <div class="chess-status-bar">
              <span>${esc(statusText)}</span>
              <span style="color:var(--text-muted)">Ходов: ${gameData.moves_count}</span>
            </div>
            <div class="chess-board" id="chessBoard">
              ${buildBoardHtml(gameData.board, { flip, selected, legal, lastMove: gameData.last_move })}
            </div>
            ${
              gameData.status === 'waiting'
                ? `<button id="invitePvpFriendBtn" class="btn btn-blue btn-sm">
                     <img src="./assets/icon-share.svg" class="btn-icon" alt="" /> Пригласить друга в партию
                   </button>`
                : ''
            }
          </div>
        </div>
      `;

      document.getElementById('backPvpBtn').addEventListener('click', () => {
        stopPvpPolling();
        openChessHub('pvp');
      });
      document.getElementById('sharePvpTopBtn').addEventListener('click', shareMatch);
      const invBtn = document.getElementById('invitePvpFriendBtn');
      if (invBtn) invBtn.addEventListener('click', shareMatch);

      const boardEl = document.getElementById('chessBoard');
      boardEl.querySelectorAll('.chess-sq').forEach((sq) => {
        sq.addEventListener('click', () => {
          if (!isMyTurn || animating) return;
          const r = Number(sq.dataset.r);
          const c = Number(sq.dataset.c);
          const move = legal.find((m) => m.tr === r && m.tc === c);

          if (move) {
            const movedPiece = gameData.board[move.fr][move.fc];
            const cap = gameData.board[move.tr][move.tc];
            animating = true;

            animatePieceGlide(boardEl, movedPiece, move, async () => {
              const nextBoard = applyMove(gameData.board, move);
              const nextTurn = myColor === 'w' ? 'b' : 'w';
              const oppMoves = getAllLegalMoves(nextBoard, nextTurn);
              let outcome = null;
              if (!oppMoves.length) {
                outcome = isKingInCheck(nextBoard, nextTurn) ? 'checkmate' : 'stalemate';
              }

              try {
                const res = await window.LingoApp.apiFetch(`/api/chess/games/${gameId}/move`, {
                  method: 'POST',
                  body: JSON.stringify({ board: nextBoard, last_move: move, outcome }),
                });
                gameData = { ...gameData, ...res.game };
                selected = null;
                legal = [];
                animating = false;
                window.LingoApp.playSfx(outcome === 'checkmate' ? 'win' : cap ? 'coin' : 'click');
                if (outcome === 'checkmate') window.LingoApp.launchConfetti();
                renderPvp();
              } catch (err) {
                animating = false;
                window.LingoApp.showToast(err.message, 'error');
              }
            });
            return;
          }

          const p = gameData.board[r][c];
          if (p && p[0] === myColor) {
            selected = { r, c };
            legal = getAllLegalMoves(gameData.board, myColor).filter((m) => m.fr === r && m.fc === c);
            window.LingoApp.playSfx('click');
            renderPvp();
          } else {
            selected = null;
            legal = [];
            renderPvp();
          }
        });
      });
    }

    renderPvp();
    if (autoShare) shareMatch();

    // Плавная синхронизация ходов друга каждые 2 секунды
    hubState.pvpPollTimer = setInterval(async () => {
      if (animating) return;
      try {
        const latest = (await window.LingoApp.apiFetch(`/api/chess/games/${gameId}`)).game;
        if (latest.moves_count !== gameData.moves_count || latest.black_id !== gameData.black_id || latest.status !== gameData.status) {
          const prevBoard = gameData.board;
          const lm = latest.last_move;
          const boardEl = document.getElementById('chessBoard');
          if (latest.moves_count > gameData.moves_count && lm && boardEl && prevBoard[lm.fr] && prevBoard[lm.fr][lm.fc]) {
            const movingP = prevBoard[lm.fr][lm.fc];
            animating = true;
            animatePieceGlide(boardEl, movingP, lm, () => {
              gameData = latest;
              animating = false;
              window.LingoApp.playSfx('click');
              renderPvp();
            });
          } else {
            gameData = latest;
            renderPvp();
          }
        }
      } catch {
        // ignore transient poll error
      }
    }, 2000);
  }

  /* ==================== MODE D: LOCAL 2 PLAYERS ON ONE PHONE ==================== */
  function startLocalTwoPlayerChess() {
    let board = createInitialBoard();
    let selected = null;
    let legal = [];
    let turn = 'w';
    let lastMove = null;
    let moveCount = 0;
    let animating = false;
    let gameOver = false;

    const overlay = document.getElementById('gameOverlay');

    function render() {
      const statusTxt = gameOver ? 'Партия завершена' : turn === 'w' ? 'Ход Белых' : 'Ход Чёрных';
      overlay.innerHTML = `
        <div class="game-container">
          <div class="game-top">
            <button id="back2pBtn" class="close-game-btn">←</button>
            <div style="flex:1;font-weight:900;font-size:15px">Шахматы на одном экране</div>
          </div>
          <div class="game-body" style="padding:12px 14px;gap:10px">
            <div class="chess-status-bar">
              <span>${statusTxt}</span>
              <span style="color:var(--text-muted)">Ход #${moveCount + 1}</span>
            </div>
            <div class="chess-board" id="chessBoard">${buildBoardHtml(board, { selected, legal, lastMove })}</div>
            <button id="restart2pBtn" class="btn btn-blue btn-sm">Новая партия</button>
          </div>
        </div>
      `;

      document.getElementById('back2pBtn').addEventListener('click', () => openChessHub('pvp'));
      document.getElementById('restart2pBtn').addEventListener('click', startLocalTwoPlayerChess);

      const boardEl = document.getElementById('chessBoard');
      boardEl.querySelectorAll('.chess-sq').forEach((sq) => {
        sq.addEventListener('click', () => {
          if (gameOver || animating) return;
          const r = Number(sq.dataset.r);
          const c = Number(sq.dataset.c);
          const move = legal.find((m) => m.tr === r && m.tc === c);
          if (move) {
            const p = board[move.fr][move.fc];
            const cap = board[move.tr][move.tc];
            animating = true;
            animatePieceGlide(boardEl, p, move, () => {
              board = applyMove(board, move);
              lastMove = move;
              moveCount += 1;
              selected = null;
              legal = [];
              turn = turn === 'w' ? 'b' : 'w';
              animating = false;
              const ms = getAllLegalMoves(board, turn);
              if (!ms.length) {
                gameOver = true;
                window.LingoApp.playSfx('win');
                window.LingoApp.launchConfetti();
                window.LingoApp.showToast(isKingInCheck(board, turn) ? (turn === 'b' ? 'Мат! Победили Белые!' : 'Мат! Победили Чёрные!') : 'Пат — Ничья!', 'success');
              } else {
                window.LingoApp.playSfx(cap ? 'coin' : 'click');
              }
              render();
            });
            return;
          }
          const p = board[r][c];
          if (p && p[0] === turn) {
            selected = { r, c };
            legal = getAllLegalMoves(board, turn).filter((m) => m.fr === r && m.fc === c);
            window.LingoApp.playSfx('click');
            render();
          } else {
            selected = null;
            legal = [];
            render();
          }
        });
      });
    }

    render();
  }

  window.LingoChess = {
    openChessHub,
    openOnlineChessMatch,
  };
})();
