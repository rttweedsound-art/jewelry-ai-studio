import { useRef, useState } from 'react';
import {
  ChevronLeft,
  Share,
  Download,
  RotateCw,
  Columns2,
  MoveHorizontal,
  CheckCircle2,
  Sparkles,
  X,
} from 'lucide-react';

export default function ResultView({
  t,
  lang,
  result,
  folders,
  rawJewelrySrc,
  isGenerating,
  errorMsg,
  onDismissError,
  onOpenSettings,
  onUseInstantFallback,
  onBack,
  onAssignFolder,
  onShare,
  onDownload,
  onRegenerate,
}) {
  const [compareMode, setCompareMode] = useState(false);
  const [comparePct, setComparePct] = useState(50);
  const draggingRef = useRef(false);

  if (!result) return null;

  const ratio = result.width / Math.max(1, result.height);
  const frameStyle = {
    aspectRatio: `${result.width} / ${result.height}`,
    maxHeight: '62vh',
    margin: '0 auto',
    width: ratio < 1 ? `min(100%, calc(62vh * ${ratio.toFixed(4)}))` : '100%',
  };

  const beforeImgSrc = result.beforeDataUrl || rawJewelrySrc;

  function updateCompare(clientX, el) {
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    setComparePct(Math.max(2, Math.min(98, ((clientX - r.left) / r.width) * 100)));
  }

  return (
    <section className="result-screen" aria-label={t('result.title')}>
      <div className="result-header">
        <button
          id="btn-result-back"
          type="button"
          className="btn-circle-back"
          onClick={onBack}
          aria-label={t('result.back')}
        >
          <ChevronLeft size={20} />
        </button>
        <h2 className="result-title">{t('result.title')}</h2>
        <button
          id="btn-compare-toggle"
          type="button"
          className={`btn-circle-back ${compareMode ? 'active' : ''}`}
          style={compareMode ? { background: 'var(--ink)', color: '#fff', borderColor: 'var(--ink)' } : undefined}
          onClick={() => setCompareMode((v) => !v)}
          title={compareMode ? t('studio.exitCompare') : t('studio.compareOriginal')}
          aria-label={compareMode ? t('studio.exitCompare') : t('studio.compareOriginal')}
        >
          <Columns2 size={17} />
        </button>
      </div>

      <div className="result-image-card">
        <div className="result-frame" style={frameStyle}>
          {compareMode ? (
            <div
              className="compare-wrap"
              onPointerDown={(e) => {
                draggingRef.current = true;
                e.currentTarget.setPointerCapture?.(e.pointerId);
                updateCompare(e.clientX, e.currentTarget);
              }}
              onPointerMove={(e) => {
                if (!draggingRef.current) return;
                updateCompare(e.clientX, e.currentTarget);
              }}
              onPointerUp={(e) => {
                draggingRef.current = false;
                e.currentTarget.releasePointerCapture?.(e.pointerId);
              }}
            >
              <img
                src={result.imageDataUrl}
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
                  background: '#ffffff',
                }}
              >
                <img
                  src={beforeImgSrc}
                  alt={t('studio.beforeLabel')}
                  className="compare-before"
                  style={{
                    objectFit: result.mode === 'model' ? 'cover' : 'contain',
                    padding: result.mode === 'model' ? 0 : '10%',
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
          ) : (
            <img src={result.imageDataUrl} alt={result.title} className="result-img" />
          )}

          {isGenerating && (
            <div className="stage-generating-overlay">
              <div className="spinner" />
              <span>{t('studio.generating')}</span>
            </div>
          )}
        </div>
      </div>

      <div className="result-meta-bar">
        <div className="inline-btn-row" style={{ flexWrap: 'wrap', gap: 6 }}>
          <span className="saved-badge">
            <CheckCircle2 size={14} />
            <span>{t('result.savedBadge')}</span>
          </span>
          {result.engineLabel && (
            <span className="result-engine-chip" id="result-engine-chip">
              <Sparkles size={12} />
              <span>{result.engineLabel}</span>
            </span>
          )}
        </div>

        <div className="inline-btn-row">
          <select
            id="result-folder-select"
            className="inline-select"
            aria-label={t('studio.assignFolder')}
            value={result.folderId || ''}
            onChange={(e) => onAssignFolder(result.id, e.target.value)}
          >
            <option value="">{t('modal.noFolder')}</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {lang === 'th' ? f.nameTh || f.name : f.name}
              </option>
            ))}
          </select>
          <button
            id="btn-download-jpg"
            type="button"
            className="btn-secondary"
            onClick={() => onDownload(result, 'jpg')}
          >
            JPG
          </button>
        </div>
      </div>

      <div className="result-btn-pair">
        <button id="btn-share-result" type="button" className="btn-white" onClick={() => onShare(result)}>
          <Share size={17} />
          <span>{t('result.share')}</span>
        </button>

        <button id="btn-save-result" type="button" className="btn-white" onClick={() => onDownload(result, 'png')}>
          <Download size={17} />
          <span>{t('result.save')}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="inline-alert" role="alert">
          <span>{errorMsg}</span>
          <div className="inline-btn-row" style={{ flexWrap: 'wrap' }}>
            {onOpenSettings && (
              <button type="button" className="btn-black-sm" onClick={onOpenSettings}>
                {t('settings.openSettingsBtn')}
              </button>
            )}
            {onUseInstantFallback && (
              <button type="button" className="btn-secondary" onClick={onUseInstantFallback}>
                {t('studio.switchToInstant')}
              </button>
            )}
            {onDismissError && (
              <button type="button" className="btn-ghost" onClick={onDismissError}>
                <X size={15} />
              </button>
            )}
          </div>
        </div>
      )}

      <button
        id="btn-regenerate-result"
        type="button"
        className="btn-black generate-btn-full"
        disabled={isGenerating}
        onClick={onRegenerate}
      >
        <RotateCw size={17} className="gold-icon" />
        <span>{isGenerating ? t('studio.generating') : t('result.regenerate')}</span>
      </button>
    </section>
  );
}
