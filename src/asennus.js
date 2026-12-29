// Asennus puhelimen kotinäytölle tai tietokoneelle ja pelaaminen ilman nettiyhteyttä.
// Toimii vain verkkosivulla: levyltä avatussa tiedostossa tai upotettuna painike pysyy piilossa.
const web = /(^|\.)github\.io$|^localhost$/.test(location.hostname) && self === top;
const $ = id => document.getElementById(id), alone = matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches || navigator.standalone;
if (web && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
if (web && !alone) {
  let ask = null;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; $('install').hidden = false; });
  addEventListener('appinstalled', () => { ask = null; $('install').hidden = true; });
  if (ios) $('install').hidden = false;
  $('install').onclick = async () => {
    if (ask) { ask.prompt(); await ask.userChoice; ask = null; $('install').hidden = true; return; }
    $('installHelp').hidden = !$('installHelp').hidden;
    $('installHelp').textContent = 'Avaa selaimen jakovalikko (neliö ja nuoli ylös) ja valitse ”Lisää Koti-valikkoon”. Peli toimii sen jälkeen myös ilman nettiyhteyttä.';
  };
}
