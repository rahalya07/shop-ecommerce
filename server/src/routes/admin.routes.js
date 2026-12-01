import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { getStats, listCustomers, getCustomerDetail } from '../controllers/admin.controller.js';

const router = Router();

router.use(requireAuth, requireAdmin);
router.get('/stats', getStats);
router.get('/customers', listCustomers);
router.get('/customers/:id', getCustomerDetail);

export default router;
