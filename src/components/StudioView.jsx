import { useRef, useState } from 'react';
import {
  Upload,
  ChevronDown,
  ChevronUp,
  FlipHorizontal2,
  RotateCcw,
  Eraser,
  Undo2,
  Trash2,
  User,
  Image as ImageIcon,
} from 'lucide-react';
import { MODEL_PRESETS, SCENE_PRESETS, SAMPLE_JEWELRY } from '../data/presets';
import StudioStage from './StudioStage';

export default function StudioView({
  t,
  lang,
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
  onGenerate,
  generatedResult,
  onClearGenerated,
  folders,
  onAssignFolder,
  onDownload,
  onCopyImage,
  errorMsg,
  onDismissError,
  onGoToCredits,
  credits,
}) {
  const fileInputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [mobileTab, setMobileTab] = useState('mode'); // piece | mode | tune
  const [openAcc, setOpenAcc] = useState({
    transform: true,
    cutout: false,
    lighting: false,
  });

  function toggleAcc(key) {
    setOpenAcc((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onUploadFile(file);
    }
  }

  const placements = ['ear', 'neck', 'hand', 'wrist'];

  return (
    <section className="studio-grid" aria-label={t('nav.studio')}>
      {/* Left Control Sidebar */}
      <aside className="studio-sidebar">
        {/* Compact mobile tab strip */}
        <div className="mobile-panel-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'piece'}
            className={`mobile-tab-btn ${mobileTab === 'piece' ? 'active' : ''}`}
            onClick={() => setMobileTab('piece')}
          >
            {t('studio.tabPiece')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'mode'}
            className={`mobile-tab-btn ${mobileTab === 'mode' ? 'active' : ''}`}
            onClick={() => setMobileTab('mode')}
          >
            {t('studio.tabMode')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'tune'}
            className={`mobile-tab-btn ${mobileTab === 'tune' ? 'active' : ''}`}
            onClick={() => setMobileTab('tune')}
          >
            {t('studio.tabTune')}
          </button>
        </div>

        {/* Block 1: Upload & Samples */}
        <div
          className={`control-section desktop-only-block ${mobileTab !== 'piece' ? 'mobile-hidden' : ''}`}
        >
          <h2 className="section-heading">
            <span>{t('studio.uploadTitle')}</span>
          </h2>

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
                <Upload size={20} color="#9b7a4b" />
              )}
            </div>
            <div className="dropzone-text">
              <div className="dropzone-title">
                {jewelryName || t('studio.uploadButton')}
              </div>
              <div className="dropzone-hint">{t('studio.uploadHint')}</div>
            </div>
          </div>

          <div className="samples-label">{t('studio.samplesTitle')}</div>
          <div className="sample-grid">
            {SAMPLE_JEWELRY.map((sample) => (
              <button
                key={sample.id}
                id={`sample-${sample.id}`}
                type="button"
                className={`sample-btn ${activeSampleId === sample.id ? 'active' : ''}`}
                onClick={() => onSelectSample(sample)}
              >
                <div className="sample-img-wrap">
                  <img src={sample.src} alt={t(sample.nameKey)} />
                </div>
                <span className="sample-name">{t(sample.nameKey)}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Block 2: Shooting Mode (On Model vs Studio Scene) */}
        <div
          className={`control-section desktop-only-block ${mobileTab !== 'mode' ? 'mobile-hidden' : ''}`}
        >
          <h2 className="section-heading">{t('studio.modeTitle')}</h2>

          <div className="segmented" role="group" aria-label={t('studio.modeTitle')}>
            <button
              id="mode-model-btn"
              type="button"
              className={`seg-btn ${mode === 'model' ? 'active' : ''}`}
              onClick={() => onChangeMode('model')}
            >
              <User size={15} />
              <span>{t('studio.modeModel')}</span>
            </button>
            <button
              id="mode-scene-btn"
              type="button"
              className={`seg-btn ${mode === 'scene' ? 'active' : ''}`}
              onClick={() => onChangeMode('scene')}
            >
              <ImageIcon size={15} />
              <span>{t('studio.modeScene')}</span>
            </button>
          </div>

          {mode === 'model' ? (
            <>
              <div className="sub-label">{t('studio.genderTitle')}</div>
              <div className="segmented" role="group" aria-label={t('studio.genderTitle')}>
                <button
                  id="gender-female-btn"
                  type="button"
                  className={`seg-btn ${gender === 'female' ? 'active' : ''}`}
                  onClick={() => onChangeGender('female')}
                >
                  {t('studio.female')}
                </button>
                <button
                  id="gender-male-btn"
                  type="button"
                  className={`seg-btn ${gender === 'male' ? 'active' : ''}`}
                  onClick={() => onChangeGender('male')}
                >
                  {t('studio.male')}
                </button>
              </div>

              <div className="sub-label">{t('studio.placementTitle')}</div>
              <div className="placement-grid">
                {placements.map((pl) => {
                  const preset = MODEL_PRESETS[`${gender}_${pl}`];
                  return (
                    <button
                      key={pl}
                      id={`placement-${pl}`}
                      type="button"
                      className={`placement-card ${placement === pl ? 'active' : ''}`}
                      onClick={() => onChangePlacement(pl)}
                    >
                      <div className="placement-thumb">
                        <img src={preset.src} alt={t(`studio.placements.${pl}`)} />
                      </div>
                      <span className="placement-label">{t(`studio.placements.${pl}`)}</span>
                    </button>
                  );
                })}
              </div>

              {placement === 'ear' && (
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

              {(placement === 'hand' || placement === 'wrist') && (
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
                    onClick={() =>
                      onChangeEffects({ ...effects, wrapBlend: !effects.wrapBlend })
                    }
                  >
                    <span className="switch-knob" />
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="sub-label">{t('studio.backdropTitle')}</div>
              <div className="scene-grid">
                {SCENE_PRESETS.map((sc) => (
                  <button
                    key={sc.id}
                    id={`scene-${sc.id}`}
                    type="button"
                    className={`scene-card ${sceneId === sc.id ? 'active' : ''}`}
                    onClick={() => onChangeSceneId(sc.id)}
                  >
                    <div className="scene-thumb">
                      <img src={sc.src} alt={t(`scenes.${sc.id}.name`)} />
                    </div>
                    <div className="scene-meta">
                      <div className="scene-name">{t(`scenes.${sc.id}.name`)}</div>
                      <div className="scene-desc">{t(`scenes.${sc.id}.desc`)}</div>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Block 3: Fine-Tune Accordions */}
        <div className={`desktop-only-block ${mobileTab !== 'tune' ? 'mobile-hidden' : ''}`}>
          {/* Transform Accordion */}
          <div className="accordion-item">
            <button
              type="button"
              className="accordion-trigger"
              onClick={() => toggleAcc('transform')}
            >
              <span>{t('studio.sectionTransform')}</span>
              {openAcc.transform ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
            {openAcc.transform && (
              <div className="accordion-body">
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
                    onClick={() =>
                      onChangeTransform({ ...transform, flipX: !transform.flipX })
                    }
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
            )}
          </div>

          {/* Smart Cutout Accordion */}
          <div className="accordion-item">
            <button
              type="button"
              className="accordion-trigger"
              onClick={() => toggleAcc('cutout')}
            >
              <span>{t('studio.sectionCutout')}</span>
              {openAcc.cutout ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
            {openAcc.cutout && (
              <div className="accordion-body">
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
                  <div className="eraser-banner">
                    <span>{t('studio.magicEraserActive')}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Lighting & Realism Accordion */}
          <div className="accordion-item">
            <button
              type="button"
              className="accordion-trigger"
              onClick={() => toggleAcc('lighting')}
            >
              <span>{t('studio.sectionLighting')}</span>
              {openAcc.lighting ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
            {openAcc.lighting && (
              <div className="accordion-body">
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
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Right Interactive Stage */}
      <StudioStage
        t={t}
        baseImage={baseImage}
        jewelryCutout={jewelryCutout}
        rawJewelrySrc={rawJewelrySrc}
        mode={mode}
        preset={activePreset}
        format={format}
        formats={formats}
        onSelectFormat={onSelectFormat}
        transform={transform}
        onChangeTransform={onChangeTransform}
        onResetTransform={onResetTransform}
        effects={effects}
        eraserActive={eraserActive}
        onToggleEraser={onToggleEraser}
        onEraserClick={onEraserClick}
        isGenerating={isGenerating}
        onGenerate={onGenerate}
        generatedResult={generatedResult}
        onClearGenerated={onClearGenerated}
        folders={folders}
        lang={lang}
        onAssignFolder={onAssignFolder}
        onDownload={onDownload}
        onCopyImage={onCopyImage}
        errorMsg={errorMsg}
        onDismissError={onDismissError}
        onGoToCredits={onGoToCredits}
        credits={credits}
      />
    </section>
  );
}
