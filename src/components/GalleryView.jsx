import { useMemo, useState } from 'react';
import {
  LayoutGrid,
  Square,
  Heart,
  Download,
  Check,
  Trash2,
  Images,
  CheckSquare,
} from 'lucide-react';
import PhotoModal from './PhotoModal';

export default function GalleryView({
  t,
  lang,
  creations,
  folders,
  onToggleFavorite,
  onAssignFolder,
  onBulkMove,
  onBulkDelete,
  onDownload,
  onGoToCreate,
}) {
  const [filterKey, setFilterKey] = useState('all'); // all | favorites | model | scene
  const [viewMode, setViewMode] = useState('grid'); // grid | single
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [activePhotoId, setActivePhotoId] = useState(null);

  const filtered = useMemo(() => {
    return creations.filter((item) => {
      if (filterKey === 'favorites') return Boolean(item.favorite);
      if (filterKey === 'model') return item.mode === 'model';
      if (filterKey === 'scene') return item.mode === 'scene';
      return true;
    });
  }, [creations, filterKey]);

  const activePhoto = useMemo(
    () => creations.find((c) => c.id === activePhotoId) || null,
    [creations, activePhotoId]
  );

  function toggleSelect(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function exitBulk() {
    setBulkMode(false);
    setSelectedIds(new Set());
  }

  function handleDownloadSelected() {
    const chosen = creations.filter((c) => selectedIds.has(c.id));
    chosen.forEach((item, idx) => {
      setTimeout(() => onDownload(item, 'png'), idx * 180);
    });
  }

  function handleDeleteSelected() {
    if (selectedIds.size === 0) return;
    if (!window.confirm(t('gallery.deleteConfirm'))) return;
    onBulkDelete(Array.from(selectedIds));
    exitBulk();
  }

  function getCardTitle(item) {
    if (item.mode === 'model' && item.placement && item.gender) {
      const g = item.gender === 'male' ? 'Male' : 'Female';
      const p = item.placement.charAt(0).toUpperCase() + item.placement.slice(1);
      return t(`gallery.model${p}${g}`);
    }
    if (item.mode === 'scene' && item.sceneId) {
      return t(`scenes.${item.sceneId}.name`);
    }
    return item.title || item.formatLabel;
  }

  return (
    <section aria-label={t('gallery.title')}>
      <div className="page-top-row">
        <div>
          <h2 className="page-title-lg">{t('gallery.title')}</h2>
          <p className="page-subtitle">
            {t('gallery.designsGenerated', { count: creations.length })}
          </p>
        </div>

        <div className="inline-btn-row">
          <div className="view-switcher-pill" role="group" aria-label="View layout">
            <button
              id="gallery-view-grid"
              type="button"
              className={`view-switch-btn ${viewMode === 'grid' ? 'active' : ''}`}
              title={t('gallery.gridView')}
              onClick={() => setViewMode('grid')}
            >
              <LayoutGrid size={16} />
            </button>
            <button
              id="gallery-view-single"
              type="button"
              className={`view-switch-btn ${viewMode === 'single' ? 'active' : ''}`}
              title={t('gallery.singleView')}
              onClick={() => setViewMode('single')}
            >
              <Square size={16} />
            </button>
          </div>

          <button
            id="btn-bulk-select"
            type="button"
            className={`btn-secondary ${bulkMode ? 'active' : ''}`}
            onClick={() => (bulkMode ? exitBulk() : setBulkMode(true))}
          >
            <CheckSquare size={14} />
            <span>{bulkMode ? t('gallery.exitBulk') : t('gallery.bulkSelect')}</span>
          </button>
        </div>
      </div>

      <div className="filter-strip">
        <button
          id="filter-all"
          type="button"
          className={`filter-chip ${filterKey === 'all' ? 'active' : ''}`}
          onClick={() => setFilterKey('all')}
        >
          {t('gallery.allPhotos')}
        </button>
        <button
          id="filter-favorites"
          type="button"
          className={`filter-chip ${filterKey === 'favorites' ? 'active' : ''}`}
          onClick={() => setFilterKey('favorites')}
        >
          <Heart size={13} />
          <span>{t('gallery.favorites')}</span>
        </button>
        <button
          id="filter-model"
          type="button"
          className={`filter-chip ${filterKey === 'model' ? 'active' : ''}`}
          onClick={() => setFilterKey('model')}
        >
          {t('gallery.filterModel')}
        </button>
        <button
          id="filter-scene"
          type="button"
          className={`filter-chip ${filterKey === 'scene' ? 'active' : ''}`}
          onClick={() => setFilterKey('scene')}
        >
          {t('gallery.filterScene')}
        </button>
      </div>

      {bulkMode && (
        <div className="bulk-bar" id="gallery-bulk-bar">
          <div className="inline-btn-row">
            <span style={{ fontWeight: 600 }}>
              {t('gallery.selectedCount', { count: selectedIds.size })}
            </span>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setSelectedIds(new Set(filtered.map((f) => f.id)))}
            >
              {t('gallery.selectAll')}
            </button>
          </div>

          <div className="inline-btn-row">
            <select
              className="inline-select"
              defaultValue="__prompt"
              disabled={selectedIds.size === 0}
              onChange={(e) => {
                if (e.target.value === '__prompt') return;
                onBulkMove(Array.from(selectedIds), e.target.value);
                exitBulk();
              }}
            >
              <option value="__prompt">{t('gallery.moveToFolder')}</option>
              <option value="">{t('modal.noFolder')}</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {lang === 'th' ? f.nameTh || f.name : f.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn-secondary"
              disabled={selectedIds.size === 0}
              onClick={handleDownloadSelected}
            >
              <Download size={14} />
              <span>{t('gallery.downloadSelected')}</span>
            </button>
            <button
              type="button"
              className="btn-danger-soft"
              disabled={selectedIds.size === 0}
              onClick={handleDeleteSelected}
            >
              <Trash2 size={14} />
              <span>{t('gallery.deleteSelected')}</span>
            </button>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <Images size={26} />
          </div>
          <h3>{t('gallery.emptyTitle')}</h3>
          <p>{t('gallery.emptyDesc')}</p>
          <button type="button" className="btn-black-sm" onClick={onGoToCreate}>
            {t('gallery.goToStudio')}
          </button>
        </div>
      ) : (
        <div className={`gallery-grid ${viewMode === 'single' ? 'single-col' : ''}`}>
          {filtered.map((item) => {
            const isSelected = selectedIds.has(item.id);
            return (
              <article
                key={item.id}
                className={`gallery-card ${isSelected ? 'selected' : ''}`}
              >
                <div
                  className="gallery-thumb"
                  onClick={() => (bulkMode ? toggleSelect(item.id) : setActivePhotoId(item.id))}
                >
                  <img
                    src={item.thumbDataUrl || item.imageDataUrl}
                    alt={getCardTitle(item)}
                  />

                  <button
                    type="button"
                    className={`gallery-dot-select ${isSelected ? 'checked' : ''}`}
                    aria-label={t('gallery.bulkSelect')}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!bulkMode) setBulkMode(true);
                      toggleSelect(item.id);
                    }}
                  >
                    {isSelected && <Check size={13} strokeWidth={3} />}
                  </button>

                  {!bulkMode && (
                    <button
                      type="button"
                      className={`gallery-fav-btn ${item.favorite ? 'active' : ''}`}
                      title={item.favorite ? t('gallery.unfavorite') : t('gallery.favorite')}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(item.id);
                      }}
                    >
                      <Heart size={13} fill={item.favorite ? 'currentColor' : 'none'} />
                    </button>
                  )}
                </div>

                <div className="gallery-meta">
                  <div className="gallery-card-title">{getCardTitle(item)}</div>
                  <div className="gallery-card-sub">{item.formatLabel}</div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {activePhoto && (
        <PhotoModal
          t={t}
          item={activePhoto}
          folders={folders}
          lang={lang}
          onClose={() => setActivePhotoId(null)}
          onToggleFavorite={onToggleFavorite}
          onAssignFolder={onAssignFolder}
          onDownload={onDownload}
          onDelete={(id) => onBulkDelete([id])}
        />
      )}
    </section>
  );
}
