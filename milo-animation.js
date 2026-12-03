// Render the team's original sprite sheets without altering their source images.
(() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 320; canvas.setAttribute('aria-hidden','true');
  milo.append(canvas);
  const context = canvas.getContext('2d'); context.imageSmoothingEnabled = false;
  const meltSource = document.createElement('canvas');
  meltSource.width = meltSource.height = 320;
  const meltContext = meltSource.getContext('2d');
  const fangMouth=new Image();fangMouth.src='assets/milo/flat-fang-mouth.png';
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
    if(feeding && day>=3 && fangMouth.complete && fangMouth.naturalWidth){
      context.clearRect(0,0,320,320);
      const pulse=eating&&!matchMedia('(prefers-reduced-motion: reduce)').matches?Math.sin(time/170)*2:0;
      context.drawImage(fangMouth,220,40,850,1070,42-pulse/2,12,236+pulse,296);
      milo.dataset.sprite='flat-fang-mouth';milo.dataset.melting='false';milo.dataset.corruptEating='true';
      return;
    }
    const state = feeding ? (day >= 3 ? 'eat' : 'idle')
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
    // Early days keep the intact body; a small mouth sits on the face.
    if(feeding && day < 3) {
      const mouthHeight=waiting?11:(reduced?8:8+(frame%3)*2);
      context.fillStyle='#382924';context.beginPath();
      context.ellipse(160,190,9,mouthHeight,0,0,Math.PI*2);context.fill();
      context.fillStyle='#a95f59';context.fillRect(156,190+mouthHeight-5,8,3);
    }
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
      const lift=(severity-1)*5;
      // Let the opening sag into the base rather than forming a rigid bite.
      function meltingOpening() {
        context.beginPath();context.moveTo(132,216-lift);
        context.bezierCurveTo(132,195-lift,177,195-lift,184,216-lift);
        context.bezierCurveTo(188,234,186,242,194,258);
        context.bezierCurveTo(199,271,198,291,214,309);
        context.lineTo(220,320);context.lineTo(100,320);
        context.bezierCurveTo(108,292,125,274,123,252);
        context.bezierCurveTo(121,237,130,226,132,216-lift);
        context.closePath();
      }
      context.save();context.globalCompositeOperation='destination-out';
      meltingOpening();context.fill();
      context.globalCompositeOperation='source-over';
      // Only the wet inner lip is dark; the missing body stays transparent.
      context.strokeStyle='#251b22';context.lineWidth=4;
      context.beginPath();context.moveTo(125,254);
      context.bezierCurveTo(123,235,132,227,132,216-lift);
      context.bezierCurveTo(132,195-lift,177,195-lift,184,216-lift);
      context.bezierCurveTo(188,234,186,242,194,258);context.stroke();
      const streams=[{x:129,y:224-lift,w:7,len:56},{x:186,y:226-lift,w:9,len:58},
        {x:115,y:260,w:6,len:26},{x:204,y:266,w:7,len:20}];
      for(const [i,stream] of streams.entries()) {
        if(severity===1 && i>1)continue;
        const pulse=reduced?3:Math.round((Math.sin(motion+i*1.7)+1)*5);
        const bottom=Math.min(300,stream.y+stream.len+severity*3+pulse);
        context.fillStyle='#17121c';
        context.beginPath();context.moveTo(stream.x,stream.y);
        context.bezierCurveTo(stream.x-4,stream.y+18,stream.x+4,bottom-16,stream.x-2,bottom-4);
        context.quadraticCurveTo(stream.x+stream.w/2,bottom+5,stream.x+stream.w,bottom-4);
        context.bezierCurveTo(stream.x+stream.w+3,bottom-18,stream.x+stream.w-3,stream.y+15,stream.x+stream.w,stream.y);
        context.closePath();context.fill();
        context.fillStyle='#554052';context.fillRect(stream.x+2,stream.y+5,2,Math.min(20,bottom-stream.y-8));
        const fall=reduced?5:(frame*4+i*9)%18;
        context.fillStyle='#17121c';context.fillRect(stream.x+2,Math.min(308,bottom+6+fall),Math.max(3,stream.w-3),5);
      }
      // Droplets collect beneath the opening as corruption deepens.
      context.fillStyle='#17121c';
      context.beginPath();context.ellipse(160,311,30+severity*9,4+severity,0,0,Math.PI*2);context.fill();
      context.fillStyle='#483342';context.fillRect(140,307,22,2);context.fillRect(177,309,12,2);
      context.restore();
      if(day>=5) {context.fillStyle='#392b29';context.fillRect(119,173,12,15);context.fillRect(188,173,12,15);}
    }
    milo.dataset.melting = String(feeding && day >= 3);
    milo.dataset.corruptEating = String((waiting || eating) && day >= 3);
    milo.dataset.sprite = state;
    milo.dataset.spriteFrame = String(index);
  }
  requestAnimationFrame(animate);
})();
