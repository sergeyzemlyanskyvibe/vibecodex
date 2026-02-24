import { config } from './config';
import { initDb, closeDb } from './db/database';
import { createApp } from './app';

// Initialize database
console.log(`Initializing database at ${config.dbPath}...`);
initDb();

// Create and start Express app
const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`Fallout RPG Backend running on http://localhost:${config.port}`);
  console.log(`OpenAI model: ${config.openai.model}`);
  console.log(`Game seed: ${config.gameSeed}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down...');
  server.close();
  closeDb();
  process.exit(0);
});

process.on('SIGTERM', () => {
  server.close();
  closeDb();
  process.exit(0);
});
