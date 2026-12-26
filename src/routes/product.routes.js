const express = require('express');
const { body } = require('express-validator');
const productController = require('../controllers/product.controller');
const validateRequest = require('../middlewares/validateRequest');
const { protect, protectOptional, authorize } = require('../middlewares/auth.middleware');

const router = express.Router();

const productValidation = [
    body('nombre').notEmpty().withMessage('El nombre es obligatorio'),
    body('sku').notEmpty().withMessage('El SKU es obligatorio'),
    body('precio').isNumeric().withMessage('El precio debe ser un número'),
    body('stock').isNumeric().withMessage('El stock debe ser un número'),
    body('categoria').notEmpty().withMessage('La categoría es obligatoria'),
    validateRequest
];

// Público (con usuario opcional para que el admin vea inactivos / exclusivos)
router.get('/', protectOptional, productController.getAllProducts);
router.get('/:slug', protectOptional, productController.getProductBySlug);

// Solo administradores
router.put('/reorder', protect, authorize('admin'), productController.reorderProducts);
router.post('/', protect, authorize('admin'), productValidation, productController.createProduct);
router.put('/bulk/category', protect, authorize('admin'), productController.updateBulkCategory);
router.patch('/:id/top', protect, authorize('admin'), productController.moveProductToTop);
router.put('/:id', protect, authorize('admin'), productController.updateProduct);
router.delete('/:id', protect, authorize('admin'), productController.deleteProduct);
router.patch('/:id/status', protect, authorize('admin'), productController.toggleStatus);

module.exports = router;
