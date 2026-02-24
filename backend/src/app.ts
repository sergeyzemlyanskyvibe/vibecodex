import express from 'express';
import cors from 'cors';
import charactersRouter from './routes/characters';
import worldRouter from './routes/world';
import actionsRouter from './routes/actions';
import combatRouter from './routes/combat';
import questsRouter from './routes/quests';
import logRouter from './routes/log';
import savesRouter from './routes/saves';

export function createApp() {
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json());

  // Routes
  app.use('/characters', charactersRouter);
  app.use('/world', worldRouter);
  app.use('/actions', actionsRouter);
  app.use('/combat', combatRouter);
  app.use('/quests', questsRouter);
  app.use('/log', logRouter);
  app.use('/saves', savesRouter);

  // Health check
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  return app;
}
