'use strict';

const select = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const menu = select('.toggle');
function showMenu(open) {
  select('nav').classList.toggle('visible', open);
  menu.setAttribute('aria-expanded', String(open));
}
document.addEventListener('click', event => {
  showMenu(menu.contains(event.target) && menu.getAttribute('aria-expanded') === 'false');
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    showMenu(false);
    menu.focus();
  }
});

const tabs = all('.switch button');
const slides = all('.stage a');
function chooseSlide(index) {
  slides.forEach((slide, i) => {
    slide.hidden = i !== index;
    slide.classList.toggle('current', i === index);
    tabs[i].setAttribute('aria-pressed', String(i === index));
  });
}
tabs.forEach((button, i) => button.addEventListener('click', () => chooseSlide(i)));
chooseSlide(0);
document.documentElement.classList.add('js');

const dialog = select('dialog');
const image = select('dialog img');
let group = [];
let position = 0;
function move(step) {
  position = (position + step + group.length) % group.length;
  const item = group[position];
  image.alt = item.querySelector('img').alt;
  image.src = item.href;
  select('dialog span').textContent = image.alt + ' · ' + (position + 1) + ' / ' + group.length;
}
if (dialog.showModal) {
  all('[data-gallery], [data-preview]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const name = link.dataset.gallery || link.dataset.preview;
      group = all('[data-gallery="' + name + '"]');
      position = Math.max(0, group.indexOf(link));
      move(0);
      dialog.showModal();
    });
  });
  select('.close').onclick = () => dialog.close();
  select('dialog div button:first-child').onclick = () => move(-1);
  select('dialog div button:last-child').onclick = () => move(1);
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') move(-1);
    if (event.key === 'ArrowRight') move(1);
  });
}

function swipe(element, callback) {
  let x, y;
  element.addEventListener('touchstart', event => {
    x = event.touches[0].clientX;
    y = event.touches[0].clientY;
  }, {passive:true});
  element.addEventListener('touchend', event => {
    const dx = event.changedTouches[0].clientX - x;
    const dy = event.changedTouches[0].clientY - y;
    if (Math.abs(dx) > Math.max(54, Math.abs(dy) * 1.5)) callback(dx < 0 ? 1 : -1);
  }, {passive:true});
}
swipe(dialog, move);
swipe(select('.stage'), step => chooseSlide((slides.findIndex(s => !s.hidden) + step + slides.length) % slides.length));

// Draw the spectrum once per layout. No animation loop or background downloads.
const canvas = select('canvas');
function paintSpectrum() {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const scale = Math.min(2, window.devicePixelRatio || 1, 3200 / w);
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  ctx.scale(scale, scale);
  const mobile = w <= 720;
  let seed = 461;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  function light(x, y, rx, ry, color) {
    ctx.save();
    ctx.translate(w*x,h*y);
    ctx.scale(w*rx,h*ry);
    const g = ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0, color);
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'lighter';
  light(.5,.61,.55,.38,'#45289188');
  light(.17,.54,.34,.33,'#1367a955');
  light(.83,.54,.36,.34,'#a6238055');
  light(.04,.49,.23,.18,'#16cfb64d');
  light(.96,.5,.23,.21,'#fa715147');

  const gradient = ctx.createLinearGradient(0,0,w,0);
  ['#47ffcb','#2eafff','#6367ff','#ae65ff','#ff54b7','#ffa14b'].forEach((c,i) => gradient.addColorStop(i/5,c));
  ctx.strokeStyle = gradient;
  ctx.fillStyle = gradient;
  const tau = 2 * Math.PI;
  function wave(x, t, layer) {
    const distance = Math.abs(x-.5)*2;
    const bend = Math.sin(tau*(x*2.25 + .17*t + layer*.25));
    const ripple = Math.sin(tau*(x*3.2 - .2*t - .11*layer));
    const y = .598 - .13*distance + .044*bend + .025*ripple +
      .105*t*Math.cos(tau*(x*1.8+.14*layer)) + layer*.035;
    return mobile ? .54+(y-.5)*.66 : y;
  }
  for (let layer=0; layer<2; layer++) {
    for (let line=0; line<=76; line++) {
      const t = line/76;
      ctx.beginPath();
      ctx.globalAlpha = (layer ? .15 : .29) * (1-.83*t);
      ctx.lineWidth = line === 0 ? 1.5 : .72;
      for (let px=0; px<=w+3; px+=3) {
        ctx.lineTo(px, h*wave(px/w,t,layer));
      }
      ctx.stroke();
    }
    for (let i=0; i<w*4; i++) {
      const x = random(), t = random();
      const y = wave(x,t,layer) + (random()-.5)*random()*.22;
      const size = .3+random()**4*1.2;
      ctx.globalAlpha = random()*.6;
      ctx.fillRect(x*w,y*h,size,size);
    }
  }
  ctx.fillStyle='#dadfff';
  for (let i=0; i<w*.6; i++) {
    ctx.globalAlpha = random()*.52;
    const size = .35+random()**4*1.3;
    ctx.fillRect(random()*w,random()*h,size,size);
  }
}
paintSpectrum();
let delay;
window.addEventListener('resize', () => {
  clearTimeout(delay);
  delay = setTimeout(paintSpectrum,150);
});
