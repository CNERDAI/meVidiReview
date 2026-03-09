import { useState, useEffect, useRef } from 'react';
import { comments } from '../../services/api';
import Modal from '../ui/Modal';
import Button from '../ui/Button';

function formatTime(seconds) {
  const n = Number(seconds);
  if (!Number.isFinite(n) || n < 0) return '0:00';
  const m = Math.floor(n / 60);
  const s = Math.floor(n % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function formatRelative(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = now - d;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);
  if (diffSec < 60) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return d.toLocaleDateString();
}

function getInitial(name) {
  if (!name || typeof name !== 'string') return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return name[0].toUpperCase();
}

const AVATAR_COLORS = [
  'bg-indigo-500', 'bg-amber-500', 'bg-emerald-500',
  'bg-rose-500', 'bg-cyan-500', 'bg-violet-500',
];

function findClosestComment(cmts, currentTime) {
  if (!cmts?.length) return null;
  let closest = cmts[0];
  let minDist = Math.abs(Number(closest.timestamp_seconds ?? 0) - currentTime);
  for (const c of cmts) {
    const dist = Math.abs(Number(c.timestamp_seconds ?? 0) - currentTime);
    if (dist < minDist) { minDist = dist; closest = c; }
  }
  return closest;
}

const EditIcon = () => (
  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
  </svg>
);

const ImageIcon = () => (
  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
  </svg>
);

const TrashIcon = () => (
  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
  </svg>
);

export default function CommentList({ comments: commentsProp = [], currentTime = 0, onJumpToTime, onCommentsChanged, currentUserId }) {
  const listRef = useRef(null);
  const activeRef = useRef(null);

  const [editingId, setEditingId] = useState(null);
  const [editBody, setEditBody] = useState('');
  const [editLoading, setEditLoading] = useState(false);

  const [deleteId, setDeleteId] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [uploadingId, setUploadingId] = useState(null);
  const [uploadLoading, setUploadLoading] = useState(false);

  const [previewImage, setPreviewImage] = useState(null);

  const sorted = [...commentsProp].sort((a, b) => Number(a.timestamp_seconds ?? 0) - Number(b.timestamp_seconds ?? 0));
  const activeComment = findClosestComment(sorted, currentTime);

  const userColorMap = {};
  let colorIdx = 0;
  for (const c of sorted) {
    const key = c.user_id ?? c.author_name ?? 'unknown';
    if (!(key in userColorMap)) {
      userColorMap[key] = AVATAR_COLORS[colorIdx % AVATAR_COLORS.length];
      colorIdx++;
    }
  }

  useEffect(() => {
    const el = activeRef.current;
    if (!el || !listRef.current) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeComment?.id, currentTime]);

  const handleEdit = async () => {
    if (!editBody.trim() || !editingId) return;
    setEditLoading(true);
    try {
      await comments.update(editingId, { body: editBody.trim() });
      setEditingId(null);
      onCommentsChanged?.();
    } catch { /* ignore */ } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setDeleteLoading(true);
    try {
      await comments.delete(deleteId);
      setDeleteId(null);
      onCommentsChanged?.();
    } catch { /* ignore */ } finally {
      setDeleteLoading(false);
    }
  };

  const handleImageUpload = async (commentId, file) => {
    if (!file) return;
    setUploadLoading(true);
    try {
      const formData = new FormData();
      formData.append('image', file);
      await comments.uploadImage(commentId, formData);
      setUploadingId(null);
      onCommentsChanged?.();
    } catch { /* ignore */ } finally {
      setUploadLoading(false);
    }
  };

  return (
    <>
      <div ref={listRef} className="flex flex-col gap-2 overflow-y-auto overflow-x-hidden flex-1 min-h-0">
        {sorted.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">No comments yet</p>
        ) : (
          sorted.map((comment, idx) => {
            const isActive = activeComment?.id === comment.id;
            const isReply = !!comment.parent_id;
            const hasImage = !!comment.image_path;

            return (
              <div key={comment.id} className={`flex gap-1.5 ${isReply ? 'ml-4' : ''}`}>
                {/* Main comment card - clickable to jump */}
                <div
                  ref={isActive ? activeRef : undefined}
                  onClick={() => onJumpToTime?.(Number(comment.timestamp_seconds ?? 0))}
                  className={`
                    flex-1 rounded-lg border p-3 transition-colors cursor-pointer
                    ${isActive
                      ? 'border-indigo-500/60 bg-indigo-500/10'
                      : 'border-slate-700 bg-slate-800/50 hover:bg-slate-800'}
                  `}
                >
                  <div className="flex items-start gap-2">
                    <div className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium text-white ${userColorMap[comment.user_id ?? comment.author_name ?? 'unknown']}`}>
                      {getInitial(comment.author_name ?? '?')}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-medium text-slate-200 truncate">
                          {comment.author_name ?? 'Anonymous'}
                        </span>
                        <span className="text-xs px-1.5 py-0.5 rounded bg-slate-700 text-amber-400 font-mono">
                          {formatTime(comment.timestamp_seconds ?? 0)}
                        </span>
                      </div>
                      <p className="text-sm text-slate-300 mt-1 whitespace-pre-wrap">{comment.body}</p>

                      {hasImage && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewImage(comments.getImageUrl(comment.id));
                          }}
                          className="mt-2 inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          View attachment
                        </button>
                      )}

                      <p className="text-xs text-slate-500 mt-1">{formatRelative(comment.created_at)}</p>
                    </div>
                  </div>
                </div>

                {/* Action buttons */}
                {(() => {
                  const isOwn = String(comment.user_id) === String(currentUserId);
                  return (
                    <div className="flex flex-col gap-1 flex-shrink-0">
                      <button
                        type="button"
                        title={isOwn ? 'Edit' : 'Only the author can edit'}
                        disabled={!isOwn}
                        onClick={isOwn ? () => { setEditingId(comment.id); setEditBody(comment.body); } : undefined}
                        className={`w-7 h-7 rounded flex items-center justify-center transition-colors ${
                          isOwn
                            ? 'bg-slate-700 hover:bg-indigo-600 text-slate-400 hover:text-white'
                            : 'bg-slate-800/40 text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        <EditIcon />
                      </button>
                      <button
                        type="button"
                        title={isOwn ? 'Upload image' : 'Only the author can upload images'}
                        disabled={!isOwn}
                        onClick={isOwn ? () => setUploadingId(comment.id) : undefined}
                        className={`w-7 h-7 rounded flex items-center justify-center transition-colors ${
                          isOwn
                            ? 'bg-slate-700 hover:bg-indigo-600 text-slate-400 hover:text-white'
                            : 'bg-slate-800/40 text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        <ImageIcon />
                      </button>
                      <button
                        type="button"
                        title={isOwn ? 'Delete' : 'Only the author can delete'}
                        disabled={!isOwn}
                        onClick={isOwn ? () => setDeleteId(comment.id) : undefined}
                        className={`w-7 h-7 rounded flex items-center justify-center transition-colors ${
                          isOwn
                            ? 'bg-slate-700 hover:bg-red-600 text-slate-400 hover:text-white'
                            : 'bg-slate-800/40 text-slate-600 cursor-not-allowed'
                        }`}
                      >
                        <TrashIcon />
                      </button>
                    </div>
                  );
                })()}
              </div>
            );
          })
        )}
      </div>

      {/* Edit Modal */}
      <Modal isOpen={!!editingId} onClose={() => setEditingId(null)} title="Edit Comment">
        <div className="space-y-4">
          <textarea
            value={editBody}
            onChange={(e) => setEditBody(e.target.value)}
            rows={3}
            className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
          />
          <div className="flex gap-2">
            <Button onClick={handleEdit} loading={editLoading} disabled={!editBody.trim()}>Save</Button>
            <Button variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal isOpen={!!deleteId} onClose={() => setDeleteId(null)} title="Delete Comment">
        <p className="text-slate-300 mb-4">Are you sure you want to delete this comment? This cannot be undone.</p>
        <div className="flex gap-2">
          <Button variant="danger" onClick={handleDelete} loading={deleteLoading}>Delete</Button>
          <Button variant="ghost" onClick={() => setDeleteId(null)}>Cancel</Button>
        </div>
      </Modal>

      {/* Upload Image Modal */}
      <Modal isOpen={!!uploadingId} onClose={() => setUploadingId(null)} title="Upload Image">
        <div className="space-y-4">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file && uploadingId) handleImageUpload(uploadingId, file);
            }}
            className="w-full text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-slate-700 file:text-slate-200 file:cursor-pointer"
          />
          {uploadLoading && <p className="text-sm text-slate-400">Uploading...</p>}
        </div>
      </Modal>

      {/* Image Preview Modal */}
      <Modal isOpen={!!previewImage} onClose={() => setPreviewImage(null)} title="Image Attachment">
        {previewImage && (
          <img src={previewImage} alt="Comment attachment" className="w-full rounded-lg" />
        )}
      </Modal>
    </>
  );
}
