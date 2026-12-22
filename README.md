# Это Лиза

React + Vite + Supabase. Для локального запуска:

1. Скопируй `.env.example` в `.env.local`.
2. Укажи Supabase URL и publishable key (не service_role).
3. Выполни `npm install`, затем `npm run dev`.
4. Для Vercel импортируй репозиторий и добавь те же переменные окружения.

Приложение использует Supabase Auth, таблицы songs/song_chords/song_audio и Storage bucket song-audio.