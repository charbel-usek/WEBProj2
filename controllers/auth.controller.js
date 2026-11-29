const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/user.model');

// SHOW REGISTER FORM
exports.registerForm = (req, res) => {
    // Already logged in: go straight to the dashboard
    if (req.cookies.token) {
        return res.redirect('/dashboard');
    }
    res.render('auth/register', { error: null, username: '', email: '' });
};

// REGISTER
exports.register = async (req, res) => {
    const { username, email, password } = req.body;
    try {
        if (!username || !email || !password) {
            return res.status(400).render('auth/register', { error: 'All fields are required', username, email });
        }
        if (password.length < 6) {
            return res.status(400).render('auth/register', { error: 'Password must be at least 6 characters', username, email });
        }
        // Store only the bcrypt hash (10 salt rounds), never the password itself
        const hashed = await bcrypt.hash(password, 10);
        // The role is never taken from req.body, so every new account is a normal 'user'
        await User.create({ username, email, password: hashed });
        res.redirect('/login?registered=1');
    } catch (err) {
        let message = err.message;
        // 11000 is MongoDB's duplicate key error (username and email are unique)
        if (err.code === 11000) {
            message = 'That username or email is already registered';
        }
        // Show the form again with what was typed (never the password)
        res.status(400).render('auth/register', { error: message, username, email });
    }
};

// SHOW LOGIN FORM
exports.loginForm = (req, res) => {
    if (req.cookies.token) {
        return res.redirect('/dashboard');
    }
    let success = null;
    if (req.query.registered) {
        success = 'Account created, please log in';
    }
    res.render('auth/login', { error: null, success, email: '' });
};

// LOGIN
exports.login = async (req, res, next) => {
    const { email, password } = req.body;
    try {
        // The same message whether the email or the password is wrong,
        // so nobody can find out which emails have an account
        if (!email || !password) {
            return res.status(400).render('auth/login', { error: 'Invalid credentials', success: null, email });
        }
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(400).render('auth/login', { error: 'Invalid credentials', success: null, email });
        }
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).render('auth/login', { error: 'Invalid credentials', success: null, email });
        }

        // The role is inside the token because authorize() checks req.user.role
        const token = jwt.sign(
            { userId: user._id, role: user.role, username: user.username },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

        // httpOnly: page JavaScript cannot read the cookie
        // secure: only sent over HTTPS (on Render, where NODE_ENV is production)
        // sameSite 'lax': not sent with forms posted from other websites
        // maxAge: 1 hour, the same as the JWT expiry
        res.cookie('token', token, {
            httpOnly: true,
            sameSite: 'lax',
            secure: process.env.NODE_ENV === 'production',
            maxAge: 60 * 60 * 1000
        });
        res.redirect('/dashboard');
    } catch (err) {
        next(err);
    }
};

// LOGOUT
exports.logout = (req, res) => {
    // The server keeps no list of tokens, so logging out means deleting the cookie that holds the JWT
    res.clearCookie('token');
    res.redirect('/login');
};
