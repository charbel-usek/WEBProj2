const express = require('express');
const router = express.Router();
const bookController = require('../controllers/book.controller');
const { authMiddleware, authorize } = require('../middleware/auth');

router.get('/', authMiddleware, bookController.listBooks);
router.get('/new', authMiddleware, authorize('admin'), bookController.newBookForm);
router.post('/new', authMiddleware, authorize('admin'), bookController.createBook);
router.get('/edit/:id', authMiddleware, authorize('admin'), bookController.editBookForm);
router.post('/edit/:id', authMiddleware, authorize('admin'), bookController.updateBook);
router.post('/delete/:id', authMiddleware, authorize('admin'), bookController.deleteBook);

// Many-to-many: manage a book's categories
router.get('/:id/categories', authMiddleware, authorize('admin'), bookController.categoriesPage);
router.post('/:id/categories/add', authMiddleware, authorize('admin'), bookController.addCategory);
router.post('/:id/categories/remove/:categoryId', authMiddleware, authorize('admin'), bookController.removeCategory);

// Last, so that /new is not taken as an id
router.get('/:id', authMiddleware, bookController.showBook);

module.exports = router;
