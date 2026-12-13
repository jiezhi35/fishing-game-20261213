// Procedural fish: every species is drawn from its shape, colours and pattern
// in config.js, so a perch reads as a perch and a sturgeon reads as trouble.
// drawFish(ctx, species, x, y, length, dir, wiggle, alpha)

export function fishLength(kg) {
  return 34 + Math.cbrt(kg) * 52; // a 0.2kg minnow ~65px, a 20kg sturgeon ~175px
}

function bodyPath(ctx, shape, L, H) {
  ctx.beginPath();
  if (shape === 'round') {
    ctx.ellipse(0, 0, L * 0.42, H * 0.62, 0, 0, Math.PI * 2);
  } else if (shape === 'eel') {
    ctx.moveTo(-L * 0.55, 0);
    ctx.quadraticCurveTo(-L * 0.1, -H * 0.55, L * 0.42, -H * 0.18);
    ctx.quadraticCurveTo(L * 0.58, 0, L * 0.42, H * 0.2);
    ctx.quadraticCurveTo(-L * 0.1, H * 0.55, -L * 0.55, 0);
  } else if (shape === 'pike') {
    ctx.moveTo(-L * 0.5, 0);
    ctx.quadraticCurveTo(-L * 0.05, -H * 0.62, L * 0.3, -H * 0.34);
    ctx.lineTo(L * 0.58, -H * 0.1); ctx.lineTo(L * 0.6, H * 0.08);
    ctx.quadraticCurveTo(L * 0.25, H * 0.45, -L * 0.05, H * 0.55);
    ctx.quadraticCurveTo(-L * 0.35, H * 0.4, -L * 0.5, 0);
  } else if (shape === 'cat') {
    ctx.moveTo(-L * 0.52, 0);
    ctx.quadraticCurveTo(-L * 0.1, -H * 0.7, L * 0.34, -H * 0.42);
    ctx.quadraticCurveTo(L * 0.58, -H * 0.1, L * 0.52, H * 0.22);
    ctx.quadraticCurveTo(L * 0.1, H * 0.62, -L * 0.3, H * 0.45);
    ctx.quadraticCurveTo(-L * 0.5, H * 0.25, -L * 0.52, 0);
  } else { // deep & slim
    const lift = shape === 'deep' ? 0.78 : 0.5;
    ctx.moveTo(-L * 0.5, 0);
    ctx.quadraticCurveTo(-L * 0.12, -H * lift, L * 0.28, -H * lift * 0.72);
    ctx.quadraticCurveTo(L * 0.55, -H * 0.2, L * 0.55, 0);
    ctx.quadraticCurveTo(L * 0.55, H * 0.24, L * 0.26, H * lift * 0.66);
    ctx.quadraticCurveTo(-L * 0.14, H * lift, -L * 0.5, 0);
  }
  ctx.closePath();
}

export function drawFish(ctx, sp, x, y, L, dir = 1, wiggle = 0, alpha = 1) {
  const H = L * (sp.shape === 'deep' ? 0.46 : sp.shape === 'round' ? 0.62 : sp.shape === 'eel' ? 0.2 : 0.34);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;
  if (sp.glow) { ctx.shadowColor = 'rgba(150,255,220,0.9)'; ctx.shadowBlur = 26; }

  // tail, sweeping with the wiggle phase
  const sweep = Math.sin(wiggle) * H * 0.34;
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.44, 0);
  ctx.quadraticCurveTo(-L * 0.68, -H * 0.62 + sweep, -L * 0.74, -H * 0.72 + sweep);
  ctx.quadraticCurveTo(-L * 0.62, sweep * 0.6, -L * 0.74, H * 0.72 + sweep);
  ctx.quadraticCurveTo(-L * 0.66, H * 0.5 + sweep, -L * 0.44, 0);
  ctx.fill();

  // dorsal fin
  ctx.beginPath();
  ctx.moveTo(-L * 0.22, -H * 0.52);
  ctx.quadraticCurveTo(L * 0.02, -H * 1.02, L * 0.24, -H * 0.5);
  ctx.quadraticCurveTo(0, -H * 0.66, -L * 0.22, -H * 0.52);
  ctx.fill();

  // body with a belly gradient
  const grad = ctx.createLinearGradient(0, -H * 0.7, 0, H * 0.7);
  grad.addColorStop(0, sp.body); grad.addColorStop(0.62, sp.body); grad.addColorStop(1, sp.belly);
  bodyPath(ctx, sp.shape, L, H);
  ctx.fillStyle = grad; ctx.fill();
  ctx.shadowBlur = 0;

  // pattern, clipped to the body
  ctx.save();
  bodyPath(ctx, sp.shape, L, H); ctx.clip();
  ctx.globalAlpha = alpha * 0.55;
  if (sp.pattern === 'bars') {
    ctx.fillStyle = sp.fin;
    for (let i = 0; i < 5; i++) ctx.fillRect(-L * 0.36 + i * L * 0.17, -H, L * 0.07, H * 2);
  } else if (sp.pattern === 'stripe') {
    ctx.fillStyle = sp.fin;
    ctx.fillRect(-L * 0.55, -H * 0.12, L * 1.15, H * 0.24);
  } else if (sp.pattern === 'spots') {
    ctx.fillStyle = sp.fin;
    for (let i = 0; i < 16; i++) {
      const px = -L * 0.42 + ((i * 37) % 80) / 80 * L * 0.9;
      const py = -H * 0.5 + ((i * 53) % 70) / 70 * H;
      ctx.beginPath(); ctx.arc(px, py, Math.max(1.6, L * 0.022), 0, Math.PI * 2); ctx.fill();
    }
  } else if (sp.pattern === 'patches') {
    ctx.fillStyle = sp.fin;
    const blobs = [[-0.28, -0.2, 0.2], [0.02, 0.18, 0.26], [0.3, -0.28, 0.17], [-0.05, -0.42, 0.14]];
    for (const [bx, by, br] of blobs) {
      ctx.beginPath(); ctx.ellipse(bx * L, by * H, br * L * 0.55, br * H * 0.9, 0.4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (sp.pattern === 'scales' || sp.pattern === 'plates') {
    ctx.strokeStyle = sp.fin; ctx.lineWidth = Math.max(1, L * 0.012);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) {
      ctx.beginPath();
      ctx.arc(-L * 0.4 + c * L * 0.13 + (r % 2) * L * 0.06, -H * 0.42 + r * H * 0.28, L * 0.07, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
    if (sp.pattern === 'plates') {
      ctx.fillStyle = sp.fin;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(-L * 0.4 + i * L * 0.15, -H * 0.55);
        ctx.lineTo(-L * 0.34 + i * L * 0.15, -H * 0.85);
        ctx.lineTo(-L * 0.28 + i * L * 0.15, -H * 0.55);
        ctx.fill();
      }
    }
  } else if (sp.pattern === 'shine') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(L * 0.05, -H * 0.34, L * 0.36, H * 0.16, -0.08, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // pectoral fin, gill line, eye, mouth
  ctx.globalAlpha = alpha;
  ctx.fillStyle = sp.fin;
  ctx.save();
  ctx.translate(L * 0.18, H * 0.22); ctx.rotate(0.7 + Math.sin(wiggle * 1.4) * 0.25);
  ctx.beginPath(); ctx.ellipse(0, H * 0.18, L * 0.05, H * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(20,30,30,0.35)'; ctx.lineWidth = Math.max(1, L * 0.014);
  ctx.beginPath(); ctx.arc(L * 0.3, 0, H * 0.52, -1.1, 1.1); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(L * 0.4, -H * 0.18, Math.max(2, L * 0.045), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#17242a';
  ctx.beginPath(); ctx.arc(L * 0.42, -H * 0.18, Math.max(1.2, L * 0.026), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,30,0.55)';
  ctx.beginPath(); ctx.arc(L * 0.52, H * 0.08, L * 0.05, 0.4, 2.2); ctx.stroke();

  if (sp.shape === 'cat') { // whiskers
    ctx.strokeStyle = 'rgba(230,235,240,0.8)'; ctx.lineWidth = Math.max(1, L * 0.01);
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(L * 0.5, H * 0.05);
      ctx.quadraticCurveTo(L * 0.72, H * 0.05 + s * H * 0.3, L * 0.86, s * H * 0.55); ctx.stroke();
    }
  }
  ctx.restore();
}
