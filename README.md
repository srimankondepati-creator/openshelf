# OpenShelf

OpenShelf is a student founded digital library in Ashburn, Virginia. This GitHub Pages site is the main public site.

It lists 1426 legally free books:

- Kids: 322
- Middle School: 358
- Young Adult: 371
- Adult: 375

OpenShelf is online only. It does not accept physical book donations. It is not a registered nonprofit.

## Features

- Search by title, author, genre, age group, or source
- Age group and genre filters
- Sorting by title, author, and publication year
- Book detail modal with source, rights, license, and cover credit
- My Shelf saved books using browser localStorage
- Kids and Teens shelf with 1051 books
- Responsive layout for phones, tablets, and computers

My Shelf is saved only in the reader browser. There are no accounts, uploads, payments, or student profiles.

## Files

- `index.html` home page
- `catalog.html` full 1426 book catalog
- `kids.html` Kids, Middle School, and Young Adult catalog
- `about.html`, `donate.html`, `contact.html`, `copyright.html`, `privacy.html`
- `books.json` book data for all 1426 published books
- `styles.css` site design
- `app.js` search, filters, shelves, modal, and My Shelf

## Publish on GitHub Pages

1. Upload every site file to the repository root.
2. Open repository Settings, then Pages.
3. Under Build and deployment, choose Deploy from a branch.
4. Choose branch `main` and folder `/ (root)`, then Save.
5. Wait for GitHub to publish the site.

Adding a book means checking the exact edition, real cover, rights basis, and license first, then adding the verified record to `books.json`.
