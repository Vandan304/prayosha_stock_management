import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import app from './app.js';

dotenv.config();

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    console.log(
      'SESSION_SECRET configured:',
      Boolean(process.env.SESSION_SECRET?.trim())
    );
    if (!process.env.SESSION_SECRET?.trim()) {
      throw new Error('SESSION_SECRET is not configured in environment variables.');
    }

    await connectDB();

    app.listen(PORT, () => {
      console.log(
        `Prayosha Jewellers API running in ${process.env.NODE_ENV || 'development'} mode on http://localhost:${PORT}`
      );
    });
  } catch (error) {
    console.error(`Server failed to start: ${error.message}`);
    process.exit(1);
  }
};

startServer();
