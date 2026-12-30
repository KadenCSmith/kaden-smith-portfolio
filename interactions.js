function enableGallery() {
  const dialog = document.querySelector('.gallery-dialog');
  if (!dialog?.showModal) return;

  const title = dialog.querySelector('#gallery-title');
  const image = dialog.querySelector('#gallery-image');
  const caption = dialog.querySelector('#gallery-caption');
  const count = dialog.querySelector('#gallery-count');
  const previous = dialog.querySelector('#gallery-prev');
  const next = dialog.querySelector('#gallery-next');
  const links = document.querySelectorAll('.gallery-card > a[href^="assets/"]');
  let group = [];
  let current = 0;
  let opener;

  function showImage(index) {
    current = (index + group.length) % group.length;
    const link = group[current];
    const figure = link.closest('figure');
    const alternative = link.querySelector('img').alt;
    image.alt = alternative;
    image.src = link.href;
    title.textContent = figure.querySelector('figcaption strong')?.textContent || alternative;
    caption.textContent = figure.querySelector('figcaption span')?.textContent || '';
    count.textContent = (current + 1) + ' of ' + group.length;
    previous.hidden = next.hidden = group.length < 2;
  }

  for (const link of links) {
    if (!link.querySelector('img') || !link.closest('.gallery-grid')) continue;
    link.dataset.lightbox = '';
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = link;
      group = Array.from(link.closest('.gallery-grid').querySelectorAll('a[data-lightbox]'));
      showImage(group.indexOf(link));
      dialog.showModal();
    });
  }

  previous.addEventListener('click', () => showImage(current - 1));
  next.addEventListener('click', () => showImage(current + 1));
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showImage(current + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  dialog.addEventListener('close', () => opener?.focus());
}

function enableLabPicker(lab, reducedMotion) {
  const buttons = [...lab.querySelectorAll('[data-lab]')];
  const external = lab.querySelector('#lab-external');
  const stage = lab.querySelector('.lab-frame');
  const base = 'https://kadencsmith.github.io/';
  let iframe;

  function openLab(button) {
    const url = base + button.dataset.lab + '/';
    if (iframe?.src === url) return;
    for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
    external.href = url;
    if (!iframe) {
      iframe = document.createElement('iframe');
      stage.append(iframe);
    }
    iframe.title = button.textContent.trim() + ' interactive lab';
    iframe.src = url;
    observer.disconnect();
  }

  const observer = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting && !reducedMotion.matches) openLab(buttons[0]);
  }, { rootMargin: '160px 0px' });

  if (reducedMotion.matches) buttons[0].setAttribute('aria-pressed', 'false');
  for (const button of buttons) button.addEventListener('click', () => openLab(button));
  lab.querySelector('.lab-toolbar').hidden = false;
  observer.observe(stage);
}

function enableOscillator(lab, reducedMotion) {
  const canvas = lab.querySelector('canvas');
  const context = canvas.getContext('2d');
  if (!context) return;

  const push = lab.querySelector('#oscillator-push');
  const pause = lab.querySelector('#oscillator-pause');
  let displacement = 0.2;
  let velocity = 0;
  let time = 0;
  let width, height, frame, lastTime, visible;
  let paused = reducedMotion.matches;

  function paint() {
    context.clearRect(0, 0, width, height);
    context.strokeStyle = '#315145';
    context.lineWidth = 1;
    for (let x = 0; x < width; x += 28) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, height);
      context.stroke();
    }
    for (let y = 0; y < height; y += 28) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(width, y);
      context.stroke();
    }

    const anchor = width * 0.34;
    const rest = width * 0.72;
    const mass = rest + Math.tanh(displacement) * width * 0.19;
    const y = height * 0.53;
    context.strokeStyle = '#82ab98';
    context.setLineDash([4, 5]);
    context.beginPath();
    context.moveTo(rest, y - 48);
    context.lineTo(rest, y + 48);
    context.stroke();
    context.setLineDash([]);

    context.strokeStyle = '#b8d8c5';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(anchor, y);
    const springEnd = mass - 17;
    for (let coil = 1; coil < 18; coil++) {
      const offset = coil % 2 ? -10 : 10;
      context.lineTo(anchor + (springEnd - anchor) * coil / 18, y + offset);
    }
    context.lineTo(springEnd, y);
    context.stroke();
    context.fillStyle = '#b8d8c5';
    context.fillRect(anchor - 3, y - 25, 4, 50);
    context.fillStyle = '#e4a36e';
    context.beginPath();
    context.roundRect(mass - 17, y - 17, 34, 34, 5);
    context.fill();
  }

  function advance(timestamp) {
    frame = null;
    const dt = lastTime ? Math.min((timestamp - lastTime) / 1000, 1 / 30) : 0;
    lastTime = timestamp;
    time += dt;
    // Integrate a driven, damped spring with a unit mass.
    const acceleration = 4 * Math.sin(3.2 * time) - 17 * displacement - 0.9 * velocity;
    velocity += acceleration * dt;
    displacement += velocity * dt;
    paint();
    schedule();
  }

  function schedule() {
    if (paused || !visible || document.hidden) {
      if (frame != null) cancelAnimationFrame(frame);
      frame = null;
      lastTime = null;
    } else if (frame == null) {
      frame = requestAnimationFrame(advance);
    }
  }

  function setPaused(value) {
    paused = value;
    pause.textContent = paused ? 'Play animation' : 'Pause animation';
    schedule();
  }

  new ResizeObserver(() => {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    paint();
  }).observe(canvas);

  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    schedule();
  }).observe(canvas);

  push.addEventListener('click', () => {
    velocity += velocity > 1.5 ? -3 : 3;
    setPaused(false);
  });
  pause.addEventListener('click', () => setPaused(!paused));
  document.addEventListener('visibilitychange', schedule);
  reducedMotion.addEventListener('change', event => setPaused(event.matches));
  lab.querySelector('.physics-actions').hidden = false;
  setPaused(paused);
}

enableGallery();
const lab = document.querySelector('.physics-lab');
if (lab) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  enableLabPicker(lab, reducedMotion);
  enableOscillator(lab, reducedMotion);
}
