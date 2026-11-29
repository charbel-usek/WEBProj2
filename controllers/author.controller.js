const Author = require('../models/author.model');
const Book = require('../models/book.model');

// LIST
exports.listAuthors = async (req, res, next) => {
    try {
        const authors = await Author.find();
        res.render('authors/index', { authors });
    } catch (err) {
        next(err);
    }
};

// NEW FORM
exports.newAuthorForm = (req, res) => {
    res.render('authors/new', { author: {}, error: null });
};

// CREATE
exports.createAuthor = async (req, res) => {
    try {
        const author = await Author.create({
            name: req.body.name,
            nationality: req.body.nationality,
            birthYear: req.body.birthYear
        });
        res.redirect('/authors/' + author._id);
    } catch (err) {
        let message = err.message;
        // 11000 is MongoDB's duplicate key error (author names are unique)
        if (err.code === 11000) {
            message = 'An author with that name already exists';
        }
        // Show the form again with the error and what was typed
        res.status(400).render('authors/new', { author: req.body, error: message });
    }
};

// SHOW (one-to-many: the author and all of their books)
exports.showAuthor = async (req, res, next) => {
    try {
        const author = await Author.findById(req.params.id);
        if (!author) {
            return res.status(404).render('error', { title: 'Not found', message: 'Author not found' });
        }
        // The link is stored on Book, so we search the books by their author field
        const books = await Book.find({ author: author._id });
        res.render('authors/show', { author, books, error: null });
    } catch (err) {
        // CastError: the id in the URL is not a valid ObjectId
        if (err.name === 'CastError') {
            return res.status(404).render('error', { title: 'Not found', message: 'Author not found' });
        }
        next(err);
    }
};

// EDIT FORM
exports.editAuthorForm = async (req, res, next) => {
    try {
        const author = await Author.findById(req.params.id);
        if (!author) {
            return res.status(404).render('error', { title: 'Not found', message: 'Author not found' });
        }
        res.render('authors/edit', { author, error: null });
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(404).render('error', { title: 'Not found', message: 'Author not found' });
        }
        next(err);
    }
};

// UPDATE
exports.updateAuthor = async (req, res) => {
    try {
        const author = await Author.findById(req.params.id);
        if (!author) {
            return res.status(404).render('error', { title: 'Not found', message: 'Author not found' });
        }
        author.name = req.body.name;
        author.nationality = req.body.nationality;
        author.birthYear = req.body.birthYear;
        // save() runs the schema validators (required, min) before writing
        await author.save();
        res.redirect('/authors/' + author._id);
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(404).render('error', { title: 'Not found', message: 'Author not found' });
        }
        let message = err.message;
        if (err.code === 11000) {
            message = 'An author with that name already exists';
        }
        res.status(400).render('authors/edit', {
            author: {
                _id: req.params.id,
                name: req.body.name,
                nationality: req.body.nationality,
                birthYear: req.body.birthYear
            },
            error: message
        });
    }
};

// DELETE
exports.deleteAuthor = async (req, res, next) => {
    try {
        const author = await Author.findById(req.params.id);
        if (!author) {
            return res.status(404).render('error', { title: 'Not found', message: 'Author not found' });
        }
        // An author who still has books can't be deleted, or those books would point to nothing
        const books = await Book.find({ author: author._id });
        if (books.length > 0) {
            return res.status(400).render('authors/show', {
                author,
                books,
                error: 'Cannot delete an author who still has books'
            });
        }
        await Author.findByIdAndDelete(author._id);
        res.redirect('/authors');
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(404).render('error', { title: 'Not found', message: 'Author not found' });
        }
        next(err);
    }
};
