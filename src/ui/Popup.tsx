import type { ReactNode } from 'react';

/** Small centred popup. Tap outside or the button to close. */
export function Popup({ title, body, detail, closeLabel, onClose, children }: { title: string; body?: string; detail?: string; closeLabel: string; onClose: () => void; children?: ReactNode }) {
  return (
    <div className="popup-scrim" onClick={onClose}>
      <div className="popup card" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {detail && <p className="popup-detail">{detail}</p>}
        {body && <p className="small">{body}</p>}
        {children}
        <button className="btn primary" onClick={onClose}>{closeLabel}</button>
      </div>
    </div>
  );
}
