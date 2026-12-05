/**
 * Tab bar: multiple documents with close/dirty indicators.
 */

export interface TabBarProps {
  tabs: { id: string; title: string; dirty: boolean; active: boolean }[];
  onActivate: (tabId: string) => void;
  onClose: (tabId: string) => void;
  onNewFile: () => void;
}

export function TabBar({
  tabs,
  onActivate,
  onClose,
  onNewFile,
}: TabBarProps) {
  return (
    <div className="typ3-tab-bar">
      {tabs.map((tab) => (
        <div
          key={tab.id}
          className={`typ3-tab ${tab.active ? 'active' : ''} ${tab.dirty ? 'dirty' : ''}`}
          aria-selected={tab.active}
          onClick={() => onActivate(tab.id)}
        >
          {tab.title}
          <button
            className="typ3-tab-close"
            aria-label={`Close ${tab.title}`}
            onClick={(e) => {
              e.stopPropagation();
              onClose(tab.id);
            }}
          >
            ×
          </button>
        </div>
      ))}
      <div style={{ flex: 1 }} />
      <div className="typ3-tab-actions">
        <button
          className="typ3-icon-button"
          aria-label="New file"
          title="New file"
          onClick={onNewFile}
        >
          +
        </button>
      </div>
    </div>
  );
}
