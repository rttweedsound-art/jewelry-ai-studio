/**
 * Compute focal-aware cover crop rectangle so ears, hands, wrists, and pedestals
 * never get cropped awkwardly across 1:1, 9:16, 4:5, and 16:9 aspect ratios.
 */
export function computeCoverRect(canvasW, canvasH, imgW, imgH, focalX = 0.5, focalY = 0.5) {
  const scale = Math.max(canvasW / imgW, canvasH / imgH);
  const drawW = imgW * scale;
  const drawH = imgH * scale;

  let drawX = canvasW * 0.5 - focalX * drawW;
  let drawY = canvasH * 0.5 - focalY * drawH;

  // Clamp so image always covers the entire canvas
  drawX = Math.min(0, Math.max(canvasW - drawW, drawX));
  drawY = Math.min(0, Math.max(canvasH - drawH, drawY));

  return { drawX, drawY, drawW, drawH, scale };
}

function getOrCreateScratch(ref, w, h) {
  if (!ref.canvas) ref.canvas = document.createElement('canvas');
  if (ref.canvas.width !== w || ref.canvas.height !== h) {
    ref.canvas.width = w;
    ref.canvas.height = h;
  }
  const ctx = ref.canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  return { canvas: ref.canvas, ctx };
}

const shadowScratch = { canvas: null };
const jewelScratch = { canvas: null };
const reflScratch = { canvas: null };
const lobeScratch = { canvas: null };

export function computeJewelryGeometry(rect, jewelryCutout, transform) {
  const jw = jewelryCutout.width;
  const jh = jewelryCutout.height;
  const aspect = jw / Math.max(1, jh);
  const baseDim = Math.min(rect.drawW, rect.drawH);
  const maxSpan = baseDim * transform.scale;

  let targetW;
  let targetH;
  if (aspect >= 1) {
    targetW = maxSpan;
    targetH = maxSpan / aspect;
  } else {
    targetH = maxSpan;
    targetW = maxSpan * aspect;
  }

  const cx = rect.drawX + transform.nx * rect.drawW;
  const cy = rect.drawY + transform.ny * rect.drawH;

  return { cx, cy, targetW, targetH };
}

/**
 * Render full photorealistic studio composition onto targetCanvas.
 * Used identically for live interactive preview and 2K final export.
 */
export function renderStudioComposition(targetCanvas, state) {
  const { width, height, baseImage, jewelryCutout, mode, preset, transform, effects } = state;
  if (!targetCanvas || !baseImage) return null;

  if (targetCanvas.width !== width || targetCanvas.height !== height) {
    targetCanvas.width = width;
    targetCanvas.height = height;
  }

  const ctx = targetCanvas.getContext('2d');
  ctx.clearRect(0, 0, width, height);

  const imgW = baseImage.naturalWidth || baseImage.width || 1024;
  const imgH = baseImage.naturalHeight || baseImage.height || 1024;
  const rect = computeCoverRect(
    width,
    height,
    imgW,
    imgH,
    preset?.focalX ?? 0.5,
    preset?.focalY ?? 0.5
  );

  // 1. Base portrait or studio backdrop
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(baseImage, rect.drawX, rect.drawY, rect.drawW, rect.drawH);
  ctx.restore();

  if (!jewelryCutout?.canvas) {
    return { rect, jewelryBox: null };
  }

  const { cx, cy, targetW, targetH } = computeJewelryGeometry(rect, jewelryCutout, transform);
  const rad = ((transform.rotation || 0) * Math.PI) / 180;
  const flipScaleX = transform.flipX ? -1 : 1;
  const scaleFactor = Math.min(width, height) / 1080;

  const isHandOrWristWrap =
    mode === 'model' &&
    (preset?.placement === 'hand' || preset?.placement === 'wrist') &&
    Boolean(effects?.wrapBlend);

  // 2. Prepare color-graded + wrap-masked jewelry pass FIRST
  //    so reflections and cast shadows use the EXACT visible silhouette
  //    (eliminating phantom shadows from tucked-away rear ring arcs/necklace tips).
  const jPad = 16;
  const jw = Math.max(8, Math.ceil(targetW + jPad * 2));
  const jh = Math.max(8, Math.ceil(targetH + jPad * 2));
  const { canvas: jc, ctx: jctx } = getOrCreateScratch(jewelScratch, jw, jh);

  const warmthVal = (effects?.warmth ?? 0) + (preset?.warmth ?? 0);
  const brilliance = effects?.brilliance ?? 1.05;
  const brightness = 0.94 + brilliance * 0.08;
  const contrast = 0.96 + brilliance * 0.12;
  const saturate = 0.95 + brilliance * 0.08 + Math.max(0, warmthVal * 0.008);
  const sepia = Math.max(0, Math.min(0.28, warmthVal * 0.01));
  const hueShift = warmthVal < 0 ? warmthVal * 0.4 : 0;

  jctx.save();
  jctx.imageSmoothingEnabled = true;
  jctx.imageSmoothingQuality = 'high';
  jctx.filter = `brightness(${brightness.toFixed(3)}) contrast(${contrast.toFixed(3)}) saturate(${saturate.toFixed(3)}) sepia(${sepia.toFixed(3)}) hue-rotate(${hueShift.toFixed(1)}deg)`;
  jctx.drawImage(jewelryCutout.canvas, jPad, jPad, targetW, targetH);
  jctx.restore();

  // Subtle environmental light tint so piece shares scene camera temperature
  if (preset?.ambientTint) {
    jctx.save();
    jctx.globalCompositeOperation = 'source-atop';
    jctx.fillStyle = preset.ambientTint;
    jctx.fillRect(0, 0, jw, jh);
    jctx.restore();
  }

  // Skin Wrap Blend for rings & bracelets on hand/wrist:
  // - Cylindrical left/right edge shading curving around finger/wrist
  // - Gentle outer-edge alpha taper so shoulders tuck smoothly around skin
  // - Optional rear-band vertical cutoff (wrapCutoff < 0.98) for 3/4 side-angle ring photos
  if (isHandOrWristWrap) {
    // Cylindrical wrap shading across band width
    jctx.save();
    jctx.globalCompositeOperation = 'source-atop';
    const wrapGrad = jctx.createLinearGradient(jPad, 0, jPad + targetW, 0);
    wrapGrad.addColorStop(0, 'rgba(38, 22, 12, 0.48)');
    wrapGrad.addColorStop(0.18, 'rgba(38, 22, 12, 0.12)');
    wrapGrad.addColorStop(0.5, 'rgba(255, 248, 236, 0.12)');
    wrapGrad.addColorStop(0.82, 'rgba(38, 22, 12, 0.12)');
    wrapGrad.addColorStop(1, 'rgba(38, 22, 12, 0.48)');
    jctx.fillStyle = wrapGrad;
    jctx.fillRect(jPad, jPad, targetW, targetH);
    jctx.restore();

    // Gentle left/right flank taper so band edges curve cleanly around finger/wrist sides
    jctx.save();
    jctx.globalCompositeOperation = 'destination-in';
    const sideMask = jctx.createLinearGradient(jPad, 0, jPad + targetW, 0);
    sideMask.addColorStop(0, 'rgba(255,255,255,0)');
    sideMask.addColorStop(0.06, 'rgba(255,255,255,0.92)');
    sideMask.addColorStop(0.11, 'rgba(255,255,255,1)');
    sideMask.addColorStop(0.89, 'rgba(255,255,255,1)');
    sideMask.addColorStop(0.94, 'rgba(255,255,255,0.92)');
    sideMask.addColorStop(1, 'rgba(255,255,255,0)');
    jctx.fillStyle = sideMask;
    jctx.fillRect(0, 0, jw, jh);
    jctx.restore();

    // Optional bottom rear-loop tuck for 3/4 side-angle rings or bangles
    const wrapCutoff = Number.isFinite(effects?.wrapCutoff) ? effects.wrapCutoff : 0.98;
    if (wrapCutoff < 0.98) {
      const fadeStart = Math.max(0.25, Math.min(0.96, wrapCutoff));
      const fadeEnd = Math.min(1, fadeStart + 0.14);
      jctx.save();
      jctx.globalCompositeOperation = 'destination-in';
      const wrapMask = jctx.createLinearGradient(0, jPad, 0, jPad + targetH);
      wrapMask.addColorStop(0, 'rgba(255,255,255,1)');
      wrapMask.addColorStop(fadeStart, 'rgba(255,255,255,1)');
      wrapMask.addColorStop(fadeEnd, 'rgba(255,255,255,0)');
      wrapMask.addColorStop(1, 'rgba(255,255,255,0)');
      jctx.fillStyle = wrapMask;
      jctx.fillRect(0, 0, jw, jh);
      jctx.restore();
    }
  }

  // Subtle neck-side wrap fade so flat necklace chain tips tuck behind neck / bust stand
  if ((mode === 'model' && preset?.placement === 'neck') || (mode === 'scene' && preset?.id === 'bust-stand')) {
    jctx.save();
    jctx.globalCompositeOperation = 'destination-in';
    const neckMask = jctx.createLinearGradient(0, jPad, 0, jPad + targetH);
    neckMask.addColorStop(0, 'rgba(255,255,255,0)');
    neckMask.addColorStop(0.22, 'rgba(255,255,255,0.62)');
    neckMask.addColorStop(0.38, 'rgba(255,255,255,1)');
    neckMask.addColorStop(1, 'rgba(255,255,255,1)');
    jctx.fillStyle = neckMask;
    jctx.fillRect(0, 0, jw, jh);
    jctx.restore();
  }

  // 3. Surface reflection (in Studio Scene mode on reflective plinths) using masked jc
  const reflAmt = (effects?.reflection ?? 1) * (preset?.reflection ?? 0);
  if (mode === 'scene' && reflAmt > 0.01) {
    const pad = Math.ceil(Math.max(targetW, targetH) * 0.45);
    const sw = Math.max(16, Math.ceil(targetW + pad));
    const sh = Math.max(16, Math.ceil(targetH + pad));
    const { canvas: rc, ctx: rctx } = getOrCreateScratch(reflScratch, sw, sh);

    rctx.save();
    rctx.translate(sw * 0.5, sh * 0.5);
    rctx.scale(flipScaleX, -0.78);
    rctx.rotate(-rad);
    rctx.drawImage(jc, jPad, jPad, targetW, targetH, -targetW * 0.5, -targetH * 0.5, targetW, targetH);
    rctx.restore();

    rctx.save();
    rctx.globalCompositeOperation = 'destination-in';
    const grad = rctx.createLinearGradient(0, sh * 0.08, 0, sh * 0.92);
    grad.addColorStop(0, 'rgba(255,255,255,0.68)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.18)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    rctx.fillStyle = grad;
    rctx.fillRect(0, 0, sw, sh);
    rctx.restore();

    ctx.save();
    ctx.globalAlpha = Math.min(0.45, reflAmt);
    ctx.filter = `blur(${Math.max(1, 2.2 * scaleFactor).toFixed(1)}px)`;
    ctx.drawImage(rc, cx - sw * 0.5, cy + targetH * 0.72 - sh * 0.5);
    ctx.restore();
  }

  // 4. Soft directional cast shadow + tighter contact AO shadow using masked jc
  const shadowStrength = (effects?.shadow ?? 0.85) * (preset?.shadowOpacity ?? 0.5);
  if (shadowStrength > 0.01) {
    const pad = Math.ceil(Math.max(targetW, targetH) * 0.5 + 48 * scaleFactor);
    const sw = Math.max(16, Math.ceil(targetW + pad));
    const sh = Math.max(16, Math.ceil(targetH + pad));
    const { canvas: sc, ctx: sctx } = getOrCreateScratch(shadowScratch, sw, sh);

    sctx.save();
    sctx.translate(sw * 0.5, sh * 0.5);
    sctx.rotate(rad);
    sctx.scale(flipScaleX, 1);
    sctx.drawImage(jc, jPad, jPad, targetW, targetH, -targetW * 0.5, -targetH * 0.5, targetW, targetH);
    sctx.restore();

    sctx.save();
    sctx.globalCompositeOperation = 'source-in';
    sctx.fillStyle = preset?.shadowColor || 'rgba(30, 20, 12, 0.55)';
    sctx.fillRect(0, 0, sw, sh);
    sctx.restore();

    const ox = (preset?.shadowOffsetX ?? 0) * scaleFactor;
    const oy = (preset?.shadowOffsetY ?? 10) * scaleFactor;
    const blur = Math.max(2, (preset?.shadowBlur ?? 14) * scaleFactor);

    // Wide cast shadow
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = Math.min(0.85, shadowStrength * 0.82);
    ctx.filter = `blur(${blur.toFixed(1)}px)`;
    ctx.drawImage(sc, cx + ox - sw * 0.5, cy + oy - sh * 0.5);
    ctx.restore();

    // Tighter contact AO shadow beneath piece
    if (mode === 'scene') {
      const groundY = cy + targetH * 0.44;
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = Math.min(0.65, shadowStrength * 0.72);
      const aoGrad = ctx.createRadialGradient(
        cx + ox * 0.35,
        groundY,
        targetW * 0.05,
        cx + ox * 0.35,
        groundY,
        targetW * 0.48
      );
      aoGrad.addColorStop(0, preset?.shadowColor || 'rgba(20, 14, 10, 0.65)');
      aoGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.translate(cx + ox * 0.35, groundY);
      ctx.scale(1, 0.22);
      ctx.fillStyle = aoGrad;
      ctx.beginPath();
      ctx.arc(0, 0, targetW * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = Math.min(0.48, shadowStrength * 0.46);
      ctx.filter = `blur(${Math.max(1.5, blur * 0.34).toFixed(1)}px)`;
      ctx.drawImage(sc, cx + ox * 0.32 - sw * 0.5, cy + oy * 0.32 - sh * 0.5);
      ctx.restore();
    }

    // Subtle skin-contact crevice shadow beneath ring/bangle band
    if (isHandOrWristWrap) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = Math.min(0.55, shadowStrength * 0.68);
      ctx.translate(cx + ox * 0.15, cy + oy * 0.25);
      ctx.rotate(rad);
      const bandOffsetY = preset.placement === 'hand' ? targetH * 0.08 : targetH * 0.04;
      const bandRx = targetW * 0.47;
      const bandRy = Math.max(2.5, (preset.placement === 'hand' ? targetH * 0.16 : targetH * 0.22));
      const cg = ctx.createRadialGradient(0, bandOffsetY, bandRy * 0.15, 0, bandOffsetY, bandRx);
      cg.addColorStop(0, preset?.shadowColor || 'rgba(42, 24, 12, 0.62)');
      cg.addColorStop(0.62, 'rgba(42, 24, 12, 0.22)');
      cg.addColorStop(1, 'rgba(42, 24, 12, 0)');
      ctx.translate(0, bandOffsetY);
      ctx.scale(1, bandRy / Math.max(1, bandRx));
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, bandRx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 5. Draw final color-graded & wrap-masked jewelry piece
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rad);
  ctx.scale(flipScaleX, 1);
  ctx.drawImage(jc, -jw * 0.5, -jh * 0.5);
  ctx.restore();

  // 6. Through-the-Lobe Hoop Occlusion (human ear models & sculptural ear stand)
  if (
    ((mode === 'model' && preset?.placement === 'ear') || (mode === 'scene' && preset?.id === 'ear-stand')) &&
    effects?.hoopThroughLobe &&
    preset?.lobeClip
  ) {
    const clip = preset.lobeClip;
    const lcX = rect.drawX + clip.cx * rect.drawW;
    const lcY = rect.drawY + clip.cy * rect.drawH;
    const rx = clip.rx * rect.drawW;
    const ry = clip.ry * rect.drawH;
    const pierceX = rect.drawX + clip.pierceX * rect.drawW;
    const pierceY = rect.drawY + clip.pierceY * rect.drawH;

    // Soft feathered skin patch from baseImage layered over the back arc of the hoop
    const { canvas: lc, ctx: lctx } = getOrCreateScratch(lobeScratch, width, height);
    lctx.save();
    lctx.translate(lcX, lcY);
    lctx.rotate(clip.angle || 0);
    const maskGrad = lctx.createRadialGradient(0, 0, Math.min(rx, ry) * 0.32, 0, 0, Math.max(rx, ry) * 1.15);
    maskGrad.addColorStop(0, 'rgba(255,255,255,1)');
    maskGrad.addColorStop(0.68, 'rgba(255,255,255,0.92)');
    maskGrad.addColorStop(1, 'rgba(255,255,255,0)');
    lctx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
    lctx.fillStyle = maskGrad;
    lctx.beginPath();
    lctx.arc(0, 0, Math.max(rx, ry) * 1.15, 0, Math.PI * 2);
    lctx.fill();
    lctx.restore();

    lctx.save();
    lctx.globalCompositeOperation = 'source-in';
    lctx.drawImage(baseImage, rect.drawX, rect.drawY, rect.drawW, rect.drawH);
    lctx.restore();

    ctx.save();
    ctx.drawImage(lc, 0, 0);
    ctx.restore();

    // Subtle piercing hole contact shadow where hoop exits the front of the earlobe
    ctx.save();
    const holeGrad = ctx.createRadialGradient(
      pierceX,
      pierceY,
      0,
      pierceX,
      pierceY,
      Math.max(4, 7.5 * scaleFactor)
    );
    holeGrad.addColorStop(0, 'rgba(42, 22, 12, 0.72)');
    holeGrad.addColorStop(0.55, 'rgba(42, 22, 12, 0.25)');
    holeGrad.addColorStop(1, 'rgba(42, 22, 12, 0)');
    ctx.fillStyle = holeGrad;
    ctx.beginPath();
    ctx.arc(pierceX, pierceY, Math.max(4, 7.5 * scaleFactor), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 7. Subtle environmental finish tying jewelry & scene together
  if (mode === 'scene') {
    if (preset?.finish === 'vignette') {
      ctx.save();
      const vg = ctx.createRadialGradient(
        width * 0.5,
        height * 0.44,
        Math.min(width, height) * 0.24,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.75
      );
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.28)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    } else if (preset?.finish === 'dappled') {
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      ctx.globalAlpha = 0.22;
      const dg = ctx.createLinearGradient(0, 0, width, height);
      dg.addColorStop(0, 'rgba(255, 232, 178, 0.8)');
      dg.addColorStop(0.5, 'rgba(110, 92, 58, 0.3)');
      dg.addColorStop(1, 'rgba(255, 226, 160, 0.7)');
      ctx.fillStyle = dg;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  return {
    rect,
    jewelryBox: { cx, cy, targetW, targetH, rotation: rad },
  };
}
