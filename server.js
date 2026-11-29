// Load the variables from .env into process.env (on Render they come from the dashboard instead)
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cookieParser = require('cookie-parser');
const authRoutes = require('./routes/auth.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const authorRoutes = require('./routes/author.routes');
const bookRoutes = require('./routes/book.routes');
const categoryRoutes = require('./routes/category.routes');
const userRoutes = require('./routes/user.routes');

// Stop right away if a required setting is missing, instead of starting a broken server
if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
    console.error('Missing MONGODB_URI or JWT_SECRET. Copy .env.example to .env and fill it in.');
    process.exit(1);
}

// Initialize Express app (Render tells the app which port to use through PORT)
const app = express();
const PORT = process.env.PORT || 3000;

// EJS views live in the views folder
app.set('view engine', 'ejs');
app.set('views', './views');

// Render sends every request through its proxy: trust it, so req.ip is the visitor's real IP
// (the rate limiter counts attempts per IP)
app.set('trust proxy', 1);

// Logging middleware: print the method, URL and time of every request
app.use((req, res, next) => {
    console.log(`${req.method} ${req.url} - ${new Date().toISOString()}`);
    next();
});

// Serve public/styles.css, read HTML form data into req.body, and read cookies into req.cookies
app.use(express.static('public'));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Routes
app.get('/', (req, res) => res.redirect('/dashboard'));
app.use('/', authRoutes);
app.use('/dashboard', dashboardRoutes);
app.use('/authors', authorRoutes);
app.use('/books', bookRoutes);
app.use('/categories', categoryRoutes);
app.use('/users', userRoutes);

// 404 middleware: no route above matched the request
app.use((req, res) => {
    res.status(404).render('error', { title: 'Page not found', message: 'The page you asked for does not exist.' });
});

// Error middleware: catches errors that a controller passed on with next(err)
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).render('error', { title: 'Something went wrong', message: 'Something went wrong. Please try again.' });
});

// Connect to MongoDB and start the server if successful
mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => {
        console.log('Connected to MongoDB');
        app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
    })
    .catch((err) => console.error(err));
