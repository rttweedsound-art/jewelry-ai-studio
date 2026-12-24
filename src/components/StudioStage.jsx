import { useEffect, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Eraser,
  Sparkles,
  Download,
  Copy,
  Columns2,
  CheckCircle2,
  MoveHorizontal,
  X,
} from 'lucide-react';
import { renderStudioComposition } from '../engine/compositor';

export default function StudioStage({
  t,
  baseImage,
  jewelryCutout,
  rawJewelrySrc,
  mode,
  preset,
  format,
  formats,
  onSelectFormat,
  transform,
  onChangeTransform,
  onResetTransform,
  effects,
  eraserActive,
  onToggleEraser,
  onEraserClick,
  isGenerating,
  onGenerate,
  generatedResult,
  onClearGenerated,
  folders,
  lang,
  onAssignFolder,
  onDownload,
  onCopyImage,
  errorMsg,
  onDismissError,
  onGoToCredits,
  credits,
}) {
  const canvasRef = useRef(null);
  const lastRenderRef = useRef(null);
  const dragRef = useRef(null);
  const [compareMode, setCompareMode] = useState(false);
  const [comparePct, setComparePct] = useState(52);
  const compareDraggingRef = useRef(false);

  // Determine preview canvas dimensions matching selected output aspect ratio
  const maxPreviewSide = 900;
  const ratioW = format.width;
  const ratioH = format.height;
  const scaleToPreview = maxPreviewSide / Math.max(ratioW, ratioH);
  const previewW = Math.round(ratioW * scaleToPreview);
  const previewH = Math.round(ratioH * scaleToPreview);

  useEffect(() => {
    setCompareMode(false);
  }, [generatedResult?.id]);

  useEffect(() => {
    if (!canvasRef.current || !baseImage) return;
    if (generatedResult && !compareMode) return;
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
  }, [
    baseImage,
    jewelryCutout,
    mode,
    preset,
    previewW,
    previewH,
    transform,
    effects,
    generatedResult,
    compareMode,
  ]);

  function getCanvasCoords(clientX, clientY) {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    return { x, y, canvasW: canvas.width, canvasH: canvas.height };
  }

  function handlePointerDown(e) {
    if (generatedResult) return;
    const coords = getCanvasCoords(e.clientX, e.clientY);
    if (!coords) return;

    const info = lastRenderRef.current;
    if (eraserActive && info?.jewelryBox && jewelryCutout) {
      // Map clicked canvas pixel back to normalized coordinates inside original jewelry image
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
        const origX = b.x + uCrop * b.w;
        const origY = b.y + vCrop * b.h;
        onEraserClick({
          nx: origX / Math.max(1, jewelryCutout.origWidth),
          ny: origY / Math.max(1, jewelryCutout.origHeight),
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

  // Attach non-passive wheel listener to avoid console passive event warnings
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || generatedResult) return undefined;
    const onWheelNative = (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.02 : -0.02;
      const next = Math.max(0.06, Math.min(0.95, Number((transform.scale + delta).toFixed(3))));
      onChangeTransform({ ...transform, scale: next });
    };
    canvas.addEventListener('wheel', onWheelNative, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheelNative);
  }, [generatedResult, transform, onChangeTransform]);

  function updateCompareFromClientX(clientX, container) {
    const r = container.getBoundingClientRect();
    if (!r.width) return;
    const pct = Math.max(2, Math.min(98, ((clientX - r.left) / r.width) * 100));
    setComparePct(pct);
  }

  // Exact locked aspect-ratio sizing across desktop and narrow mobile viewports (zero squishing!)
  const ratio = format.width / format.height;
  const maxHeightVh = format.width < format.height ? 58 : 56;
  const frameWidthStyle = {
    width: `min(100%, ${Math.round(560 * ratio)}px, calc(${maxHeightVh}vh * ${ratio.toFixed(4)}))`,
    aspectRatio: `${format.width} / ${format.height}`,
    height: 'auto',
  };

  const cutoutBadgeText = jewelryCutout?.hasNativeAlpha && !jewelryCutout?.cutoutApplied
    ? t('studio.pngAlphaBadge')
    : t('studio.cutoutBadge');

  const beforeImgSrc =
    generatedResult?.beforeDataUrl || (mode === 'model' ? preset?.src : rawJewelrySrc);

  return (
    <div className="stage-column">
      <div className="stage-card">
        <div className="stage-topbar">
          <div className="stage-status">
            <span className="stage-status-chip">
              {format.label} · {format.ratio}
            </span>
            <span className="stage-status-chip mono-num">
              {format.width}×{format.height}
            </span>
            <span className="stage-status-chip stage-cutout-chip">{cutoutBadgeText}</span>
          </div>

          <div className="stage-tools">
            {!generatedResult && (
              <>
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
                  className="stage-icon-btn"
                  title={t('studio.magicEraser')}
                  onClick={onToggleEraser}
                  style={eraserActive ? { background: '#9b7a4b', color: '#fff' } : undefined}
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
              </>
            )}
            {generatedResult && (
              <button
                id="stage-exit-generated"
                type="button"
                className="stage-icon-btn"
                title={t('studio.newStudioShot')}
                onClick={onClearGenerated}
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        <div className="stage-viewport">
          <div className="canvas-frame" style={frameWidthStyle}>
            {generatedResult && compareMode ? (
              <div
                className="compare-wrap"
                onPointerDown={(e) => {
                  compareDraggingRef.current = true;
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  updateCompareFromClientX(e.clientX, e.currentTarget);
                }}
                onPointerMove={(e) => {
                  if (!compareDraggingRef.current) return;
                  updateCompareFromClientX(e.clientX, e.currentTarget);
                }}
                onPointerUp={(e) => {
                  compareDraggingRef.current = false;
                  e.currentTarget.releasePointerCapture?.(e.pointerId);
                }}
              >
                <img
                  src={generatedResult.imageDataUrl}
                  alt={t('studio.afterLabel')}
                  className="compare-after"
                  draggable={false}
                />
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    overflow: 'hidden',
                    clipPath: `inset(0 ${100 - comparePct}% 0 0)`,
                    background: '#f5f1ea',
                  }}
                >
                  <img
                    src={beforeImgSrc}
                    alt={t('studio.beforeLabel')}
                    className="compare-before"
                    style={{
                      objectFit: generatedResult.mode === 'model' ? 'cover' : 'contain',
                      padding: generatedResult.mode === 'model' ? 0 : '12%',
                    }}
                    draggable={false}
                  />
                </div>
                <div className="compare-divider" style={{ left: `${comparePct}%` }}>
                  <div className="compare-handle">
                    <MoveHorizontal size={16} />
                  </div>
                </div>
                <span className="compare-label left">{t('studio.beforeLabel')}</span>
                <span className="compare-label right">{t('studio.afterLabel')}</span>
              </div>
            ) : generatedResult ? (
              <img
                src={generatedResult.imageDataUrl}
                alt={t('studio.afterLabel')}
                className="generated-result-img"
              />
            ) : (
              <canvas
                ref={canvasRef}
                id="studio-live-canvas"
                className={`studio-canvas ${eraserActive ? 'eraser-cursor' : ''}`}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
              />
            )}

            {isGenerating && (
              <div className="stage-generating-overlay">
                <div className="spinner" />
                <span>{t('studio.generating')}</span>
              </div>
            )}
          </div>
        </div>

        <div className="stage-hint-bar">
          {eraserActive
            ? t('studio.magicEraserActive')
            : generatedResult
              ? `${generatedResult.formatLabel} · ${generatedResult.width}×${generatedResult.height} · ${generatedResult.engineLabel}`
              : t('studio.dragHint')}
        </div>
      </div>

      {errorMsg && (
        <div className="inline-alert" role="alert">
          <span>{errorMsg}</span>
          <div className="inline-btn-row">
            {credits <= 0 && (
              <button type="button" className="btn-dark" onClick={onGoToCredits}>
                {t('studio.goToCredits')}
              </button>
            )}
            <button type="button" className="btn-ghost" onClick={onDismissError}>
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {generatedResult && (
        <div className="result-bar" id="generated-result-bar">
          <div className="result-status">
            <CheckCircle2 size={17} />
            <span>{t('studio.savedToGallery')}</span>
          </div>

          <div className="result-actions">
            <button
              id="btn-compare-toggle"
              type="button"
              className={`btn-secondary ${compareMode ? 'active' : ''}`}
              onClick={() => setCompareMode((v) => !v)}
            >
              <Columns2 size={15} />
              <span>{compareMode ? t('studio.exitCompare') : t('studio.compareOriginal')}</span>
            </button>

            <select
              id="result-folder-select"
              className="inline-select"
              aria-label={t('studio.assignFolder')}
              value={generatedResult.folderId || ''}
              onChange={(e) => onAssignFolder(generatedResult.id, e.target.value)}
            >
              <option value="">{t('modal.noFolder')}</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {lang === 'th' ? f.nameTh || f.name : f.name}
                </option>
              ))}
            </select>

            <button
              id="btn-copy-image"
              type="button"
              className="btn-secondary"
              onClick={() => onCopyImage(generatedResult)}
            >
              <Copy size={14} />
              <span>{t('studio.copyImage')}</span>
            </button>

            <button
              id="btn-download-jpg"
              type="button"
              className="btn-secondary"
              onClick={() => onDownload(generatedResult, 'jpg')}
            >
              <Download size={14} />
              <span>JPG</span>
            </button>

            <button
              id="btn-download-png"
              type="button"
              className="btn-dark"
              onClick={() => onDownload(generatedResult, 'png')}
            >
              <Download size={14} />
              <span>{t('studio.downloadPng')}</span>
            </button>

            <button
              id="btn-keep-editing"
              type="button"
              className="btn-ghost"
              onClick={onClearGenerated}
            >
              {t('studio.newStudioShot')}
            </button>
          </div>
        </div>
      )}

      {/* Output Formats & Primary Generate CTA */}
      <div className="stage-dock">
        <div className="format-pills" role="group" aria-label={t('studio.formatTitle')}>
          {formats.map((f) => (
            <button
              key={f.id}
              id={`format-${f.id}`}
              type="button"
              className={`format-pill ${format.id === f.id ? 'active' : ''}`}
              onClick={() => onSelectFormat(f.id)}
            >
              <span className="format-name">{f.label}</span>
              <span className="format-ratio">{f.ratio}</span>
            </button>
          ))}
        </div>

        <div className="generate-cta-group">
          <button
            id="btn-generate"
            type="button"
            className="btn-primary btn-generate"
            disabled={isGenerating || !baseImage || !jewelryCutout}
            onClick={onGenerate}
          >
            <Sparkles size={16} />
            <span>{isGenerating ? t('studio.generating') : t('studio.generateBtn')}</span>
            {!isGenerating && <span className="cta-cost">{t('studio.creditCost')}</span>}
          </button>
        </div>
      </div>
    </div>
  );
}
