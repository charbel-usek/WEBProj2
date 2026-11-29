const express = require('express');
const router = express.Router();
const authorController = require('../controllers/author.controller');
const { authMiddleware, authorize } = require('../middleware/auth');

router.get('/', authMiddleware, authorController.listAuthors);
router.get('/new', authMiddleware, authorize('admin'), authorController.newAuthorForm);
router.post('/new', authMiddleware, authorize('admin'), authorController.createAuthor);
router.get('/edit/:id', authMiddleware, authorize('admin'), authorController.editAuthorForm);
router.post('/edit/:id', authMiddleware, authorize('admin'), authorController.updateAuthor);
router.post('/delete/:id', authMiddleware, authorize('admin'), authorController.deleteAuthor);
// Last, so that /new is not taken as an id
router.get('/:id', authMiddleware, authorController.showAuthor);

module.exports = router;
