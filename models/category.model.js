const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true, unique: true },
        description: { type: String, trim: true },
        // Many-to-many: the _ids of the books in this category (Book.categories holds the other side)
        books: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Book' }]
    },
    { timestamps: true }
);

module.exports = mongoose.model('Category', categorySchema);
