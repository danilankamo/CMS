import express from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import requestRoutes from './routes/requestRoutes.js';

export function createApp({
  authRouter = authRoutes,
  requestRouter = requestRoutes,
} = {}) {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/', (req, res) => {
    res.send('CMS API is running');
  });

  app.use('/api/auth', authRouter);
  app.use('/api/requests', requestRouter);

  app.use((error, req, res, next) => {
    console.error(error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  });

  return app;
}
