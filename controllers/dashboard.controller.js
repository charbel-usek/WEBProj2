const Author = require('../models/author.model');
const Book = require('../models/book.model');
const Category = require('../models/category.model');
const User = require('../models/user.model');

// DASHBOARD
exports.showDashboard = async (req, res, next) => {
    try {
        const authorCount = await Author.countDocuments();
        const bookCount = await Book.countDocuments();
        const categoryCount = await Category.countDocuments();
        // Only admins see how many users there are
        let userCount = null;
        if (req.user.role === 'admin') {
            userCount = await User.countDocuments();
        }
        res.render('dashboard', { authorCount, bookCount, categoryCount, userCount });
    } catch (err) {
        next(err);
    }
};
