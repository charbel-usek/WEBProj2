# Library Management Dashboard

**CSC456 – Advanced Web Programming · Project 2**

A full-stack, server-rendered web application for managing a small library: authors, books and categories. It is built with **Node.js, Express, MongoDB (Mongoose) and EJS** following the **MVC** pattern. People register and log in; passwords are hashed with **bcrypt**, logins are kept with a **JWT** stored in an httpOnly cookie, and **roles** decide what each person may do. It is deployed on **Render** with **MongoDB Atlas**, and a **GitHub Actions** pipeline redeploys it on every push to `main`.

Every route renders an EJS page or redirects. There is no JSON API.

| Part | Technology |
| --- | --- |
| Server | Node.js + Express 5 |
| Database | MongoDB + Mongoose (local in development, MongoDB Atlas in production) |
| Views | EJS templates + one CSS file |
| Authentication | bcrypt (password hashing), jsonwebtoken (JWT), cookie-parser |
| Protection | role middleware, express-rate-limit on login / register |
| Configuration | dotenv (`.env` file) |
| Hosting / CI-CD | Render + GitHub Actions (Render Deploy Hook) |

---

## Folder structure (MVC)

```
library-dashboard/
├── server.js            App setup: settings, middleware, routes, 404 / error handlers, database connection
├── seed.js              Fills the database with demo users, authors, categories and books
├── models/              Mongoose schemas (the "M"): Author, Book, Category, User
├── views/               EJS templates (the "V"): one page per screen, plus header / footer partials
├── controllers/         The logic (the "C"): read the request, use the models, render a view or redirect
├── routes/              Map each URL + method to a controller function, with the right middleware
├── middleware/          auth.js: authMiddleware (logged in?) and authorize(role) (allowed?)
├── public/              Static files served as-is (styles.css)
├── .github/workflows/   deploy.yml: the CI/CD pipeline
├── .env.example         The settings the app needs, with placeholder values (copy it to .env)
├── DEPLOYMENT.md        Step-by-step guide: Atlas, GitHub, Render, the pipeline
└── EXPLANATION.md       Study notes for the oral exam
```

---

## Data model

| Author | | Book | | Category | | User | |
| --- | --- | --- | --- | --- | --- | --- | --- |
| name | String, required, unique | title | String, required | name | String, required, unique | username | String, required, unique, min 3 chars |
| nationality | String | publishedYear | Number, min 0 | description | String | email | String, required, unique, lowercase, valid format |
| birthYear | Number, min 0 | pages | Number, min 1 | books | [ObjectId → Book] | password | String (bcrypt hash) |
| | | author | ObjectId → Author, required | | | role | `user` or `admin` (default `user`) |
| | | categories | [ObjectId → Category] | | | | |

All four models use `{ timestamps: true }` (`createdAt`, `updatedAt`).

**One-to-many: Author → Books.** An author writes many books; a book has one author. The link is stored only on the book (`Book.author`). The author's page finds their books with `Book.find({ author: id })`. An author who still has books cannot be deleted.

**Many-to-many: Book ↔ Category.** A book can be in many categories and a category holds many books. The link is stored on both sides (`Book.categories` and `Category.books`), like the course's Student/Course example. Every change updates **both** documents with `push` + `save()` or `filter` + `save()`: creating, editing and deleting a book, deleting a category, and the **Manage categories** page (`/books/:id/categories`).

---

## Roles

| Feature | user | admin |
| --- | --- | --- |
| Register, log in, log out | ✅ | ✅ |
| Dashboard, lists and details of authors, books, categories | ✅ view only | ✅ |
| Create / edit / delete authors, books, categories | ❌ 403 | ✅ |
| Manage a book's categories (many-to-many page) | ❌ 403 | ✅ |
| Users page: list users, change a role, delete a user | ❌ 403 | ✅ |

- Registration always creates a `user`. The form has no role field, and the server never reads a role from it.
- The first admin is created by `npm run seed` from `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` in `.env`.
- An admin cannot change their own role or delete themselves, so there is always an admin.
- Admin-only buttons are hidden from normal users, but the real protection is the `authorize('admin')` middleware on every admin route.

---

## Run it locally

1. Install **Node.js 20 or newer** (https://nodejs.org) and **MongoDB Community Server** (https://www.mongodb.com/try/download/community). On Windows keep "Install MongoD as a Service" checked so MongoDB runs on `localhost:27017`.
2. Install the packages inside the `library-dashboard` folder:
   ```
   npm install
   ```
3. Create your `.env` from the example:
   ```
   copy .env.example .env          (Windows cmd)
   Copy-Item .env.example .env     (PowerShell)
   cp .env.example .env            (macOS / Linux)
   ```
   Then edit `.env`: put a long random `JWT_SECRET` (generate one with
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) and choose an `ADMIN_PASSWORD`.
4. **Seed the database before starting the server:**
   ```
   npm run seed
   ```
5. Start the server:
   ```
   node server.js
   ```
   (`npm start` does the same. With nodemon installed globally, `nodemon server.js` restarts on every change.) You should see:
   ```
   ◇ injected env (6) from .env
   Connected to MongoDB
   Server running on http://localhost:3000
   ```
6. Open **http://localhost:3000**.

**Re-seeding:** `npm run seed` empties the database with `dropDatabase()`, which also removes the unique indexes (unique names and emails). Mongoose rebuilds them when the server starts, so **restart the server after every re-seed**.

### Demo accounts (after `npm run seed`)

| Role | Email | Password |
| --- | --- | --- |
| admin | the `ADMIN_EMAIL` from `.env` (default `admin@library.com`) | the `ADMIN_PASSWORD` from `.env` |
| user | `user@library.com` | `user123` |

The login form allows **10 attempts per 15 minutes** per IP address (login and register together). If you hit the limit while testing, wait or restart the server.

---

## Deployment

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for MongoDB Atlas, GitHub, Render, the deploy hook secret and how to test the pipeline.

## Submission

**`SUBMISSION.txt` contains the Atlas connection string with a password, so it must never be committed to the public repository.** It is listed in `.gitignore`. Fill it in and submit it separately on eLearning.

To zip the project without `node_modules` (recreated by `npm install`) and without your secrets:

- **Windows Explorer:** copy the `library-dashboard` folder, delete `node_modules`, `.env` and `SUBMISSION.txt` from the copy, then right-click it → **Send to → Compressed (zipped) folder**.
- **PowerShell** (inside `library-dashboard`; creates `library-dashboard.zip` next to the folder):
  ```powershell
  Get-ChildItem -Force | Where-Object { $_.Name -notin @('node_modules', '.env', 'SUBMISSION.txt', '.git') } | Compress-Archive -DestinationPath ..\library-dashboard.zip -Force
  ```

Include `.env` only if your instructor explicitly asks for it.
