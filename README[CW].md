# Craft gallery

A small shop website where your crafts hang on an endless line. Drag, scroll or use the arrow keys to walk along it, and tap the middle sheet to open a piece. Prices are in Malaysian ringgit (MYR).

There is no build step and no database. It is plain HTML, CSS and JavaScript, so it works on GitHub Pages as is.

## What it does

- **Exhibition hall (the home page).** A first-person walk round a curved, circular gallery with your crafts hung on both walls from a brass rail. The aisle bends to the left, so the outer wall sweeps across the screen. Walk with W/S or the arrow keys (or hold the on-screen arrows on a phone), drag to look around, and click or tap a craft to look closer. Visitors see a soft hint card explaining the controls. The ring has no end, so it loops forever.
- **Works on phones, tablets and computers.** Layouts adapt to portrait and landscape, and the hall has touch controls. Supported: current Chrome, Edge, Firefox and Safari (iOS 15 and newer).
- **Delivery and no-refund notice** on every craft's close-up page. Edit the `shipping` and `refund` lines in `data/shop.js`.
- **Collection colours.** Add `color: "#c62f2f"` to a collection and its name appears in that colour on the close-up page.
- **Colour options.** Items with a `colors` list show swatches when looked at closely, and the piece changes colour on the wall.
- **Directory menu.** The Menu button lists the whole hall, each collection's own hall, the endless line, collections, wishlist and info.
- **Endless line.** The flat view (`#/line`): the set loops forever in both directions, with inertia, and the cards always sway gently on the line (only a device set to "reduce motion" turns that off). On the Collections line, tapping a collection card makes its peg let go: the card drops, the view chases it down faster and faster until everything blurs into streaks, and then that collection rises out of the speed.
- **Your own collections.** Add any collections (Lunar New Year, Flower collection, and so on). They appear as filter chips and as their own line under Collections.
- **Prices in RM.** Written as plain numbers, shown as RM45.00.
- **Ordering.** The Order button opens a WhatsApp message (or an email) already filled in with the piece and price.
- **Wishlist.** Visitors can save pieces and send the whole list to you in one message. It is stored in their own browser.
- **Search.** Ctrl K (Cmd K on Mac) opens a search box.
- Light and dark mode follow the visitor's device.

## Add your crafts

Everything you edit is in two places.

1. **Photos.** Copy them into the `images/` folder. Portrait photos at about 900 x 1200 px work best. Keep each file under about 400 KB so the page loads fast.
2. **`data/shop.js`.** Open it in any text editor. Each craft is one block:

```js
{
  id: "peony-brooch",              // short, unique, lowercase, no spaces
  title: "Peony brooch",
  collection: "flowers",           // must match a collection id below
  price: 48,                       // ringgit, numbers only
  image: "images/peony-brooch.jpg",
  description: "Layered silk petals sewn one at a time.",
  details: "Silk and brass pin. 7 cm wide.",
  status: "available"              // or "sold"
}
```

To offer colours, add a list to the item (the first colour is the one in your main photo):

```js
colors: [
  { name: "Red",  hex: "#c62f2f" },
  { name: "Gold", hex: "#d4a73a", image: "images/ang-pao-pouch-gold.jpg" }
]
```

A colour with its own `image` shows that photo. A colour without one re-tints the main photo as a preview, so photograph each colour for the most accurate result.

To add a collection, add a line to `collections`:

```js
{ id: "mid-autumn", name: "Mid-Autumn", blurb: "Lanterns and mooncake pouches.", cover: "" }
```

Then give any item `collection: "mid-autumn"`. Collections with no items show a gentle empty message. Items with no photo (or a wrong file name) show a coloured placeholder.

Also fill in `site` at the top of the file: your shop name, about text, WhatsApp number and Instagram link. For Malaysia, write the WhatsApp number as `60` plus the number without the leading 0, for example `60123456789`.

## Try it on your computer

Run a tiny server in this folder (browsers block your photos from the 3D hall if you just double-click `index.html`):

```
python3 -m http.server 8000
```

then open http://localhost:8000.

## Put it online with GitHub Pages

1. Create a repository on GitHub and push these files to the `main` branch, with `index.html` at the top level.
2. In the repository, open Settings, then Pages.
3. Under Build and deployment, choose Deploy from a branch, pick `main` and the `/ (root)` folder, and save.
4. After a minute your site is live at `https://YOUR-USERNAME.github.io/YOUR-REPO/`.

Whenever you add photos or edit `data/shop.js` and push, the site updates itself.

## Change the look

The colours are at the top of `css/style.css` (`--wall`, `--ink`, `--peg`). The font is loaded from Google Fonts in `index.html`.

## Folder map

```
index.html        page shell
data/shop.js      your shop: site info, collections, crafts, prices
images/           your photos
css/style.css     design of the site
css/hall.css      design of the hall, hint card and menu
js/app.js         pages, menu, wishlist, search, the endless line and its tear-off transition
js/vendor/        three.min.js, the 3D library used by the hall
js/hall.js        the 3D exhibition hall
```

## Notes

- Checkout is by message (WhatsApp or email), because a static site cannot take card payments by itself. If you later want online payment, Stripe Payment Links or a Malaysian gateway such as Billplz or SenangPay can be linked from the Order button.
- The wishlist is saved in each visitor's browser only.
- Three.js is included in `js/vendor/three.min.js` (MIT licence, r128), so the hall does not depend on an outside server and works on slow or restricted phone connections. Keep it at `js/vendor/three.min.js` (create the `vendor` folder inside `js`). If the file is missing or in the wrong folder, the hall also looks in `js/` and the project root, then falls back to a public copy online, and if all of that fails it tells you exactly where it looked.
