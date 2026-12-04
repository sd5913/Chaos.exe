// Render the team's original sprite sheets without altering their source images.
(() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 320; canvas.setAttribute('aria-hidden','true');
  milo.append(canvas);
  const context = canvas.getContext('2d'); context.imageSmoothingEnabled = false;
  const sheets = {};
  const definitions = {
    wideOpen: {file:'feeding-close.png', columns:6, rows:1, frames:6},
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
    let index = reduced ? 0 : waiting ? frame % 2 : state === 'fixed' ? Math.min(frame, sheet.frames - 1) : frame % sheet.frames;
    let sx, sy, sw, sh;
    if(state === 'wideOpen') {
      index = waiting ? 0 : reduced ? sheet.frames - 1 : Math.min(frame, sheet.frames - 1);
      sw = img.naturalWidth / sheet.columns;
      sx = index * sw;
      sy = 134;
      sh = 450;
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
    const size = state === 'wideOpen' ? 266 : 296;
    const scale = Math.min(size/sw,size/sh), width = sw*scale, height = sh*scale;
    const top = state === "wideOpen" ? (320-height)/2 : 320-height-8;
    context.drawImage(img,sx,sy,sw,sh,(320-width)/2,top,width,height);
    milo.dataset.sprite = state;
    milo.dataset.spriteFrame = String(index);
  }
  requestAnimationFrame(animate);
})();
