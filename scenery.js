// Low-resolution road trip backdrop. trip = 0 (Atlantic) to 1 (Pacific).
const Scenery = (() => {
  const cv = document.getElementById("road"), c = cv.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const LEN = 5200, CELL = 30;
  // sky top, sky bottom, far ridge, ground, ridge height, props
  const Z = [
    ["#6fb3d9","#d5ecee","#5d9fbd","#d9c795",5,["light","grass","umbrella","grass"]],
    ["#6fb3d9","#dceee6","#5f8f86","#5f9a56",26,["tree","tree","pine","barn"]],
    ["#74b7dc","#e3f0e2","#7d9d8b","#6da858",16,["city","tree","city","tree"]],
    ["#79bbdd","#eef2d6","#8fae72","#8db04c",7,["corn","corn","barn","silo"]],
    ["#7fbfde","#f5efcf","#b0ab62","#cdb255",5,["corn","turbine","silo","grass"]],
    ["#86c0dc","#f8e9c6","#b98f63","#cda968",20,["butte","grass","grass","turbine"]],
    ["#7fb2da","#f4e3cf","#6c7f9c","#6f9464",54,["pine","pine","tree","pine"]],
    ["#86a9d0","#fbd6ae","#c2714c","#d9935a",26,["cactus","butte","cactus","grass"]],
    ["#8697c4","#fcc597","#7a6a86","#8f8f55",38,["pine","grass","tree","pine"]],
    ["#7f82b8","#ffb380","#6b5c80","#c49a4e",16,["city","palm","palm","tree"]],
    ["#6f6ba6","#ff9c73","#c65f74","#e0b981",3,["palm","umbrella","palm","grass"]]
  ];
  let trip = 0, target = 0, last = 0, W, H, S;
  const hash = n => { const x = Math.sin(n * 127.1) * 43758.5; return x - Math.floor(x); };
  const hex = h => [1,3,5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { a = hex(a); b = hex(b); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t))})`; };
  const R = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
  const props = {
    tree(x,y){ R("#6b4a32",x,y-6,2,6); R("#2f6b3f",x-5,y-15,12,9); R("#3f8350",x-3,y-19,8,5); },
    pine(x,y){ R("#5a4030",x,y-4,2,4); for(let i=0;i<5;i++) R(i%2?"#2f6a50":"#24563f",x-i-1,y-22+i*4,4+i*2,4); },
    barn(x,y){ R("#a5342b",x-8,y-11,18,11); R("#7c241e",x-6,y-15,14,4); R("#f4eee2",x-1,y-7,5,7); },
    silo(x,y){ R("#c9d0d2",x-3,y-24,7,24); R("#8f999d",x-2,y-27,5,3); R("#a5342b",x+5,y-9,11,9); },
    corn(x,y){ for(let i=0;i<7;i++){ R("#4f8a3a",x-9+i*3,y-8,1,8); R("#e8c43d",x-9+i*3,y-9+i%2,1,3);} },
    grass(x,y){ for(let i=0;i<4;i++) R("#7c8a45",x-5+i*3,y-3-i%2,1,3+i%2); },
    turbine(x,y,t){ R("#f3f5f4",x,y-32,2,32); const a=t/900+x; for(let k=0;k<3;k++) for(let r=1;r<12;r++) R("#f3f5f4",x+Math.cos(a+k*2.09)*r,y-32+Math.sin(a+k*2.09)*r,1,1); },
    butte(x,y){ R("#a6553a",x-9,y-20,20,20); R("#bd6a48",x-9,y-20,13,20); R("#a6553a",x-13,y-7,28,7); },
    cactus(x,y){ R("#39704a",x,y-15,3,15); R("#39704a",x-5,y-10,5,2); R("#39704a",x-5,y-13,2,4); R("#39704a",x+3,y-7,5,2); R("#39704a",x+6,y-11,2,5); },
    palm(x,y){ R("#7d5b3d",x,y-20,2,20); R("#2f7450",x-7,y-22,16,2); R("#2f7450",x-4,y-24,10,2); R("#2f7450",x-8,y-20,3,3); R("#2f7450",x+7,y-20,3,3); },
    city(x,y){ [[-13,21],[-5,33],[4,17],[10,26]].forEach(([d,h],i)=>{ R(i%2?"#4e6174":"#617487",x+d,y-h,7,h); for(let r=3;r<h-3;r+=4) R("#f6d67b",x+d+2+(r%3),y-h+r,2,1); }); },
    light(x,y){ R("#f7f4ec",x-3,y-26,7,26); R("#b3261e",x-3,y-20,7,5); R("#b3261e",x-3,y-9,7,5); R("#ffc72c",x-2,y-30,5,4); R("#17211d",x-3,y-32,7,2); },
    umbrella(x,y){ R("#f7f4ec",x,y-8,1,8); R("#b3261e",x-6,y-10,13,3); R("#ffc72c",x-2,y-11,5,4); }
  };
  function size() {
    S = innerWidth < 600 ? 3 : 4;
    W = cv.width = Math.ceil(innerWidth / S); H = cv.height = Math.ceil(innerHeight / S);
    draw(performance.now());
  }
  function draw(t) {
    const z = trip * 10, i = Math.min(9, Math.floor(z)), f = z - i, a = Z[i], b = Z[i + 1];
    const cam = trip * LEN, road = H - 20, hor = road - 14;
    for (let k = 0; k < 12; k++) R(mix2(a, b, f, k / 11), 0, Math.floor(hor * k / 12), W, Math.ceil(hor / 12) + 1);
    // sun sinks as you head west
    const sx = Math.round(W * .82), sy = Math.round(hor * (.14 + trip * .62)), sr = 11;
    c.fillStyle = mix("#fff2b8", "#ffd35c", trip);
    for (let y = -sr; y <= sr; y++) { const w = Math.round(Math.sqrt(sr * sr - y * y)); c.fillRect(sx - w, sy + y, w * 2, 1); }
    for (let k = 0; k < 6; k++) { const x = ((k * 97 - cam * .08 - t / 900) % (W + 60) + W + 60) % (W + 60) - 40, y = 12 + hash(k) * hor * .4; R("#ffffffb0", x, y, 26, 5); R("#ffffffb0", x + 6, y - 4, 13, 4); }
    const ridge = a[4] + (b[4] - a[4]) * f, rc = mix(a[2], b[2], f);
    for (let x = 0; x < W; x += 2) {
      const n = x + Math.round(cam * .25), h = ridge * (.55 + .3 * Math.sin(n / 23) + .22 * Math.sin(n / 9.7 + 2) + .1 * Math.sin(n / 4.1));
      R(rc, x, hor - h, 2, h + 1); if (h > 38) R("#f5f7f8", x, hor - h, 2, h - 38);
    }
    R(mix(a[3], b[3], f), 0, hor, W, H - hor);
    const off = Math.floor(cam);
    for (let n = Math.floor(off / CELL) - 1; n <= (off + W) / CELL + 1; n++) {
      const wx = n * CELL + Math.floor(hash(n) * 14), zone = Math.max(0, Math.min(10, Math.round((wx - W * .3) / LEN * 10)));
      if (hash(n + 500) < .2) continue;
      const list = Z[zone][5]; props[list[Math.floor(hash(n + 90) * list.length)]](wx - off, road - 3, t);
    }
    R("#3d4447", 0, road, W, 15); R("#f4f4ee", 0, road + 1, W, 1); R("#f4f4ee", 0, road + 13, W, 1);
    for (let x = -(off % 18); x < W; x += 18) R("#ffc72c", x, road + 7, 9, 1);
    car(Math.round(W * .3), road + 9, Math.abs(target - trip) > .0004 && Math.floor(t / 90) % 2);
  }
  const mix2 = (a, b, f, k) => { const m = [0,1].map(j => { const p = hex(a[j]), q = hex(b[j]); return p.map((v, i) => v + (q[i] - v) * f); }); return `rgb(${m[0].map((v, i) => Math.round(v + (m[1][i] - v) * k))})`; };
  function car(x, y, bob) {
    y -= bob; R("#17211d", x - 11, y - 1, 25, 2);
    R("#c8372d", x - 12, y - 7, 26, 6); R("#c8372d", x - 7, y - 12, 15, 5); R("#cfe8ef", x - 5, y - 11, 5, 4); R("#cfe8ef", x + 1, y - 11, 5, 4);
    R("#e9dcc0", x - 12, y - 4, 26, 1); R("#ffe28a", x + 12, y - 6, 2, 2); R("#8a5a33", x - 6, y - 15, 12, 3);
    [-8, 6].forEach(d => { R("#17211d", x + d, y - 3 + bob, 5, 5); R("#b9c2c4", x + d + 2, y - 1 + bob, 1, 1); });
  }
  function loop(t) {
    const ease = 1 - Math.exp(-Math.min(t - last, 1000) / 470); last = t; // same speed at any frame rate
    if (still.matches) { if (trip !== target) { trip = target; draw(t); } }
    else if (!document.hidden) { const d = target - trip; trip = Math.abs(d) < .0002 ? target : trip + d * ease; draw(t); }
    requestAnimationFrame(loop);
  }
  addEventListener("resize", size); size(); requestAnimationFrame(loop);
  return { go(v, jump) { target = Math.max(0, Math.min(1, v)); if (jump) { trip = target; draw(performance.now()); } } };
})();
