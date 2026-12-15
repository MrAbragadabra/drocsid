# Развёртывание Drocsid 0.5

## Локальный запуск
Node.js 24 LTS: npm start. Для Docker: docker compose up -d --build. Открой http://localhost:3000. До публичного запуска зарегистрируй доверенный аккаунт локально; запомни точный логин. Если база уже существует, не удаляй том drocsid-data.

## HTTPS на Linux VPS
1. Направь DNS A/AAAA chat.example.com на VPS (не добавляй AAAA, если IPv6 не настроен). Открой TCP 80/443 и UDP 443 для HTTP/3.
2. Скопируй .env.example в .env. Укажи реальный DROCSID_DOMAIN, ADMIN_USERS (существующий аккаунт), REGISTRATION=closed. До настройки TURN оставь TURN_SECRET пустым. Не публикуй файл.
3. docker compose -f compose.yaml -f compose.prod.yaml up -d --build
4. Caddy получает сертификат автоматически при корректном DNS и доступных портах. Открой https://твой-домен и проверь вход. Приложение на 3000 остаётся привязано к localhost; не выставляй его в Интернет напрямую. Удалённый HTTPS автоматически включает Secure cookie.
5. Если регистрация должна быть открыта, включай осознанно; резервирование ADMIN_USERS препятствует регистрации этих логинов, но не проверяет, кто владеет уже существующим аккаунтом.

## TURN для сложного NAT
На Linux VPS настрой отдельный DNS turn.example.com, направленный непосредственно на публичный IP (без HTTP CDN/proxy). Скопируй turnserver.conf.example в turnserver.conf; замени realm, static-auth-secret (openssl rand -hex 32) и external-ip при NAT. В .env укажи тот же секрет и актуальные TURN_URLS. Не коммить turnserver.conf или .env. Открой TCP/UDP 3478, UDP 49160–49200; разреши только требуемые порты. Убедись, что relay не имеет доступа к внутренним сетям и облачным metadata endpoints, в том числе через firewall. При наличии дополнительных внутренних диапазонов запрети их явно. Не запускай TURN на недоверенном хосте.

docker compose -f compose.yaml -f compose.prod.yaml -f compose.turn.yaml up -d --build

В браузер передаются временные HMAC-учётные данные с временем жизни 24 часа, не общий секрет. Для долгих соединений после истечения срока переподключись. Конфигурация использует TURN UDP/TCP без TLS; SRTP защищает содержимое медиапотока, но TURN/TCP может блокироваться сетями. Для строгих сетей настрой отдельный turns: endpoint с доверенным сертификатом и TLS-портом, например 5349. TURN не заменяет HTTPS сайта.

## Проверка
- npm run check; npm test на Node 24.
- Два разных аккаунта/браузера, лучше на разных сетях: текст, файл, ответ, голос, демонстрация вкладки со звуком, mute микрофона, остановка захвата через браузер, повторное подключение.
- Для проверки TURN используй webrtc-internals или about:webrtc и проверь тип relay у ICE candidate pair; при тесте можно временно принудить relay через настройки браузера/клиента. Не используй публичный случайный TURN.
- Админ-панель: поиск, блокировка, отзыв сессий, журнал; обычному участнику /api/admin/overview должен отвечать 403.
- Резервное копирование: остановить приложение, скопировать весь том SQLite либо использовать штатный SQLite backup API. Перед обновлением сделай копию; не выполняй docker compose down -v.

Системный звук зависит от поддержки getDisplayMedia и выбора источника в браузере. В браузерах без захвата аудио видео останется доступно. Источники: https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia ; https://github.com/coturn/coturn/blob/master/README.turnserver .
