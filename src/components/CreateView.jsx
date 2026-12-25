import { useRef, useState } from 'react';
import {
  Upload,
  Image as ImageIcon,
  User,
  Ear,
  Hand,
  Watch,
  Check,
  ChevronDown,
  ChevronUp,
  FlipHorizontal2,
  RotateCcw,
  Eraser,
  Undo2,
  Trash2,
  Sparkles,
  X,
} from 'lucide-react';
import { SCENE_PRESETS, SAMPLE_JEWELRY } from '../data/presets';
import { getModelShortLabel } from '../engine/aiAdapter';
import StudioStage from './StudioStage';

function InstagramGlyph({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FacebookGlyph({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M13 20v-7.5h2.5l.4-2.5H13V8.5c0-.8.3-1.4 1.5-1.4H16V4.9a17 17 0 0 0-2.1-.1c-2.2 0-3.6 1.3-3.6 3.7V10H8v2.5h2.3V20" />
    </svg>
  );
}

function NeckIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="7.5" r="3.5" />
      <path d="M5 20c0-3.8 3.1-6.5 7-6.5s7 2.7 7 6.5" />
      <path d="M9.5 14.2a3.2 3.2 0 0 0 5 0" />
    </svg>
  );
}

function FemaleIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="5" r="2.2" />
      <path d="M9 21v-5.5H7.2l2.1-6.2A2 2 0 0 1 11.2 8h1.6a2 2 0 0 1 1.9 1.3l2.1 6.2H15V21" />
    </svg>
  );
}

function MaleIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="5" r="2.2" />
      <path d="M9.5 21v-6H8v-5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v5h-1.5v6" />
    </svg>
  );
}

const PLACEMENT_ITEMS = [
  { id: 'ear', Icon: Ear },
  { id: 'hand', Icon: Hand },
  { id: 'wrist', Icon: Watch },
  { id: 'neck', Icon: NeckIcon },
];

export default function CreateView({
  t,
  activeSampleId,
  rawJewelrySrc,
  jewelryName,
  onUploadFile,
  onSelectSample,
  baseImage,
  jewelryCutout,
  mode,
  onChangeMode,
  gender,
  onChangeGender,
  placement,
  onChangePlacement,
  sceneId,
  onChangeSceneId,
  activePreset,
  format,
  formats,
  onSelectFormat,
  transform,
  onChangeTransform,
  onResetTransform,
  cutoutOptions,
  onChangeCutoutOptions,
  effects,
  onChangeEffects,
  eraserActive,
  onToggleEraser,
  onEraserClick,
  onUndoEraser,
  onClearEraser,
  isGenerating,
  generatingStatus,
  onGenerate,
  errorMsg,
  onDismissError,
  onGoToProfile,
  engineSettings,
  serverAiStatus,
  onOpenSettings,
  onUseInstantFallback,
  credits,
}) {
  const fileInputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [showFineTune, setShowFineTune] = useState(false);

  function handleDrop(e) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onUploadFile(file);
    }
  }

  function renderFormatIcon(iconType) {
    if (iconType === 'instagram') return <InstagramGlyph size={18} />;
    if (iconType === 'facebook') return <FacebookGlyph size={18} />;
    return <ImageIcon size={18} />;
  }

  const showLobeToggle =
    (mode === 'model' && placement === 'ear') || (mode === 'scene' && sceneId === 'ear-stand');
  const showWrapToggle = mode === 'model' && (placement === 'hand' || placement === 'wrist');

  return (
    <section className="create-layout" aria-label={t('nav.create')}>
      {/* Numbered 4-Step Flow matching photo-2 & photo-3 */}
      <div className="create-steps">
        {/* Step 1: Upload & Sample Pieces */}
        <div className="step-block">
          <h2 className="step-heading">{t('studio.step1Title')}</h2>
          <div className="surface-card">
            <div
              id="upload-dropzone"
              className={`dropzone ${dragging ? 'dragging' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              <input
                ref={fileInputRef}
                id="jewelry-file-input"
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadFile(file);
                  e.target.value = '';
                }}
              />
              <div className="dropzone-thumb">
                {rawJewelrySrc ? (
                  <img src={rawJewelrySrc} alt={jewelryName || 'Jewelry'} />
                ) : (
                  <Upload size={20} color="#e2b443" />
                )}
              </div>
              <div className="dropzone-text">
                <div className="dropzone-title">
                  {jewelryName || t('studio.uploadButton')}
                </div>
                <div className="dropzone-hint">{t('studio.uploadHint')}</div>
              </div>
            </div>

            <div className="samples-sublabel">{t('studio.samplesTitle')}</div>
            <div className="sample-grid">
              {SAMPLE_JEWELRY.map((sample) => (
                <button
                  key={sample.id}
                  id={`sample-${sample.id}`}
                  type="button"
                  className={`sample-card ${activeSampleId === sample.id ? 'active' : ''}`}
                  onClick={() => onSelectSample(sample)}
                >
                  <div className="sample-img-wrap">
                    <img src={sample.src} alt={t(sample.nameKey)} />
                  </div>
                  <span className="sample-label">{t(sample.nameKey)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Step 2: Choose Transformation */}
        <div className="step-block">
          <h2 className="step-heading">{t('studio.step2Title')}</h2>
          <div className="transform-grid" role="group" aria-label={t('studio.step2Title')}>
            <button
              id="mode-scene-btn"
              type="button"
              className={`transform-card ${mode === 'scene' ? 'active' : ''}`}
              onClick={() => onChangeMode('scene')}
            >
              <span className="transform-icon-box">
                <ImageIcon size={22} />
              </span>
              <span className="transform-title">{t('studio.modeScene')}</span>
            </button>

            <button
              id="mode-model-btn"
              type="button"
              className={`transform-card ${mode === 'model' ? 'active' : ''}`}
              onClick={() => onChangeMode('model')}
            >
              <span className="transform-icon-box">
                <User size={22} />
              </span>
              <span className="transform-title">{t('studio.modeModel')}</span>
            </button>
          </div>
        </div>

        {/* Step 3: Select Model Details OR Select Style */}
        {mode === 'model' ? (
          <div className="step-block">
            <h2 className="step-heading">{t('studio.step3ModelTitle')}</h2>

            <div className="gender-grid" role="group" aria-label={t('studio.genderTitle')}>
              <button
                id="gender-female-btn"
                type="button"
                className={`gender-card ${gender === 'female' ? 'active' : ''}`}
                onClick={() => onChangeGender('female')}
              >
                <FemaleIcon size={22} />
                <span>{t('studio.female')}</span>
              </button>
              <button
                id="gender-male-btn"
                type="button"
                className={`gender-card ${gender === 'male' ? 'active' : ''}`}
                onClick={() => onChangeGender('male')}
              >
                <MaleIcon size={22} />
                <span>{t('studio.male')}</span>
              </button>
            </div>

            <div className="placement-grid-2x2" role="group" aria-label={t('studio.placementTitle')}>
              {PLACEMENT_ITEMS.map(({ id, Icon }) => {
                const active = placement === id;
                return (
                  <button
                    key={id}
                    id={`placement-${id}`}
                    type="button"
                    className={`placement-tile ${active ? 'active' : ''}`}
                    onClick={() => onChangePlacement(id)}
                  >
                    <Icon size={22} strokeWidth={1.75} />
                    <span className="placement-tile-title">{t(`studio.placements.${id}`)}</span>
                    {active && (
                      <span className="gold-check-badge" aria-hidden="true">
                        <Check size={13} strokeWidth={3} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {showLobeToggle && (
              <div className="toggle-row">
                <div>
                  <div className="toggle-title">{t('studio.hoopThroughLobe')}</div>
                  <div className="toggle-desc">{t('studio.hoopThroughLobeDesc')}</div>
                </div>
                <button
                  id="toggle-hoop-lobe"
                  type="button"
                  role="switch"
                  aria-checked={effects.hoopThroughLobe}
                  className={`switch ${effects.hoopThroughLobe ? 'on' : ''}`}
                  onClick={() =>
                    onChangeEffects({ ...effects, hoopThroughLobe: !effects.hoopThroughLobe })
                  }
                >
                  <span className="switch-knob" />
                </button>
              </div>
            )}

            {showWrapToggle && (
              <div className="toggle-row">
                <div>
                  <div className="toggle-title">{t('studio.wrapBlend')}</div>
                  <div className="toggle-desc">{t('studio.wrapBlendDesc')}</div>
                </div>
                <button
                  id="toggle-wrap-blend"
                  type="button"
                  role="switch"
                  aria-checked={effects.wrapBlend}
                  className={`switch ${effects.wrapBlend ? 'on' : ''}`}
                  onClick={() => onChangeEffects({ ...effects, wrapBlend: !effects.wrapBlend })}
                >
                  <span className="switch-knob" />
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="step-block">
            <h2 className="step-heading">{t('studio.step3StyleTitle')}</h2>
            <div className="style-grid">
              {SCENE_PRESETS.map((sc) => {
                const active = sceneId === sc.id;
                return (
                  <button
                    key={sc.id}
                    id={`scene-${sc.id}`}
                    type="button"
                    className={`style-card ${active ? 'active' : ''}`}
                    onClick={() => onChangeSceneId(sc.id)}
                  >
                    <div className="style-thumb">
                      <img src={sc.src} alt={t(`scenes.${sc.id}.name`)} />
                      {active && (
                        <span className="dark-check-badge" aria-hidden="true">
                          <Check size={13} strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <span className="style-name">{t(`scenes.${sc.id}.name`)}</span>
                  </button>
                );
              })}
            </div>

            {showLobeToggle && (
              <div className="toggle-row">
                <div>
                  <div className="toggle-title">{t('studio.hoopThroughLobe')}</div>
                  <div className="toggle-desc">{t('studio.hoopThroughLobeDesc')}</div>
                </div>
                <button
                  id="toggle-hoop-lobe"
                  type="button"
                  role="switch"
                  aria-checked={effects.hoopThroughLobe}
                  className={`switch ${effects.hoopThroughLobe ? 'on' : ''}`}
                  onClick={() =>
                    onChangeEffects({ ...effects, hoopThroughLobe: !effects.hoopThroughLobe })
                  }
                >
                  <span className="switch-knob" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Step 4: Output Size 2x2 Cards */}
        <div className="step-block">
          <h2 className="step-heading">{t('studio.step4Title')}</h2>
          <div className="output-grid" role="group" aria-label={t('studio.step4Title')}>
            {formats.map((f) => {
              const active = format.id === f.id;
              return (
                <button
                  key={f.id}
                  id={`format-${f.id}`}
                  type="button"
                  className={`output-card ${active ? 'active' : ''}`}
                  onClick={() => onSelectFormat(f.id)}
                >
                  {renderFormatIcon(f.icon)}
                  <span className="output-title">{f.label}</span>
                  <span className="output-dim">
                    {f.width} x {f.height}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Collapsible Fine-Tune Controls */}
        <div className="finetune-card">
          <button
            id="btn-toggle-finetune"
            type="button"
            className="finetune-trigger"
            onClick={() => setShowFineTune((v) => !v)}
          >
            <span>{t('studio.fineTuneTitle')}</span>
            {showFineTune ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {showFineTune && (
            <div className="finetune-body">
              <div className="finetune-group">
                <div className="finetune-group-title">{t('studio.sectionTransform')}</div>
                <div className="slider-row">
                  <div className="slider-header">
                    <label htmlFor="slider-scale">{t('studio.scale')}</label>
                    <span className="slider-value">{Math.round(transform.scale * 100)}%</span>
                  </div>
                  <input
                    id="slider-scale"
                    type="range"
                    min="0.06"
                    max="0.90"
                    step="0.005"
                    className="range-input"
                    value={transform.scale}
                    onChange={(e) =>
                      onChangeTransform({ ...transform, scale: parseFloat(e.target.value) })
                    }
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-header">
                    <label htmlFor="slider-rotation">{t('studio.rotation')}</label>
                    <span className="slider-value">{Math.round(transform.rotation)}°</span>
                  </div>
                  <input
                    id="slider-rotation"
                    type="range"
                    min="-180"
                    max="180"
                    step="1"
                    className="range-input"
                    value={transform.rotation}
                    onChange={(e) =>
                      onChangeTransform({ ...transform, rotation: parseFloat(e.target.value) })
                    }
                  />
                </div>

                <div className="inline-btn-row">
                  <button
                    id="btn-flip-x"
                    type="button"
                    className={`btn-secondary ${transform.flipX ? 'active' : ''}`}
                    onClick={() => onChangeTransform({ ...transform, flipX: !transform.flipX })}
                  >
                    <FlipHorizontal2 size={14} />
                    <span>{t('studio.flipX')}</span>
                  </button>
                  <button
                    id="btn-reset-transform"
                    type="button"
                    className="btn-ghost"
                    onClick={onResetTransform}
                  >
                    <RotateCcw size={13} />
                    <span>{t('studio.resetTransform')}</span>
                  </button>
                </div>
              </div>

              <div className="finetune-group">
                <div className="finetune-group-title">{t('studio.sectionCutout')}</div>
                <div className="compact-toggle-row">
                  <span>{t('studio.autoCutout')}</span>
                  <button
                    id="toggle-auto-cutout"
                    type="button"
                    role="switch"
                    aria-checked={cutoutOptions.enabled}
                    className={`switch ${cutoutOptions.enabled ? 'on' : ''}`}
                    onClick={() =>
                      onChangeCutoutOptions({ ...cutoutOptions, enabled: !cutoutOptions.enabled })
                    }
                  >
                    <span className="switch-knob" />
                  </button>
                </div>

                <div className="compact-toggle-row">
                  <span>{t('studio.removeInnerHoles')}</span>
                  <button
                    id="toggle-inner-holes"
                    type="button"
                    role="switch"
                    aria-checked={cutoutOptions.removeInnerHoles}
                    className={`switch ${cutoutOptions.removeInnerHoles ? 'on' : ''}`}
                    onClick={() =>
                      onChangeCutoutOptions({
                        ...cutoutOptions,
                        removeInnerHoles: !cutoutOptions.removeInnerHoles,
                      })
                    }
                  >
                    <span className="switch-knob" />
                  </button>
                </div>

                <div className="compact-toggle-row">
                  <span>{t('studio.forceRecutout')}</span>
                  <button
                    id="toggle-force-recutout"
                    type="button"
                    role="switch"
                    aria-checked={cutoutOptions.forceRecutout}
                    className={`switch ${cutoutOptions.forceRecutout ? 'on' : ''}`}
                    onClick={() =>
                      onChangeCutoutOptions({
                        ...cutoutOptions,
                        forceRecutout: !cutoutOptions.forceRecutout,
                      })
                    }
                  >
                    <span className="switch-knob" />
                  </button>
                </div>

                <div className="slider-row">
                  <div className="slider-header">
                    <label htmlFor="slider-threshold">{t('studio.cutoutThreshold')}</label>
                    <span className="slider-value">{cutoutOptions.threshold}</span>
                  </div>
                  <input
                    id="slider-threshold"
                    type="range"
                    min="10"
                    max="75"
                    step="1"
                    className="range-input"
                    value={cutoutOptions.threshold}
                    onChange={(e) =>
                      onChangeCutoutOptions({
                        ...cutoutOptions,
                        threshold: parseInt(e.target.value, 10),
                      })
                    }
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-header">
                    <label htmlFor="slider-feather">{t('studio.cutoutFeather')}</label>
                    <span className="slider-value">{cutoutOptions.feather.toFixed(1)}</span>
                  </div>
                  <input
                    id="slider-feather"
                    type="range"
                    min="0"
                    max="3"
                    step="0.2"
                    className="range-input"
                    value={cutoutOptions.feather}
                    onChange={(e) =>
                      onChangeCutoutOptions({
                        ...cutoutOptions,
                        feather: parseFloat(e.target.value),
                      })
                    }
                  />
                </div>

                <div className="inline-btn-row">
                  <button
                    id="btn-magic-eraser"
                    type="button"
                    className={`btn-secondary ${eraserActive ? 'active' : ''}`}
                    onClick={onToggleEraser}
                  >
                    <Eraser size={14} />
                    <span>{t('studio.magicEraser')}</span>
                  </button>
                  {cutoutOptions.manualErasePoints.length > 0 && (
                    <>
                      <button type="button" className="btn-ghost" onClick={onUndoEraser}>
                        <Undo2 size={13} />
                        <span>{t('studio.magicEraserUndo')}</span>
                      </button>
                      <button type="button" className="btn-ghost" onClick={onClearEraser}>
                        <Trash2 size={13} />
                        <span>{t('studio.magicEraserClear')}</span>
                      </button>
                    </>
                  )}
                </div>

                {eraserActive && (
                  <div className="eraser-banner">{t('studio.magicEraserActive')}</div>
                )}
              </div>

              <div className="finetune-group">
                <div className="finetune-group-title">{t('studio.sectionLighting')}</div>
                <div className="slider-row">
                  <div className="slider-header">
                    <label htmlFor="slider-shadow">{t('studio.shadowIntensity')}</label>
                    <span className="slider-value">{Math.round(effects.shadow * 100)}%</span>
                  </div>
                  <input
                    id="slider-shadow"
                    type="range"
                    min="0"
                    max="1.6"
                    step="0.05"
                    className="range-input"
                    value={effects.shadow}
                    onChange={(e) =>
                      onChangeEffects({ ...effects, shadow: parseFloat(e.target.value) })
                    }
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-header">
                    <label htmlFor="slider-warmth">{t('studio.warmth')}</label>
                    <span className="slider-value">
                      {effects.warmth > 0 ? `+${effects.warmth}` : effects.warmth}
                    </span>
                  </div>
                  <input
                    id="slider-warmth"
                    type="range"
                    min="-20"
                    max="20"
                    step="1"
                    className="range-input"
                    value={effects.warmth}
                    onChange={(e) =>
                      onChangeEffects({ ...effects, warmth: parseInt(e.target.value, 10) })
                    }
                  />
                </div>

                <div className="slider-row">
                  <div className="slider-header">
                    <label htmlFor="slider-brilliance">{t('studio.brilliance')}</label>
                    <span className="slider-value">{Math.round(effects.brilliance * 100)}%</span>
                  </div>
                  <input
                    id="slider-brilliance"
                    type="range"
                    min="0.6"
                    max="1.6"
                    step="0.05"
                    className="range-input"
                    value={effects.brilliance}
                    onChange={(e) =>
                      onChangeEffects({ ...effects, brilliance: parseFloat(e.target.value) })
                    }
                  />
                </div>

                {mode === 'scene' && (
                  <div className="slider-row">
                    <div className="slider-header">
                      <label htmlFor="slider-reflection">{t('studio.reflection')}</label>
                      <span className="slider-value">{Math.round(effects.reflection * 100)}%</span>
                    </div>
                    <input
                      id="slider-reflection"
                      type="range"
                      min="0"
                      max="1.6"
                      step="0.05"
                      className="range-input"
                      value={effects.reflection}
                      onChange={(e) =>
                        onChangeEffects({ ...effects, reflection: parseFloat(e.target.value) })
                      }
                    />
                  </div>
                )}
                {showWrapToggle && effects.wrapBlend && (
                  <div className="wrap-cutoff-box">
                    <div className="slider-row" style={{ margin: 0 }}>
                      <div className="slider-header">
                        <label htmlFor="slider-wrap-cutoff">{t('studio.wrapCutoff')}</label>
                        <span className="slider-value">
                          {effects.wrapCutoff >= 0.98
                            ? t('studio.wrapCutoffFull')
                            : `${Math.round(effects.wrapCutoff * 100)}%`}
                        </span>
                      </div>
                      <input
                        id="slider-wrap-cutoff"
                        type="range"
                        min="0.35"
                        max="1.0"
                        step="0.01"
                        className="range-input"
                        value={effects.wrapCutoff ?? 0.98}
                        onChange={(e) =>
                          onChangeEffects({ ...effects, wrapCutoff: parseFloat(e.target.value) })
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {(() => {
          const engMode = engineSettings?.mode || 'instant';
          const serverReady =
            (engMode === 'netlify-gemini' && Boolean(serverAiStatus?.serverProviders?.netlifyGemini)) ||
            (engMode === 'gemini' && Boolean(serverAiStatus?.serverProviders?.gemini)) ||
            (engMode === 'openai' && Boolean(serverAiStatus?.serverProviders?.openai)) ||
            (engMode === 'comfyui' && Boolean(serverAiStatus?.serverProviders?.comfyui));
          const aiReady =
            engMode === 'comfyui'
              ? Boolean(engineSettings?.comfyUrl?.trim()) || serverReady
              : engMode === 'netlify-gemini'
                ? serverReady
                : engMode !== 'instant' && (Boolean(engineSettings?.apiKey) || serverReady);
          const activeModelId =
            engMode === 'gemini' || engMode === 'netlify-gemini'
              ? engineSettings?.geminiModel
              : engMode === 'openai'
                ? engineSettings?.openaiModel
                : engineSettings?.comfyPreset;
          const bannerLabel = aiReady
            ? t('engine.bannerReady', { model: getModelShortLabel(engMode, activeModelId) })
            : t('engine.bannerLocal');
          return (
            <div className={`engine-banner-strip ${aiReady ? 'ready' : ''}`}>
              <div className="engine-banner-text">
                <Sparkles size={15} className="engine-banner-icon" />
                <span>{bannerLabel}</span>
              </div>
              <button
                id="btn-create-engine-settings"
                type="button"
                className="engine-banner-btn"
                onClick={onOpenSettings}
              >
                {aiReady ? t('engine.bannerChange') : t('engine.bannerAction')}
              </button>
            </div>
          );
        })()}

        {errorMsg && (
          <div id="create-error-alert" className="inline-alert" role="alert">
            <span>{errorMsg}</span>
            <div className="inline-btn-row" style={{ flexWrap: 'wrap' }}>
              {credits <= 0 ? (
                <button type="button" className="btn-black-sm" onClick={onGoToProfile}>
                  {t('studio.goToCredits')}
                </button>
              ) : (
                <>
                  {onOpenSettings && (
                    <button
                      id="btn-error-open-settings"
                      type="button"
                      className="btn-black-sm"
                      onClick={onOpenSettings}
                    >
                      {t('settings.openSettingsBtn')}
                    </button>
                  )}
                  {engineSettings?.mode !== 'instant' && onUseInstantFallback && (
                    <button
                      id="btn-error-use-instant"
                      type="button"
                      className="btn-secondary"
                      onClick={onUseInstantFallback}
                    >
                      {t('studio.switchToInstant')}
                    </button>
                  )}
                </>
              )}
              <button type="button" className="btn-ghost" onClick={onDismissError}>
                <X size={15} />
              </button>
            </div>
          </div>
        )}

        <button
          id="btn-generate"
          type="button"
          className="btn-black generate-btn-full"
          disabled={isGenerating || !baseImage || !jewelryCutout}
          onClick={onGenerate}
        >
          <Sparkles size={17} className="gold-icon" />
          <span>{isGenerating ? generatingStatus || t('studio.generating') : t('studio.generateBtn')}</span>
          {!isGenerating && <span className="cta-cost-pill">{t('studio.creditCost')}</span>}
        </button>
      </div>

      {/* Live Preview Stage */}
      <StudioStage
        t={t}
        baseImage={baseImage}
        jewelryCutout={jewelryCutout}
        mode={mode}
        preset={activePreset}
        format={format}
        transform={transform}
        onChangeTransform={onChangeTransform}
        onResetTransform={onResetTransform}
        effects={effects}
        eraserActive={eraserActive}
        onToggleEraser={onToggleEraser}
        onEraserClick={onEraserClick}
        isGenerating={isGenerating}
        generatingStatus={generatingStatus}
      />
    </section>
  );
}
