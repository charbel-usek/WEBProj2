const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const { authMiddleware, authorize } = require('../middleware/auth');

// Every users route is admin only
router.get('/', authMiddleware, authorize('admin'), userController.listUsers);
router.get('/edit/:id', authMiddleware, authorize('admin'), userController.editUserForm);
router.post('/edit/:id', authMiddleware, authorize('admin'), userController.updateUser);
router.post('/delete/:id', authMiddleware, authorize('admin'), userController.deleteUser);

module.exports = router;
