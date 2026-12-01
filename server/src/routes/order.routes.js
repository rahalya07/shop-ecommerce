import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import {
  validateCart,
  checkout,
  myOrders,
  allOrders,
  updateOrderStatus,
} from '../controllers/order.controller.js';

const router = Router();

router.post('/validate-cart', validateCart);

router.use(requireAuth); // authenticated order routes

router.post('/checkout', checkout);
router.get('/mine', myOrders);

// admin only
router.get('/', requireAdmin, allOrders);
router.patch('/:id/status', requireAdmin, updateOrderStatus);

export default router;
