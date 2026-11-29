import { useCallback, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { EmptyState } from '../components/ui';
import { resolutionLabel } from '../lib/local';
import { useApp } from '../lib/store';
import { fmtBytes, fmtRuntime } from '../lib/util';

const ACCEPT = 'video/*,.mp4,.m4v,.mkv,.avi,.mov,.webm,.flv,.mpeg,.mpg,.3gp,.ts,.m2ts';

/**
 * Movie upload page.
 *
 * Files are read locally in the browser and stored in IndexedDB, so a real
 * video file plays immediately at its native resolution (including 4K and
 * 1080p) without needing an external hosting account or a server upload.
 */
export default function Upload() {
  const { importLocalFiles, localFiles } = useApp();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const movies = useMemo(() => localFiles.filter((f) => f.kind === 'video'), [localFiles]);
  const totalBytes = useMemo(() => movies.reduce((sum, f) => sum + f.size, 0), [movies]);

  const ingest = useCallback(
    async (list: FileList | File[] | null) => {
      const files = list ? Array.from(list) : [];
      if (!files.length) return;
      setBusy(true);
      try {
        for (let i = 0; i < files.length; i += 1) {
          setStatus(`Reading ${files[i].name} — ${i + 1} of ${files.length}`);
          // Yield so the progress label paints before the file is read.
          await new Promise((resolve) => setTimeout(resolve, 0));
          await importLocalFiles([files[i]]);
        }
        setStatus('');
      } finally {
        setBusy(false);
        if (inputRef.current) inputRef.current.value = '';
      }
    },
    [importLocalFiles],
  );

  return (
    <div className="page">
      <div className="section-head">
        <h1 className="page-title">
          <Icon name="upload" size={20} /> Upload movies
        </h1>
        {movies.length ? (
          <Link className="btn btn-ghost btn-sm" to="/library?tab=local">
            Manage library
          </Link>
        ) : null}
      </div>

      <div
        className={`dropzone ${dragging ? 'active' : ''}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void ingest(event.dataTransfer.files);
        }}
      >
        <Icon name="upload" size={30} />
        <h3>Drag a movie here, or choose a file</h3>
        <p className="tiny muted">
          MP4, WebM and MOV play natively. MKV, AVI, FLV and 3GP are stored and listed, and play when this browser can decode them.
          Your files stay on this device in browser storage — nothing is uploaded to a server.
        </p>
        <div className="upload-actions">
          <button type="button" className="btn btn-primary" onClick={() => inputRef.current?.click()} disabled={busy}>
            <Icon name="folder" size={16} /> {busy ? 'Reading…' : 'Choose video file'}
          </button>
          {movies.length ? (
            <Link className="btn btn-ghost" to="/library?tab=local">
              Open local library
            </Link>
          ) : null}
        </div>
        {status ? <p className="tiny muted">{status}</p> : null}
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          multiple
          style={{ display: 'none' }}
          onChange={(event) => void ingest(event.target.files)}
          aria-label="Choose video files to upload"
        />
      </div>

      <div className="notice">
        <Icon name="info" size={16} />
        Uploaded files play at their native quality. A 3840×2160 file shows <strong>4K</strong>, a 1920×1080 file shows{' '}
        <strong>1080p</strong>, and the player keeps the original resolution instead of downscaling it.
      </div>

      <div className="section-head">
        <h2 className="section-title">
          Uploaded movies {movies.length ? <span className="count">{movies.length}</span> : null}
        </h2>
        {movies.length ? <span className="tiny muted">{fmtBytes(totalBytes)} stored</span> : null}
      </div>

      {movies.length === 0 ? (
        <EmptyState
          icon="film"
          title={busy ? 'Reading your file…' : 'No uploaded movies yet'}
          text="Add a video file above and it appears here and in the Home screen's local videos row, ready to play."
        />
      ) : (
        <div className="upload-list">
          {movies.map((file) => {
            const quality = file.width && file.height ? resolutionLabel(file.width, file.height) : null;
            return (
              <div className="upload-item" key={file.id}>
                <div className="upload-thumb">
                  {file.poster ? <img src={file.poster} alt="" aria-hidden="true" /> : <Icon name="film" size={22} />}
                </div>
                <div className="upload-meta">
                  <div className="name" title={file.name}>
                    {file.name}
                  </div>
                  <div className="sub">
                    {quality ? <span className="badge">{quality}</span> : null}
                    {file.width && file.height ? ` ${file.width}×${file.height}` : ''}
                    {file.duration ? ` · ${fmtRuntime(file.duration)}` : ''} · {fmtBytes(file.size)}
                  </div>
                </div>
                <div className="upload-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => navigate(`/watch-local/${file.id}`)}
                  >
                    <Icon name="play" size={14} /> Play
                  </button>
                  <Link className="btn btn-ghost btn-sm" to="/library?tab=local">
                    Details
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
