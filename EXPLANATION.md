# Study Notes: How the Library Dashboard Works

Plain-English notes for the oral exam, in the course's terms (Chapter 4 "Full MVC Example", Chapter 5 authentication slides). Read them next to the code.

---

## 1. Architecture in one picture

```
Browser ──HTTP──▶ server.js (middleware) ──▶ router ──▶ [authMiddleware] ──▶ [authorize('admin')] ──▶ controller ──▶ model ──▶ MongoDB
   ▲                                                                                                        │
   └──────────────────────────── HTML page (res.render) or redirect (res.redirect) ◀─────────────────────────┘
```

- It is a **server-rendered** app: the server builds every HTML page with EJS and sends it. The browser only shows pages and submits forms.
- **One database**: MongoDB (local in development, MongoDB Atlas in production).
- **No JSON API**: every route answers with `res.render(...)` or `res.redirect(...)`.

---

## 2. MVC: what lives where, and why

| Folder | Role | Example |
| --- | --- | --- |
| `models/` | **M**odel: the shape of the data and its rules (Mongoose schemas). The only code that knows about MongoDB documents. | `book.model.js`: `title` is required, `author` is a reference to Author |
| `views/` | **V**iew: what the user sees. EJS templates that turn data into HTML. No database code. | `views/books/index.ejs` loops over `books` and builds a table |
| `controllers/` | **C**ontroller: the logic for one request. Reads `req`, uses the models, then renders a view or redirects. | `bookController.createBook` checks the author exists, creates the book, updates the categories |
| `routes/` | Connects a URL + HTTP method to a controller function, with middleware in front. No logic. | `router.post('/new', authMiddleware, authorize('admin'), bookController.createBook)` |
| `middleware/` | Code that runs **before** controllers on many routes. | `authMiddleware` (logged in?), `authorize('admin')` (allowed?) |
| `public/` | Static files sent as-is by `express.static('public')`. | `styles.css` |

**Why MVC?** Each part has one job, so files stay short and changes stay local. You can restyle a page without touching the database code, and change a rule in a schema without touching the HTML.

**Views folders and includes.** `res.render('books/index', ...)` means `views/books/index.ejs`. Every page starts with `<%- include('partials/header', { title }) %>` (or `'../partials/header'` from inside a subfolder: include paths are relative to the current file) and ends with the footer partial. `<%- %>` is used only for `include`, because the partial is our own trusted HTML.

---

## 3. Request flows

### 3.1 Register
1. `GET /register` → `authController.registerForm` renders `auth/register.ejs`. If a `token` cookie already exists, it redirects to `/dashboard` instead.
2. The person submits the form → `POST /register`.
3. `express.urlencoded()` puts the form fields in `req.body`.
4. The **rate limiter** counts the attempt (max 10 per 15 minutes per IP).
5. `authController.register`:
   - all fields present? password at least 6 characters? Otherwise re-render the form with an error and the typed username / email (never the password).
   - `bcrypt.hash(password, 10)` makes the hash.
   - `User.create({ username, email, password: hashed })`. **No role**, so the schema default `'user'` applies. A `role=admin` sneaked into the form is simply never read.
   - Mongoose validates (`minlength`, `match` for the email, `unique`). A duplicate gives MongoDB error code 11000 → friendly message "That username or email is already registered".
   - Success → `res.redirect('/login?registered=1')`, and the login page shows "Account created, please log in".

### 3.2 Login
1. `POST /login` → rate limiter → `authController.login`.
2. `User.findOne({ email })`. Mongoose applies the schema's `lowercase` and `trim` to the search value too, so `USER@Library.com` still matches.
3. No user, or `bcrypt.compare(password, user.password)` is false → status 400 and the **same** message, `Invalid credentials`.
4. Correct → `jwt.sign({ userId, role, username }, JWT_SECRET, { expiresIn: '1h' })`.
5. `res.cookie('token', token, { httpOnly, sameSite: 'lax', secure, maxAge: 1 hour })` → redirect to `/dashboard`.

### 3.3 Opening a protected page (e.g. `GET /books`)
1. `book.routes.js`: `router.get('/', authMiddleware, bookController.listBooks)`.
2. `authMiddleware` reads `req.cookies.token` (cookie-parser filled `req.cookies`).
   - No cookie → `res.redirect('/login')`.
   - `jwt.verify(token, JWT_SECRET)` throws if the signature is wrong or the token expired → `res.clearCookie('token')` and redirect to `/login`.
   - Valid → `req.user = decoded` and `res.locals.user = decoded` → `next()`.
3. `listBooks` runs `Book.find().populate('author').populate('categories')` and renders `books/index.ejs`. The header partial reads `user` from `res.locals` to show "Logged in as … (user)".

### 3.4 An admin action (e.g. create a book)
1. `POST /books/new` → `authMiddleware` (valid token) → `authorize('admin')`: `req.user.role === 'admin'`, so `next()`.
2. `createBook` checks the author and categories exist, creates the book, pushes the book's `_id` into each category and saves them, then redirects to `/books/<id>`.

### 3.5 A forbidden action by a normal user
1. A user can't see the "New book" button, but types `/books/new` in the address bar, or sends a POST with curl.
2. `authMiddleware` passes (they are logged in). `authorize('admin')` sees `req.user.role === 'user'` → `res.status(403).render('error', { title: 'Forbidden', ... })`.
3. The controller never runs, so nothing changes in the database.

### 3.6 Logout
1. The header's **Logout** is a small `<form method="POST" action="/logout">`. It's a POST (not a link) so another website can't log you out with an image or link.
2. `authController.logout` → `res.clearCookie('token')` → redirect to `/login`. Without the cookie, every protected page redirects to `/login` again.

---

## 4. Security, step by step

| Topic | What we do and why |
| --- | --- |
| **bcrypt** | `bcrypt.hash(password, 10)` turns the password into a one-way hash; you cannot turn it back into the password. bcrypt adds a random **salt** to each password, so two people with the same password get different hashes, and precomputed "rainbow tables" don't work. |
| **Salt rounds 10** | The cost factor: bcrypt repeats its work 2¹⁰ = 1024 times. Slow enough to make guessing millions of passwords expensive, fast enough (~0.1 s) for one login. The rounds and salt are stored inside the hash itself (`$2b$10$...`), which is how `bcrypt.compare` can check a password later. |
| **Passwords never stored or shown** | The database holds only the hash. The register form is re-rendered without the password. The users page shows username, email, role and date, never the hash. |
| **What's in the JWT** | Three parts, `header.payload.signature`. The payload is `{ userId, role, username, iat, exp }`. It is **signed, not encrypted**: anyone can base64-decode and read it, so we never put secrets in it. The signature (HMAC-SHA256 with `JWT_SECRET`) proves the server made it. Change one character and `jwt.verify` fails. |
| **JWT_SECRET** | The key that signs and checks tokens. Whoever knows it can create admin tokens, so it is long and random, lives only in `.env` / Render's environment, and production uses a different one from development. |
| **Expiry** | `expiresIn: '1h'` writes `exp` into the token; `jwt.verify` rejects it after one hour, so a stolen token stops working. |
| **Why a cookie** | The slides send the JWT in an `Authorization` header. Postman can do that, but a browser following links and submitting forms cannot. A cookie is sent automatically by the browser with every request to our site. |
| **httpOnly** | JavaScript in the page cannot read the cookie (`document.cookie` doesn't show it), so even if an XSS bug slipped in, the token couldn't be stolen. |
| **secure** | `secure: process.env.NODE_ENV === 'production'`: on Render the cookie is only sent over HTTPS, so nobody on the network can read it. Locally (`http://localhost`) it's off, otherwise login wouldn't work. |
| **sameSite: 'lax'** | The browser doesn't send the cookie with forms POSTed from other websites (protection against CSRF: a bad site can't make your browser delete a book). It is still sent when you click a normal link to our site. |
| **maxAge** | One hour, the same as the JWT, so the cookie disappears when the token expires. |
| **Logout clears the cookie** | A JWT is **stateless**: the server keeps no list of logged-in users, so it can't "switch off" a token. Logging out means deleting the cookie that holds it. The token itself would still be valid until it expires, which is one reason the expiry is short. |
| **Generic "Invalid credentials"** | If we said "email not found" vs "wrong password", an attacker could find out which emails have accounts. One message for both cases reveals nothing. |
| **Rate limiter** | `express-rate-limit` on `POST /login` and `POST /register`: 10 attempts per 15 minutes per IP, then a friendly 429 page. It makes password guessing very slow. `app.set('trust proxy', 1)` makes `req.ip` the visitor's real IP behind Render's proxy; without it, every visitor would share Render's proxy IP and one person could lock everybody out. |
| **Role never taken from the form** | `register` passes only `username, email, password` to `User.create`. If we passed `req.body`, anyone could add `role=admin` to the form and become admin. |
| **Server checks roles even though buttons are hidden** | Hiding a button is only for a tidy page. Anyone can type a URL or send a POST with curl. `authorize('admin')` on every admin route is the real protection. |
| **`<%= %>` against XSS** | `<%= %>` escapes HTML: `<script>` becomes `&lt;script&gt;` and is shown as text, not run. Every value from the database or the user uses `<%= %>`. |
| **.env and secrets** | `require('dotenv').config()` reads `.env` into `process.env`. `.env` is in `.gitignore`; `.env.example` shows the keys with fake values. On Render the same keys are set in the dashboard. |
| **NoSQL injection** | Login does `findOne({ email })`. Even if someone sent a strange value instead of an email, they would still need the right password, because `bcrypt.compare` always checks it. |

**One trade-off to know:** the role is inside the token, so if an admin changes someone's role or deletes them, that person keeps their old token until it expires (at most 1 hour) or they log out. Stateless JWTs trade this for not needing a session store.

---

## 5. The relationships

### 5.1 One-to-many: Author → Books
- **Stored:** only on the book. `Book.author` is `{ type: ObjectId, ref: 'Author', required: true, index: true }`.
- **Created:** the new/edit book forms have an author `<select>` filled from `Author.find()`. The controller checks `Author.findById(req.body.author)` exists before saving.
- **Shown:** `authors/show.ejs` is the one-to-many page. The controller runs `Book.find({ author: author._id })` and lists the books. `index: true` makes that search fast. On book pages, `.populate('author')` replaces the id with the author's document so we can show the name.
- **Kept valid:** deleting an author who still has books is refused with "Cannot delete an author who still has books", shown on the author's page. Otherwise those books would point to nothing.

### 5.2 Many-to-many: Book ↔ Category (like Student/Course)
- **Stored:** on both sides: `Book.categories` (array of category ids) and `Category.books` (array of book ids). Both must always agree, so **every change edits both documents and saves both**.
- **Add an id:** `doc.array.push(otherId)` then `await doc.save()`.
- **Remove an id:** `doc.array = doc.array.filter((id) => id.toString() !== otherId.toString())` then `await doc.save()`.
- **Why `.toString()`?** ObjectIds are objects; `===` between two objects checks whether they are the same object in memory, not whether they hold the same value. Comparing their strings compares the actual ids.

| Page / action | What the code does |
| --- | --- |
| **New book form** | Category checkboxes from `Category.find()`. |
| **Create book** | Normalise the checkboxes to an array → check the author and every category exist → `Book.create({... categories })` → for each category: `category.books.push(book._id)` + `save()`. |
| **Edit book form** | The current categories are pre-checked (`selectedIds.includes(category._id.toString())`). |
| **Update book** | Check author and categories exist → assign the fields and `book.save()` **first** (if validation fails, nothing else has changed yet) → `Category.find({ books: book._id })` finds every category that lists the book, and `filter` + `save()` removes it from each → for each newly chosen category `push` + `save()`. |
| **Manage categories page** `/books/:id/categories` | Shows the current categories (each with a **Remove** button) and a `<select>` of the ones the book isn't in yet. |
| **Add** `POST /books/:id/categories/add` | Find both (404 if missing); push each id into the other's array **only if it isn't there already** (`map(toString)` + `includes`); save both; redirect back. |
| **Remove** `POST /books/:id/categories/remove/:categoryId` | Find both; filter each id out of the other's array; save both; redirect back. |
| **Delete book** | Remove the book from each of its categories (`filter` + `save`) → `Book.findByIdAndDelete`. |
| **Delete category** | Remove the category from each of its books (`filter` + `save`) → `Category.findByIdAndDelete`. |
| **Create / edit category** | Only `name` and `description` are used, so nobody can change `Category.books` without also changing the books. |
| **Show pages** | `Book.findById().populate('categories')` and `Category.findById().populate('books')`. |

**Checkbox values.** A form sends one value per ticked box. With **one** ticked box, `req.body.categories` is a string (`'abc'`); with **several**, an array (`['abc', 'def']`); with **none**, the field is missing (`undefined`). So:
```js
let categoryIds = req.body.categories || [];
if (!Array.isArray(categoryIds)) {
    categoryIds = [categoryIds];
}
```
After this it is always an array, and `for...of` works.

**Why `for...of`?** We `await` inside the loop. `for (const id of list)` waits for each `await` before moving on; `forEach` does not wait for async callbacks.

---

## 6. Errors and status codes

| Situation | Answer |
| --- | --- |
| Not logged in, or bad / expired token | `302` redirect to `/login` (cookie cleared) |
| Logged in but wrong role | `403` + `error.ejs` "Forbidden" |
| Form invalid (required, min, match, enum) or duplicate name / email | `400` + the **same form** again with the message and the typed values |
| `findById` returns `null`, or the id isn't a valid ObjectId (`CastError`) | `404` + `error.ejs` "Not found" |
| Login / register limit reached | `429` + `error.ejs` "Too many attempts" |
| URL that matches no route | `404` + `error.ejs` "Page not found" (404 middleware) |
| Anything unexpected | controller calls `next(err)` → error middleware logs `err.stack` → `500` "Something went wrong" |

In `createBook` / `updateBook`, `throw new Error('Please choose an existing author')` jumps straight into the `catch` block, which re-renders the form once with the message. That's the same place validation errors from `save()` land.

---

## 7. Deployment and CI/CD

- **MongoDB Atlas** is MongoDB in the cloud. The app uses it through `MONGODB_URI`. We allow `0.0.0.0/0` in Network Access because Render's free instances have no fixed IP; the database user's password still protects it.
- **Render** runs `npm install` then `node server.js`, and sets `PORT` itself (that's why the app listens on `process.env.PORT || 3000`). Secrets (`MONGODB_URI`, `JWT_SECRET`, `NODE_ENV=production`) are set in Render's **Environment** page, not in the code.
- **Deploy Hook:** a secret URL from Render; a POST to it starts a deploy. We store it as the GitHub secret `RENDER_DEPLOY_HOOK_URL`, so it never appears in the code or the logs (GitHub masks secrets).
- **Why Render Auto-Deploy is Off:** otherwise Render would deploy on every push by itself, even broken code, and the GitHub Actions pipeline wouldn't be what deploys. With it off, **only a workflow run whose checks passed** triggers a deploy.

### `.github/workflows/deploy.yml` line by line

| Line(s) | Meaning |
| --- | --- |
| `name: CI/CD - Deploy to Render` | The name shown in the Actions tab. |
| `on: push: branches: [main]` | Run every time commits are pushed to `main`. |
| `jobs: check-and-deploy:` | One job (a list of steps that run in order). |
| `runs-on: ubuntu-latest` | GitHub starts a fresh Ubuntu Linux machine for each run. |
| `uses: actions/checkout@v4` | Download the repository's code onto that machine. |
| `uses: actions/setup-node@v4` with `node-version: 22`, `cache: npm` | Install Node.js 22, and cache npm downloads between runs. |
| `run: npm ci` | Install exactly the versions in `package-lock.json` (clean, repeatable install). |
| `node --check server.js` + the `for file in ...` loop | **CI check:** parse every JS file in `server.js`, `controllers/`, `routes/`, `models/`, `middleware/` without running it. A syntax error fails the step. |
| `run: curl -fsS -X POST "${{ secrets.RENDER_DEPLOY_HOOK_URL }}"` | **CD:** call Render's deploy hook. `-X POST` sends a POST; `-f` makes curl fail on an HTTP error, `-sS` hides the progress bar but shows errors. Runs **only if every earlier step passed**. |

---

## 8. Additions beyond the slides, and why each was needed

| Addition | Why |
| --- | --- |
| **dotenv** | The project needs `.env` files, and the slides already use `process.env.JWT_SECRET`. `require('dotenv').config()` loads `.env` into `process.env` locally; on Render the variables come from the dashboard. It prints one line, `◇ injected env (6) from .env`. |
| **cookie-parser + `res.cookie` / `res.clearCookie`** | A browser can't add an `Authorization` header to normal links and forms, so the JWT travels in an httpOnly cookie. cookie-parser fills `req.cookies` so `authMiddleware` can read `req.cookies.token`. |
| **`res.locals.user`** | Values in `res.locals` are available in every view. Setting it in `authMiddleware` lets the header show the username, role and admin links without passing `user` to every `res.render`. (That's why the edited user on the Users pages is called `account`: a variable named `user` would replace the logged-in user in the header.) |
| **Browser-friendly answers** | No / bad token → redirect to `/login` (not a JSON 401). Wrong role → a rendered 403 page. |
| **Checkbox normalising** | One ticked box is a string, several are an array (section 5.2). |
| **`save()` instead of `findByIdAndUpdate`** | `findById` → assign fields → `save()` runs all schema validators (`required`, `min`, `match`, `enum`) and is what the course uses for documents. `findByIdAndUpdate` skips validators unless you add an option. Empty number fields arrive as `''`, and Mongoose stores them as `null` ("not set") instead of failing. |
| **`app.set('trust proxy', 1)`** | Render puts a proxy in front of the app. This makes `req.ip` the visitor's IP, so the rate limiter counts each visitor separately. |
| **Rate limiter `handler`** | Renders the normal error page with status 429 instead of a plain-text message. |
| **`throw new Error(...)` in the book controller** | Sends author/category problems to the same `catch` that re-renders the form. |
| **`next(err)`** | Passes unexpected errors to the error middleware, which shows the 500 page. |
| **Missing env check in server.js** | `process.exit(1)` with a clear message if `MONGODB_URI` or `JWT_SECRET` is missing, instead of a server that crashes on the first login. |

---

## 9. Fifteen likely interview questions

**1. Explain MVC in your project.**
Models (`models/`) define the data and its rules with Mongoose. Views (`views/`) are EJS templates that produce HTML. Controllers (`controllers/`) handle each request: read input, use models, render a view or redirect. Routes connect URLs to controllers, and middleware runs checks before them.

**2. Why bcrypt and not just storing the password, or hashing it with SHA-256?**
A stored password would be exposed if the database leaked. SHA-256 is designed to be fast, so attackers can test billions of guesses per second. bcrypt is deliberately slow (cost 10 = 1024 rounds) and salted, so every guess costs real time and identical passwords produce different hashes.

**3. How does login work, step by step?**
Find the user by email, compare the typed password with the stored hash using `bcrypt.compare`, and if both pass, sign a JWT with the user id, role and username, put it in an httpOnly cookie, and redirect to the dashboard. Any failure gives "Invalid credentials".

**4. What is inside your JWT, and can a user change their role in it?**
`userId`, `role`, `username`, plus `iat` and `exp`. They can read it (it's only base64), but if they change the role, the signature no longer matches and `jwt.verify` rejects it, because they don't know `JWT_SECRET`.

**5. Why store the token in a cookie, and what do httpOnly, secure and sameSite do?**
Browsers send cookies automatically with links and forms; they can't add an Authorization header. `httpOnly` hides the cookie from JavaScript (XSS can't steal it), `secure` sends it only over HTTPS, and `sameSite: 'lax'` keeps it off forms posted from other websites (CSRF).

**6. What is the difference between authMiddleware and authorize?**
`authMiddleware` is **authentication** (who are you?): it checks the token and sets `req.user`. `authorize('admin')` is **authorization** (what may you do?): it checks `req.user.role` and answers 403 if it doesn't match. authorize runs after authMiddleware because it needs `req.user`.

**7. A normal user knows the URL `/books/new`. What stops them?**
The route is `router.get('/new', authMiddleware, authorize('admin'), ...)`. authorize sees role `user` and returns 403 before the controller runs. Hidden buttons are only cosmetic.

**8. How can nobody register as admin?**
The register form has no role field, and the controller builds the user from `username`, `email` and the hash only. `role` falls back to the schema default `'user'`. The first admin comes from `seed.js`, and more admins can only be made by an admin on the Users page.

**9. Why can't an admin demote or delete themselves?**
Otherwise the last admin could remove their own rights and nobody could manage the app any more. The controller compares `req.params.id` with `req.user.userId` and refuses.

**10. What happens on logout, and is the token really dead?**
The cookie is cleared, so the browser no longer sends the token. Because JWTs are stateless, a copy of the token would stay valid until `exp` (at most 1 hour). That's why the expiry is short.

**11. How do you keep the many-to-many in sync?**
Every change edits both documents: `push` + `save()` to add, `filter` + `save()` to remove, comparing ids with `.toString()`. Create, edit, delete book, delete category, and the Manage categories page all do this. On edit, the book is saved first, so a validation error leaves both sides untouched.

**12. Why does `<%= %>` matter?**
It escapes HTML characters, so a name like `<script>alert(1)</script>` is displayed as text instead of running in other users' browsers (stored XSS). `<%- %>` doesn't escape, so we use it only for our own `include`s.

**13. Explain your CI/CD pipeline.**
I push to `main` → GitHub Actions starts an Ubuntu machine, checks out the code, installs Node 22, runs `npm ci` and `node --check` on every JS file → if all pass, it POSTs to Render's deploy hook (a GitHub secret) → Render pulls the latest commit, runs `npm install` and `node server.js`. Auto-Deploy is off on Render, so deploys only come from successful workflow runs.

**14. Where are the secrets, and how do you keep them out of GitHub?**
Locally in `.env`, which `.gitignore` excludes; on Render in its Environment settings; the deploy hook in GitHub Secrets. The repository has only `.env.example` with placeholders. `SUBMISSION.txt` (with the Atlas password) is also ignored and submitted separately.

**15. What does the rate limiter protect against, and what are its limits?**
Password guessing and mass sign-ups: after 10 login/register attempts in 15 minutes from one IP, the server answers 429. It counts in memory, so a restart resets it, and an attacker with many IPs could spread attempts. bcrypt's slowness and strong passwords are the other layers.

---

## 10. Demo order for the exam

1. Open the live Render URL (wake it a minute early). Log in as **user** (`user@library.com` / `user123`): browse the lists and details, notice there are no Edit/Delete buttons, type `/books/new`, get **403 Forbidden**.
2. Log out → protected pages redirect to `/login`.
3. Register a new account → "Account created, please log in" → log in → it's a `user`.
4. Log in as **admin**: create an author, create a book with two categories, then open both category pages to show the book on **both sides**. Use **Manage categories** to add/remove and show both sides again. Try to delete an author who has books.
5. Users page: change the new account's role; show that you can't change your own.
6. Live redeploy: change the dashboard heading in VS Code → commit → push → GitHub **Actions** (green check) → Render **Events** (deploy from the hook) → reload the site.
7. Do the rate-limit demo **last** (11 wrong logins → 429): it locks that IP out of logging in for 15 minutes.
