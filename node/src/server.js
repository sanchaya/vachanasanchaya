import { buildApp } from './app.js';
import { config } from './config.js';
import { openDb } from './db.js';

const db = await openDb(config.database);
if (!await db.value('SELECT COUNT(*) FROM vachanas')) console.warn(`${config.database} holds no vachanas yet. Run "npm run import" first.`);
const app = await buildApp({ db, config: { ...config, log: { level: process.env.LOG_LEVEL ?? 'warn' } } });
await app.listen({ host: config.host, port: config.port });
console.log(`${app.site.literature.name[1]} is running on http://${config.host}:${config.port}`);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => { await app.close(); await db.close(); process.exit(0); });
}
