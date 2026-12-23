import dotenv from 'dotenv';
import app from './app.js';

dotenv.config();

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(
    `Prayosha Jewellers API running in ${process.env.NODE_ENV || 'development'} mode on http://localhost:${PORT}`
  );
});
