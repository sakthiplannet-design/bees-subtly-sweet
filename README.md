# Bee's Subtly Sweet

Website for a home bakery in Chennai. Plain HTML, CSS and JavaScript, no framework.

- `src/settings.js`: menu, prices, WhatsApp number, notice days, delivery areas, FSSAI number.
- `src/`: the site. Open it with any local web server.
- `firestore.rules`: the site can add orders to the `orders` collection; it can't read them. See them in the Firebase console.

## Test

`npm i --no-save playwright && npx playwright install chromium`, then `node tools/test.js`.

## Put it online

```
python3 tools/build.py https://bees-subtly-sweet.web.app
firebase deploy
```

Use the real web address in the build command once it is connected.
