const Book = require('../models/book.model');
const Author = require('../models/author.model');
const Category = require('../models/category.model');

// LIST
exports.listBooks = async (req, res, next) => {
    try {
        // populate() replaces the stored _ids with the real author and category documents
        const books = await Book.find().populate('author').populate('categories');
        res.render('books/index', { books });
    } catch (err) {
        next(err);
    }
};

// NEW FORM
exports.newBookForm = async (req, res, next) => {
    try {
        // Fill the author <select> and the category checkboxes
        const authors = await Author.find();
        const categories = await Category.find();
        res.render('books/new', { book: {}, authors, categories, error: null });
    } catch (err) {
        next(err);
    }
};

// CREATE
exports.createBook = async (req, res) => {
    // One ticked checkbox arrives as a string, several as an array, and none as undefined,
    // so we always turn it into an array
    let categoryIds = req.body.categories || [];
    if (!Array.isArray(categoryIds)) {
        categoryIds = [categoryIds];
    }
    try {
        // One-to-many: the chosen author must exist
        const author = await Author.findById(req.body.author);
        if (!author) {
            // throw jumps to the catch block below, which shows the form again with this message
            throw new Error('Please choose an existing author');
        }
        // Many-to-many: every ticked category must exist
        for (const categoryId of categoryIds) {
            const category = await Category.findById(categoryId);
            if (!category) {
                throw new Error('One of the chosen categories does not exist');
            }
        }

        const book = await Book.create({
            title: req.body.title,
            publishedYear: req.body.publishedYear,
            pages: req.body.pages,
            author: req.body.author,
            categories: categoryIds
        });

        // Other side of the many-to-many: add the book to each of its categories
        for (const categoryId of categoryIds) {
            const category = await Category.findById(categoryId);
            category.books.push(book._id);
            await category.save();
        }

        res.redirect('/books/' + book._id);
    } catch (err) {
        // Show the form again with the error and what was typed
        const authors = await Author.find();
        const categories = await Category.find();
        res.status(400).render('books/new', {
            book: {
                title: req.body.title,
                publishedYear: req.body.publishedYear,
                pages: req.body.pages,
                author: req.body.author,
                categories: categoryIds
            },
            authors,
            categories,
            error: err.message
        });
    }
};

// SHOW
exports.showBook = async (req, res, next) => {
    try {
        const book = await Book.findById(req.params.id).populate('author').populate('categories');
        if (!book) {
            return res.status(404).render('error', { title: 'Not found', message: 'Book not found' });
        }
        res.render('books/show', { book });
    } catch (err) {
        // CastError: the id in the URL is not a valid ObjectId
        if (err.name === 'CastError') {
            return res.status(404).render('error', { title: 'Not found', message: 'Book not found' });
        }
        next(err);
    }
};

// EDIT FORM
exports.editBookForm = async (req, res, next) => {
    try {
        const book = await Book.findById(req.params.id);
        if (!book) {
            return res.status(404).render('error', { title: 'Not found', message: 'Book not found' });
        }
        const authors = await Author.find();
        const categories = await Category.find();
        res.render('books/edit', { book, authors, categories, error: null });
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(404).render('error', { title: 'Not found', message: 'Book not found' });
        }
        next(err);
    }
};

// UPDATE
exports.updateBook = async (req, res) => {
    // Same checkbox rule as in createBook
    let categoryIds = req.body.categories || [];
    if (!Array.isArray(categoryIds)) {
        categoryIds = [categoryIds];
    }
    try {
        const book = await Book.findById(req.params.id);
        if (!book) {
            return res.status(404).render('error', { title: 'Not found', message: 'Book not found' });
        }
        const author = await Author.findById(req.body.author);
        if (!author) {
            throw new Error('Please choose an existing author');
        }
        for (const categoryId of categoryIds) {
            const category = await Category.findById(categoryId);
            if (!category) {
                throw new Error('One of the chosen categories does not exist');
            }
        }

        // Save the book first: save() runs the validators, so if a field is wrong
        // we stop here before any category has been changed
        book.title = req.body.title;
        book.publishedYear = req.body.publishedYear;
        book.pages = req.body.pages;
        book.author = req.body.author;
        book.categories = categoryIds;
        await book.save();

        // Other side of the many-to-many: remove the book from every category that lists it...
        const oldCategories = await Category.find({ books: book._id });
        for (const category of oldCategories) {
            category.books = category.books.filter((id) => id.toString() !== book._id.toString());
            await category.save();
        }
        // ...then add it to each category it belongs to now
        for (const categoryId of categoryIds) {
            const category = await Category.findById(categoryId);
            category.books.push(book._id);
            await category.save();
        }

        res.redirect('/books/' + book._id);
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(404).render('error', { title: 'Not found', message: 'Book not found' });
        }
        const authors = await Author.find();
        const categories = await Category.find();
        res.status(400).render('books/edit', {
            book: {
                _id: req.params.id,
                title: req.body.title,
                publishedYear: req.body.publishedYear,
                pages: req.body.pages,
                author: req.body.author,
                categories: categoryIds
            },
            authors,
            categories,
            error: err.message
        });
    }
};

// DELETE
exports.deleteBook = async (req, res, next) => {
    try {
        const book = await Book.findById(req.params.id);
        if (!book) {
            return res.status(404).render('error', { title: 'Not found', message: 'Book not found' });
        }
        // Remove the book from each of its categories so no category points to a deleted book
        for (const categoryId of book.categories) {
            const category = await Category.findById(categoryId);
            if (category) {
                category.books = category.books.filter((id) => id.toString() !== book._id.toString());
                await category.save();
            }
        }
        await Book.findByIdAndDelete(book._id);
        res.redirect('/books');
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(404).render('error', { title: 'Not found', message: 'Book not found' });
        }
        next(err);
    }
};

// MANAGE CATEGORIES PAGE (many-to-many)
exports.categoriesPage = async (req, res, next) => {
    try {
        const book = await Book.findById(req.params.id).populate('categories');
        if (!book) {
            return res.status(404).render('error', { title: 'Not found', message: 'Book not found' });
        }
        // The categories the book is not in yet, for the "Add" <select>
        const allCategories = await Category.find();
        const currentIds = book.categories.map((category) => category._id.toString());
        const otherCategories = allCategories.filter((category) => !currentIds.includes(category._id.toString()));
        res.render('books/categories', { book, otherCategories });
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(404).render('error', { title: 'Not found', message: 'Book not found' });
        }
        next(err);
    }
};

// ADD A CATEGORY TO A BOOK
exports.addCategory = async (req, res, next) => {
    try {
        const book = await Book.findById(req.params.id);
        if (!book) {
            return res.status(404).render('error', { title: 'Not found', message: 'Book not found' });
        }
        const category = await Category.findById(req.body.categoryId);
        if (!category) {
            return res.status(404).render('error', { title: 'Not found', message: 'Category not found' });
        }

        // Push each _id into the other document's array, only if it is not there yet (no duplicates)
        const bookHasCategory = book.categories.map((id) => id.toString()).includes(category._id.toString());
        if (!bookHasCategory) {
            book.categories.push(category._id);
        }
        const categoryHasBook = category.books.map((id) => id.toString()).includes(book._id.toString());
        if (!categoryHasBook) {
            category.books.push(book._id);
        }

        // Save BOTH documents so both sides show the same relationship
        await book.save();
        await category.save();
        res.redirect('/books/' + book._id + '/categories');
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(404).render('error', { title: 'Not found', message: 'Not found' });
        }
        next(err);
    }
};

// REMOVE A CATEGORY FROM A BOOK
exports.removeCategory = async (req, res, next) => {
    try {
        const book = await Book.findById(req.params.id);
        if (!book) {
            return res.status(404).render('error', { title: 'Not found', message: 'Book not found' });
        }
        const category = await Category.findById(req.params.categoryId);
        if (!category) {
            return res.status(404).render('error', { title: 'Not found', message: 'Category not found' });
        }

        // Keep every _id except the one we are removing, on both sides
        book.categories = book.categories.filter((id) => id.toString() !== category._id.toString());
        category.books = category.books.filter((id) => id.toString() !== book._id.toString());

        // Save BOTH documents so both sides show the same relationship
        await book.save();
        await category.save();
        res.redirect('/books/' + book._id + '/categories');
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(404).render('error', { title: 'Not found', message: 'Not found' });
        }
        next(err);
    }
};
