const mongoose = require('mongoose');

const bookSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        publishedYear: { type: Number, min: 0 },
        pages: { type: Number, min: 1 },
        // One-to-many: each book stores the _id of its one author (the author stores nothing)
        author: { type: mongoose.Schema.Types.ObjectId, ref: 'Author', required: true, index: true },
        // Many-to-many: the _ids of this book's categories (Category.books holds the other side)
        categories: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category' }]
    },
    { timestamps: true }
);

module.exports = mongoose.model('Book', bookSchema);
