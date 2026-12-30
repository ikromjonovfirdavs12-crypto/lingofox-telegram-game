const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { SHOP_CATALOG, grantPurchaseItem, getOrCreateUser } = require('./db');

const ASSETS_DIR = path.join(__dirname, 'public', 'assets');

/**
 * Проверка подписи initData из Telegram Mini App (HMAC-SHA256)
 */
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
  constructor({ token, webappUrl }) {
    this.token = token || '';
    this.webappUrl = webappUrl || 'http://localhost:3000';
    this.offset = 0;
    this.running = false;
    this.photoFileIdCache = new Map();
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
   * Отправка реального фото из public/assets/ с кэшированием file_id в Telegram
   */
  async sendLocalPhoto(chatId, filename, caption, extra = {}) {
    if (!this.enabled) return null;
    const filePath = path.join(ASSETS_DIR, filename);
    if (!fs.existsSync(filePath)) {
      return this.sendMessage(chatId, caption, extra);
    }

    try {
      const cachedId = this.photoFileIdCache.get(filename);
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
      const mime = filename.endsWith('.jpg') ? 'image/jpeg' : 'image/png';
      form.append('photo', new Blob([fileBuffer], { type: mime }), filename);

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
        this.photoFileIdCache.set(filename, bestPhoto.file_id);
      }
      return data.result;
    } catch (err) {
      console.warn('[TelegramBot] sendLocalPhoto fallback to text:', err.message);
      return this.sendMessage(chatId, caption, extra);
    }
  }

  /**
   * Создание ссылки на оплату в Telegram Stars (currency = "XTR")
   */
  async createStarsInvoiceLink(itemCode, userId) {
    const item = SHOP_CATALOG[itemCode];
    if (!item) throw new Error('Товар не найден');

    const payload = `${itemCode}:${userId}`;
    return this.apiCall('createInvoiceLink', {
      title: item.title,
      description: item.description,
      payload,
      provider_token: '',
      currency: 'XTR',
      prices: [{ label: item.title, amount: item.stars }],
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
    console.log('[Bot] Telegram Bot polling запущен (поддержка фото, /start, меню Mini App и оплат Telegram Stars).');
    this._pollLoop();
  }

  async _configureBotUi() {
    try {
      await this.apiCall('setMyCommands', {
        commands: [
          { command: 'start', description: 'Открыть игру LingoFox' },
          { command: 'profile', description: 'Моя статистика, скин и стрик' },
        ],
      });
      await this.apiCall('setMyShortDescription', {
        short_description: 'Обучающая игра в стиле Duolingo с уровнями, блицем, дуэлями и Telegram Stars!',
      });
      if (this.webappUrl.startsWith('https://')) {
        await this.apiCall('setChatMenuButton', {
          menu_button: {
            type: 'web_app',
            text: 'Играть',
            web_app: { url: this.webappUrl },
          },
        });
        console.log('[Bot] Кнопка меню Mini App привязана к:', this.webappUrl);
      }
    } catch (err) {
      console.warn('[Bot] Не удалось настроить UI бота:', err.message);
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

    if (msg.successful_payment) {
      const p = msg.successful_payment;
      const [itemCode, userIdStr] = (p.invoice_payload || '').split(':');
      const userId = Number(userIdStr) || msg.from.id;
      getOrCreateUser({
        id: userId,
        username: msg.from.username,
        first_name: msg.from.first_name,
      });
      const result = grantPurchaseItem(userId, itemCode, 'XTR', p.total_amount, p.telegram_payment_charge_id);
      await this.sendLocalPhoto(
        msg.chat.id,
        'bot-welcome.jpg',
        `<b>Оплата Telegram Stars прошла успешно!</b>\n\nТовар «${result.item.title}» зачислен на ваш аккаунт.\nНажмите кнопку ниже, чтобы вернуться в игру!`,
        {
          reply_markup: {
            inline_keyboard: [[{ text: 'Открыть LingoFox', web_app: { url: this.webappUrl } }]],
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
      const heartsText = u.is_pro ? 'Безлимит (PRO)' : `${u.hearts}/${u.max_hearts}`;
      const skinFile = `mascot-${u.active_skin_id || 'default'}.jpg`;
      await this.sendLocalPhoto(
        msg.chat.id,
        skinFile,
        `<b>Профиль ${u.first_name}</b>\n\n• Опыт: <b>${u.xp} XP</b>\n• Стрик: <b>${u.streak_days} дн. подряд</b>\n• Монеты: <b>${u.coins}</b>\n• Жизни: <b>${heartsText}</b>\n• Рекорд Блица: <b>${u.blitz_best_score}</b>\n• Побед в дуэлях: <b>${u.duels_won}</b>`,
        {
          reply_markup: {
            inline_keyboard: [[{ text: 'Открыть LingoFox', web_app: { url: this.webappUrl } }]],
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

      if (startArg.startsWith('duel_')) {
        const duelId = startArg.replace('duel_', '');
        const duelUrl = `${this.webappUrl}/?startapp=duel_${duelId}`;
        await this.sendLocalPhoto(
          msg.chat.id,
          'bot-welcome.jpg',
          `<b>Вас вызвали на дуэль #${duelId} в LingoFox!</b>\n\nОтветьте на 5 одинаковых вопросов быстрее и точнее соперника, чтобы забрать <b>+60 XP</b> и <b>40 монет</b>!`,
          {
            reply_markup: {
              inline_keyboard: [[{ text: 'Принять дуэль', web_app: { url: duelUrl } }]],
            },
          }
        );
        return;
      }

      await this.sendLocalPhoto(
        msg.chat.id,
        'bot-welcome.jpg',
        `<b>Привет, ${msg.from.first_name}! Добро пожаловать в LingoFox!</b>\n\nИзучай английский в формате увлекательной игры прямо в Telegram:\n• Проходи карту уровней и копи серию дней (стрик)\n• Соревнуйся в Блице на время и Дуэлях с друзьями\n• Тренируй ошибки и восстанавливай сердечки\n• Открывай 3D-скины и PRO-статус за Telegram Stars`,
        {
          reply_markup: {
            inline_keyboard: [
              [
                {
                  text: 'Начать играть в LingoFox',
                  web_app: { url: this.webappUrl },
                },
              ],
            ],
          },
        }
      );
    }
  }
}

module.exports = {
  verifyTelegramInitData,
  TelegramBotClient,
};
