# Bee's Subtly Sweet

Website for a home bakery in Chennai. Plain HTML, CSS and JavaScript, no framework.

- `src/settings.js`: menu, prices, WhatsApp number, notice days, delivery areas, FSSAI number.
- `src/`: the site. Open it with any local web server.
- `src/order.html`: the customer's order page: status, payment, cancel.
- `seller/main.js`, `src/seller.html`: the seller's private page: orders, what to bake, shop settings.
- `box/main.js`: the 3D gift box in "Make your cookie box" (three.js), built into `box.js` and loaded only when a visitor gets near it. Which six cookies it offers is `giftBox` in `src/settings.js`; their pictures come from `art/box-cookies.py`.
- `firestore.rules`: who can see and change what. `orders` holds customer details and only the seller can read it. `track` holds the status page, with no name, phone or address.

## How an order moves

`new` > `confirmed` (seller adds the delivery charge) > `paid` > `ready` > `done`. Or `declined` / `cancelled`.

## Test

`npm install && npx playwright install chromium`, then `npm test`. It needs Java 25 or later for the local database.

## Put it online

```
npm install
python3 tools/build.py https://bees-subtly-sweet.web.app
firebase deploy
```

Use the real web address in the build command once it is connected.

## Customer logins and the owner's dashboard

- `account/` is the customer login (`account.html`): a username and password, or Google once `google: true` is set in `src/settings.js` and Google is turned on in Firebase. The secret question reset is explained in `account/secret.js` and limited by `firestore.rules`.
- `seller/` is the owner's dashboard (`seller.html`): orders, baking list, stock, recipes, customers and sales. `seller/kitchen.js` does the ingredient sums.
- Collections: `orders`, `track`, `customers`, `crm` (owner's notes), `kitchen/main` (ingredients and recipes), `usage` (stock used by finished orders), `recover`, `recoverkey`, `tries`, `guesses` (password reset).

## Publishing

Every push to `main` publishes the website and `firestore.rules` through `.github/workflows/publish.yml`. No key is stored: `tools/cloud-setup.sh` was run once to let this repository's main branch publish. Run `npm test` before pushing. Login settings (`auth` in `firebase.json`) are not published this way.
