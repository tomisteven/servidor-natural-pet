const express = require('express');
const { body } = require('express-validator');
const comboController = require('../controllers/combo.controller');
const validateRequest = require('../middlewares/validateRequest');
const { protect, protectOptional, authorize } = require('../middlewares/auth.middleware');

const router = express.Router();

const comboValidation = [
    body('name').notEmpty().withMessage('El nombre es obligatorio'),
    body('products').isArray({ min: 1 }).withMessage('El combo debe tener al menos un producto'),
    body('products.*.product').isMongoId().withMessage('ID de producto no válido'),
    body('products.*.quantity').isInt({ min: 1 }).withMessage('La cantidad debe ser al menos 1'),
    body('discountPercentage').optional().isNumeric().withMessage('El descuento debe ser un número'),
    validateRequest
];

router.get('/', protectOptional, comboController.getAllCombos);
router.get('/:id', protectOptional, comboController.getComboById);
router.post('/', protect, authorize('admin'), comboValidation, comboController.createCombo);
router.put('/:id', protect, authorize('admin'), comboController.updateCombo);
router.delete('/:id', protect, authorize('admin'), comboController.deleteCombo);

module.exports = router;
