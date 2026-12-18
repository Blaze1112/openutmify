import { Router } from 'express';
import { listSales, createManualSale, deleteSale } from '../controllers/sale.controller';
import { authenticate } from '../middleware/auth';

const router = Router();
router.use(authenticate);
router.get('/', listSales);
router.post('/', createManualSale);
router.delete('/:id', deleteSale);
export default router;
