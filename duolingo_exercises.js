/* Богатая библиотека живых заданий в стиле Duolingo (с обучающей карточкой "Новые слова" для A1!) */

function buildDuolingoLessonsPatch() {
  return {
    // Урок 1 (Новичок A1 — С ПОЛНОГО НУЛЯ): сначала учим 5 базовых слов с транскрипцией и звуком, потом тренируем ИМЕННО ИХ!
    1: [
      {
        q_type: 'teach',
        prompt: 'Новые слова урока — сначала выучим их!',
        hint: 'Нажмите на динамик рядом со словом, чтобы услышать произношение',
        options: ['Готово'],
        correct_index: 0,
        explanation: 'Отлично! Теперь закрепим эти 5 слов в короткой игре.',
        meta: {
          intro: 'Не волнуйтесь, если вы учите английский с нуля — сначала просто прочитайте и послушайте эти 5 слов:',
          cards: [
            { en: 'Hello', tr: 'хэлло́у', ru: 'Привет' },
            { en: 'Good morning', tr: 'гуд мо́рнинг', ru: 'Доброе утро' },
            { en: 'Thank you', tr: 'сэ́нк ю', ru: 'Спасибо' },
            { en: 'Yes / No', tr: 'ес / но́у', ru: 'Да / Нет' },
            { en: 'Goodbye', tr: 'гудба́й', ru: 'До свидания' },
          ],
        },
      },
      {
        q_type: 'choice',
        prompt: 'Как переводится слово «Hello»?',
        hint: 'Мы только что учили его (читается «хэлло́у»)',
        options: ['Привет', 'До свидания', 'Спасибо', 'Нет'],
        correct_index: 0,
        explanation: '«Hello» (хэлло́у) — самое популярное приветствие «Привет».',
        meta: {
          phrase_en: 'Hello',
          word_hints: { Hello: 'Привет (хэлло́у)' },
        },
      },
      {
        q_type: 'match_pairs',
        prompt: 'Найдите пары: соедините слова, которые вы только что выучили',
        hint: 'Нажмите английское слово слева, затем его перевод справа',
        options: ['Hello', 'Good morning', 'Thank you', 'Goodbye'],
        correct_index: 0,
        explanation: 'Супер! Вы уже узнаёте все 4 базовых выражения!',
        meta: {
          pairs: [
            ['Hello', 'Привет'],
            ['Good morning', 'Доброе утро'],
            ['Thank you', 'Спасибо'],
            ['Goodbye', 'До свидания'],
          ],
        },
      },
      {
        q_type: 'word_bank',
        prompt: 'Соберите из слов фразу: «Доброе утро»',
        hint: 'Вспомните 2 слова из карточки (одно слово лишнее)',
        options: ['Good', 'morning', 'No'],
        correct_index: 0,
        explanation: '«Good morning» (гуд мо́рнинг) — «Доброе утро».',
        meta: {
          answer_words: ['Good', 'morning'],
          bank_words: ['morning', 'No', 'Good'],
        },
      },
      {
        q_type: 'listening',
        prompt: 'Послушайте слово и выберите верный перевод:',
        hint: 'Нажмите синюю кнопку, чтобы услышать ещё раз',
        options: ['Спасибо', 'Привет', 'До свидания', 'Нет'],
        correct_index: 0,
        explanation: 'Прозвучало «Thank you» (сэ́нк ю) — «Спасибо».',
        meta: {
          audio_text: 'Thank you',
        },
      },
      {
        q_type: 'fill_blank',
        prompt: 'Вставьте пропущенное слово: «___ morning!» (Доброе утро!)',
        hint: 'Первое слово во фразе «Доброе утро»',
        options: ['Good', 'No', 'Bye', 'Yes'],
        correct_index: 0,
        explanation: '«Good morning!» — «Доброе утро!».',
        meta: {
          sentence_before: '',
          sentence_after: ' morning!',
          word_hints: { morning: 'утро (мо́рнинг)' },
        },
      },
      {
        q_type: 'dialogue',
        prompt: 'Мини-диалог: поздоровайтесь в ответ утром',
        hint: 'Собеседник сказал вам «Hello!»',
        options: ['Hello! Good morning!', 'Goodbye!', 'No, thank you', 'No'],
        correct_index: 0,
        explanation: 'Отличный дружелюбный ответ утром: «Hello! Good morning!».',
        meta: {
          speaker: 'Новый друг',
          lines: [{ from: 'bot', en: 'Hello!', ru: 'Привет!' }],
          word_hints: { Hello: 'Привет' },
        },
      },
      {
        q_type: 'free_text',
        prompt: 'Напишите по-английски слово «Привет»',
        hint: 'Вы учили его в самом начале урока (5 букв, начинается на H)',
        options: ['Hello'],
        correct_index: 0,
        explanation: 'Правильно: «Hello» (или коротко «Hi»).',
        meta: {
          display_answer: 'Hello',
          accepted: ['hello', 'hi', 'hello!'],
        },
      },
    ],

    // Урок 2 (Новичок A1): Еда и напитки — тоже сначала учим слова, потом играем!
    2: [
      {
        q_type: 'teach',
        prompt: 'Новые слова урока: Еда и кафе',
        hint: 'Послушайте каждое слово перед началом практики',
        options: ['Готово'],
        correct_index: 0,
        explanation: 'Слова изучены! Пора сделать первый заказ на английском.',
        meta: {
          intro: 'Выучим 5 самых нужных слов для кофейни и ресторана:',
          cards: [
            { en: 'Coffee', tr: 'ко́фи', ru: 'Кофе' },
            { en: 'Tea', tr: 'ти', ru: 'Чай' },
            { en: 'Water', tr: 'во́тэр', ru: 'Вода' },
            { en: 'Please', tr: 'плиз', ru: 'Пожалуйста (при просьбе)' },
            { en: 'Delicious', tr: 'дили́шэс', ru: 'Очень вкусно' },
          ],
        },
      },
      {
        q_type: 'match_pairs',
        prompt: 'Найдите пары: соедините напитки и слова вежливости',
        hint: 'Мы только что выучили все эти слова',
        options: ['Coffee', 'Tea', 'Water', 'Please'],
        correct_index: 0,
        explanation: 'Все 4 слова кафе закреплены!',
        meta: {
          pairs: [
            ['Coffee', 'Кофе'],
            ['Tea', 'Чай'],
            ['Water', 'Вода'],
            ['Please', 'Пожалуйста'],
          ],
        },
      },
      {
        q_type: 'word_bank',
        prompt: 'Соберите простой заказ: «Кофе, пожалуйста»',
        hint: '2 слова из карточки + 1 лишнее',
        options: ['Coffee', 'please', 'goodbye'],
        correct_index: 0,
        explanation: '«Coffee, please» — просто и вежливо в любой кофейне мира!',
        meta: {
          answer_words: ['Coffee', 'please'],
          bank_words: ['please', 'goodbye', 'Coffee'],
        },
      },
      {
        q_type: 'dialogue',
        prompt: 'Мини-диалог в кофейне: закажите чай или кофе',
        hint: 'Бариста спрашивает, что вам налить',
        options: ['Coffee, please!', 'Goodbye!', 'No morning', 'Table'],
        correct_index: 0,
        explanation: '«Coffee, please!» — короткий и естественный ответ для уровня A1.',
        meta: {
          speaker: 'Бариста',
          lines: [{ from: 'bot', en: 'Hello! Coffee or tea?', ru: 'Привет! Кофе или чай?' }],
          word_hints: { Coffee: 'кофе', or: 'или', tea: 'чай' },
        },
      },
      {
        q_type: 'listening',
        prompt: 'Послушайте слово и выберите перевод:',
        hint: 'Нажмите синюю кнопку воспроизведения',
        options: ['Вода', 'Чай', 'Кофе', 'Привет'],
        correct_index: 0,
        explanation: 'Прозвучало «Water» (во́тэр) — «Вода».',
        meta: {
          audio_text: 'Water',
        },
      },
      {
        q_type: 'fix_error',
        prompt: 'Исправь ошибку: найдите лишнее/неверное слово',
        hint: 'Со словом «She» (она) к глаголу добавляется -s',
        options: ['likes', 'liking', 'liked'],
        correct_index: 0,
        explanation: 'После he / she / it в настоящем времени ставится -s: «She likes tea».',
        meta: {
          tokens: ['She', 'like', 'hot', 'tea'],
          wrong_index: 1,
          fix_options: ['likes', 'liking', 'liked'],
          correct_fix: 'likes',
        },
      },
      {
        q_type: 'speak',
        prompt: 'Голосовой ответ: скажите вслух «Coffee, please»',
        hint: 'Нажмите микрофон и произнесите фразу (или пропустите, если неудобно)',
        options: ['Coffee, please'],
        correct_index: 0,
        explanation: 'Отлично! Вы уже умеете заказывать кофе на английском.',
        meta: {
          target_en: 'Coffee, please',
          translation_ru: 'Кофе, пожалуйста',
        },
      },
    ],

    // Урок 3 (Средний B1-B2): Аэропорт и отель
    3: [
      {
        q_type: 'teach',
        prompt: 'Ключевые фразы урока: Аэропорт и отель',
        hint: 'Повторите или выучите выражения перед практикой',
        options: ['Готово'],
        correct_index: 0,
        explanation: 'Поехали практиковаться в реальных ситуациях путешествий!',
        meta: {
          intro: 'Эти 4 фразы спасут в любом международном аэропорту и отеле:',
          cards: [
            { en: 'Boarding pass', tr: 'бо́рдинг пэс', ru: 'Посадочный талон' },
            { en: 'Flight delayed', tr: 'флайт диле́йд', ru: 'Рейс задержан' },
            { en: 'Check in', tr: 'чек ин', ru: 'Заселиться / Регистрация' },
            { en: 'Luggage claim', tr: 'ла́гидж клейм', ru: 'Выдача багажа' },
          ],
        },
      },
      {
        q_type: 'fill_blank',
        prompt: 'Вставьте пропущенное слово: «My flight was ___ by two hours.»',
        hint: 'Означает «задержан»',
        options: ['delayed', 'cooked', 'painted', 'borrowed'],
        correct_index: 0,
        explanation: '«Flight was delayed» — рейс был задержан.',
        meta: {
          sentence_before: 'My flight was ',
          sentence_after: ' by two hours.',
          word_hints: { flight: 'рейс', two: 'два', hours: 'часа' },
        },
      },
      {
        q_type: 'word_bank',
        prompt: 'Соберите фразу на ресепшене: «Завтрак включён?»',
        hint: 'Обратный порядок слов для вопроса',
        options: ['Is', 'breakfast', 'included', 'plane', 'ticket'],
        correct_index: 0,
        explanation: '«Is breakfast included?» — «Завтрак включён?».',
        meta: {
          answer_words: ['Is', 'breakfast', 'included'],
          bank_words: ['breakfast', 'plane', 'Is', 'included', 'ticket'],
        },
      },
      {
        q_type: 'match_pairs',
        prompt: 'Найдите пары: термины путешествий',
        hint: 'Пригодится в каждом аэропорту',
        options: ['Boarding pass', 'Luggage', 'Check in', 'Exit'],
        correct_index: 0,
        explanation: 'Теперь вы не потеряетесь в любом международном аэропорту!',
        meta: {
          pairs: [
            ['Boarding pass', 'Посадочный талон'],
            ['Luggage', 'Багаж'],
            ['Check in', 'Заселиться / Регистрация'],
            ['Gate', 'Выход на посадку'],
          ],
        },
      },
      {
        q_type: 'dialogue',
        prompt: 'Мини-диалог в отеле: ответьте администратору',
        hint: 'Вы хотите заселиться по брони',
        options: ['Yes, I have a reservation under Alex', 'My plane is swimming', 'No, I am the pilot', 'Turn left at the pool'],
        correct_index: 0,
        explanation: '«I have a reservation under...» — «У меня бронь на имя...».',
        meta: {
          speaker: 'Ресепшен отеля',
          lines: [{ from: 'bot', en: 'Welcome to Grand Hotel! Would you like to check in?', ru: 'Добро пожаловать в Гранд Отель! Желаете заселиться?' }],
          word_hints: { check: 'зарегистрироваться', Welcome: 'добро пожаловать' },
        },
      },
      {
        q_type: 'listening',
        prompt: 'Аудирование в аэропорту: куда нужно пройти?',
        hint: 'Послушайте объявление',
        options: ['В зону выдачи багажа', 'На паспортный контроль', 'В кафе на втором этаже', 'На парковку такси'],
        correct_index: 0,
        explanation: '«Please proceed to luggage claim» — пройдите в зону выдачи багажа.',
        meta: {
          audio_text: 'Please proceed to luggage claim',
        },
      },
      {
        q_type: 'free_text',
        prompt: 'Напишите перевод на английский: «Я хочу заселиться»',
        hint: 'Используйте фразовый глагол check in',
        options: ['I want to check in'],
        correct_index: 0,
        explanation: 'Правильно: «I want to check in» (или «I would like to check in»).',
        meta: {
          display_answer: 'I want to check in',
          accepted: ['i want to check in', 'i would like to check in', "i'd like to check in", 'check in'],
        },
      },
    ],

    // Урок 5 (Профи C1): Английский для IT
    5: [
      {
        q_type: 'teach',
        prompt: 'Словарь урока: Английский для IT-команд',
        hint: 'Быстрый обзор терминов перед практикой',
        options: ['Готово'],
        correct_index: 0,
        explanation: 'Отлично! Переходим к реальным задачам разработчика.',
        meta: {
          intro: 'Ключевые выражения из рабочих созвонов и кода:',
          cards: [
            { en: 'Deploy to production', tr: 'дипло́й ту прода́кшн', ru: 'Выкатить на рабочий сервер' },
            { en: 'Fix a bug', tr: 'фикс э баг', ru: 'Исправить ошибку' },
            { en: 'Deadline', tr: 'дэ́длайн', ru: 'Крайний срок сдачи' },
            { en: 'User-friendly', tr: 'ю́зер-фрэ́ндли', ru: 'Удобный для пользователя' },
          ],
        },
      },
      {
        q_type: 'fix_error',
        prompt: 'Исправь ошибку в рабочем письме разработчика:',
        hint: 'После «yesterday» используется прошедшее время (Past Simple)',
        options: ['deployed', 'deploying', 'deploys'],
        correct_index: 0,
        explanation: 'С указанием времени в прошлом («yesterday») нужен Past Simple: «We deployed the app».',
        meta: {
          tokens: ['We', 'deploy', 'the', 'new', 'app', 'yesterday'],
          wrong_index: 1,
          fix_options: ['deployed', 'deploying', 'deploys'],
          correct_fix: 'deployed',
        },
      },
      {
        q_type: 'word_bank',
        prompt: 'Соберите фразу: «Нам нужно исправить эту ошибку»',
        hint: 'Обратите внимание на порядок слов',
        options: ['We', 'need', 'to', 'fix', 'this', 'bug'],
        correct_index: 0,
        explanation: '«We need to fix this bug» — базовая фраза на каждом дейлике.',
        meta: {
          answer_words: ['We', 'need', 'to', 'fix', 'this', 'bug'],
          bank_words: ['bug', 'We', 'pizza', 'to', 'this', 'need', 'fix', 'blue'],
        },
      },
      {
        q_type: 'match_pairs',
        prompt: 'Найдите пары: словарь IT-команды',
        hint: 'Сопоставьте термины',
        options: ['Deadline', 'Feedback', 'Deploy', 'Bug'],
        correct_index: 0,
        explanation: 'Отлично! Базовая IT-лексика закреплена.',
        meta: {
          pairs: [
            ['Deadline', 'Крайний срок'],
            ['Feedback', 'Обратная связь'],
            ['Deploy', 'Выкатить на сервер'],
            ['User-friendly', 'Удобный для игрока'],
          ],
        },
      },
      {
        q_type: 'dialogue',
        prompt: 'Мини-диалог на дейлике с тимлидом:',
        hint: 'Ответьте профессионально о статусе задачи',
        options: ['I fixed the bug and pushed the update to production', 'I ate the laptop for breakfast', 'The deadline is a nice song', 'No, I am a coffee'],
        correct_index: 0,
        explanation: '«Fixed the bug and pushed the update» — идеальный чёткий отчёт разработчика.',
        meta: {
          speaker: 'Тимлид',
          lines: [{ from: 'bot', en: 'Hey! How is the Telegram bot release going?', ru: 'Привет! Как продвигается релиз Telegram-бота?' }],
          word_hints: { release: 'релиз / запуск', going: 'продвигается' },
        },
      },
      {
        q_type: 'listening',
        prompt: 'Аудирование: что попросил клиент?',
        hint: 'Послушайте фразу',
        options: ['Сделать интерфейс более удобным', 'Удалить базу данных', 'Перенести встречу на пятницу', 'Отключить все уведомления'],
        correct_index: 0,
        explanation: '«Make the interface more user-friendly» — сделать интерфейс удобнее.',
        meta: {
          audio_text: 'Please make the interface more user friendly',
        },
      },
      {
        q_type: 'speak',
        prompt: 'Голосовой ответ: скажите фразу тимлиду вслух',
        hint: 'Нажмите микрофон и произнесите фразу',
        options: ['We deployed the update to production'],
        correct_index: 0,
        explanation: '«We deployed the update to production» — «Мы выкатили обновление в прод».',
        meta: {
          target_en: 'We deployed the update to production',
          translation_ru: 'Мы выкатили обновление на рабочий сервер',
        },
      },
    ],
  };
}

/**
 * Автоматически обогащает остальные уроки: добавляет В НАЧАЛЕ карточку «Новые слова урока» (teach),
 * чтобы новичок СНАЧАЛА учил слова, а потом проверял себя в миксе форматов!
 */
function enrichGenericLessonQuestions(questions) {
  if (!questions || !questions.length) return [];
  const enriched = [];

  const pairs = [];
  const teachCards = [];
  for (const q of questions) {
    const opts = JSON.parse(q.options_json);
    const quote = (q.prompt || '').match(/«([^»]+)»/);
    const correctText = opts[q.correct_index] || '';
    if (quote && quote[1] && correctText) {
      const left = quote[1].slice(0, 32);
      const right = correctText.slice(0, 34);
      if (left !== right && !pairs.some((p) => p[0] === left)) {
        pairs.push([left, right]);
        const leftIsEn = /[A-Za-z]/.test(left);
        teachCards.push(leftIsEn ? { en: left, tr: '', ru: right } : { en: right, tr: '', ru: left });
      }
    }
  }

  // Шаг 1: Всегда сначала обучаем словам этого урока!
  if (teachCards.length >= 2) {
    enriched.push({
      id: -(questions[0].lesson_id * 100 + 9),
      q_type: 'teach',
      prompt: 'Новые слова и фразы урока',
      hint: 'Прочитайте и послушайте фразы, чтобы легко пройти задания',
      options: ['Готово'],
      correct_index: 0,
      explanation: 'Отлично! Теперь проверим, как хорошо вы их запомнили.',
      meta: {
        intro: 'Познакомьтесь с ключевыми фразами урока перед практикой:',
        cards: teachCards.slice(0, 4),
      },
    });
  }

  questions.forEach((q, idx) => {
    const opts = JSON.parse(q.options_json);
    const correctText = opts[q.correct_index] || '';
    const engQuote = (q.prompt || '').match(/«([A-Za-z0-9\s,'?!.-]+)»/);

    if (idx === 1 && engQuote && engQuote[1].trim().split(/\s+/).length >= 2 && engQuote[1].trim().split(/\s+/).length <= 6) {
      const ansWords = engQuote[1].replace(/[?!.,]/g, '').trim().split(/\s+/);
      const distractors = ['always', 'happy', 'fast'].filter((w) => !ansWords.map((x) => x.toLowerCase()).includes(w)).slice(0, 2);
      const bank = [...ansWords, ...distractors].sort((a, b) => a.localeCompare(b));
      enriched.push({
        id: q.id,
        q_type: 'word_bank',
        prompt: `Соберите английскую фразу: «${correctText}»`,
        hint: q.hint || 'Нажимайте слова по порядку (есть лишние слова)',
        options: bank,
        correct_index: 0,
        explanation: q.explanation,
        meta: { answer_words: ansWords, bank_words: bank },
      });
    } else if (idx === 2 && engQuote) {
      enriched.push({
        id: q.id,
        q_type: 'listening',
        prompt: 'Послушайте фразу и выберите правильный перевод:',
        hint: q.hint || 'Нажмите на динамик, чтобы прослушать снова',
        options: opts,
        correct_index: q.correct_index,
        explanation: q.explanation,
        meta: { audio_text: engQuote[1].trim() },
      });
    } else if (idx === 3 && q.prompt.includes('___')) {
      const parts = q.prompt.split(/___+/);
      enriched.push({
        id: q.id,
        q_type: 'fill_blank',
        prompt: q.prompt,
        hint: q.hint,
        options: opts,
        correct_index: q.correct_index,
        explanation: q.explanation,
        meta: { sentence_before: parts[0] || '', sentence_after: parts[1] || '' },
      });
    } else if (idx === 4 && /^[A-Za-z0-9\s,'?!.-]+$/.test(correctText) && correctText.split(/\s+/).length <= 5) {
      enriched.push({
        id: q.id,
        q_type: 'free_text',
        prompt: q.prompt.replace('Выберите верный перевод:', 'Напишите перевод текстом:'),
        hint: 'Небольшие опечатки и сокращения засчитываются!',
        options: [correctText],
        correct_index: 0,
        explanation: q.explanation,
        meta: { display_answer: correctText, accepted: [correctText.toLowerCase()] },
      });
    } else {
      enriched.push({
        id: q.id,
        q_type: 'choice',
        prompt: q.prompt,
        hint: q.hint,
        options: opts,
        correct_index: q.correct_index,
        explanation: q.explanation,
        meta: { phrase_en: engQuote ? engQuote[1].trim() : null },
      });
    }
  });

  if (pairs.length >= 4) {
    enriched.splice(Math.min(3, enriched.length), 0, {
      id: -(questions[0].lesson_id * 100 + 1),
      q_type: 'match_pairs',
      prompt: 'Найдите пары: соедините фразы и их значения',
      hint: 'Нажмите карточку слева, затем её пару справа',
      options: pairs.slice(0, 4).map((p) => p[0]),
      correct_index: 0,
      explanation: 'Отличная память! Все 4 пары найдены.',
      meta: { pairs: pairs.slice(0, 4) },
    });
  }

  // Финальный голосовой тренажёр по ключевой фразе урока
  if (teachCards.length > 0 && teachCards[0].en && /[A-Za-z]/.test(teachCards[0].en)) {
    enriched.push({
      id: -(questions[0].lesson_id * 100 + 2),
      q_type: 'speak',
      prompt: `Голосовой ответ: произнесите вслух «${teachCards[0].en}»`,
      hint: 'Нажмите микрофон и скажите фразу (или пропустите, если неудобно)',
      options: [teachCards[0].en],
      correct_index: 0,
      explanation: `«${teachCards[0].en}» — «${teachCards[0].ru}». Отличная тренировка речи!`,
      meta: {
        target_en: teachCards[0].en,
        translation_ru: teachCards[0].ru,
      },
    });
  }

  return enriched;
}

module.exports = {
  buildDuolingoLessonsPatch,
  enrichGenericLessonQuestions,
};
