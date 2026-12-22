import cluster from 'node:cluster';
import { buildApp } from './app.js';
import { config } from './config.js';
import { openDb } from './db.js';

// With PROCESSES=4, four copies share the port. Each keeps its own word index and page cache in memory.
const copies = Number(process.env.PROCESSES ?? 1);
if (cluster.isPrimary && copies > 1) {
  await (await openDb(config.database)).close(); // creates missing tables once, before the copies start
  let stopping = false;
  for (let i = 0; i < copies; i++) cluster.fork({ SECRET_KEY: config.secret });
  cluster.on('exit', (_, code) => {
    if (stopping) return;
    console.error(`A copy stopped with code ${code}. Starting another.`);
    setTimeout(() => stopping || cluster.fork({ SECRET_KEY: config.secret }), 1000);
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { stopping = true; for (const w of Object.values(cluster.workers)) w.kill(signal); });
} else {
  const db = await openDb(config.database);
  if (!await db.value('SELECT COUNT(*) FROM vachanas')) console.warn(`${db.kind === 'sqlite' ? config.database : 'The database'} holds no vachanas yet. Run "npm run import" first.`);
  const app = await buildApp({ db, config: { ...config, log: { level: process.env.LOG_LEVEL ?? 'warn' } } });
  await app.listen({ host: config.host, port: config.port });
  console.log(`${app.site.literature.name[1]} is running on http://${config.host}:${config.port}`);
  const stop = async () => { await app.close(); await db.close(); process.exit(0); };
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, stop);
}
