const jwt = require('jsonwebtoken');

// Checks that the visitor is logged in (has a valid JWT in the "token" cookie)
exports.authMiddleware = (req, res, next) => {
    const token = req.cookies.token;
    if (!token) {
        return res.redirect('/login');
    }
    try {
        // Throws if the token was changed (bad signature) or has expired
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        // res.locals is available in every view, so the header can show the username and role
        res.locals.user = decoded;
        next();
    } catch (err) {
        res.clearCookie('token');
        res.redirect('/login');
    }
};

// Checks that the logged-in user has the given role; use it after authMiddleware
exports.authorize = (role) => {
    return (req, res, next) => {
        if (req.user.role !== role) {
            return res.status(403).render('error', {
                title: 'Forbidden',
                message: 'You do not have permission to do this.'
            });
        }
        next();
    };
};
