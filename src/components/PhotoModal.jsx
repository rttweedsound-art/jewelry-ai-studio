import { X, Download, Heart, Trash2 } from 'lucide-react';

export default function PhotoModal({
  t,
  item,
  folders,
  lang,
  onClose,
  onToggleFavorite,
  onAssignFolder,
  onDownload,
  onDelete,
}) {
  if (!item) return null;

  const formattedDate = new Date(item.createdAt).toLocaleString(
    lang === 'th' ? 'th-TH' : 'en-US',
    { dateStyle: 'medium', timeStyle: 'short' }
  );

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel wide">
        <div className="modal-header">
          <div>
            <h2 id="photo-modal-title" className="modal-title">
              {item.title || item.formatLabel}
            </h2>
            <p className="modal-subtitle">{formattedDate}</p>
          </div>
          <button
            id="btn-close-photo-modal"
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label={t('modal.close')}
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <div className="photo-modal-layout">
            <div className="photo-modal-stage">
              <img src={item.imageDataUrl} alt={item.title || item.formatLabel} />
            </div>

            <div className="photo-meta-list">
              <div className="photo-meta-item">
                <span className="photo-meta-key">{t('modal.mode')}</span>
                <span className="photo-meta-val">
                  {item.mode === 'model' ? t('common.onModel') : t('common.studioScene')}
                </span>
              </div>
              <div className="photo-meta-item">
                <span className="photo-meta-key">{t('modal.format')}</span>
                <span className="photo-meta-val">
                  {item.formatLabel} ({item.ratio})
                </span>
              </div>
              <div className="photo-meta-item">
                <span className="photo-meta-key">{t('modal.resolution')}</span>
                <span className="photo-meta-val mono-num">
                  {item.width}×{item.height}
                </span>
              </div>
              <div className="photo-meta-item">
                <span className="photo-meta-key">{t('modal.engine')}</span>
                <span className="photo-meta-val">{item.engineLabel}</span>
              </div>
              <div className="photo-meta-item">
                <span className="photo-meta-key">{t('modal.createdAt')}</span>
                <span className="photo-meta-val">{formattedDate}</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
                <label htmlFor="modal-folder-select" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  {t('modal.folder')}
                </label>
                <select
                  id="modal-folder-select"
                  className="inline-select"
                  value={item.folderId || ''}
                  onChange={(e) => onAssignFolder(item.id, e.target.value)}
                >
                  <option value="">{t('modal.noFolder')}</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {lang === 'th' ? f.nameTh || f.name : f.name}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
                <button
                  type="button"
                  className="btn-black-sm"
                  onClick={() => onDownload(item, 'png')}
                >
                  <Download size={15} />
                  <span>{t('modal.downloadPng')}</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => onDownload(item, 'jpg')}
                >
                  <Download size={15} />
                  <span>{t('modal.downloadJpg')}</span>
                </button>
                <button
                  type="button"
                  className={`btn-secondary ${item.favorite ? 'active' : ''}`}
                  onClick={() => onToggleFavorite(item.id)}
                >
                  <Heart size={15} fill={item.favorite ? 'currentColor' : 'none'} />
                  <span>{item.favorite ? t('gallery.unfavorite') : t('gallery.favorite')}</span>
                </button>
                <button
                  type="button"
                  className="btn-danger-soft"
                  onClick={() => {
                    onDelete(item.id);
                    onClose();
                  }}
                >
                  <Trash2 size={15} />
                  <span>{t('modal.delete')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
