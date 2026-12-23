import { Router } from 'express';

const router = Router();

router.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Prayosha Jewellers API is running',
  });
});

export default router;
