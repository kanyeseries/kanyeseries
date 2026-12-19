# Kanye Series

Kanye Series is a mobile-first static storefront and Progressive Web App (PWA) for browsing shoes, electronics, books, and special-order items. The frontend is built with HTML and JavaScript and connects to Firebase for account and store data.

> **Deployment note:** GitHub Pages hosts only the static frontend. It does not deploy Firebase Authentication, Realtime Database rules, or payment services. Treat this as a demo until checkout, payment verification, and inventory operations are secured by a trusted backend.

## Features

- Responsive storefront and product pages
- Customer sign-in, cart, wishlist, profile, order, and special-order pages
- Admin dashboard and product/order management pages
- PWA install prompt, offline fallback, and cached app shell
- Offline snapshots and queued cart/wishlist changes

## Technology

- HTML, CSS, and browser JavaScript
- Tailwind CSS, Bootstrap Icons, Swiper, AOS, and SweetAlert2 via CDNs
- Firebase Authentication and Realtime Database
- `manifest.json` and `service-worker.js` for PWA support

## Run locally

Serve the repository over HTTP; service workers require `localhost` or HTTPS.

```powershell
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Deploy to GitHub Pages

This project is intended for [`kanyeseries/kanyeseries`](https://github.com/kanyeseries/kanyeseries).

1. Push the site files to the repository's `main` branch.
2. In GitHub, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and the `/ (root)` folder, then save.
4. Once Pages finishes deploying, the expected site URL is <https://kanyeseries.github.io/kanyeseries/>.
5. Add `kanyeseries.github.io` to the authorized domains in Firebase Authentication, then test sign-in, password reset, and database access on the deployed site.

The site uses relative asset and service-worker paths so it can be served from the repository subpath. GitHub Pages deployment does not publish Firebase configuration or rules. Deploy and verify `database.rules.json` separately in the correct Firebase project.

## Before using with real customers

- Verify the Firebase project configuration and database rules. Firebase browser configuration is public; database security must come from correctly tested rules.
- Restrict the Cloudinary upload preset in Cloudinary settings. The frontend upload preset is visible to visitors.
- Do not commit service-account private keys, payment credentials, or other server-side secrets.
- Move final price/stock validation, order creation, payment verification, and inventory updates to a trusted backend before accepting real payments.
- Test authentication, customer/admin permissions, checkout, mobile layouts, PWA installation, and offline behavior on the deployed URL.

## Repository layout

- Root HTML files: storefront, account, checkout, order, and admin pages
- `js/`: PWA and offline storage scripts
- `images/`: logos and image assets
- `screenshots/`: PWA screenshots
- `database.rules.json`: Firebase Realtime Database rules for separate manual deployment

## License

All rights are reserved by the copyright holder. See [LICENSE](LICENSE). This repository does not currently grant an open-source license or permission to reuse or modify its contents.
