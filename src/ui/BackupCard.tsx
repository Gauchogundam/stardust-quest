import { useRef, useState } from 'react';
import { backupFileName, checkBackup, makeBackup, restoreBackup, type BackupFile } from './backup';
import { useGame } from './store';

export function BackupCard() {
  const { state } = useGame();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<BackupFile | null>(null);
  const [msg, setMsg] = useState('');

  const doExport = () => {
    // Save first so the file has the latest progress.
    try { localStorage.setItem('stardust-quest:v1', JSON.stringify(state)); } catch { /* ignore */ }
    const blob = new Blob([JSON.stringify(makeBackup(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = backupFileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMsg('Backup saved to your downloads.');
  };

  const onFile = async (f: File | undefined) => {
    setPending(null);
    if (!f) return;
    try {
      const raw = JSON.parse(await f.text());
      const problem = checkBackup(raw);
      if (problem) { setMsg(problem); return; }
      setPending(raw as BackupFile);
      setMsg('');
    } catch {
      setMsg("That file isn't a Stardust Quest backup.");
    }
  };

  return (
    <section className="card" data-me="backup">
      <h2>💾 Backup</h2>
      <p className="muted small">Your progress is stored on this device only. If you clear your browser or change phones, it's gone unless you have a backup file.</p>
      <div className="backup-actions">
        <button type="button" className="btn" onClick={doExport}>Export backup</button>
        <button type="button" className="btn" onClick={() => input.current?.click()}>Import backup</button>
        <input ref={input} type="file" accept="application/json,.json" hidden onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      {pending && (
        <div className="backup-confirm">
          <p className="small">This replaces everything on this device with the backup from {new Date(pending.exportedAt).toLocaleDateString()}.</p>
          <div className="backup-actions">
            <button type="button" className="btn danger" onClick={() => { restoreBackup(pending); location.reload(); }}>Replace my progress</button>
            <button type="button" className="link small" onClick={() => setPending(null)}>Cancel</button>
          </div>
        </div>
      )}
      {msg && <p className="small" role="status">{msg}</p>}
    </section>
  );
}
