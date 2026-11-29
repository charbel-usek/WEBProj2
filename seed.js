// Fills the database with demo data. Run it BEFORE starting the server: npm run seed
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const Author = require('./models/author.model');
const Book = require('./models/book.model');
const Category = require('./models/category.model');
const User = require('./models/user.model');

async function main() {
    try {
        if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
            console.error('Missing ADMIN_USERNAME, ADMIN_EMAIL or ADMIN_PASSWORD in .env');
            return;
        }

        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB');

        // Clear only the app's collections; Atlas read/write users cannot drop the database.
        await Promise.all([
            Book.deleteMany({}),
            Category.deleteMany({}),
            Author.deleteMany({}),
            User.deleteMany({})
        ]);

        // Users: the first admin comes from .env, plus a normal user to demo the 'user' role
        const adminHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);
        await User.create({
            username: process.env.ADMIN_USERNAME,
            email: process.env.ADMIN_EMAIL,
            password: adminHash,
            role: 'admin'
        });
        const userHash = await bcrypt.hash('user123', 10);
        await User.create({ username: 'reader', email: 'user@library.com', password: userHash });

        // Authors
        const orwell = await Author.create({ name: 'George Orwell', nationality: 'British', birthYear: 1903 });
        const rowling = await Author.create({ name: 'J.K. Rowling', nationality: 'British', birthYear: 1965 });
        const marquez = await Author.create({ name: 'Gabriel Garcia Marquez', nationality: 'Colombian', birthYear: 1927 });

        // Categories
        const fiction = await Category.create({ name: 'Fiction', description: 'Novels and stories from the imagination' });
        const dystopian = await Category.create({ name: 'Dystopian', description: 'Stories about controlled or broken societies' });
        const fantasy = await Category.create({ name: 'Fantasy', description: 'Magic, wizards and other worlds' });
        const classics = await Category.create({ name: 'Classics', description: 'Books still read decades later' });

        // Books: author is the one-to-many link, categories is the book's side of the many-to-many
        const book1984 = await Book.create({ title: '1984', publishedYear: 1949, pages: 328, author: orwell._id, categories: [fiction._id, dystopian._id, classics._id] });
        const animalFarm = await Book.create({ title: 'Animal Farm', publishedYear: 1945, pages: 112, author: orwell._id, categories: [fiction._id, classics._id] });
        const stone = await Book.create({ title: "Harry Potter and the Philosopher's Stone", publishedYear: 1997, pages: 223, author: rowling._id, categories: [fiction._id, fantasy._id] });
        const chamber = await Book.create({ title: 'Harry Potter and the Chamber of Secrets', publishedYear: 1998, pages: 251, author: rowling._id, categories: [fantasy._id] });
        const solitude = await Book.create({ title: 'One Hundred Years of Solitude', publishedYear: 1967, pages: 417, author: marquez._id, categories: [fiction._id, classics._id] });
        const cholera = await Book.create({ title: 'Love in the Time of Cholera', publishedYear: 1985, pages: 348, author: marquez._id, categories: [fiction._id] });

        // Category side of the many-to-many: push the book _ids and save each category
        fiction.books.push(book1984._id, animalFarm._id, stone._id, solitude._id, cholera._id);
        dystopian.books.push(book1984._id);
        fantasy.books.push(stone._id, chamber._id);
        classics.books.push(book1984._id, animalFarm._id, solitude._id);
        await fiction.save();
        await dystopian.save();
        await fantasy.save();
        await classics.save();

        console.log('Created 2 users, 3 authors, 4 categories and 6 books');
        console.log('Demo logins:');
        console.log(`  admin: ${process.env.ADMIN_EMAIL} (password from .env)`);
        console.log('  user:  user@library.com / user123');
    } catch (err) {
        console.error(err);
    } finally {
        await mongoose.disconnect();
    }
}

main();
