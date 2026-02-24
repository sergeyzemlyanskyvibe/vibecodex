import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const config = {
  port: parseInt(process.env.PORT || '3001', 10),
  dbPath: process.env.DB_PATH || './data/game.db',
  gameSeed: parseInt(process.env.GAME_SEED || '42', 10),
  openai: {
    apiKey: process.env.OPENAI_API_KEY || '',
    model: process.env.OPENAI_MODEL || 'gpt-4o',
    maxTokens: parseInt(process.env.OPENAI_MAX_TOKENS || '4096', 10),
    timeoutMs: parseInt(process.env.OPENAI_TIMEOUT_MS || '15000', 10),
    maxRetries: parseInt(process.env.OPENAI_MAX_RETRIES || '2', 10),
  },
};
