import cors from 'cors';
import express from 'express';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';
import requestRoutes from './routes/requestRoutes.js';

export function createApp(options = {}) {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/', (_req, res) => {
    res.json({ success: true, message: 'CMS API is running' });
  });

  app.use('/api/requests', options.requestRouter || requestRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;
