import express from 'express';
import { initDb } from './db';
import { fetchAndSaveTransferHistory } from './history-tx';
import { watchTransferEvents } from './watch-transfers';

const app = express();
const PORT: number = Number(process.env.PORT) || 3001;

app.use(express.json());

app.get('/', async (req, res) => {
  const db = req.app.locals.db as import('sqlite3').Database;
  const transfers = await new Promise<unknown[]>((resolve, reject) => {
    db.all('SELECT * FROM transfers', (err, rows) => (err ? reject(err) : resolve(rows ?? [])));
  });
  res.json({ transfers });
});

initDb()
  .then((db) => {
    app.locals.db = db;
    fetchAndSaveTransferHistory(db).catch((err) => console.error('fetch transfer history:', err));
    watchTransferEvents(db);
    app.listen(PORT, () => {
      console.log(`Server is running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to init database:', err);
    process.exit(1);
  });
