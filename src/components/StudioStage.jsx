import { useEffect, useRef } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Eraser } from 'lucide-react';
import { renderStudioComposition } from '../engine/compositor';

export default function StudioStage({
  t,
  baseImage,
  jewelryCutout,
  mode,
  preset,
  format,
  transform,
  onChangeTransform,
  onResetTransform,
  effects,
  eraserActive,
  onToggleEraser,
  onEraserClick,
  isGenerating,
  generatingStatus,
}) {
  const canvasRef = useRef(null);
  const lastRenderRef = useRef(null);
  const dragRef = useRef(null);

  const maxPreviewSide = 900;
  const scaleToPreview = maxPreviewSide / Math.max(format.width, format.height);
  const previewW = Math.round(format.width * scaleToPreview);
  const previewH = Math.round(format.height * scaleToPreview);

  useEffect(() => {
    if (!canvasRef.current || !baseImage) return;
    lastRenderRef.current = renderStudioComposition(canvasRef.current, {
      width: previewW,
      height: previewH,
      baseImage,
      jewelryCutout,
      mode,
      preset,
      transform,
      effects,
    });
  }, [baseImage, jewelryCutout, mode, preset, previewW, previewH, transform, effects]);

  // Attach non-passive wheel listener to avoid console passive listener warnings
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const onWheelNative = (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.02 : -0.02;
      const next = Math.max(0.06, Math.min(0.95, Number((transform.scale + delta).toFixed(3))));
      onChangeTransform({ ...transform, scale: next });
    };
    canvas.addEventListener('wheel', onWheelNative, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheelNative);
  }, [transform, onChangeTransform]);

  function getCanvasCoords(clientX, clientY) {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
      canvasW: canvas.width,
      canvasH: canvas.height,
    };
  }

  function handlePointerDown(e) {
    const coords = getCanvasCoords(e.clientX, e.clientY);
    if (!coords) return;

    const info = lastRenderRef.current;
    if (eraserActive && info?.jewelryBox && jewelryCutout) {
      const { cx, cy, targetW, targetH, rotation } = info.jewelryBox;
      const dx = coords.x - cx;
      const dy = coords.y - cy;
      const cos = Math.cos(-rotation);
      const sin = Math.sin(-rotation);
      let lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      if (transform.flipX) lx = -lx;

      const uCrop = (lx + targetW * 0.5) / Math.max(1, targetW);
      const vCrop = (ly + targetH * 0.5) / Math.max(1, targetH);

      if (uCrop >= 0 && uCrop <= 1 && vCrop >= 0 && vCrop <= 1) {
        const b = jewelryCutout.bounds;
        onEraserClick({
          nx: (b.x + uCrop * b.w) / Math.max(1, jewelryCutout.origWidth),
          ny: (b.y + vCrop * b.h) / Math.max(1, jewelryCutout.origHeight),
        });
      }
      return;
    }

    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      startX: coords.x,
      startY: coords.y,
      origNx: transform.nx,
      origNy: transform.ny,
      drawW: info?.rect?.drawW || coords.canvasW,
      drawH: info?.rect?.drawH || coords.canvasH,
    };
  }

  function handlePointerMove(e) {
    if (!dragRef.current) return;
    const coords = getCanvasCoords(e.clientX, e.clientY);
    if (!coords) return;
    const dx = coords.x - dragRef.current.startX;
    const dy = coords.y - dragRef.current.startY;
    const nx = Math.max(0.05, Math.min(0.95, dragRef.current.origNx + dx / dragRef.current.drawW));
    const ny = Math.max(0.05, Math.min(0.95, dragRef.current.origNy + dy / dragRef.current.drawH));
    onChangeTransform({ ...transform, nx, ny });
  }

  function handlePointerUp(e) {
    if (dragRef.current) {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
      dragRef.current = null;
    }
  }

  // Strictly locked aspect-ratio sizing (zero squishing on narrow mobile viewports)
  const ratio = format.width / format.height;
  const maxHeightVh = format.width < format.height ? 54 : 58;
  const frameWidthStyle = {
    width: `min(100%, ${Math.round(520 * ratio)}px, calc(${maxHeightVh}vh * ${ratio.toFixed(4)}))`,
    aspectRatio: `${format.width} / ${format.height}`,
    height: 'auto',
  };

  const cutoutBadgeText =
    jewelryCutout?.hasNativeAlpha && !jewelryCutout?.cutoutApplied
      ? t('studio.pngAlphaBadge')
      : t('studio.cutoutBadge');

  return (
    <div className="stage-sticky">
      <div className="stage-card">
        <div className="stage-topbar">
          <div className="stage-status">
            <span className="stage-chip">
              {format.label} · {format.ratio}
            </span>
            <span className="stage-chip mono-num">
              {format.width}×{format.height}
            </span>
            <span className="stage-chip stage-cutout-chip">{cutoutBadgeText}</span>
          </div>

          <div className="stage-tools">
            <button
              id="stage-zoom-out"
              type="button"
              className="stage-icon-btn"
              title={t('studio.zoomOut')}
              onClick={() =>
                onChangeTransform({
                  ...transform,
                  scale: Math.max(0.06, Number((transform.scale - 0.03).toFixed(3))),
                })
              }
            >
              <ZoomOut size={15} />
            </button>
            <button
              id="stage-zoom-in"
              type="button"
              className="stage-icon-btn"
              title={t('studio.zoomIn')}
              onClick={() =>
                onChangeTransform({
                  ...transform,
                  scale: Math.min(0.95, Number((transform.scale + 0.03).toFixed(3))),
                })
              }
            >
              <ZoomIn size={15} />
            </button>
            <button
              id="stage-toggle-eraser"
              type="button"
              className={`stage-icon-btn ${eraserActive ? 'active' : ''}`}
              title={t('studio.magicEraser')}
              onClick={onToggleEraser}
            >
              <Eraser size={15} />
            </button>
            <button
              id="stage-reset-pos"
              type="button"
              className="stage-icon-btn"
              title={t('studio.resetTransform')}
              onClick={onResetTransform}
            >
              <RotateCcw size={15} />
            </button>
          </div>
        </div>

        <div className="stage-viewport">
          <div className="canvas-frame" style={frameWidthStyle}>
            <canvas
              ref={canvasRef}
              id="studio-live-canvas"
              className={`studio-canvas ${eraserActive ? 'eraser-cursor' : ''}`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            />
            {isGenerating && (
              <div className="stage-generating-overlay">
                <div className="spinner" />
                <span>{generatingStatus || t('studio.generating')}</span>
              </div>
            )}
          </div>
        </div>

        <div className="stage-hint-bar">
          {eraserActive ? t('studio.magicEraserActive') : t('studio.dragHint')}
        </div>
      </div>
    </div>
  );
}
