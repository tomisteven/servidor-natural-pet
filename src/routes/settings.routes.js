const express = require('express');
const router = express.Router();
const settingsController = require('../controllers/Settings.controller');
const { protect, authorize } = require('../middlewares/auth.middleware');

router.get('/', settingsController.getSettings);
router.put('/', protect, authorize('admin'), settingsController.updateSettings);

module.exports = router;
