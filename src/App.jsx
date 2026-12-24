import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Header from './components/Header';
import StudioView from './components/StudioView';
import GalleryView from './components/GalleryView';
import CreditsView from './components/CreditsView';
import SettingsModal from './components/SettingsModal';
import { createTranslator } from './i18n/translations';
import { MODEL_PRESETS, SCENE_PRESETS, SAMPLE_JEWELRY, OUTPUT_FORMATS } from './data/presets';
import { processJewelryCutout } from './engine/cutout';
import { renderStudioComposition } from './engine/compositor';
import { buildJewelryPrompt, generateViaAIProvider } from './engine/aiAdapter';
import {
  ensureSeeded,
  getAllCreations,
  saveCreation,
  updateCreation,
  deleteCreations,
  getAllFolders,
  saveFolder,
  deleteFolder,
  getCreditLogs,
  addCreditLog,
  loadCredits,
  saveCredits,
  loadLang,
  saveLang,
  loadEngineSettings,
  saveEngineSettings,
} from './storage/db';

const imageCache = new Map();

function loadImageEl(src) {
  if (!src) return Promise.reject(new Error('Missing image src'));
  if (!src.startsWith('blob:') && !src.startsWith('data:') && imageCache.has(src)) {
    return imageCache.get(src);
  }
  const promise = new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => {
      imageCache.delete(src);
      reject(err);
    };
    img.src = src;
  });
  if (!src.startsWith('blob:') && !src.startsWith('data:')) {
    imageCache.set(src, promise);
  }
  return promise;
}

function makeThumbnailDataUrl(sourceCanvasOrImg, maxSide = 480) {
  const sw = sourceCanvasOrImg.width || sourceCanvasOrImg.naturalWidth || 1;
  const sh = sourceCanvasOrImg.height || sourceCanvasOrImg.naturalHeight || 1;
  const scale = Math.min(1, maxSide / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#faf8f4';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(sourceCanvasOrImg, 0, 0, w, h);
  return c.toDataURL('image/jpeg', 0.84);
}

function dataUrlToBlob(dataUrl) {
  const [header, b64] = dataUrl.split(',');
  const mime = header.match(/:(.*?);/)?.[1] || 'image/png';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export default function App() {
  const [lang, setLang] = useState(() => loadLang());
  const t = useMemo(() => createTranslator(lang), [lang]);

  const [activeView, setActiveView] = useState('studio');
  const [credits, setCredits] = useState(() => loadCredits());
  const [engineSettings, setEngineSettings] = useState(() => loadEngineSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [creations, setCreations] = useState([]);
  const [folders, setFolders] = useState([]);
  const [creditLogs, setCreditLogs] = useState([]);

  // Studio configuration state
  const [mode, setMode] = useState('model'); // 'model' | 'scene'
  const [gender, setGender] = useState('female'); // 'female' | 'male'
  const [placement, setPlacement] = useState('ear'); // 'ear' | 'neck' | 'hand' | 'wrist'
  const [sceneId, setSceneId] = useState('studio-white');
  const [formatId, setFormatId] = useState('ig-post');

  const [activeSampleId, setActiveSampleId] = useState('hoop');
  const [rawJewelrySrc, setRawJewelrySrc] = useState(SAMPLE_JEWELRY[0].src);
  const [jewelryName, setJewelryName] = useState('');
  const [jewelryImgEl, setJewelryImgEl] = useState(null);
  const [jewelryCutout, setJewelryCutout] = useState(null);
  const [baseImage, setBaseImage] = useState(null);

  const [cutoutOptions, setCutoutOptions] = useState({
    enabled: true,
    forceRecutout: false,
    threshold: 34,
    feather: 1.4,
    removeInnerHoles: true,
    manualErasePoints: [],
  });

  const [effects, setEffects] = useState({
    shadow: 0.9,
    warmth: 0,
    brilliance: 1.08,
    reflection: 1.0,
    hoopThroughLobe: true,
    wrapBlend: true,
  });

  const activePreset = useMemo(() => {
    if (mode === 'model') return MODEL_PRESETS[`${gender}_${placement}`] || MODEL_PRESETS.female_ear;
    return SCENE_PRESETS.find((s) => s.id === sceneId) || SCENE_PRESETS[0];
  }, [mode, gender, placement, sceneId]);

  const activeFormat = useMemo(
    () => OUTPUT_FORMATS.find((f) => f.id === formatId) || OUTPUT_FORMATS[0],
    [formatId]
  );

  const [transform, setTransform] = useState(() => ({
    nx: MODEL_PRESETS.female_ear.anchorX,
    ny: MODEL_PRESETS.female_ear.anchorY,
    scale: MODEL_PRESETS.female_ear.defaultScale,
    rotation: MODEL_PRESETS.female_ear.defaultRotation,
    flipX: false,
  }));

  const [eraserActive, setEraserActive] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedResult, setGeneratedResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [toasts, setToasts] = useState([]);
  const uploadObjectUrlRef = useRef(null);

  const showToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  // Sync HTML lang attribute
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Initialize IndexedDB and gently warm image cache
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await ensureSeeded();
        const [items, fld, logs] = await Promise.all([
          getAllCreations(),
          getAllFolders(),
          getCreditLogs(),
        ]);
        if (!active) return;
        setCreations(items);
        setFolders(fld);
        setCreditLogs(logs);
      } catch (err) {
        console.error('Failed to init IndexedDB:', err);
      }
    })();

    // Warm sample, model, and scene image cache sequentially to stay gentle on dev server
    const urls = [
      ...SAMPLE_JEWELRY.map((s) => s.src),
      ...Object.values(MODEL_PRESETS).map((m) => m.src),
      ...SCENE_PRESETS.map((sc) => sc.src),
    ];
    let idx = 0;
    const warmNext = () => {
      if (!active || idx >= urls.length) return;
      const url = urls[idx++];
      loadImageEl(url).catch(() => {}).finally(() => {
        setTimeout(warmNext, 90);
      });
    };
    const timer = setTimeout(warmNext, 400);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  // Load base model or scene backdrop image whenever activePreset changes
  useEffect(() => {
    let cancelled = false;
    loadImageEl(activePreset.src)
      .then((img) => {
        if (!cancelled) setBaseImage(img);
      })
      .catch((err) => console.error('Base image failed:', err));
    return () => {
      cancelled = true;
    };
  }, [activePreset.src]);

  // Load raw jewelry image element whenever src changes
  useEffect(() => {
    let cancelled = false;
    loadImageEl(rawJewelrySrc)
      .then((img) => {
        if (!cancelled) setJewelryImgEl(img);
      })
      .catch((err) => console.error('Jewelry image failed:', err));
    return () => {
      cancelled = true;
    };
  }, [rawJewelrySrc]);

  // Run Smart Cutout when jewelry image or cutout options change
  useEffect(() => {
    if (!jewelryImgEl) return;
    const result = processJewelryCutout(jewelryImgEl, cutoutOptions);
    setJewelryCutout(result);
  }, [jewelryImgEl, cutoutOptions]);

  // Reset transform nicely whenever user switches preset (mode / gender / placement / scene)
  const applyPresetTransform = useCallback((nextPreset) => {
    setTransform({
      nx: nextPreset.anchorX,
      ny: nextPreset.anchorY,
      scale: nextPreset.defaultScale,
      rotation: nextPreset.defaultRotation || 0,
      flipX: false,
    });
  }, []);

  function handleToggleLang(nextLang) {
    setLang(nextLang);
    saveLang(nextLang);
  }

  function handleChangeMode(nextMode) {
    setMode(nextMode);
    setGeneratedResult(null);
    setErrorMsg('');
    const nextPreset =
      nextMode === 'model'
        ? MODEL_PRESETS[`${gender}_${placement}`]
        : SCENE_PRESETS.find((s) => s.id === sceneId) || SCENE_PRESETS[0];
    applyPresetTransform(nextPreset);
  }

  function handleChangeGender(nextGender) {
    setGender(nextGender);
    setGeneratedResult(null);
    setErrorMsg('');
    applyPresetTransform(MODEL_PRESETS[`${nextGender}_${placement}`]);
  }

  function handleChangePlacement(nextPlacement) {
    setPlacement(nextPlacement);
    setGeneratedResult(null);
    setErrorMsg('');
    applyPresetTransform(MODEL_PRESETS[`${gender}_${nextPlacement}`]);
  }

  function handleChangeSceneId(nextSceneId) {
    setSceneId(nextSceneId);
    setGeneratedResult(null);
    setErrorMsg('');
    const nextPreset = SCENE_PRESETS.find((s) => s.id === nextSceneId) || SCENE_PRESETS[0];
    applyPresetTransform(nextPreset);
  }

  function handleSelectSample(sample) {
    if (uploadObjectUrlRef.current) {
      URL.revokeObjectURL(uploadObjectUrlRef.current);
      uploadObjectUrlRef.current = null;
    }
    setActiveSampleId(sample.id);
    setRawJewelrySrc(sample.src);
    setJewelryName(t(sample.nameKey));
    setGeneratedResult(null);
    setEraserActive(false);
    setErrorMsg('');
    setCutoutOptions((prev) => ({ ...prev, manualErasePoints: [], forceRecutout: false }));

    if (mode === 'model' && sample.recommendedPlacement) {
      setPlacement(sample.recommendedPlacement);
      const nextPreset = MODEL_PRESETS[`${gender}_${sample.recommendedPlacement}`];
      applyPresetTransform(nextPreset);
      if (sample.recommendedPlacement === 'ear') {
        setEffects((prev) => ({
          ...prev,
          hoopThroughLobe: Boolean(sample.recommendedHoopThroughLobe),
        }));
      }
    }
  }

  function handleUploadFile(file) {
    if (uploadObjectUrlRef.current) {
      URL.revokeObjectURL(uploadObjectUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    uploadObjectUrlRef.current = url;
    setActiveSampleId(null);
    setRawJewelrySrc(url);
    setJewelryName(file.name);
    setGeneratedResult(null);
    setEraserActive(false);
    setErrorMsg('');
    setCutoutOptions((prev) => ({ ...prev, manualErasePoints: [], forceRecutout: false }));
  }

  function handleResetTransform() {
    applyPresetTransform(activePreset);
  }

  function handleEraserClick(pt) {
    setCutoutOptions((prev) => ({
      ...prev,
      manualErasePoints: [...prev.manualErasePoints, pt],
    }));
  }

  function handleUndoEraser() {
    setCutoutOptions((prev) => ({
      ...prev,
      manualErasePoints: prev.manualErasePoints.slice(0, -1),
    }));
  }

  function handleClearEraser() {
    setCutoutOptions((prev) => ({ ...prev, manualErasePoints: [] }));
  }

  const promptPreview = useMemo(() => {
    const sample = SAMPLE_JEWELRY.find((s) => s.id === activeSampleId);
    return buildJewelryPrompt({
      mode,
      gender,
      placement,
      sceneId,
      formatRatio: activeFormat.ratio,
      hoopThroughLobe: effects.hoopThroughLobe,
      pieceLabel: sample?.promptLabel || jewelryName || 'fine jewelry piece',
    });
  }, [activeSampleId, mode, gender, placement, sceneId, activeFormat.ratio, effects.hoopThroughLobe, jewelryName]);

  async function handleSaveEngineSettings(next) {
    setEngineSettings(next);
    saveEngineSettings(next);
    showToast(t('settings.savedToast'));
  }

  async function handleGenerate() {
    setErrorMsg('');
    if (credits <= 0) {
      setErrorMsg(`${t('studio.noCreditsTitle')} — ${t('studio.noCreditsDesc')}`);
      return;
    }
    if (!baseImage || !jewelryCutout) return;

    setIsGenerating(true);
    setEraserActive(false);

    try {
      let finalDataUrl = null;
      let thumbDataUrl = null;
      let usedEngineLabel = t('engine.badgeInstant');

      // Attempt BYOK AI provider if configured
      if (engineSettings.mode !== 'instant' && engineSettings.apiKey) {
        try {
          // Convert cutout canvas & base image to data URLs
          const jewelryDataUrl = jewelryCutout.canvas.toDataURL('image/png');
          const refCanvas = document.createElement('canvas');
          const refW = Math.min(1024, baseImage.naturalWidth || 1024);
          const refH = Math.min(1024, baseImage.naturalHeight || 1024);
          refCanvas.width = refW;
          refCanvas.height = refH;
          refCanvas.getContext('2d').drawImage(baseImage, 0, 0, refW, refH);
          const referenceDataUrl = refCanvas.toDataURL('image/jpeg', 0.86);

          const res = await generateViaAIProvider({
            provider: engineSettings.mode,
            apiKey: engineSettings.apiKey,
            prompt: promptPreview,
            jewelryDataUrl,
            referenceDataUrl,
            aspectRatio: activeFormat.ratio,
          });
          finalDataUrl = res.imageDataUrl;
          usedEngineLabel =
            engineSettings.mode === 'gemini' ? t('engine.badgeGemini') : t('engine.badgeOpenai');
          const loadedAiImg = await loadImageEl(finalDataUrl);
          thumbDataUrl = makeThumbnailDataUrl(loadedAiImg, 480);
        } catch (aiErr) {
          setErrorMsg(`${t('studio.aiErrorPrefix')} ${aiErr.message} (${t('studio.aiFallbackNote')})`);
        }
      }

      // Instant Studio high-resolution local render (default or fallback)
      if (!finalDataUrl) {
        const exportCanvas = document.createElement('canvas');
        renderStudioComposition(exportCanvas, {
          width: activeFormat.width,
          height: activeFormat.height,
          baseImage,
          jewelryCutout,
          mode,
          preset: activePreset,
          transform,
          effects,
        });
        finalDataUrl = exportCanvas.toDataURL('image/png');
        thumbDataUrl = makeThumbnailDataUrl(exportCanvas, 480);
        usedEngineLabel = t('engine.badgeInstant');
        // Brief tactile beat so users feel studio shutter processing
        await new Promise((r) => setTimeout(r, 320));
      }

      const activeSample = SAMPLE_JEWELRY.find((s) => s.id === activeSampleId);
      const displayTitle =
        activeSample ? t(activeSample.nameKey) : jewelryName || (mode === 'model' ? t('common.onModel') : t('common.studioScene'));

      // Capture exact offline "Before" snapshot matching the selected output frame
      const beforeCanvas = document.createElement('canvas');
      if (mode === 'model') {
        renderStudioComposition(beforeCanvas, {
          width: 720,
          height: Math.round((720 * activeFormat.height) / activeFormat.width),
          baseImage,
          jewelryCutout: null,
          mode,
          preset: activePreset,
          transform,
          effects,
        });
      } else {
        beforeCanvas.width = 720;
        beforeCanvas.height = Math.round((720 * activeFormat.height) / activeFormat.width);
        const bctx = beforeCanvas.getContext('2d');
        bctx.fillStyle = '#faf8f4';
        bctx.fillRect(0, 0, beforeCanvas.width, beforeCanvas.height);
        if (jewelryImgEl) {
          const pad = 72;
          const iw = jewelryImgEl.naturalWidth || 1024;
          const ih = jewelryImgEl.naturalHeight || 1024;
          const sc = Math.min(
            (beforeCanvas.width - pad * 2) / iw,
            (beforeCanvas.height - pad * 2) / ih
          );
          const dw = iw * sc;
          const dh = ih * sc;
          bctx.drawImage(
            jewelryImgEl,
            (beforeCanvas.width - dw) * 0.5,
            (beforeCanvas.height - dh) * 0.5,
            dw,
            dh
          );
        }
      }
      const beforeDataUrl = beforeCanvas.toDataURL('image/jpeg', 0.85);

      const record = {
        id: `shot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: displayTitle,
        mode,
        gender: mode === 'model' ? gender : '',
        placement: mode === 'model' ? placement : '',
        sceneId: mode === 'scene' ? sceneId : '',
        formatId: activeFormat.id,
        formatLabel: activeFormat.label,
        ratio: activeFormat.ratio,
        width: activeFormat.width,
        height: activeFormat.height,
        engineLabel: usedEngineLabel,
        imageDataUrl: finalDataUrl,
        thumbDataUrl,
        beforeDataUrl,
        folderId: '',
        favorite: false,
        createdAt: Date.now(),
      };

      await saveCreation(record);
      setCreations((prev) => [record, ...prev]);

      const nextCredits = saveCredits(credits - 1);
      setCredits(nextCredits);
      const newLog = await addCreditLog({
        delta: -1,
        type: 'generate',
        labelKey: 'credits.logGenerate',
        meta: `${activeFormat.label} ${activeFormat.ratio}`,
      });
      setCreditLogs((prev) => [newLog, ...prev]);

      setGeneratedResult(record);
      showToast(t('studio.savedToGallery'));
    } catch (err) {
      setErrorMsg(err?.message || 'Generation failed');
      showToast(err?.message || 'Generation failed', 'error');
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleAssignFolder(id, folderId) {
    const updated = await updateCreation(id, { folderId });
    if (!updated) return;
    setCreations((prev) => prev.map((c) => (c.id === id ? updated : c)));
    if (generatedResult?.id === id) setGeneratedResult(updated);
    showToast(t('gallery.movedToast', { count: 1 }));
  }

  async function handleToggleFavorite(id) {
    const target = creations.find((c) => c.id === id);
    if (!target) return;
    const updated = await updateCreation(id, { favorite: !target.favorite });
    if (!updated) return;
    setCreations((prev) => prev.map((c) => (c.id === id ? updated : c)));
  }

  async function handleCreateFolder(name) {
    const folder = {
      id: `fld-${Date.now()}`,
      name,
      nameTh: name,
      isDefault: false,
      createdAt: Date.now(),
    };
    await saveFolder(folder);
    setFolders((prev) => [...prev, folder]);
    showToast(t('gallery.folderCreated'));
  }

  async function handleRenameFolder(id, name) {
    const existing = folders.find((f) => f.id === id);
    if (!existing) return;
    const updated = { ...existing, name, nameTh: name };
    await saveFolder(updated);
    setFolders((prev) => prev.map((f) => (f.id === id ? updated : f)));
    showToast(t('gallery.renamedFolder'));
  }

  async function handleDeleteFolder(id) {
    await deleteFolder(id);
    setFolders((prev) => prev.filter((f) => f.id !== id));
    setCreations((prev) => prev.map((c) => (c.folderId === id ? { ...c, folderId: '' } : c)));
  }

  async function handleBulkMove(ids, folderId) {
    const updatedList = await Promise.all(ids.map((id) => updateCreation(id, { folderId })));
    const map = new Map(updatedList.filter(Boolean).map((item) => [item.id, item]));
    setCreations((prev) => prev.map((c) => map.get(c.id) || c));
    showToast(t('gallery.movedToast', { count: ids.length }));
  }

  async function handleBulkDelete(ids) {
    await deleteCreations(ids);
    const idSet = new Set(ids);
    setCreations((prev) => prev.filter((c) => !idSet.has(c.id)));
    if (generatedResult && idSet.has(generatedResult.id)) setGeneratedResult(null);
    showToast(t('gallery.deletedToast', { count: ids.length }));
  }

  async function handleDownload(item, ext = 'png') {
    if (!item?.imageDataUrl) return;
    let href = item.imageDataUrl;
    if (ext === 'jpg') {
      const img = await loadImageEl(item.imageDataUrl);
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || item.width;
      c.height = img.naturalHeight || item.height;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0);
      href = c.toDataURL('image/jpeg', 0.93);
    }
    const a = document.createElement('a');
    a.href = href;
    a.download = `atelier-gem-${item.formatId || 'photo'}-${item.id.slice(-5)}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(t('gallery.downloadStarted'));
  }

  async function handleCopyImage(item) {
    try {
      if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
        showToast(t('studio.copyFailed'), 'error');
        return;
      }
      const blob = dataUrlToBlob(item.imageDataUrl);
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
      showToast(t('studio.copied'));
    } catch {
      showToast(t('studio.copyFailed'), 'error');
    }
  }

  async function handleClaimFreeCredits() {
    const next = saveCredits(credits + 10);
    setCredits(next);
    const log = await addCreditLog({
      delta: 10,
      type: 'claim',
      labelKey: 'credits.logClaim',
    });
    setCreditLogs((prev) => [log, ...prev]);
    showToast(t('credits.claimedToast'));
  }

  async function handleBuyDemoPack(pack) {
    const next = saveCredits(credits + pack.credits);
    setCredits(next);
    const name = t(pack.titleKey);
    const log = await addCreditLog({
      delta: pack.credits,
      type: pack.kind,
      labelKey: 'credits.logPack',
      meta: name,
    });
    setCreditLogs((prev) => [log, ...prev]);
    showToast(t('credits.addedPackToast', { count: pack.credits, name }));
  }

  const displayJewelryName =
    activeSampleId
      ? t(SAMPLE_JEWELRY.find((s) => s.id === activeSampleId)?.nameKey || 'samples.hoop')
      : jewelryName;

  return (
    <div className="app-shell">
      <Header
        t={t}
        activeView={activeView}
        onSelectView={setActiveView}
        galleryCount={creations.length}
        credits={credits}
        lang={lang}
        onToggleLang={handleToggleLang}
        engineMode={engineSettings.mode}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="main-content">
        {activeView === 'studio' && (
          <StudioView
            t={t}
            lang={lang}
            activeSampleId={activeSampleId}
            rawJewelrySrc={rawJewelrySrc}
            jewelryName={displayJewelryName}
            onUploadFile={handleUploadFile}
            onSelectSample={handleSelectSample}
            baseImage={baseImage}
            jewelryCutout={jewelryCutout}
            mode={mode}
            onChangeMode={handleChangeMode}
            gender={gender}
            onChangeGender={handleChangeGender}
            placement={placement}
            onChangePlacement={handleChangePlacement}
            sceneId={sceneId}
            onChangeSceneId={handleChangeSceneId}
            activePreset={activePreset}
            format={activeFormat}
            formats={OUTPUT_FORMATS}
            onSelectFormat={setFormatId}
            transform={transform}
            onChangeTransform={setTransform}
            onResetTransform={handleResetTransform}
            cutoutOptions={cutoutOptions}
            onChangeCutoutOptions={setCutoutOptions}
            effects={effects}
            onChangeEffects={setEffects}
            eraserActive={eraserActive}
            onToggleEraser={() => setEraserActive((v) => !v)}
            onEraserClick={handleEraserClick}
            onUndoEraser={handleUndoEraser}
            onClearEraser={handleClearEraser}
            isGenerating={isGenerating}
            onGenerate={handleGenerate}
            generatedResult={generatedResult}
            onClearGenerated={() => setGeneratedResult(null)}
            folders={folders}
            onAssignFolder={handleAssignFolder}
            onDownload={handleDownload}
            onCopyImage={handleCopyImage}
            errorMsg={errorMsg}
            onDismissError={() => setErrorMsg('')}
            onGoToCredits={() => setActiveView('credits')}
            credits={credits}
          />
        )}

        {activeView === 'gallery' && (
          <GalleryView
            t={t}
            lang={lang}
            creations={creations}
            folders={folders}
            onCreateFolder={handleCreateFolder}
            onRenameFolder={handleRenameFolder}
            onDeleteFolder={handleDeleteFolder}
            onToggleFavorite={handleToggleFavorite}
            onAssignFolder={handleAssignFolder}
            onBulkMove={handleBulkMove}
            onBulkDelete={handleBulkDelete}
            onDownload={handleDownload}
            onGoToStudio={() => setActiveView('studio')}
          />
        )}

        {activeView === 'credits' && (
          <CreditsView
            t={t}
            lang={lang}
            credits={credits}
            logs={creditLogs}
            onClaimFree={handleClaimFreeCredits}
            onBuyDemoPack={handleBuyDemoPack}
          />
        )}
      </main>

      {settingsOpen && (
        <SettingsModal
          t={t}
          engineSettings={engineSettings}
          promptPreview={promptPreview}
          onSave={handleSaveEngineSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      <div className="toast-container" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast ${toast.type === 'error' ? 'error' : ''}`}>
            <span>{toast.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
