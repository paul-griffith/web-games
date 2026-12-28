if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const swUrl = new URL('../sw.js', import.meta.url);
    navigator.serviceWorker.register(swUrl).catch(() => {});
  });
}
