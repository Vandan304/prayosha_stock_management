import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import jewelleryTypeRoutes from './routes/jewelleryTypeRoutes.js';
import itemRoutes from './routes/itemRoutes.js';
import qrRoutes from './routes/qrRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import movementRoutes from './routes/movementRoutes.js';
import salesRoutes from './routes/salesRoutes.js';
import auditRoutes from './routes/auditRoutes.js';
import supplierRoutes from './routes/supplierRoutes.js';
import purchaseRoutes from './routes/purchaseRoutes.js';
import jewellerRoutes from './routes/jewellerRoutes.js';
import billRoutes from './routes/billRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const app = express();
app.set('trust proxy', 1);

const defaultOrigins = [
  'http://localhost:5173',
  'https://prayosha-stock-management.vercel.app',
  'https://prayosha-stock-management-5fio880mi-vandan304s-projects.vercel.app',
];

const vercelPreviewPattern =
  /^https:\/\/prayosha-stock-management(?:-[a-z0-9-]+)?\.vercel\.app$/i;

const envOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const allowedOrigins = Array.from(new Set([...defaultOrigins, ...envOrigins]));

const corsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser requests (e.g. curl, Postman, server-to-server)
    if (!origin) {
      return callback(null, true);
    }
    const normalized = origin.trim().replace(/\/+$/, '');
    if (allowedOrigins.includes(normalized) || vercelPreviewPattern.test(normalized)) {
      return callback(null, true);
    }
    return callback(new Error(`CORS policy: Origin ${origin} is not allowed.`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Prayosha Jewellers API is running',
    health: '/api/health',
  });
});

app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/jewellery-types', jewelleryTypeRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/qr', qrRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/movements', movementRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/audit-logs', auditRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/purchases', purchaseRoutes);
app.use('/api/jewellers', jewellerRoutes);
app.use('/api/bills', billRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
