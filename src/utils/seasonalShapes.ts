/**
 * Shared lightweight 2D canvas shape renderers for seasonal themes.
 * Zero object allocations per frame; designed for crisp Retina display.
 */

export function drawSnowflake(
  ctx: CanvasRenderingContext2D,
  r: number,
  color: string,
  detailed = true,
) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(0.85, r * 0.14);

  const branchPos = r * 0.56;
  const branchLen = r * 0.34;
  const branchPos2 = r * 0.8;
  const branchLen2 = r * 0.2;

  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    // Main crystal arm
    ctx.moveTo(0, 0);
    ctx.lineTo(cos * r, sin * r);

    if (detailed && r >= 3.2) {
      // Primary side fern branches
      const px = cos * branchPos;
      const py = sin * branchPos;
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(a + 0.65) * branchLen, py + Math.sin(a + 0.65) * branchLen);
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.cos(a - 0.65) * branchLen, py + Math.sin(a - 0.65) * branchLen);

      if (r >= 5.2) {
        const px2 = cos * branchPos2;
        const py2 = sin * branchPos2;
        ctx.moveTo(px2, py2);
        ctx.lineTo(px2 + Math.cos(a + 0.72) * branchLen2, py2 + Math.sin(a + 0.72) * branchLen2);
        ctx.moveTo(px2, py2);
        ctx.lineTo(px2 + Math.cos(a - 0.72) * branchLen2, py2 + Math.sin(a - 0.72) * branchLen2);
      }
    }
  }
  ctx.stroke();

  // Tiny center crystal glint
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.8, r * 0.16), 0, Math.PI * 2);
  ctx.fill();
}

export function drawChristmasStar(
  ctx: CanvasRenderingContext2D,
  r: number,
  color: string,
) {
  ctx.fillStyle = color;
  // Soft 4-point long star + diagonal short spikes
  ctx.beginPath();
  const spikes = 8;
  for (let i = 0; i < spikes * 2; i++) {
    const rad = i % 2 === 0 ? (i % 4 === 0 ? r * 1.45 : r * 0.85) : r * 0.24;
    const a = (i * Math.PI) / spikes - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
}

export function drawPomegranateSeed(
  ctx: CanvasRenderingContext2D,
  r: number,
  color: string,
) {
  // Glossy teardrop ruby aril
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.15);
  ctx.bezierCurveTo(r * 0.95, -r * 0.25, r * 0.85, r * 0.95, 0, r * 1.05);
  ctx.bezierCurveTo(-r * 0.85, r * 0.95, -r * 0.95, -r * 0.25, 0, -r * 1.15);
  ctx.closePath();
  ctx.fill();

  // Tiny specular jewel glint
  ctx.fillStyle = "rgba(255,240,245,0.68)";
  ctx.beginPath();
  ctx.ellipse(-r * 0.24, -r * 0.15, r * 0.18, r * 0.34, -0.3, 0, Math.PI * 2);
  ctx.fill();
}

export function drawWatermelonSlice(ctx: CanvasRenderingContext2D, r: number) {
  // Outer emerald rind
  ctx.fillStyle = "#10B981";
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI, false);
  ctx.closePath();
  ctx.fill();

  // Cream inner rim
  ctx.fillStyle = "#ECFDF5";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.84, 0, Math.PI, false);
  ctx.closePath();
  ctx.fill();

  // Ruby red flesh
  ctx.fillStyle = "#E11D48";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI, false);
  ctx.closePath();
  ctx.fill();

  // Tiny dark seeds
  ctx.fillStyle = "#1F0712";
  const sr = Math.max(0.55, r * 0.08);
  ctx.beginPath();
  ctx.arc(-r * 0.28, r * 0.34, sr, 0, Math.PI * 2);
  ctx.arc(0, r * 0.44, sr, 0, Math.PI * 2);
  ctx.arc(r * 0.28, r * 0.34, sr, 0, Math.PI * 2);
  ctx.fill();
}

export function drawBlossom(
  ctx: CanvasRenderingContext2D,
  r: number,
  color: string,
) {
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.56, r * 0.36, r * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Warm golden stamen center
  ctx.fillStyle = "#FDE047";
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.9, r * 0.22), 0, Math.PI * 2);
  ctx.fill();
}

export function drawSpringLeaf(
  ctx: CanvasRenderingContext2D,
  r: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.72, -r * 0.15, 0, r);
  ctx.quadraticCurveTo(-r * 0.72, -r * 0.15, 0, -r);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(6, 78, 59, 0.35)";
  ctx.lineWidth = Math.max(0.6, r * 0.09);
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.72);
  ctx.lineTo(0, r * 0.85);
  ctx.stroke();
}

export function drawMapleLeaf(
  ctx: CanvasRenderingContext2D,
  r: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.15);
  ctx.lineTo(r * 0.28, -r * 0.42);
  ctx.lineTo(r * 0.88, -r * 0.62);
  ctx.lineTo(r * 0.62, -r * 0.08);
  ctx.lineTo(r * 1.05, r * 0.12);
  ctx.lineTo(r * 0.45, r * 0.48);
  ctx.lineTo(r * 0.56, r * 0.78);
  ctx.lineTo(0, r * 0.54);
  ctx.lineTo(-r * 0.56, r * 0.78);
  ctx.lineTo(-r * 0.45, r * 0.48);
  ctx.lineTo(-r * 1.05, r * 0.12);
  ctx.lineTo(-r * 0.62, -r * 0.08);
  ctx.lineTo(-r * 0.88, -r * 0.62);
  ctx.lineTo(-r * 0.28, -r * 0.42);
  ctx.closePath();
  ctx.fill();

  // Stem & subtle center vein
  ctx.strokeStyle = "rgba(67, 20, 7, 0.55)";
  ctx.lineWidth = Math.max(0.65, r * 0.1);
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.68);
  ctx.lineTo(0, r * 1.15);
  ctx.stroke();
}

export function drawCrescent(
  ctx: CanvasRenderingContext2D,
  r: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0.35 * Math.PI, 1.65 * Math.PI, false);
  ctx.quadraticCurveTo(-r * 0.22, 0, Math.cos(0.35 * Math.PI) * r, Math.sin(0.35 * Math.PI) * r);
  ctx.closePath();
  ctx.fill();
}
