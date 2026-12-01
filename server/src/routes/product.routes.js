import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { uploadSingleImage } from '../middleware/upload.js';
import {
  listProducts,
  listCategories,
  getProductById,
  uploadProductImage,
  createProduct,
  updateProduct,
  updateProductStock,
  deleteProduct,
} from '../controllers/product.controller.js';

const router = Router();

// Public product discovery
router.get('/', listProducts);
router.get('/categories', listCategories);
router.get('/:id', getProductById);

// Admin product & inventory operations
router.post('/upload', requireAuth, requireAdmin, uploadSingleImage, uploadProductImage);
router.post('/', requireAuth, requireAdmin, createProduct);
router.put('/:id', requireAuth, requireAdmin, updateProduct);
router.patch('/:id/stock', requireAuth, requireAdmin, updateProductStock);
router.delete('/:id', requireAuth, requireAdmin, deleteProduct);

export default router;
