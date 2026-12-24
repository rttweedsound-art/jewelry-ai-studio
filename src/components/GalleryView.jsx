import { useMemo, useState } from 'react';
import {
  FolderPlus,
  Heart,
  Download,
  Check,
  Trash2,
  Images,
  Pencil,
  CheckSquare,
} from 'lucide-react';
import PhotoModal from './PhotoModal';

export default function GalleryView({
  t,
  lang,
  creations,
  folders,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onToggleFavorite,
  onAssignFolder,
  onBulkMove,
  onBulkDelete,
  onDownload,
  onGoToStudio,
}) {
  const [selectedFolder, setSelectedFolder] = useState('all'); // all | favorites | folderId
  const [modeFilter, setModeFilter] = useState('all'); // all | model | scene
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [activePhotoId, setActivePhotoId] = useState(null);

  const filtered = useMemo(() => {
    return creations.filter((item) => {
      if (selectedFolder === 'favorites' && !item.favorite) return false;
      if (selectedFolder !== 'all' && selectedFolder !== 'favorites' && item.folderId !== selectedFolder) {
        return false;
      }
      if (modeFilter !== 'all' && item.mode !== modeFilter) return false;
      return true;
    });
  }, [creations, selectedFolder, modeFilter]);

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

  function handleCreateFolderSubmit(e) {
    e.preventDefault();
    const name = newFolderName.trim();
    if (!name) return;
    onCreateFolder(name);
    setNewFolderName('');
    setCreatingFolder(false);
  }

  function handleDownloadSelected() {
    const chosen = creations.filter((c) => selectedIds.has(c.id));
    chosen.forEach((item, idx) => {
      setTimeout(() => onDownload(item, 'png'), idx * 200);
    });
  }

  function handleDeleteSelected() {
    if (selectedIds.size === 0) return;
    if (!window.confirm(t('gallery.deleteConfirm'))) return;
    onBulkDelete(Array.from(selectedIds));
    exitBulk();
  }

  return (
    <section aria-label={t('gallery.title')}>
      <div className="page-header">
        <div>
          <h2 className="page-title">{t('gallery.title')}</h2>
          <p className="page-subtitle">{t('gallery.subtitle')}</p>
        </div>

        <div className="inline-btn-row">
          <select
            id="gallery-mode-filter"
            className="inline-select"
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            aria-label={t('modal.mode')}
          >
            <option value="all">{t('gallery.filterAll')}</option>
            <option value="model">{t('gallery.filterModel')}</option>
            <option value="scene">{t('gallery.filterScene')}</option>
          </select>

          <button
            id="btn-bulk-select"
            type="button"
            className={`btn-secondary ${bulkMode ? 'active' : ''}`}
            onClick={() => (bulkMode ? exitBulk() : setBulkMode(true))}
          >
            <CheckSquare size={15} />
            <span>{bulkMode ? t('gallery.exitBulk') : t('gallery.bulkSelect')}</span>
          </button>
        </div>
      </div>

      {/* Folder chips & creator */}
      <div className="folder-toolbar">
        <div className="folder-chips">
          <button
            id="folder-chip-all"
            type="button"
            className={`folder-chip ${selectedFolder === 'all' ? 'active' : ''}`}
            onClick={() => setSelectedFolder('all')}
          >
            <span>{t('gallery.allPhotos')}</span>
            <span className="mono-num" style={{ opacity: 0.72, fontSize: 11 }}>
              {creations.length}
            </span>
          </button>

          <button
            id="folder-chip-favorites"
            type="button"
            className={`folder-chip ${selectedFolder === 'favorites' ? 'active' : ''}`}
            onClick={() => setSelectedFolder('favorites')}
          >
            <Heart size={13} />
            <span>{t('gallery.favorites')}</span>
          </button>

          {folders.map((folder) => {
            const label = lang === 'th' ? folder.nameTh || folder.name : folder.name;
            const count = creations.filter((c) => c.folderId === folder.id).length;
            return (
              <div
                key={folder.id}
                className={`folder-chip ${selectedFolder === folder.id ? 'active' : ''}`}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedFolder(folder.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedFolder(folder.id);
                  }
                }}
              >
                <span>{label}</span>
                <span className="mono-num" style={{ opacity: 0.72, fontSize: 11 }}>
                  {count}
                </span>
                {!folder.isDefault && (
                  <span className="folder-chip-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="chip-mini-btn"
                      title={t('gallery.renamePrompt')}
                      onClick={() => {
                        const next = window.prompt(t('gallery.renamePrompt'), label);
                        if (next && next.trim()) onRenameFolder(folder.id, next.trim());
                      }}
                    >
                      <Pencil size={11} />
                    </button>
                    <button
                      type="button"
                      className="chip-mini-btn"
                      title={t('modal.delete')}
                      onClick={() => {
                        if (window.confirm(t('gallery.deleteFolderConfirm'))) {
                          onDeleteFolder(folder.id);
                          if (selectedFolder === folder.id) setSelectedFolder('all');
                        }
                      }}
                    >
                      <Trash2 size={11} />
                    </button>
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {creatingFolder ? (
          <form className="new-folder-form" onSubmit={handleCreateFolderSubmit}>
            <input
              id="new-folder-input"
              type="text"
              className="text-input"
              placeholder={t('gallery.folderPlaceholder')}
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              autoFocus
            />
            <button id="btn-confirm-create-folder" type="submit" className="btn-dark">
              {t('gallery.createFolder')}
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setCreatingFolder(false);
                setNewFolderName('');
              }}
            >
              {t('gallery.cancel')}
            </button>
          </form>
        ) : (
          <button
            id="btn-new-folder"
            type="button"
            className="btn-secondary"
            onClick={() => setCreatingFolder(true)}
          >
            <FolderPlus size={15} />
            <span>{t('gallery.newFolder')}</span>
          </button>
        )}
      </div>

      {/* Bulk action bar */}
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
              defaultValue=""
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

      {/* Gallery grid or empty state */}
      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <Images size={26} />
          </div>
          <h3>{t('gallery.emptyTitle')}</h3>
          <p>{t('gallery.emptyDesc')}</p>
          <button type="button" className="btn-primary" onClick={onGoToStudio}>
            {t('gallery.goToStudio')}
          </button>
        </div>
      ) : (
        <div className="gallery-grid">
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
                    alt={item.title || item.formatLabel}
                  />

                  {bulkMode && (
                    <span className={`gallery-check ${isSelected ? 'checked' : ''}`}>
                      {isSelected && <Check size={14} />}
                    </span>
                  )}

                  {!bulkMode && (
                    <div
                      className="gallery-overlay-actions"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className={`thumb-action-btn ${item.favorite ? 'fav-active' : ''}`}
                        title={item.favorite ? t('gallery.unfavorite') : t('gallery.favorite')}
                        onClick={() => onToggleFavorite(item.id)}
                      >
                        <Heart size={14} fill={item.favorite ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        className="thumb-action-btn"
                        title={t('gallery.quickDownload')}
                        onClick={() => onDownload(item, 'png')}
                      >
                        <Download size={14} />
                      </button>
                    </div>
                  )}
                </div>

                <div className="gallery-meta">
                  <div style={{ minWidth: 0 }}>
                    <div className="gallery-meta-title">
                      {item.title || (item.mode === 'model' ? t('common.onModel') : t('common.studioScene'))}
                    </div>
                    <div className="gallery-meta-sub">
                      {item.ratio} · {item.width}×{item.height}
                    </div>
                  </div>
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
