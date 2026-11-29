import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../lib/store';
import { EmptyState, Modal, Segmented, Toggle } from '../components/ui';
import { Icon } from '../components/Icon';
import { PinGate } from '../components/PinGate';
import { fmtBytes, fmtTime } from '../lib/util';
import type { LocalFile } from '../lib/types';

type Filter = 'all' | 'video' | 'audio' | 'subtitle' | 'unsupported';

export default function Library() {
  const navigate = useNavigate();
  const {
    localFiles,
    localReady,
    importLocalFiles,
    removeLocalFile,
    toggleLocalPrivate,
    getLocalUrl,
    settings,
    setSetting,
    user,
    kidsMode,
    state,
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    removeFromPlaylist,
    catalog,
    toast,
    storage,
  } = useApp();

  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [newList, setNewList] = useState('');
  const filesRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);

  const hidePrivate = settings.hidePrivate === true;

  const visible = useMemo(() => {
    return localFiles
      .filter((f) => (hidePrivate && f.isPrivate && !unlocked ? false : true))
      .filter((f) => (filter === 'all' ? true : f.kind === filter))
      .filter((f) => (query.trim() ? f.name.toLowerCase().includes(query.trim().toLowerCase()) : true))
      .sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1));
  }, [localFiles, filter, query, hidePrivate, unlocked]);

  const hiddenCount = localFiles.filter((f) => f.isPrivate).length;
  const folders = useMemo(() => Array.from(new Set(localFiles.map((f) => f.folder))).sort(), [localFiles]);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || !fileList.length) return;
    setBusy(true);
    try {
      const result = await importLocalFiles(Array.from(fileList));
      if (result.unsupported > 0) {
        toast(
          `${result.added} file(s) added. ${result.unsupported} file(s) are not a supported video, audio or subtitle format and will show an unsupported notice.`,
          'error',
        );
      } else if (result.added > 0) {
        toast(`${result.added} file(s) added to your library.`, 'success');
      }
    } catch {
      toast('Import failed — this browser blocked local file access.', 'error');
    } finally {
      setBusy(false);
      if (filesRef.current) filesRef.current.value = '';
      if (folderRef.current) folderRef.current.value = '';
    }
  };

  const openFile = (file: LocalFile) => {
    if (file.kind === 'subtitle') {
      toast('Subtitle files are picked from inside the player’s subtitle menu.', 'info');
      return;
    }
    navigate(`/watch-local/${file.id}`);
  };

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Local library</h1>
          <p className="small muted">
            Files stay in this browser's IndexedDB on this device — nothing is uploaded. {folders.length} folder(s),{' '}
            {fmtBytes(storage.usage)} stored.
          </p>
        </div>
        <div className="row-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => filesRef.current?.click()} disabled={busy}>
            <Icon name="upload" size={15} /> {busy ? 'Importing…' : 'Add files'}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => folderRef.current?.click()} disabled={busy}>
            <Icon name="folder" size={15} /> Add folder
          </button>
        </div>
      </div>

      <input
        ref={filesRef}
        type="file"
        multiple
        accept="video/*,audio/*,.mkv,.avi,.mov,.flv,.m2ts,.ts,.wmv,.divx,.srt,.vtt,.ass,.ssa,.sub"
        style={{ display: 'none' }}
        onChange={(e) => void handleFiles(e.target.files)}
        aria-label="Add media files"
      />
      <input
        ref={folderRef}
        type="file"
        multiple
        // @ts-expect-error non-standard but widely supported folder picker
        webkitdirectory="true"
        directory="true"
        style={{ display: 'none' }}
        onChange={(e) => void handleFiles(e.target.files)}
        aria-label="Add a folder of media"
      />

      <div className="notice">
        <Icon name="info" size={16} />
        Browser playback engines support MP4/WebM/MOV (H.264/VP9/AV1), MP3/AAC/WAV/FLAC/OGG/M4A and VTT/SRT subtitles. MKV, AVI, FLV and
        other containers are imported and listed, but they can only play if this browser can decode them — NovaPlay tells you clearly when it
        cannot.
      </div>

      {localFiles.length === 0 ? (
        <EmptyState
          icon="folder"
          title={localReady ? 'No local media yet' : 'Opening library…'}
          text="Add videos, audio or subtitle files from this device, or pick a whole folder to browse it here."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={() => filesRef.current?.click()}>
              <Icon name="upload" size={15} /> Add files
            </button>
          }
        />
      ) : (
        <>
          <div className="row-actions" style={{ justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <Segmented
              ariaLabel="Filter local media"
              value={filter}
              onChange={(v) => setFilter(v as Filter)}
              options={[
                { value: 'all', label: `All (${localFiles.length})` },
                { value: 'video', label: 'Video' },
                { value: 'audio', label: 'Audio' },
                { value: 'subtitle', label: 'Subtitles' },
                { value: 'unsupported', label: 'Unsupported' },
              ]}
            />
            <div className="input-row" style={{ maxWidth: 320 }}>
              <input
                className="input grow"
                placeholder="Search local files"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search local files"
              />
            </div>
          </div>

          {hidePrivate ? (
            <div className="list-row">
              <Icon name={unlocked ? 'unlock' : 'lock'} size={16} />
              <div className="row-main">
                <strong>Private files</strong>
                <span className="tiny muted">
                  {hiddenCount} file(s) hidden. {unlocked ? 'Unlocked for this session.' : 'Enter your PIN to reveal them.'}
                </span>
              </div>
              {unlocked ? (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setUnlocked(false)}>
                  Re-lock
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => (user?.hasPin ? setPinOpen(true) : toast('Set a PIN in Settings → Privacy & security first.', 'error'))}
                >
                  Unlock
                </button>
              )}
            </div>
          ) : null}

          {visible.length === 0 ? (
            <EmptyState icon="search" title="Nothing matches" text="Try a different filter or search term." />
          ) : (
            <div className="grid">
              {visible.map((file) => {
                const privateHidden = hidePrivate && file.isPrivate && !unlocked;
                return (
                  <div key={file.id} className="local-card">
                    <div className="local-poster">
                      <Icon name={file.kind === 'audio' ? 'music' : file.kind === 'subtitle' ? 'subtitles' : file.kind === 'unsupported' ? 'alert' : 'film'} size={26} />
                      <span className="tag">{file.kind}</span>
                    </div>
                    <div className="row-main">
                      <strong title={file.name}>{file.name}</strong>
                      <span className="tiny muted">
                        {file.folder} · {fmtBytes(file.size)} · {new Date(file.addedAt).toLocaleDateString()}
                      </span>
                      {file.kind === 'unsupported' ? (
                        <span className="tiny" style={{ color: 'var(--danger)' }}>
                          Container may be unsupported by this browser
                        </span>
                      ) : null}
                    </div>
                    <div className="row-actions">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => openFile(file)} disabled={privateHidden}>
                        <Icon name="play" size={14} /> Play
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => void toggleLocalPrivate(file.id)}
                        title={file.isPrivate ? 'Remove from private files' : 'Hide as private'}
                      >
                        <Icon name={file.isPrivate ? 'lock' : 'unlock'} size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          const url = getLocalUrl(file);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = file.name;
                          a.click();
                          setTimeout(() => URL.revokeObjectURL(url), 4000);
                        }}
                        title="Save a copy to this device"
                      >
                        <Icon name="download" size={14} />
                      </button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => void removeLocalFile(file.id)} title="Remove from library">
                        <Icon name="trash" size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <section className="section">
        <div className="section-head">
          <h2>
            <Icon name="playlist" size={18} style={{ color: 'var(--accent)' }} /> Playlists
          </h2>
          <span className="small muted">{state.playlists.length} saved</span>
        </div>
        <div className="input-row">
          <input
            className="input grow"
            placeholder="Create a playlist (e.g. Weekend queue)"
            value={newList}
            onChange={(e) => setNewList(e.target.value)}
            aria-label="New playlist name"
          />
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              if (!newList.trim()) return;
              createPlaylist(newList.trim());
              setNewList('');
              toast('Playlist created.', 'success');
            }}
          >
            <Icon name="plus" size={15} /> Create
          </button>
        </div>
        {state.playlists.length === 0 ? (
          <p className="small muted">No playlists yet. Add titles from any details page or create an empty one above.</p>
        ) : (
          <div className="list">
            {state.playlists.map((pl) => (
              <div key={pl.id} className="list-row">
                <Icon name="playlist" size={16} />
                <div className="row-main">
                  <strong>{pl.name}</strong>
                  <span className="tiny muted">
                    {pl.entries.length} item(s) · created {new Date(pl.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={!pl.entries.length}
                  onClick={() => {
                    const first = pl.entries[0];
                    if (first) navigate(`/watch/${first.itemId}${first.episodeId ? `?ep=${first.episodeId}` : ''}`);
                  }}
                >
                  <Icon name="play" size={14} /> Play
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    const name = window.prompt('Rename playlist', pl.name);
                    if (name && name.trim()) renamePlaylist(pl.id, name.trim());
                  }}
                >
                  <Icon name="edit" size={14} />
                </button>
                <button type="button" className="btn btn-danger btn-sm" onClick={() => deletePlaylist(pl.id)}>
                  <Icon name="trash" size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>
            <Icon name="shield" size={18} style={{ color: 'var(--accent)' }} /> Privacy
          </h2>
        </div>
        <div className="list">
          <Toggle
            checked={hidePrivate}
            onChange={(v) => setSetting('hidePrivate', v)}
            label="Hide private files behind my PIN"
          />
          <div className="list-row">
            <Icon name="kids" size={16} />
            <div className="row-main">
              <strong>Kids mode</strong>
              <span className="tiny muted">
                {kidsMode ? 'On — only kid-safe catalogue titles are shown.' : 'Off — full catalogue available.'}
              </span>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSetting('kidsMode', !kidsMode)}>
              {kidsMode ? 'Turn off' : 'Turn on'}
            </button>
          </div>
          {!user ? (
            <p className="tiny muted">
              Sign in to protect private files with a PIN and to sync playlists across devices.{' '}
              <Link to="/profile">Go to profile</Link>
            </p>
          ) : null}
        </div>
      </section>

      <PinGate
        open={pinOpen}
        onClose={() => setPinOpen(false)}
        onSuccess={() => {
          setUnlocked(true);
          setPinOpen(false);
        }}
        title="Unlock private files"
        description="Enter the PIN you set in Settings → Privacy & security."
      />
    </div>
  );
}

export type { LocalFile };
export { fmtTime, removeFromPlaylist, catalog };
