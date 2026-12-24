import 'dotenv/config';
import { openDb } from './db.js';
import { createApp } from './app.js';

const db = openDb(process.env.DB_PATH);
const app = createApp(db, process.env.JWT_SECRET);
const port = Number(process.env.PORT || 3000);

app.listen(port, '0.0.0.0', () => {
  console.log(`Server ready: http://localhost:${port}`);
});
