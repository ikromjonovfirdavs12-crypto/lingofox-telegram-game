const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {
  db,
  SHOP_CATALOG,
  grantPurchaseItem,
  createGiftPurchase,
  claimGiftCode,
  applyReferralBonus,
  getOrCreateUser,
} = require('./db');

const ASSETS_DIR = path.join(__dirname, 'public', 'assets');

function verifyTelegramInitData(initData, botToken) {
  if (!initData || !botToken) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;

  const entries = [];
  for (const [key, value] of params.entries()) {
    if (key !== 'hash') entries.push([key, value]);
  }
  entries.sort((a, b) => a[0].localeCompare(b[0]));
  const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const computedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  if (computedHash !== hash) return null;

  const userJson = params.get('user');
  if (!userJson) return null;
  try {
    return JSON.parse(userJson);
  } catch {
    return null;
  }
}

class TelegramBotClient {
  constructor({ token, webappUrl, miniAppUrl, botUsername = 'LingoFoxPlayBot', adminIds = [] }) {
    this.token = token || '';
    this.webappUrl = webappUrl || 'http://localhost:3000';
    this.miniAppUrl = (miniAppUrl || this.webappUrl).replace(/\/+$/, '');
    this.botUsername = botUsername;
    this.adminIds = new Set(adminIds.map((id) => Number(id)).filter(Boolean));
    this.offset = 0;
    this.running = false;
    this.mode = 'none';
    this.webhookSecret = this.token
      ? crypto.createHash('sha256').update(`lingofox_wh_${this.token}`).digest('hex').slice(0, 48)
      : '';
    this.photoFileIdCache = new Map();
  }

  get useWebhook() {
    return this.enabled && this.webappUrl.startsWith('https://') && process.env.USE_POLLING !== 'true';
  }

  isAdmin(userId) {
    return this.adminIds.has(Number(userId));
  }

  get enabled() {
    return Boolean(this.token && this.token.includes(':'));
  }

  async apiCall(method, payload = {}) {
    if (!this.enabled) {
      throw new Error('BOT_TOKEN не задан — бот работает в локальном демо-режиме');
    }
    const res = await fetch(`https://api.telegram.org/bot${this.token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!data.ok) {
      throw new Error(`Telegram API error (${method}): ${data.description || 'Unknown error'}`);
    }
    return data.result;
  }

  /**
   * Установка настоящего фото профиля самого бота через Telegram Bot API (setMyProfilePhoto)
   */
  async setBotProfilePhoto(relativeAssetPath) {
    if (!this.enabled) return false;
    const filePath = path.join(ASSETS_DIR, relativeAssetPath);
    if (!fs.existsSync(filePath)) return false;

    try {
      const buf = fs.readFileSync(filePath);
      const form = new FormData();
      form.append('photo', JSON.stringify({ type: 'static', photo: 'attach://avatar' }));
      form.append('avatar', new Blob([buf], { type: 'image/jpeg' }), 'avatar.jpg');

      const res = await fetch(`https://api.telegram.org/bot${this.token}/setMyProfilePhoto`, {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!data.ok) {
        console.warn('[Bot] setMyProfilePhoto:', data.description);
        return false;
      }
      console.log('[Bot] Настоящее фото профиля бота успешно установлено!');
      return true;
    } catch (err) {
      console.warn('[Bot] Ошибка setMyProfilePhoto:', err.message);
      return false;
    }
  }

  /**
   * Отправка реальной фотографии с кэшированием file_id в Telegram
   */
  async sendLocalPhoto(chatId, relativeAssetPath, caption, extra = {}) {
    if (!this.enabled) return null;
    const filePath = path.join(ASSETS_DIR, relativeAssetPath);
    if (!fs.existsSync(filePath)) {
      return this.sendMessage(chatId, caption, extra);
    }

    try {
      const cachedId = this.photoFileIdCache.get(relativeAssetPath);
      if (cachedId) {
        return await this.apiCall('sendPhoto', {
          chat_id: chatId,
          photo: cachedId,
          caption,
          parse_mode: 'HTML',
          ...extra,
        });
      }

      const fileBuffer = fs.readFileSync(filePath);
      const form = new FormData();
      form.append('chat_id', String(chatId));
      form.append('caption', caption);
      form.append('parse_mode', 'HTML');
      if (extra.reply_markup) {
        form.append('reply_markup', JSON.stringify(extra.reply_markup));
      }
      form.append('photo', new Blob([fileBuffer], { type: 'image/jpeg' }), path.basename(relativeAssetPath));

      const res = await fetch(`https://api.telegram.org/bot${this.token}/sendPhoto`, {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!data.ok) {
        throw new Error(data.description || 'sendPhoto failed');
      }
      if (data.result && Array.isArray(data.result.photo) && data.result.photo.length) {
        const bestPhoto = data.result.photo[data.result.photo.length - 1];
        this.photoFileIdCache.set(relativeAssetPath, bestPhoto.file_id);
      }
      return data.result;
    } catch (err) {
      console.warn('[TelegramBot] sendLocalPhoto fallback to text:', err.message);
      return this.sendMessage(chatId, caption, extra);
    }
  }

  async createStarsInvoiceLink(itemCode, userId, { isGift = false, recipientUsername = '' } = {}) {
    const item = SHOP_CATALOG[itemCode];
    if (!item) throw new Error('Товар не найден');

    const cleanUser = String(recipientUsername || '').replace(/^@/, '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32);
    const payload = isGift ? `${itemCode}:${userId}:gift:${cleanUser}` : `${itemCode}:${userId}:self`;
    const title = isGift ? `Подарок: ${item.title}` : item.title;
    const description = isGift
      ? cleanUser
        ? `Подарок подписки на ${item.days} дн. для @${cleanUser}`
        : `Подарочная ссылка на ${item.days} дн. LingoFox PRO — отправьте другу в Telegram`
      : item.description;

    return this.apiCall('createInvoiceLink', {
      title,
      description,
      payload,
      provider_token: '',
      currency: 'XTR',
      prices: [{ label: title, amount: item.stars }],
    });
  }

  async refundStarPayment(userId, telegramPaymentChargeId) {
    return this.apiCall('refundStarPayment', {
      user_id: userId,
      telegram_payment_charge_id: telegramPaymentChargeId,
    });
  }

  async sendMessage(chatId, text, extra = {}) {
    if (!this.enabled) return null;
    try {
      return await this.apiCall('sendMessage', {
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        ...extra,
      });
    } catch (err) {
      console.warn('[TelegramBot] sendMessage warning:', err.message);
      return null;
    }
  }

  async startPolling() {
    if (!this.enabled) {
      console.log('[Bot] BOT_TOKEN не указан — запущен локальный DEMO-режим (оплаты Stars симулируются безопасно).');
      return;
    }
    if (this.running) return;
    this.running = true;
    await this._configureBotUi();

    if (this.useWebhook) {
      try {
        const webhookUrl = `${this.webappUrl}/telegram-webhook`;
        await this.apiCall('setWebhook', {
          url: webhookUrl,
          secret_token: this.webhookSecret,
          allowed_updates: ['message', 'pre_checkout_query'],
          drop_pending_updates: false,
        });
        this.mode = 'webhook';
        console.log('[Bot] Telegram WEBHOOK 24/7 успешно активирован:', webhookUrl);
        return;
      } catch (err) {
        console.error('[Bot] Не удалось включить webhook, переключаюсь на polling:', err.message);
      }
    }

    await this.apiCall('deleteWebhook', { drop_pending_updates: false }).catch(() => {});
    this.mode = 'polling';
    console.log('[Bot] Telegram Bot polling запущен (локальный режим).');
    this._pollLoop();
  }

  async handleWebhookUpdate(upd) {
    try {
      await this._handleUpdate(upd);
    } catch (err) {
      console.error('[Bot] Webhook update error:', err.message);
    }
  }

  async _configureBotUi() {
    try {
      await this.apiCall('setMyName', {
        name: 'LingoFox — Английский в игре',
      }).catch(() => {});

      await this.apiCall('setMyShortDescription', {
        short_description: 'Учи английский играя: уровни Новичок / Средний / Профи, блиц, дуэли и Telegram Stars.',
      }).catch(() => {});

      // Оригинальное красивое описание «What can this bot do?» в стиле карточки (не копия!)
      await this.apiCall('setMyDescription', {
        description:
          '🦊 Добро пожаловать в LingoFox — твою игровую академию английского прямо в Telegram!\n\n' +
          '🎯 Что ждёт тебя внутри Mini App:\n' +
          '• 🎓 3 уровня на выбор: Новичок (A1–A2), Средний (B1–B2) и Профи (C1)\n' +
          '• ⚡ 4 режима игры: карта уроков, Блиц на 60 сек, Тренировка ошибок и Дуэли с друзьями\n' +
          '• 🔊 Озвучка английских фраз + спокойная музыка и приятные игровые звуки\n' +
          '• 🔥 Ежедневный стрик, 5 сердечек, Изумрудная Лига и магазин Telegram Stars\n\n' +
          '👇 Нажми «ЗАПУСТИТЬ» (/start), выбери свой уровень и начни первый раунд!',
      }).catch(() => {});

      await this.apiCall('setMyCommands', {
        commands: [
          { command: 'start', description: 'Открыть игру LingoFox' },
          { command: 'profile', description: 'Мой уровень, стрик и статистика' },
        ],
      });

      await this.setBotProfilePhoto('mascot-default.jpg');

      if (this.miniAppUrl.startsWith('https://')) {
        await this.apiCall('setChatMenuButton', {
          menu_button: {
            type: 'web_app',
            text: 'Играть',
            web_app: { url: `${this.miniAppUrl}/` },
          },
        });
        console.log('[Bot] Кнопка меню Mini App привязана к:', this.miniAppUrl);
        await this._refreshSavedStartButtons();
      }
    } catch (err) {
      console.warn('[Bot] Не удалось настроить UI бота:', err.message);
    }
  }

  /**
   * Автоматически обновляет ссылку на старых кнопках /start у всех игроков при смене WEBAPP_URL
   */
  async _refreshSavedStartButtons() {
    try {
      const rows = db
        .prepare('SELECT telegram_id, last_start_msg_id FROM users WHERE last_start_msg_id IS NOT NULL')
        .all();
      for (const row of rows) {
        await this.apiCall('editMessageReplyMarkup', {
          chat_id: row.telegram_id,
          message_id: row.last_start_msg_id,
          reply_markup: {
            inline_keyboard: [[{ text: 'Начать играть в LingoFox', web_app: { url: `${this.miniAppUrl}/` } }]],
          },
        }).catch(() => {});
      }
    } catch {
      // ignore
    }
  }

  async _pollLoop() {
    while (this.running) {
      try {
        const updates = await this.apiCall('getUpdates', {
          offset: this.offset,
          timeout: 25,
          allowed_updates: ['message', 'pre_checkout_query'],
        });
        for (const upd of updates) {
          this.offset = upd.update_id + 1;
          await this._handleUpdate(upd);
        }
      } catch (err) {
        console.error('[Bot] Ошибка polling:', err.message);
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
  }

  _getSkinPhotoPath(skinId) {
    const map = {
      default: 'mascot-default.jpg',
      astronaut: 'mascot-astronaut.jpg',
      wizard: 'mascot-wizard.jpg',
      cyber: 'mascot-cyber.jpg',
    };
    return map[skinId] || map.default;
  }

  async _handleUpdate(upd) {
    if (upd.pre_checkout_query) {
      const q = upd.pre_checkout_query;
      const [itemCode] = (q.invoice_payload || '').split(':');
      const ok = Boolean(SHOP_CATALOG[itemCode]);
      await this.apiCall('answerPreCheckoutQuery', {
        pre_checkout_query_id: q.id,
        ok,
        error_message: ok ? undefined : 'Товар больше недоступен',
      });
      return;
    }

    const msg = upd.message;
    if (!msg) return;

    // Секретный промокод /туки туки — работает для ВСЕХ игроков (1 раз на аккаунт = +30 дней PRO!)
    if (msg.text) {
      const normalizedText = msg.text.trim().toLowerCase().replace(/\s+/g, ' ');
      if (
        normalizedText === '/туки туки' ||
        normalizedText === '/туки туку' ||
        normalizedText === 'туки туки' ||
        normalizedText === 'туки туку'
      ) {
        getOrCreateUser({
          id: msg.from.id,
          username: msg.from.username,
          first_name: msg.from.first_name,
        });
        const promoChargeId = `promo_tuki_${msg.from.id}`;
        const res = grantPurchaseItem(msg.from.id, 'pro_30d', 'PROMO', 0, promoChargeId);
        const u = getOrCreateUser({ id: msg.from.id });

        if (res.alreadyProcessed) {
          await this.sendMessage(
            msg.chat.id,
            `ℹ️ Код <b>/туки туки</b> уже активирован на вашем аккаунте!\n✅ Ваша подписка <b>LingoFox PRO</b> активна до <b>${
              u.pro_until ? new Date(u.pro_until).toLocaleDateString('ru-RU') : '—'
            }</b>.`,
            {
              reply_markup: {
                inline_keyboard: [[{ text: 'Открыть LingoFox PRO', web_app: { url: `${this.miniAppUrl}/` } }]],
              },
            }
          );
        } else {
          await this.sendMessage(
            msg.chat.id,
            `🎉 <b>Код /туки туки успешно активирован!</b>\n\n` +
              `✅ Вам начислена подписка <b>LingoFox PRO на 30 дней</b> (до <b>${new Date(u.pro_until).toLocaleDateString('ru-RU')}</b>)!\n` +
              `• Жизни не тратятся\n• +25% к XP\n• Открыты все скины Линго`,
            {
              reply_markup: {
                inline_keyboard: [[{ text: 'Открыть LingoFox PRO', web_app: { url: `${this.miniAppUrl}/` } }]],
              },
            }
          );
        }
        return;
      }
    }

    // Личная команда владельца /pro — мгновенная активация PRO ТОЛЬКО для Firdavs (ADMIN_IDS)
    if (msg.text && msg.text.startsWith('/pro')) {
      if (!this.isAdmin(msg.from.id)) {
        await this.sendMessage(msg.chat.id, 'Эта команда доступна только владельцу бота.');
        return;
      }
      getOrCreateUser({
        id: msg.from.id,
        username: msg.from.username,
        first_name: msg.from.first_name,
      });
      grantPurchaseItem(msg.from.id, 'pro_365d', 'OWNER_CODE', 0, `owner_cmd_${Date.now()}`);
      const u = getOrCreateUser({ id: msg.from.id });
      await this.sendMessage(
        msg.chat.id,
        `👑 <b>Личный PRO активирован для вас!</b>\n\nАктивен до: <b>${new Date(u.pro_until).toLocaleDateString('ru-RU')}</b>\n• Жизни не тратятся\n• +25% к XP\n• Открыты все скины Линго`,
        {
          reply_markup: {
            inline_keyboard: [[{ text: 'Открыть LingoFox PRO', web_app: { url: `${this.miniAppUrl}/` } }]],
          },
        }
      );
      return;
    }

    // Админ-команда /stats — статистика реальных игроков (видна только владельцу бота)
    if (msg.text && msg.text.startsWith('/stats')) {
      if (!this.isAdmin(msg.from.id)) {
        await this.sendMessage(msg.chat.id, 'Эта команда доступна только администратору бота.');
        return;
      }
      const today = new Date().toISOString().slice(0, 10);
      const realFilter = 'telegram_id NOT IN (100001, 100002, 900001, 900002, 900003, 900004, 900005, 900006, 900007)';

      const totalUsers = db.prepare(`SELECT COUNT(*) as c FROM users WHERE ${realFilter}`).get().c;
      const newToday = db
        .prepare(`SELECT COUNT(*) as c FROM users WHERE ${realFilter} AND substr(created_at, 1, 10) = ?`)
        .get(today).c;
      const activeToday = db
        .prepare(`SELECT COUNT(*) as c FROM users WHERE ${realFilter} AND last_lesson_date = ?`)
        .get(today).c;
      const totalLessons = db
        .prepare(`SELECT COALESCE(SUM(lessons_completed), 0) as c FROM users WHERE ${realFilter}`)
        .get().c;
      const totalDuels = db.prepare('SELECT COUNT(*) as c FROM duels').get().c;
      const starsRow = db
        .prepare("SELECT COUNT(*) as cnt, COALESCE(SUM(amount), 0) as total FROM purchases WHERE currency = 'XTR'")
        .get();
      const levels = db
        .prepare(`SELECT difficulty, COUNT(*) as c FROM users WHERE ${realFilter} GROUP BY difficulty`)
        .all();
      const lvlMap = { beginner: 0, intermediate: 0, pro: 0 };
      for (const r of levels) {
        if (r.difficulty in lvlMap) lvlMap[r.difficulty] = r.c;
      }

      const recent = db
        .prepare(
          `SELECT first_name, username, xp, streak_days, created_at FROM users WHERE ${realFilter} ORDER BY created_at DESC LIMIT 8`
        )
        .all();

      const recentLines = recent.length
        ? recent
            .map((u, i) => {
              const handle = u.username ? `@${u.username}` : 'без username';
              const date = (u.created_at || '').slice(0, 10);
              return `${i + 1}. <b>${u.first_name}</b> (${handle}) — ${u.xp} XP, стрик ${u.streak_days} (${date})`;
            })
            .join('\n')
        : 'Пока нет игроков';

      await this.sendMessage(
        msg.chat.id,
        `📊 <b>Статистика LingoFox</b>\n\n` +
          `👥 Всего реальных игроков: <b>${totalUsers}</b>\n` +
          `🆕 Зашло сегодня: <b>${newToday}</b>\n` +
          `🔥 Активны сегодня: <b>${activeToday}</b>\n` +
          `📚 Пройдено уроков: <b>${totalLessons}</b>\n` +
          `⚔️ Создано дуэлей: <b>${totalDuels}</b>\n` +
          `⭐ Покупок Telegram Stars: <b>${starsRow.cnt}</b> (на <b>${starsRow.total} ⭐</b>)\n\n` +
          `🎓 <b>По уровням:</b> Новичок: ${lvlMap.beginner} • Средний: ${lvlMap.intermediate} • Профи: ${lvlMap.pro}\n\n` +
          `🕒 <b>Последние игроки:</b>\n${recentLines}`
      );
      return;
    }

    if (msg.successful_payment) {
      const p = msg.successful_payment;
      const parts = (p.invoice_payload || '').split(':');
      const itemCode = parts[0];
      const userId = Number(parts[1]) || msg.from.id;
      const mode = parts[2] || 'self';
      const recipientUsername = parts[3] || '';

      getOrCreateUser({
        id: userId,
        username: msg.from.username,
        first_name: msg.from.first_name,
      });

      if (mode === 'gift') {
        const res = createGiftPurchase(userId, itemCode, p.total_amount, p.telegram_payment_charge_id, recipientUsername);
        if (res.deliveredDirect && res.recipient) {
          await this.sendLocalPhoto(
            res.recipient.telegram_id,
            path.join('photos', 'hero-study.jpg'),
            `🎁 <b>Вам подарили ${res.item.title}!</b>\n\nОтправитель: <b>${msg.from.first_name}</b>\nПодписка уже активирована на <b>${res.item.days} дней</b> — открывайте игру!`,
            {
              reply_markup: {
                inline_keyboard: [[{ text: 'Открыть LingoFox PRO', web_app: { url: `${this.miniAppUrl}/` } }]],
              },
            }
          );
          await this.sendMessage(
            msg.chat.id,
            `🎁 <b>Подарок доставлен!</b>\nПодписка «${res.item.title}» мгновенно активирована у пользователя <b>${res.recipient.first_name}</b> (@${res.recipient.username || recipientUsername}).`
          );
        } else {
          const giftLink = `https://t.me/${this.botUsername}?start=gift_${res.gift.code}`;
          const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(giftLink)}&text=${encodeURIComponent(
            `🎁 Дарю тебе подписку ${res.item.title}! Нажми на ссылку, чтобы активировать.`
          )}`;
          await this.sendLocalPhoto(
            msg.chat.id,
            path.join('photos', 'hero-study.jpg'),
            `🎁 <b>Подарочный сертификат готов!</b>\n\nВы оплатили <b>${res.item.title}</b> (${res.item.days} дней).\nПерешлите эту ссылку другу — подписка активируется автоматически:\n<code>${giftLink}</code>`,
            {
              reply_markup: {
                inline_keyboard: [
                  [{ text: '📤 Отправить подарок другу', url: shareUrl }],
                  [{ text: 'Открыть LingoFox', web_app: { url: `${this.miniAppUrl}/` } }],
                ],
              },
            }
          );
        }
        return;
      }

      const result = grantPurchaseItem(userId, itemCode, 'XTR', p.total_amount, p.telegram_payment_charge_id);
      await this.sendLocalPhoto(
        msg.chat.id,
        path.join('photos', 'hero-study.jpg'),
        `<b>Оплата Telegram Stars прошла успешно!</b>\n\nПодписка «${result.item.title}» (${result.item.days} дн.) активирована на вашем аккаунте.\nНажмите кнопку ниже, чтобы вернуться в LingoFox!`,
        {
          reply_markup: {
            inline_keyboard: [[{ text: 'Открыть LingoFox', web_app: { url: `${this.miniAppUrl}/` } }]],
          },
        }
      );
      return;
    }

    if (msg.text && msg.text.startsWith('/profile')) {
      const u = getOrCreateUser({
        id: msg.from.id,
        username: msg.from.username,
        first_name: msg.from.first_name,
      });
      const diffNames = { beginner: 'Новичок (A1–A2)', intermediate: 'Средний (B1–B2)', pro: 'Профи (C1)' };
      const heartsText = u.is_pro ? 'Безлимит (PRO)' : `${u.hearts}/${u.max_hearts}`;
      await this.sendLocalPhoto(
        msg.chat.id,
        this._getSkinPhotoPath(u.active_skin_id),
        `<b>Профиль ${u.first_name}</b>\n\n` +
          `• Уровень: <b>${diffNames[u.difficulty] || diffNames.beginner}</b>\n` +
          `• Опыт: <b>${u.xp} XP</b>\n` +
          `• Стрик: <b>${u.streak_days} дн. подряд</b>\n` +
          `• Монеты: <b>${u.coins}</b>\n` +
          `• Жизни: <b>${heartsText}</b>\n` +
          `• Рекорд Блица: <b>${u.blitz_best_score}</b>`,
        {
          reply_markup: {
            inline_keyboard: [[{ text: 'Открыть LingoFox', web_app: { url: `${this.miniAppUrl}/` } }]],
          },
        }
      );
      return;
    }

    if (msg.text && msg.text.startsWith('/start')) {
      getOrCreateUser({
        id: msg.from.id,
        username: msg.from.username,
        first_name: msg.from.first_name,
      });

      const parts = msg.text.trim().split(/\s+/);
      const startArg = parts[1] || '';

      if (startArg.startsWith('ref_')) {
        const inviterId = Number(startArg.replace('ref_', '').trim());
        const refRes = applyReferralBonus(inviterId, msg.from.id);
        if (refRes.applied) {
          await this.sendLocalPhoto(
            msg.chat.id,
            path.join('photos', 'hero-study.jpg'),
            `🎉 <b>Добро пожаловать в LingoFox, ${msg.from.first_name}!</b>\n\n` +
              `Вы пришли по приглашению от <b>${refRes.inviter.first_name}</b> — вам обоим начислен <b>LingoFox PRO на 7 дней</b>!\n` +
              `• Жизни не тратятся\n• +25% к XP\n• Открыты все скины маскота\n• 15 уроков, Блиц, Дуэли и Шахматы`,
            {
              reply_markup: {
                inline_keyboard: [[{ text: 'Начать играть с PRO', web_app: { url: `${this.miniAppUrl}/` } }]],
              },
            }
          );
          await this.sendMessage(
            inviterId,
            `🎁 <b>Ваш друг ${msg.from.first_name} присоединился к LingoFox по вашей ссылке!</b>\n\nВы оба получили <b>+7 дней LingoFox PRO</b>! 🎉`
          );
          return;
        }
      }

      if (startArg.startsWith('gift_')) {
        const giftCode = startArg.replace('gift_', '').trim();
        const u = getOrCreateUser({
          id: msg.from.id,
          username: msg.from.username,
          first_name: msg.from.first_name,
        });
        const claim = claimGiftCode(giftCode, u);
        if (claim.ok) {
          await this.sendLocalPhoto(
            msg.chat.id,
            path.join('photos', 'hero-study.jpg'),
            `🎁 <b>Поздравляем, ${msg.from.first_name}!</b>\n\n` +
              `Вы получили подарок от <b>${claim.gift.sender_name}</b> — подписку <b>LingoFox PRO на ${claim.gift.days} дней</b>!\n` +
              `Активна до: <b>${new Date(claim.proUntil).toLocaleDateString('ru-RU')}</b>\n\n` +
              `• Жизни не тратятся\n• +25% к XP\n• Открыты все 3D-скины Линго`,
            {
              reply_markup: {
                inline_keyboard: [[{ text: 'Начать играть в LingoFox PRO', web_app: { url: `${this.miniAppUrl}/` } }]],
              },
            }
          );
          if (claim.gift.sender_id && claim.gift.sender_id !== msg.from.id) {
            await this.sendMessage(
              claim.gift.sender_id,
              `🎉 <b>${msg.from.first_name}</b> активировал(а) ваш подарок <b>LingoFox PRO (${claim.gift.days} дн.)</b>!`
            );
          }
        } else {
          await this.sendMessage(msg.chat.id, `⚠️ ${claim.error}`, {
            reply_markup: {
              inline_keyboard: [[{ text: 'Открыть LingoFox', web_app: { url: `${this.miniAppUrl}/` } }]],
            },
          });
        }
        return;
      }

      if (startArg.startsWith('chess_')) {
        const chessId = startArg.replace('chess_', '').trim();
        const chessUrl = `${this.miniAppUrl}/?startapp=chess_${chessId}`;
        await this.sendLocalPhoto(
          msg.chat.id,
          path.join('photos', 'hero-study.jpg'),
          `♟ <b>Вас пригласили сыграть в Шахматы #${chessId} в LingoFox!</b>\n\nВы играете чёрными фигурами. Нажмите кнопку ниже, чтобы открыть доску и сделать первый ход!`,
          {
            reply_markup: {
              inline_keyboard: [[{ text: 'Открыть шахматную партию', web_app: { url: chessUrl } }]],
            },
          }
        );
        return;
      }

      if (startArg.startsWith('duel_')) {
        const duelId = startArg.replace('duel_', '');
        const duelUrl = `${this.miniAppUrl}/?startapp=duel_${duelId}`;
        await this.sendLocalPhoto(
          msg.chat.id,
          path.join('photos', 'hero-study.jpg'),
          `<b>Вас вызвали на дуэль #${duelId} в LingoFox!</b>\n\nОтветьте на 5 одинаковых вопросов быстрее и точнее соперника, чтобы забрать <b>+60 XP</b> и <b>40 монет</b>!`,
          {
            reply_markup: {
              inline_keyboard: [[{ text: 'Принять дуэль', web_app: { url: duelUrl } }]],
            },
          }
        );
        return;
      }

      // Удаляем предыдущее приветственное сообщение бота, чтобы в чате не висели старые кнопки
      const prevRow = db.prepare('SELECT last_start_msg_id FROM users WHERE telegram_id = ?').get(msg.from.id);
      if (prevRow && prevRow.last_start_msg_id) {
        await this.apiCall('deleteMessage', {
          chat_id: msg.chat.id,
          message_id: prevRow.last_start_msg_id,
        }).catch(() => {});
      }

      const sent = await this.sendLocalPhoto(
        msg.chat.id,
        path.join('photos', 'hero-study.jpg'),
        `<b>Привет, ${msg.from.first_name}! Добро пожаловать в LingoFox!</b>\n\n` +
          `Выбирай свой уровень прямо внутри игры — <b>Новичок</b>, <b>Средний</b> или <b>Профи</b> — и тренируй английский по 5 минут в день:\n` +
          `• Интерактивные уроки с озвучкой фраз\n` +
          `• Спокойная фоновая музыка и приятные звуки\n` +
          `• Блиц на время, тренировка ошибок и дуэли с друзьями\n` +
          `• Лидерборд, награды и магазин Telegram Stars`,
        {
          reply_markup: {
            inline_keyboard: [
              [
                {
                  text: 'Начать играть в LingoFox',
                  web_app: { url: `${this.miniAppUrl}/` },
                },
              ],
            ],
          },
        }
      );
      if (sent && sent.message_id) {
        db.prepare('UPDATE users SET last_start_msg_id = ? WHERE telegram_id = ?').run(sent.message_id, msg.from.id);
      }
    }
  }
}

module.exports = {
  verifyTelegramInitData,
  TelegramBotClient,
};
