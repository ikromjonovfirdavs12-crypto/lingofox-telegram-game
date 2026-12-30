# 🚀 Запуск LingoFox 24/7 (чтобы бот работал даже при выключенном ПК)

Чтобы Telegram-бот и Mini App работали круглосуточно без вашего компьютера, проект нужно выложить на облачный сервер. В проекте уже готовы **`Dockerfile`**, **`render.yaml`** и эндпоинт **`/health`**.

## Вариант 1: Бесплатный хостинг на Render.com (за 3 минуты)

1. Загрузите папку `duolingo-tma` в свой репозиторий на **GitHub** (файл `.env` с секретным токеном в `.gitignore`, он не попадёт в открытый доступ).
2. Зайдите на **https://render.com** (войдите через GitHub) → **New +** → **Blueprint** (или **Web Service**).
3. Выберите ваш репозиторий `duolingo-tma` (Render сам подхватит `render.yaml` и `Dockerfile`).
4. В разделе **Environment Variables** добавьте:
   - `BOT_TOKEN` = ваш токен от `@BotFather`
   - `BOT_USERNAME` = `LingoFoxPlayBot`
   - `DEMO_MODE` = `false`
   *(Переменную `WEBAPP_URL` указывать даже не нужно — сервер сам подставит постоянный HTTPS-адрес Render `RENDER_EXTERNAL_URL`!)*
5. Нажмите **Deploy** — через 1–2 минуты бот получит **постоянный HTTPS-домен** и сам обновит кнопку «Играть» в Telegram.
6. Чтобы бесплатный Render не «засыпал» после 15 минут бездействия, добавьте бесплатный пинг раз в 5 минут на адрес `https://ваш-проект.onrender.com/health` на сайте **https://uptimerobot.com**.

## Вариант 2: Railway / Koyeb / любой VPS (1 команда)

На любом Linux VPS с Docker:
```bash
docker build -t lingofox .
docker run -d --restart unless-stopped \
  -p 3000:3000 \
  -v $(pwd)/data:/app/data \
  -e BOT_TOKEN="ВАШ_ТОКЕН" \
  -e BOT_USERNAME="LingoFoxPlayBot" \
  -e WEBAPP_URL="https://ваш-домен.ru" \
  -e DEMO_MODE="false" \
  lingofox
```
После этого ПК можно выключать — бот и Mini App будут работать 24/7!
