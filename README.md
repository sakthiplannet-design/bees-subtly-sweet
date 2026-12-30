# Bee's Subtly Sweet

Website for a home bakery in Chennai. Plain HTML, CSS and JavaScript, no framework.

- `src/settings.js`: menu, prices, WhatsApp number, notice days, delivery areas, FSSAI number.
- `src/`: the site. Open it with any local web server.
- `src/order.html`: the customer's order page: status, payment, cancel.
- `seller/main.js`, `src/seller.html`: the seller's private page: orders, what to bake, shop settings.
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
