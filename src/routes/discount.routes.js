const express = require('express');
const router = express.Router();
const discountController = require('../controllers/discount.controller');
const { protect, protectOptional, authorize } = require('../middlewares/auth.middleware');

// Público (invitados pueden validar cupones minoristas); si hay token, se identifica al usuario
router.post('/validate', protectOptional, discountController.validateDiscount);

// Solo administradores
router.post('/', protect, authorize('admin'), discountController.createDiscount);
router.get('/', protect, authorize('admin'), discountController.getDiscounts);
router.put('/:id', protect, authorize('admin'), discountController.updateDiscount);
router.delete('/:id', protect, authorize('admin'), discountController.deleteDiscount);

module.exports = router;
