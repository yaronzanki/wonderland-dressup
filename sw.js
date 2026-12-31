const CACHE_NAME = 'wonderland-dressup-v7';

const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './data.js',
  './app.js',
  './manifest.json',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/favicon.png',
  './assets/backgrounds/tea_party.jpg',
  './assets/backgrounds/queen_garden.jpg',
  './assets/backgrounds/mushroom_forest.jpg'
];

const CHARACTER_IDS = [
  'bridget_cat',
  'bridget_bunny',
  'queen_of_hearts',
  'red',
  'chloe',
  'cinderella',
  'mal',
  'uma',
  'ella',
  'hook'
];

for (const id of CHARACTER_IDS) {
  for (let i = 1; i <= 3; i++) {
    APP_SHELL.push(`./assets/characters/${id}_outfit_${i}.png`);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(APP_SHELL).catch((err) => {
        console.warn('Some assets failed to precache:', err);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request).then((c) => c || caches.match('./index.html')))
  );
});
