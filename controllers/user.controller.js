const User = require('../models/user.model');

// LIST
exports.listUsers = async (req, res, next) => {
    try {
        // The view shows username, email, role and date only, never the password hash
        const users = await User.find();
        res.render('users/index', { users, error: null });
    } catch (err) {
        next(err);
    }
};

// EDIT FORM (change the role)
exports.editUserForm = async (req, res, next) => {
    try {
        // An admin can't change their own role, so there is always at least one admin
        if (req.params.id === req.user.userId) {
            const users = await User.find();
            return res.status(400).render('users/index', { users, error: 'You cannot change your own role.' });
        }
        // Called "account" (not "user") because "user" in the views is the logged-in person
        const account = await User.findById(req.params.id);
        if (!account) {
            return res.status(404).render('error', { title: 'Not found', message: 'User not found' });
        }
        res.render('users/edit', { account, error: null });
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(404).render('error', { title: 'Not found', message: 'User not found' });
        }
        next(err);
    }
};

// UPDATE (only the role can change)
exports.updateUser = async (req, res, next) => {
    try {
        if (req.params.id === req.user.userId) {
            const users = await User.find();
            return res.status(400).render('users/index', { users, error: 'You cannot change your own role.' });
        }
        const account = await User.findById(req.params.id);
        if (!account) {
            return res.status(404).render('error', { title: 'Not found', message: 'User not found' });
        }
        account.role = req.body.role;
        // save() checks the enum: the role must be 'user' or 'admin'
        await account.save();
        res.redirect('/users');
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(404).render('error', { title: 'Not found', message: 'User not found' });
        }
        if (err.name === 'ValidationError') {
            const account = await User.findById(req.params.id);
            return res.status(400).render('users/edit', { account, error: err.message });
        }
        next(err);
    }
};

// DELETE
exports.deleteUser = async (req, res, next) => {
    try {
        // An admin can't delete their own account, so there is always at least one admin
        if (req.params.id === req.user.userId) {
            const users = await User.find();
            return res.status(400).render('users/index', { users, error: 'You cannot delete your own account.' });
        }
        const account = await User.findByIdAndDelete(req.params.id);
        if (!account) {
            return res.status(404).render('error', { title: 'Not found', message: 'User not found' });
        }
        res.redirect('/users');
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(404).render('error', { title: 'Not found', message: 'User not found' });
        }
        next(err);
    }
};
