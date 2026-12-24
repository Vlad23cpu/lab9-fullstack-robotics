# Робототехнічна лабораторія — Облік наборів (Лабораторна робота №9, Варіант 5)

Повнофункціональний Full-Stack вебзастосунок для обліку робототехнічних наборів та їх наявності з автентифікацією (scrypt + JWT), REST API (Express 5), SQLite (better-sqlite3) та автоматизованими тестами.

## Запуск локально

```bash
npm install
npm run seed
npm start
```

Після запуску відкрийте `http://localhost:3000`.
Демо-акаунт (з 10 початковими наборами): `student@chdtu.edu.ua` / `StudentPass2026!`.

## Тестування

```bash
npm test
```

## Запуск у Docker

```bash
docker build -t robotics-lab-app .
docker run --rm -p 127.0.0.1:3000:3000 --env-file .env -e DB_PATH=/data/robotics-lab.db -v robotics-data:/data robotics-lab-app
```
