const express = require('express');
const router = express.Router();
const categoryController = require('../controllers/category.controller');
const { authMiddleware, authorize } = require('../middleware/auth');

router.get('/', authMiddleware, categoryController.listCategories);
router.get('/new', authMiddleware, authorize('admin'), categoryController.newCategoryForm);
router.post('/new', authMiddleware, authorize('admin'), categoryController.createCategory);
router.get('/edit/:id', authMiddleware, authorize('admin'), categoryController.editCategoryForm);
router.post('/edit/:id', authMiddleware, authorize('admin'), categoryController.updateCategory);
router.post('/delete/:id', authMiddleware, authorize('admin'), categoryController.deleteCategory);
// Last, so that /new is not taken as an id
router.get('/:id', authMiddleware, categoryController.showCategory);

module.exports = router;
