const express = require('express');
const router = express.Router();
const categoryController = require('../controllers/category.controller');
const { protect, authorize } = require('../middlewares/auth.middleware');

router.get('/', categoryController.getAll);
router.put('/reorder', protect, authorize('admin'), categoryController.reorder);
router.post('/', protect, authorize('admin'), categoryController.create);
router.delete('/:id', protect, authorize('admin'), categoryController.delete);

module.exports = router;
