import { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  ChevronLeft,
  FolderOpen,
  Image as ImageIcon,
  Pencil,
  Check,
  X,
  Download,
} from 'lucide-react';
import PhotoModal from './PhotoModal';

export default function FoldersView({
  t,
  lang,
  creations,
  folders,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onAssignFolder,
  onBulkMove,
  onToggleFavorite,
  onDownload,
  onBulkDelete,
}) {
  const [activeFolderId, setActiveFolderId] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [showPicker, setShowPicker] = useState(false);
  const [pickedIds, setPickedIds] = useState(() => new Set());
  const [activePhotoId, setActivePhotoId] = useState(null);

  const activeFolder = useMemo(
    () => folders.find((f) => f.id === activeFolderId) || null,
    [folders, activeFolderId]
  );

  const activePhotos = useMemo(
    () => (activeFolderId ? creations.filter((c) => c.folderId === activeFolderId) : []),
    [creations, activeFolderId]
  );

  const availableToAdd = useMemo(
    () => creations.filter((c) => c.folderId !== activeFolderId),
    [creations, activeFolderId]
  );

  const activePhoto = useMemo(
    () => creations.find((c) => c.id === activePhotoId) || null,
    [creations, activePhotoId]
  );

  function handleCreateSubmit(e) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreateFolder(trimmed);
    setNewName('');
    setShowCreateModal(false);
  }

  function handleSavePicker() {
    if (pickedIds.size > 0 && activeFolderId) {
      onBulkMove(Array.from(pickedIds), activeFolderId);
    }
    setPickedIds(new Set());
    setShowPicker(false);
  }

  function togglePick(id) {
    setPickedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (activeFolder) {
    const label = lang === 'th' ? activeFolder.nameTh || activeFolder.name : activeFolder.name;
    return (
      <section aria-label={label}>
        <div className="folder-detail-head">
          <div className="folder-back-group">
            <button
              id="btn-folder-back"
              type="button"
              className="btn-circle-back"
              onClick={() => setActiveFolderId(null)}
              aria-label={t('folders.backToFolders')}
            >
              <ChevronLeft size={20} />
            </button>
            <div>
              <h2 className="page-title-lg" style={{ fontSize: 24 }}>{label}</h2>
              <p className="page-subtitle">
                {t('folders.designsCount', { count: activePhotos.length })}
              </p>
            </div>
          </div>

          <div className="inline-btn-row">
            <button
              id="btn-folder-add-designs"
              type="button"
              className="btn-black-sm"
              onClick={() => {
                setPickedIds(new Set());
                setShowPicker(true);
              }}
            >
              <Plus size={15} />
              <span>{t('folders.addDesigns')}</span>
            </button>
            {!activeFolder.isDefault && (
              <>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    const next = window.prompt(t('folders.renamePrompt'), label);
                    if (next && next.trim()) onRenameFolder(activeFolder.id, next.trim());
                  }}
                >
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  className="btn-trash-circle"
                  onClick={() => {
                    if (window.confirm(t('folders.deleteFolderConfirm'))) {
                      onDeleteFolder(activeFolder.id);
                      setActiveFolderId(null);
                    }
                  }}
                  aria-label={t('modal.delete')}
                >
                  <Trash2 size={16} />
                </button>
              </>
            )}
          </div>
        </div>

        {activePhotos.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <FolderOpen size={26} />
            </div>
            <h3>{t('folders.emptyFolderTitle')}</h3>
            <p>{t('folders.emptyFolderDesc')}</p>
            {availableToAdd.length > 0 && (
              <button
                type="button"
                className="btn-black-sm"
                onClick={() => setShowPicker(true)}
              >
                <Plus size={15} />
                <span>{t('folders.addDesigns')}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="gallery-grid">
            {activePhotos.map((item) => (
              <article key={item.id} className="gallery-card">
                <div className="gallery-thumb" onClick={() => setActivePhotoId(item.id)}>
                  <img src={item.thumbDataUrl || item.imageDataUrl} alt={item.title} />
                  <button
                    type="button"
                    className="gallery-fav-btn"
                    title={t('gallery.quickDownload')}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDownload(item, 'png');
                    }}
                  >
                    <Download size={13} />
                  </button>
                </div>
                <div className="gallery-meta" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <div style={{ minWidth: 0 }}>
                    <div className="gallery-card-title">{item.title}</div>
                    <div className="gallery-card-sub">{item.formatLabel}</div>
                  </div>
                  <button
                    type="button"
                    className="btn-ghost"
                    title={t('folders.removeFromFolder')}
                    onClick={() => onAssignFolder(item.id, '')}
                  >
                    <X size={14} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {showPicker && (
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowPicker(false);
            }}
          >
            <div className="modal-panel">
              <div className="modal-header">
                <h3 className="modal-title">{t('folders.pickerTitle')}</h3>
                <button type="button" className="modal-close" onClick={() => setShowPicker(false)}>
                  <X size={18} />
                </button>
              </div>
              <div className="modal-body">
                {availableToAdd.length === 0 ? (
                  <p style={{ color: 'var(--ink-muted)', margin: 0 }}>{t('gallery.emptyTitle')}</p>
                ) : (
                  <div className="picker-grid">
                    {availableToAdd.map((item) => {
                      const sel = pickedIds.has(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`picker-tile ${sel ? 'selected' : ''}`}
                          onClick={() => togglePick(item.id)}
                        >
                          <img src={item.thumbDataUrl || item.imageDataUrl} alt={item.title} />
                          <span className={`gallery-dot-select ${sel ? 'checked' : ''}`}>
                            {sel && <Check size={13} />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setShowPicker(false)}>
                  {t('folders.cancel')}
                </button>
                <button type="button" className="btn-black-sm" onClick={handleSavePicker} disabled={pickedIds.size === 0}>
                  {t('folders.saveSelection')} ({pickedIds.size})
                </button>
              </div>
            </div>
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

  return (
    <section aria-label={t('folders.title')}>
      <div className="page-top-row">
        <div>
          <h2 className="page-title-lg">{t('folders.title')}</h2>
        </div>

        <button
          id="btn-new-folder"
          type="button"
          className="btn-circle-plus"
          aria-label={t('folders.newFolder')}
          onClick={() => setShowCreateModal(true)}
        >
          <Plus size={20} />
        </button>
      </div>

      {folders.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <FolderOpen size={26} />
          </div>
          <h3>{t('folders.emptyTitle')}</h3>
          <p>{t('folders.emptyDesc')}</p>
        </div>
      ) : (
        <div className="folders-grid">
          {folders.map((folder) => {
            const label = lang === 'th' ? folder.nameTh || folder.name : folder.name;
            const items = creations.filter((c) => c.folderId === folder.id);
            const [first, second, third] = items;

            return (
              <article
                key={folder.id}
                id={`folder-card-${folder.id}`}
                className="folder-collage-card"
                onClick={() => setActiveFolderId(folder.id)}
              >
                <div className="folder-card-head">
                  <div>
                    <h3 className="folder-card-title">{label}</h3>
                    <div className="folder-card-count">
                      {t('folders.designsCount', { count: items.length })}
                    </div>
                  </div>
                  {!folder.isDefault && (
                    <button
                      type="button"
                      className="btn-trash-circle"
                      aria-label={t('modal.delete')}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm(t('folders.deleteFolderConfirm'))) {
                          onDeleteFolder(folder.id);
                        }
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>

                {/* Asymmetric 3-photo collage grid matching photo-5.png */}
                <div className="folder-collage">
                  <div className="collage-slot main">
                    {first ? (
                      <img src={first.thumbDataUrl || first.imageDataUrl} alt={first.title} />
                    ) : (
                      <ImageIcon size={24} opacity={0.45} />
                    )}
                  </div>
                  <div className="collage-slot">
                    {second ? (
                      <img src={second.thumbDataUrl || second.imageDataUrl} alt={second.title} />
                    ) : (
                      <ImageIcon size={18} opacity={0.35} />
                    )}
                  </div>
                  <div className="collage-slot">
                    {third ? (
                      <img src={third.thumbDataUrl || third.imageDataUrl} alt={third.title} />
                    ) : (
                      <ImageIcon size={18} opacity={0.35} />
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showCreateModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCreateModal(false);
          }}
        >
          <form className="modal-panel" onSubmit={handleCreateSubmit}>
            <div className="modal-header">
              <h3 className="modal-title">{t('folders.newFolder')}</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowCreateModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <input
                id="new-folder-input"
                type="text"
                className="text-input"
                placeholder={t('folders.folderPlaceholder')}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                autoFocus
              />
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setShowCreateModal(false)}
              >
                {t('folders.cancel')}
              </button>
              <button id="btn-confirm-create-folder" type="submit" className="btn-black-sm">
                {t('folders.createFolder')}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
