/* Everything the owner may want to change lives here. */
window.BEES = {
  whatsapp: '919962263336', // order number with country code, digits only
  // These three are starting values. What the seller saves on the orders page (seller.html) is used instead.
  noticeDays: 1,       // how many days ahead the earliest order date is
  pickup: false,       // true lets customers choose to collect the order
  areas: '',           // delivery areas to show under the form, for example 'Adyar, Velachery and Guindy'
  fssai: '',           // FSSAI registration number, shown at the bottom of the page
  google: true,        // true shows Continue with Google on the login page, once it is turned on in Firebase
  // Firebase database for orders. This key is meant to be public; firestore.rules decides what it can do.
  db: {project: 'bees-subtly-sweet', key: 'AIzaSyC32BgpfSvfdRPoH6esoU8f8jid-bxtgbo'},
  cheesecakes: {
    flavours: [
      {id: 'dark', name: 'Dark chocolate', sauce: '#F9CF78', text: '#3A160E', photo: 'img/m-dark.webp'},
      {id: 'biscoff', name: 'Lotus Biscoff', sauce: '#F6CDB7', text: '#3A160E', photo: 'img/m-biscoff.webp'},
      {id: 'nutella', name: 'Nutella', sauce: '#EDC3A0', text: '#3A160E', drawing: 'img/cake-nutella.webp'},
      {id: 'plain', name: 'Plain', sauce: '#FBE6AE', text: '#3A160E', drawing: 'img/cake-plain.webp'},
    ],
    sizes: [{id: 'bento', name: 'Bento cake', price: 300}, {id: 'pastry', name: 'Pastry', price: 185}],
  },
  cookies: [
    // photo is a cut-out picture, shown says what is on the cookie in it, cut means the photo ends at the right edge; a cookie without a photo gets its drawing
    {id: 'redvelvet', name: 'Red velvet', price: 50, photo: 'img/m-velvet.webp', shown: 'white chocolate'},
    {id: 'blueberry', name: 'Blueberry', price: 50, photo: 'img/m-blueberry.webp', cut: true, shown: 'white chocolate and nuts'},
    {id: 'coconut', name: 'Coconut', price: 50, photo: 'img/m-coconut.webp', cut: true, shown: 'white chocolate'},
    {id: 'brookie', name: 'Brookies', price: 60},
  ],
  // the six cookies to choose from in the gift box: what goes in the order (cookie:which:add ons) and its picture, img/box-*.webp and img/tex-*.webp
  giftBox: [
    {item: 'cookie:redvelvet:white', pic: 'velvet'},
    {item: 'cookie:blueberry:', pic: 'blueberry'},
    {item: 'cookie:coconut:white', pic: 'coconut'},
    {item: 'cookie:coconut:darkc', pic: 'cocodark'},
    {item: 'cookie:brookie:', pic: 'brookie'},
    {item: 'cookie:blueberry:white.nuts', pic: 'bluenut'},
  ],
  addons: [
    {id: 'cheese', name: 'Cream cheese filling', price: 20},
    {id: 'white', name: 'White chocolate', price: 15},
    {id: 'darkc', name: 'Dark chocolate', price: 15},
    {id: 'nuts', name: 'Nuts', price: 10},
  ],
  popcorn: {pricePer100g: 190, coats: [{id: 'milk', name: 'Milk'}, {id: 'white', name: 'White'}, {id: 'dark', name: 'Dark'}]},
};
