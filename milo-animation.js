// Render the team's original sprite sheets without altering their source images.
(() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 320; canvas.setAttribute('aria-hidden','true');
  milo.append(canvas);
  const context = canvas.getContext('2d'); context.imageSmoothingEnabled = false;
  const sheets = {};
  const definitions = {
    wideOpen: {file:'wide-open.png', columns:1, rows:1, frames:1},
    idle: {file:'idle.jpg', columns:6, rows:2, frames:12},
    happy: {file:'happy and sleep.jpg', columns:8, rows:2, frames:8, edges:[85,350,615,880,1145,1420,1660,1920,2172]},
    sleepy: {file:'happy and sleep.jpg', columns:8, rows:2, frames:8, row:1, edges:[85,350,615,880,1145,1420,1660,1920,2172]},
    eat: {file:'eating.jpg', columns:8, rows:1, frames:8},
    glitch: {file:'glitched.jpg', columns:8, rows:1, frames:8, edges:[0,285,560,825,1100,1365,1640,1900,2172]},
    hollow: {file:'glitched2.jpg', columns:6, rows:1, frames:6},
    fixed: {file:'fixed face.jpg', columns:8, rows:1, frames:8, edges:[20,284,545,808,1070,1338,1606,1878,2152]}
  };
  for(const [name, definition] of Object.entries(definitions)) {
    const img = new Image(); img.src = 'assets/milo/' + definition.file;
    sheets[name] = {img, ...definition};
  }
  // Remap only the mouth area of the approved sprite. The eyes, outline
  // and feet keep the same pixel positions throughout the swallow.
  function closeMouth(img, x, y, scale, progress) {
    const left = 354, top = 708, width = 564, height = 334;
    const gap = Math.round(height * (1 - progress) + 9 * progress);
    const above = Math.round((height - gap) * .45);
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.drawImage(img, left, top - 2, width, 2, left, top, width, above);
    context.drawImage(img, left, top, width, height, left, top + above, width, gap);
    context.drawImage(img, left, top + height, width, 2, left, top + above + gap, width, height - above - gap);
    context.restore();
  }
  let previous = '', frame = 0, lastTime = 0;
  function animate(time) {
    requestAnimationFrame(animate);
    if(document.hidden || time - lastTime < 150) return;
    lastTime = time;
    const waiting = milo.classList.contains('waiting'), eating = milo.classList.contains('eat');
    const feeding = waiting || eating;
    const state = feeding && day >= 3 ? 'wideOpen' : feeding ? 'eat'
      : day >= 5 ? 'hollow' : day === 4 ? 'fixed' : day === 3 ? 'glitch'
      : milo.classList.contains('sleepy') ? 'sleepy'
      : milo.classList.contains('happy') || milo.classList.contains('wave') ? 'happy' : 'idle';
    const mode = state + ':' + waiting + ':' + eating + ':' + feedingSequence;
    if(mode !== previous) { previous = mode; frame = 0; } else frame++;
    const sheet = sheets[state], img = sheet.img;
    if(!img.complete || !img.naturalWidth) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const index = reduced || state === 'wideOpen' ? 0 : waiting ? frame % 2 : state === 'fixed' ? Math.min(frame, sheet.frames - 1) : frame % sheet.frames;
    let sx, sy, sw, sh;
    if(state === 'wideOpen') {
      [sx,sy,sw,sh] = [0,0,img.naturalWidth,img.naturalHeight];
    } else if(state === 'idle') {
      // The first row has an extra left margin; these are artist frame bounds.
      const first = [[260,28,290,330],[610,28,270,330],[920,20,270,338],[1210,28,270,330],[1500,28,270,330],[1795,28,295,330]];
      const second = [[290,405,250,300],[615,405,250,300],[925,405,250,300],[1210,405,250,300],[1510,405,250,300],[1805,405,250,300]];
      [sx,sy,sw,sh] = index < 6 ? first[index] : second[index-6];
    } else {
      const cell = img.naturalWidth / sheet.columns;
      // These sheets have unequal frame spacing: equal-width slices include
      // a neighbour's arm/face and cut off the current character.
      sx = sheet.edges ? sheet.edges[index] : index * cell + 6;
      sw = sheet.edges ? sheet.edges[index + 1] - sx : cell - 12;
      if(state === 'happy' || state === 'sleepy') { sy = (sheet.row || 0) * img.naturalHeight / 2; sh = img.naturalHeight / 2; }
      else { sy = state === 'eat' ? 215 : state === 'hollow' ? 135 : 155; sh = state === 'eat' ? 330 : 405; }
    }
    context.clearRect(0,0,320,320);
    const scale = Math.min(296/sw,296/sh), width = sw*scale, height = sh*scale;
    context.drawImage(img,sx,sy,sw,sh,(320-width)/2,320-height-8,width,height);
    if (state === 'wideOpen' && eating) {
      const progress = reduced ? 1 : Math.min(frame / 4, 1);
      if (progress > 0) closeMouth(img, (320-width)/2, 320-height-8, scale, progress);
    }
    milo.dataset.sprite = state;
    milo.dataset.spriteFrame = String(index);
  }
  requestAnimationFrame(animate);
})();
