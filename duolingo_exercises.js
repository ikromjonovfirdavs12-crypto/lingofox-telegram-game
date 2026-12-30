/* Богатая библиотека живых заданий в стиле Duolingo (9 форматов в каждом уроке!) */

function buildDuolingoLessonsPatch() {
  return {
    // Урок 1 (Новичок): Приветствия — чередуем 7 разных форматов!
    1: [
      {
        q_type: 'choice',
        prompt: 'Как переводится фраза «Good morning, my friend»?',
        hint: 'Нажмите на подчёркнутые слова для контекстной подсказки',
        options: ['Доброе утро, мой друг', 'Добрый вечер, коллега', 'Спокойной ночи, друг', 'До завтра, приятель'],
        correct_index: 0,
        explanation: '«Good morning» — доброе утро, «my friend» — мой друг.',
        meta: {
          phrase_en: 'Good morning, my friend',
          word_hints: { Good: 'доброе', morning: 'утро', my: 'мой', friend: 'друг' },
        },
      },
      {
        q_type: 'word_bank',
        prompt: 'Соберите перевод фразы: «Приятно с тобой познакомиться»',
        hint: 'В наборе есть 2 лишних слова — будьте внимательны!',
        options: ['Nice', 'to', 'meet', 'you', 'apple', 'today'],
        correct_index: 0,
        explanation: '«Nice to meet you» — вежливая фраза при знакомстве.',
        meta: {
          answer_words: ['Nice', 'to', 'meet', 'you'],
          bank_words: ['meet', 'apple', 'Nice', 'you', 'today', 'to'],
        },
      },
      {
        q_type: 'fill_blank',
        prompt: 'Вставьте пропущенное слово: «How ___ you today?»',
        hint: 'С местоимением «you» всегда используется форма глагола to be во множественном числе',
        options: ['is', 'are', 'am', 'be'],
        correct_index: 1,
        explanation: 'Правильно «How are you?» — с «you» всегда ставится «are».',
        meta: {
          sentence_before: 'How ',
          sentence_after: ' you today?',
          word_hints: { How: 'как', you: 'ты / вы', today: 'сегодня' },
        },
      },
      {
        q_type: 'match_pairs',
        prompt: 'Найдите пары: соедините английские слова и перевод',
        hint: 'Нажмите слово слева, затем его перевод справа',
        options: ['Hello', 'Thanks', 'Goodbye', 'Welcome'],
        correct_index: 0,
        explanation: 'Отлично! Вы закрепили 4 базовых слова приветствия.',
        meta: {
          pairs: [
            ['Hello', 'Привет'],
            ['Thanks', 'Спасибо'],
            ['Goodbye', 'До свидания'],
            ['Welcome', 'Добро пожаловать'],
          ],
        },
      },
      {
        q_type: 'listening',
        prompt: 'Послушайте фразу и выберите верный перевод:',
        hint: 'Нажмите синюю кнопку динамика (или 0.7x для медленной речи)',
        options: ['Большое спасибо!', 'Извините, я опоздал', 'Где здесь выход?', 'Увидимся в понедельник'],
        correct_index: 0,
        explanation: 'Прозвучала фраза «Thank you very much!» — «Большое спасибо!».',
        meta: {
          audio_text: 'Thank you very much!',
        },
      },
      {
        q_type: 'dialogue',
        prompt: 'Мини-диалог: выберите естественный ответ на реплику',
        hint: 'Подумайте, как вежливо ответить на благодарность',
        options: ['You are welcome!', 'Good night!', 'My name is coffee', 'Yesterday'],
        correct_index: 0,
        explanation: 'На «Thank you!» носители отвечают «You are welcome!» («Пожалуйста / Не за что»).',
        meta: {
          speaker: 'Алекс (новый знакомый)',
          lines: [
            { from: 'bot', en: 'Hi! Thank you so much for your help!', ru: 'Привет! Большое спасибо за твою помощь!' },
          ],
          word_hints: { help: 'помощь', much: 'очень / много' },
        },
      },
      {
        q_type: 'free_text',
        prompt: 'Напишите перевод на английский: «Доброе утро»',
        hint: 'Не переживайте за регистр или мелкую опечатку — мы проверяем смысл!',
        options: ['Good morning'],
        correct_index: 0,
        explanation: 'Правильно: «Good morning».',
        meta: {
          display_answer: 'Good morning',
          accepted: ['good morning', 'morning', 'good morning!'],
        },
      },
    ],

    // Урок 2 (Новичок): Еда и кафе — включая Исправь ошибку и Голосовой ответ!
    2: [
      {
        q_type: 'dialogue',
        prompt: 'Мини-диалог в кофейне: закажите чашку кофе',
        hint: 'Выберите вежливую форму заказа',
        options: ['I would like a cup of coffee, please', 'I am a coffee table', 'Close the cafe now', 'No water yesterday'],
        correct_index: 0,
        explanation: '«I would like...» — самая вежливая и естественная фраза для заказа.',
        meta: {
          speaker: 'Бариста',
          lines: [{ from: 'bot', en: 'Good morning! What can I get for you today?', ru: 'Доброе утро! Что вам приготовить сегодня?' }],
          word_hints: { get: 'принести / приготовить', today: 'сегодня' },
        },
      },
      {
        q_type: 'word_bank',
        prompt: 'Соберите фразу: «Счёт, пожалуйста»',
        hint: 'В кофейне в конце ужина',
        options: ['The', 'bill', 'please', 'sleep', 'cold'],
        correct_index: 0,
        explanation: '«The bill, please» (или «Check, please») — «Счёт, пожалуйста».',
        meta: {
          answer_words: ['The', 'bill', 'please'],
          bank_words: ['bill', 'sleep', 'The', 'cold', 'please'],
        },
      },
      {
        q_type: 'fix_error',
        prompt: 'Исправь ошибку: найдите неверное слово в предложении',
        hint: 'С «She» в настоящем времени к глаголу добавляется окончание -s',
        options: ['likes', 'liking', 'liked'],
        correct_index: 0,
        explanation: 'После he / she / it в Present Simple глагол получает окончание -s: «She likes coffee».',
        meta: {
          tokens: ['She', 'like', 'hot', 'coffee', 'every', 'morning'],
          wrong_index: 1,
          fix_options: ['likes', 'liking', 'liked'],
          correct_fix: 'likes',
        },
      },
      {
        q_type: 'match_pairs',
        prompt: 'Найдите пары: еда и напитки',
        hint: 'Соедините слова в двух столбцах',
        options: ['Breakfast', 'Water', 'Delicious', 'Menu'],
        correct_index: 0,
        explanation: 'Все 4 слова для кафе освоены!',
        meta: {
          pairs: [
            ['Breakfast', 'Завтрак'],
            ['Water', 'Вода'],
            ['Delicious', 'Очень вкусный'],
            ['Sugar', 'Сахар'],
          ],
        },
      },
      {
        q_type: 'listening',
        prompt: 'Аудирование: что заказал гость?',
        hint: 'Прослушайте аудио и выберите ответ',
        options: ['Газированную воду со льдом', 'Горячий чай с мёдом', 'Две пиццы на вынос', 'Завтрак в номер'],
        correct_index: 0,
        explanation: '«Sparkling water with ice» — газированная вода со льдом.',
        meta: {
          audio_text: 'Sparkling water with ice, please',
        },
      },
      {
        q_type: 'speak',
        prompt: 'Голосовой ответ: произнесите фразу вслух по-английски',
        hint: 'Нажмите на микрофон и чётко скажите фразу (или пропустите, если неудобно говорить)',
        options: ['I would like a coffee'],
        correct_index: 0,
        explanation: 'Отличная тренировка произношения! «I would like a coffee» — «Я бы хотел кофе».',
        meta: {
          target_en: 'I would like a coffee',
          translation_ru: 'Я бы хотел кофе',
        },
      },
    ],

    // Урок 3 (Средний): Аэропорт и отель
    3: [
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

    // Урок 5 (Профи): Английский для IT
    5: [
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
        prompt: 'Соберите фразу: «Нам нужно исправить эту ошибку до дедлайна»',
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
 * Автоматически обогащает остальные уроки (4, 6..15), чередуя форматы:
 * Выбор перевода -> Пропуск / Сбор фразы -> Аудирование -> Найди пару -> Свободный перевод!
 */
function enrichGenericLessonQuestions(questions) {
  if (!questions || !questions.length) return [];
  const enriched = [];

  // Собираем 4 пары для упражнения match_pairs из вопросов этого урока
  const pairs = [];
  for (const q of questions) {
    const opts = JSON.parse(q.options_json);
    const quote = (q.prompt || '').match(/«([^»]+)»/);
    if (quote && quote[1] && opts[q.correct_index]) {
      const left = quote[1].slice(0, 28);
      const right = opts[q.correct_index].slice(0, 28);
      if (left !== right && !pairs.some((p) => p[0] === left)) {
        pairs.push([left, right]);
      }
    }
  }

  questions.forEach((q, idx) => {
    const opts = JSON.parse(q.options_json);
    const correctText = opts[q.correct_index] || '';
    const engQuote = (q.prompt || '').match(/«([A-Za-z0-9\s,'?!.-]+)»/);

    if (idx === 1 && engQuote && engQuote[1].trim().split(/\s+/).length >= 2 && engQuote[1].trim().split(/\s+/).length <= 6) {
      // Превращаем в «Собери фразу из слов»!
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
      // Превращаем в «Аудирование»!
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
      // Превращаем в «Свободный перевод текстом»!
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

  // Добавляем интерактивный раунд «Найди пару» в середину, если набралось 4 пары
  if (pairs.length >= 4) {
    enriched.splice(2, 0, {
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

  return enriched;
}

module.exports = {
  buildDuolingoLessonsPatch,
  enrichGenericLessonQuestions,
};
