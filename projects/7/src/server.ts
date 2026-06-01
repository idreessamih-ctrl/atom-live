import express from 'express';
import cors from 'cors';
import routes from './routes/index';
import { errorHandler } from './middleware/errorHandler';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Health check route
app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Mount all routes under /api
app.use('/api', routes);

// Global error handler must be last
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Task Planner API server running on port ${PORT}`);
});

export default app;