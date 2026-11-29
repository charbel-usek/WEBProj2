const Category = require('../models/category.model');
const Book = require('../models/book.model');

// LIST
exports.listCategories = async (req, res, next) => {
    try {
        const categories = await Category.find();
        res.render('categories/index', { categories });
    } catch (err) {
        next(err);
    }
};

// NEW FORM
exports.newCategoryForm = (req, res) => {
    res.render('categories/new', { category: {}, error: null });
};

// CREATE
exports.createCategory = async (req, res) => {
    try {
        // Only name and description: books are linked from the book pages, which update both sides
        const category = await Category.create({
            name: req.body.name,
            description: req.body.description
        });
        res.redirect('/categories/' + category._id);
    } catch (err) {
        let message = err.message;
        // 11000 is MongoDB's duplicate key error (category names are unique)
        if (err.code === 11000) {
            message = 'A category with that name already exists';
        }
        res.status(400).render('categories/new', { category: req.body, error: message });
    }
};

// SHOW
exports.showCategory = async (req, res, next) => {
    try {
        const category = await Category.findById(req.params.id).populate('books');
        if (!category) {
            return res.status(404).render('error', { title: 'Not found', message: 'Category not found' });
        }
        res.render('categories/show', { category });
    } catch (err) {
        // CastError: the id in the URL is not a valid ObjectId
        if (err.name === 'CastError') {
            return res.status(404).render('error', { title: 'Not found', message: 'Category not found' });
        }
        next(err);
    }
};

// EDIT FORM
exports.editCategoryForm = async (req, res, next) => {
    try {
        const category = await Category.findById(req.params.id);
        if (!category) {
            return res.status(404).render('error', { title: 'Not found', message: 'Category not found' });
        }
        res.render('categories/edit', { category, error: null });
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(404).render('error', { title: 'Not found', message: 'Category not found' });
        }
        next(err);
    }
};

// UPDATE
exports.updateCategory = async (req, res) => {
    try {
        const category = await Category.findById(req.params.id);
        if (!category) {
            return res.status(404).render('error', { title: 'Not found', message: 'Category not found' });
        }
        category.name = req.body.name;
        category.description = req.body.description;
        // save() runs the schema validators before writing
        await category.save();
        res.redirect('/categories/' + category._id);
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(404).render('error', { title: 'Not found', message: 'Category not found' });
        }
        let message = err.message;
        if (err.code === 11000) {
            message = 'A category with that name already exists';
        }
        res.status(400).render('categories/edit', {
            category: { _id: req.params.id, name: req.body.name, description: req.body.description },
            error: message
        });
    }
};

// DELETE
exports.deleteCategory = async (req, res, next) => {
    try {
        const category = await Category.findById(req.params.id);
        if (!category) {
            return res.status(404).render('error', { title: 'Not found', message: 'Category not found' });
        }
        // Remove the category from each of its books so no book points to a deleted category
        for (const bookId of category.books) {
            const book = await Book.findById(bookId);
            if (book) {
                book.categories = book.categories.filter((id) => id.toString() !== category._id.toString());
                await book.save();
            }
        }
        await Category.findByIdAndDelete(category._id);
        res.redirect('/categories');
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(404).render('error', { title: 'Not found', message: 'Category not found' });
        }
        next(err);
    }
};
