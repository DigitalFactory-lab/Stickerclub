# Sticker Club

Application de vote tactile pour les ateliers de la Digital Factory. Sur un écran partagé, chaque participant touche son visuel préféré, voit le compteur augmenter et appuie sur **Au suivant**. L’onglet **Résultats** affiche le classement.

[Ouvrir le vote sur GitHub Pages](https://digitalfactory-lab.github.io/Stickerclub/)

La version GitHub Pages fonctionne directement sur l’écran de l’atelier. Les images, le code du Studio et les votes sont conservés dans le navigateur de cet appareil (IndexedDB). La version serveur décrite plus bas dispose de son propre stockage.

## Préparer une séance

Ouvrir **Studio**, créer le code d’animation à la première utilisation, puis ajouter ou retirer des visuels. **Verrouiller et voter** rend la main au groupe. Six stickers sont fournis avec l’application.

## Lancer une copie locale

Avec Node.js 22.13 ou ultérieur, ouvrir un terminal à la racine du dépôt. Pour initialiser une nouvelle copie locale, exécuter les commandes suivantes dans l’ordre.

```sh
npm ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_mighty_adam_warlock.sql
npm start
```

Ouvrir l’adresse indiquée dans le terminal. La commande de migration initialise la base locale une seule fois. Pour les démarrages suivants, utiliser `npm start`.

## Fonctionnement

L’interface utilise React et Vinext. Le Worker gère les votes et le Studio. La base D1 (liaison `DB`) conserve les compteurs et les réglages. Le stockage R2 (liaison `BUCKET`) conserve les images importées. Les six visuels de départ se trouvent dans `public/stickers/`. Chaque installation conserve ses propres données.
