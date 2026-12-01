import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  addCartItem,
  clearCart,
  getCart,
  removeCartItem,
  setCartItemQuantity,
} from '../controllers/cart.controller.js';

const router = Router();

router.use(requireAuth);
router.get('/', getCart);
router.post('/items', addCartItem);
router.put('/items/:productId', setCartItemQuantity);
router.delete('/items/:productId', removeCartItem);
router.delete('/', clearCart);

export default router;
