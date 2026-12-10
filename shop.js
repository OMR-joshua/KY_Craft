/*
  ============================================================
  THIS IS THE ONLY FILE YOU NEED TO EDIT TO RUN YOUR SHOP.
  ============================================================

  1. Put your photos in the /images folder (jpg, png or webp).
  2. Add a line for each craft under "items" below.
  3. Add or rename collections under "collections".
     An item belongs to a collection through its "collection" value,
     which must match a collection "id".

  Prices are plain numbers in Malaysian ringgit (MYR): 45 or 45.5.
  The site shows them as RM45.00 automatically.
  Mind the commas between entries and the quotes around text.

  COLOURS (optional). Give an item a "colors" list and the exhibition hall
  shows colour swatches when a visitor looks closer. Picking one changes the
  piece on the wall straight away.
    - The FIRST colour is the colour in your main photo.
    - For the best result add a photo of that colour:
        { name: "Gold", hex: "#d4a73a", image: "images/ang-pao-pouch-gold.jpg" }
    - No photo for a colour? Leave out "image" and the main photo is
      re-tinted with the hex colour as a preview.
    - "hex" is the swatch colour. Leave "colors" out for one-colour items.

  COLLECTION COLOURS (optional). Give a collection a "color" and its name is
  shown in that colour, in bold, on every craft's close-up page.

  DELIVERY AND REFUNDS. The "shipping" text under "site" and the "refund" text
  are shown on every craft's close-up page. Edit them to match how you work.

  The photos named below don't exist yet, so the site shows coloured
  placeholders until you add real ones with the same file names.
*/

window.SHOP = {

  site: {
    name: "Ky Craft Studio",
    artist: "May",
    about:
      "Write a few lines about yourself and how you make your crafts.\n\n" +
      "A blank line starts a new paragraph.",
    // Shown on the Info page and on every craft's close-up page.
    shipping:
      "Ships within Malaysia in 3 to 5 working days. Message me for international shipping and custom orders.",
    // Shown on every craft's close-up page.
    refund: "All items sold are strictly non-refundable.",

    // How customers order. Fill in at least one.
    // WhatsApp: country code + number, digits only (Malaysia: 60 then the number without the leading 0).
    whatsapp: "60122011577",
    email: "cky1577@gmail.com",
    instagram: "https://instagram.com/your_handle"
  },

  collections: [
    { id: "lunar-new-year", name: "Lunar New Year", color: "#c62f2f", blurb: "Lucky red things for the new year.", cover: "" },
    { id: "flowers",        name: "Flower collection", color: "#c2255c", blurb: "Petals that never wilt.", cover: "" },
    { id: "everyday",       name: "Everyday", color: "#2b6f77", blurb: "Small things for daily use.", cover: "" }
    // cover: optional, e.g. "images/cover-flowers.jpg". Empty means the first item's photo is used.
  ],

  items: [
    {
      id: "fortune-ornament",
      title: "Fortune knot ornament",
      collection: "lunar-new-year",
      price: 35,
      image: "images/fortune-ornament.jpg",
      description: "Hand-knotted red cord with a tiny gold bead, for doorways and mandarin orange trees.",
      details: "Cord and brass. 18 cm long.",
      status: "available"
    },
    {
      id: "ang-pao-pouch",
      title: "Ang pao pouch",
      collection: "lunar-new-year",
      price: 28,
      image: "images/ang-pao-pouch.jpg",
      description: "A felt pouch that holds a few red packets and closes with a button.",
      details: "Wool felt. 12 x 9 cm.",
      colors: [
        { name: "Red",  hex: "#c62f2f" },
        { name: "Gold", hex: "#d4a73a" },
        { name: "Pink", hex: "#e58aa8" }
      ],
      status: "available"
    },
    {
      id: "horse-charm",
      title: "Little horse charm",
      collection: "lunar-new-year",
      price: 22,
      image: "images/horse-charm.jpg",
      description: "Embroidered zodiac charm that clips onto a bag.",
      details: "Cotton thread. 6 cm.",
      status: "sold"
    },
    {
      id: "peony-brooch",
      title: "Peony brooch",
      collection: "flowers",
      price: 48,
      image: "images/peony-brooch.jpg",
      description: "Layered silk petals sewn one at a time.",
      details: "Silk and brass pin. 7 cm wide.",
      colors: [
        { name: "Blush",    hex: "#e8a1b6" },
        { name: "Ivory",    hex: "#efe6d2" },
        { name: "Lavender", hex: "#a791d1" }
      ],
      status: "available"
    },
    {
      id: "bunga-raya-hoop",
      title: "Bunga raya hoop",
      collection: "flowers",
      price: 85,
      image: "images/bunga-raya-hoop.jpg",
      description: "A hibiscus embroidered in satin stitch, framed in its hoop and ready to hang.",
      details: "Cotton thread on linen. 15 cm hoop.",
      status: "available"
    },
    {
      id: "frangipani-earrings",
      title: "Frangipani earrings",
      collection: "flowers",
      price: 39.9,
      image: "images/frangipani-earrings.jpg",
      description: "Light polymer clay blossoms on hypoallergenic hooks.",
      details: "Polymer clay, surgical steel.",
      colors: [
        { name: "Cream", hex: "#f1e4bd" },
        { name: "Coral", hex: "#f0836b" },
        { name: "Sky",   hex: "#7fb8e0" }
      ],
      status: "available"
    },
    {
      id: "batik-coin-purse",
      title: "Batik coin purse",
      collection: "everyday",
      price: 25,
      image: "images/batik-coin-purse.jpg",
      description: "Scraps of batik sewn into a zip purse. Each one is different.",
      details: "Cotton batik. 11 x 9 cm.",
      status: "available"
    }
  ]
};
