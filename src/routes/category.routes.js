const express = require('express');
const router = express.Router();
const categoryController = require('../controllers/category.controller');
// Asumiendo que existe un middleware de auth para admin
// const { verifyToken, isAdmin } = require('../middlewares/auth');

router.get('/', categoryController.getAll);
router.post('/', categoryController.create);
router.delete('/:id', categoryController.delete);

module.exports = router;
