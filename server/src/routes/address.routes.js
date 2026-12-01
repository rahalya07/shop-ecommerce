import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  createAddress,
  deleteAddress,
  listAddresses,
  updateAddress,
} from '../controllers/address.controller.js';

const router = Router();

router.use(requireAuth);
router.get('/', listAddresses);
router.post('/', createAddress);
router.put('/:id', updateAddress);
router.delete('/:id', deleteAddress);

export default router;
