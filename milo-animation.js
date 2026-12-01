// Render the team's original sprite sheets without altering their source images.
(() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 320; canvas.setAttribute('aria-hidden','true');
  milo.append(canvas);
  const context = canvas.getContext('2d'); context.imageSmoothingEnabled = false;
  const meltSource = document.createElement('canvas');
  meltSource.width = meltSource.height = 320;
  const meltContext = meltSource.getContext('2d');
  const sheets = {};
  const definitions = {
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
    const state = feeding ? 'eat'
      : day >= 5 ? 'hollow' : day === 4 ? 'fixed' : day === 3 ? 'glitch'
      : milo.classList.contains('sleepy') ? 'sleepy'
      : milo.classList.contains('happy') || milo.classList.contains('wave') ? 'happy' : 'idle';
    const mode = state + ':' + waiting + ':' + eating;
    if(mode !== previous) { previous = mode; frame = 0; } else frame++;
    const sheet = sheets[state], img = sheet.img;
    if(!img.complete || !img.naturalWidth) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const index = reduced ? 0 : waiting ? frame % 2 : state === 'fixed' ? Math.min(frame, sheet.frames - 1) : frame % sheet.frames;
    let sx, sy, sw, sh;
    if(state === 'idle') {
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
    // The original eating frames already have the missing lower-body mouth.
    // Corruption grows from that same cutout: soften the silhouette into
    // uneven hanging strips, then let the opening run through the base.
    if(feeding && day >= 3) {
      const severity = Math.min(4,day-2);
      const motion = reduced ? 0 : frame*.32;
      meltContext.clearRect(0,0,320,320);
      meltContext.drawImage(canvas,0,0);
      context.clearRect(0,0,320,320);
      context.drawImage(meltSource,0,0,320,174,0,0,320,174);
      for(let x=0;x<320;x+=4) {
        const wave = Math.sin(x*.085+motion)*.5+.5;
        const extension = severity*(3+wave*5);
        context.drawImage(meltSource,x,174,4,128,x,174,4,128+extension);
      }
      // Short pixel drips remain attached to the two sides of the body.
      const streams=[{x:89,y:265,w:11},{x:111,y:255,w:9},{x:210,y:257,w:12},{x:235,y:263,w:8}];
      for(const [i,stream] of streams.entries()) {
        const length = 9+severity*4+(reduced?0:Math.round((Math.sin(motion+i*1.6)+1)*4));
        context.fillStyle='#785437';context.fillRect(stream.x-2,stream.y,stream.w+4,length);
        context.fillStyle='#e4bc69';context.fillRect(stream.x,stream.y,stream.w,length-2);
        context.fillRect(stream.x+2,stream.y+length-2,stream.w-4,3);
        if(severity>=2) {context.fillStyle='#c49c58';context.fillRect(stream.x+3,Math.min(315,stream.y+length+8+(frame%4)*2),4,5);}
      }
      const lift=(severity-1)*5;
      const edge=[[-27,212-lift],[-18,203-lift],[17,203-lift],[17,209-lift],[30,209-lift],[30,222-lift],[38,222-lift],[38,242],[47,242],[47,269],[58,269],[58,320],[-57,320],[-57,274],[-47,274],[-47,248],[-37,248],[-37,225-lift],[-27,225-lift]];
      context.save();context.translate(160,0);
      context.globalCompositeOperation='destination-out';
      context.beginPath();edge.forEach(([x,y],i)=>i?context.lineTo(x,y):context.moveTo(x,y));context.closePath();context.fill();
      context.globalCompositeOperation='source-over';context.strokeStyle='#79513d';context.lineWidth=3;
      context.beginPath();edge.slice(0,10).forEach(([x,y],i)=>i?context.lineTo(x,y):context.moveTo(x,y));context.stroke();
      context.beginPath();edge.slice(14).forEach(([x,y],i)=>i?context.lineTo(x,y):context.moveTo(x,y));context.lineTo(edge[0][0],edge[0][1]);context.stroke();
      context.restore();
      if(severity>=2) {
        context.fillStyle='#9c794b';context.fillRect(77,307,48,4);context.fillRect(203,307,44,4);
        context.fillStyle='#d7b368';context.fillRect(82,304,36,4);context.fillRect(208,304,33,4);
      }
      if(day>=5) {context.fillStyle='#392b29';context.fillRect(119,173,12,15);context.fillRect(188,173,12,15);}
    }
    milo.dataset.melting = String(feeding && day >= 3);
    milo.dataset.corruptEating = String((waiting || eating) && day >= 3);
    milo.dataset.sprite = state;
    milo.dataset.spriteFrame = String(index);
  }
  requestAnimationFrame(animate);
})();

