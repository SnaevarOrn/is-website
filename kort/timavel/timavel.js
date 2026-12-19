'use strict';
const stage = document.querySelector('.stage');
const images = Array.from(stage.querySelectorAll('img'));
const slider = document.querySelector('#split');
const controls = document.querySelector('#controls');
const buttons = Array.from(document.querySelectorAll('[data-position]'));
const share = document.querySelector('.share');
const status = document.querySelector('.status');

function setSplit(value) {
  const split = Math.max(0, Math.min(100, Math.round(value)));
  slider.value = String(split);
  stage.style.setProperty('--split', `${split}%`);
  stage.dataset.split = split > 87 ? 'before' : split < 13 ? 'after' : 'both';
  slider.setAttribute('aria-valuetext', `${split}% eldri mynd, ${100 - split}% nýrri mynd`);
  for (const button of buttons) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.position) === split));
  }
}

(async () => {
  controls.hidden = false;
  try {
    await Promise.all(images.map((img) => img.decode()));
  } catch {
    buttons.forEach((button) => { button.disabled = true; });
    status.textContent = 'Það náðist ekki að hlaða báðum loftmyndunum. Prófaðu að endurhlaða síðuna.';
    return;
  }
  const param = new URL(location.href).searchParams.get('skipting');
  setSplit(param !== null && /^[0-9]{1,3}$/.test(param) ? Number(param) : 50);
  slider.disabled = false;
  slider.addEventListener('input', () => setSplit(slider.valueAsNumber));
  buttons.forEach((button) => button.addEventListener('click', () => setSplit(Number(button.dataset.position))));
  if (navigator.clipboard?.writeText) {
    share.hidden = false;
    share.addEventListener('click', async () => {
      const url = new URL(location.href);
      url.searchParams.set('skipting', slider.value);
      try {
        await navigator.clipboard.writeText(url.href);
        status.textContent = 'Hlekkur afritaður.';
      } catch {
        status.textContent = 'Ekki tókst að afrita hlekkinn.';
      }
    });
  }
})();
