import { PlusCircle, Images, Folder, User } from 'lucide-react';

export default function BottomNav({ t, activeView, onSelectView, galleryCount }) {
  const isCreate = activeView === 'create' || activeView === 'result';

  return (
    <div className="bottom-nav-wrap">
      <nav className="bottom-nav" aria-label="Primary">
        <button
          id="nav-create"
          type="button"
          className={`bottom-tab ${isCreate ? 'active' : ''}`}
          onClick={() => onSelectView('create')}
        >
          <span className="bottom-tab-icon">
            <PlusCircle size={20} strokeWidth={isCreate ? 2.2 : 1.8} />
          </span>
          <span>{t('nav.create')}</span>
        </button>

        <button
          id="nav-gallery"
          type="button"
          className={`bottom-tab ${activeView === 'gallery' ? 'active' : ''}`}
          onClick={() => onSelectView('gallery')}
        >
          <span className="bottom-tab-icon">
            <Images size={20} strokeWidth={activeView === 'gallery' ? 2.2 : 1.8} />
            {galleryCount > 0 && <span className="bottom-tab-dot">{galleryCount}</span>}
          </span>
          <span>{t('nav.gallery')}</span>
        </button>

        <button
          id="nav-folders"
          type="button"
          className={`bottom-tab ${activeView === 'folders' ? 'active' : ''}`}
          onClick={() => onSelectView('folders')}
        >
          <span className="bottom-tab-icon">
            <Folder size={20} strokeWidth={activeView === 'folders' ? 2.2 : 1.8} />
          </span>
          <span>{t('nav.folders')}</span>
        </button>

        <button
          id="nav-profile"
          type="button"
          className={`bottom-tab ${activeView === 'profile' ? 'active' : ''}`}
          onClick={() => onSelectView('profile')}
        >
          <span className="bottom-tab-icon">
            <User size={20} strokeWidth={activeView === 'profile' ? 2.2 : 1.8} />
          </span>
          <span>{t('nav.profile')}</span>
        </button>
      </nav>
    </div>
  );
}
