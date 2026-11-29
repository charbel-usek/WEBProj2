const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const authController = require('../controllers/auth.controller');

// At most 10 login / register attempts per 15 minutes from the same IP address,
// which slows down anyone trying to guess passwords
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    handler: (req, res) => {
        res.status(429).render('error', {
            title: 'Too many attempts',
            message: 'Too many login or register attempts. Please wait 15 minutes and try again.'
        });
    }
});

router.get('/register', authController.registerForm);
router.post('/register', authLimiter, authController.register);
router.get('/login', authController.loginForm);
router.post('/login', authLimiter, authController.login);
router.post('/logout', authController.logout);

module.exports = router;
