import { useState, useRef } from 'react';
import { comments } from '../../services/api';
import Button from '../ui/Button';

function formatTime(seconds) {
  const n = Number(seconds);
  if (!Number.isFinite(n) || n < 0) return '0:00';
  const m = Math.floor(n / 60);
  const s = Math.floor(n % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function CommentForm({ videoId, currentTime = 0, onCommentAdded, canComment = true }) {
  const [body, setBody] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onload = (ev) => setImagePreview(ev.target.result);
      reader.readAsDataURL(file);
    }
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!body.trim() || !videoId) return;
    setError(null);
    setLoading(true);
    try {
      const timestamp_seconds = Math.floor(currentTime);
      const timestamp_label = formatTime(timestamp_seconds);
      const res = await comments.create(videoId, {
        timestamp_seconds,
        timestamp_label,
        body: body.trim(),
      });

      const commentData = res?.data ?? res;
      if (imageFile && commentData?.id) {
        const formData = new FormData();
        formData.append('image', imageFile);
        await comments.uploadImage(commentData.id, formData);
      }

      setBody('');
      clearImage();
      onCommentAdded?.();
    } catch (err) {
      setError(err.message || 'Failed to add comment');
    } finally {
      setLoading(false);
    }
  };

  if (!canComment) {
    return (
      <p className="text-sm text-slate-500 italic">
        You have view-only access. Commenting is not enabled for your role.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div className="flex items-start gap-2">
        <span className="flex-shrink-0 text-xs px-2 py-1 rounded bg-slate-700 text-amber-400 font-mono">
          {formatTime(currentTime)}
        </span>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Add a comment at this timestamp..."
          rows={2}
          className="flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
          disabled={loading}
        />
      </div>

      {imagePreview && (
        <div className="flex items-center gap-2 pl-12">
          <img src={imagePreview} alt="Preview" className="h-12 w-12 object-cover rounded border border-slate-600" />
          <span className="text-xs text-slate-400 truncate flex-1">{imageFile?.name}</span>
          <button type="button" onClick={clearImage} className="text-xs text-red-400 hover:text-red-300">
            Remove
          </button>
        </div>
      )}

      {error && <p className="text-sm text-red-400">{error}</p>}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleImageSelect}
        className="hidden"
      />

      <div className="flex gap-2">
        <Button type="submit" loading={loading} disabled={!body.trim()} className="flex-1">
          Add Comment
        </Button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="Upload picture"
          className="flex items-center justify-center px-3 rounded-lg bg-slate-700 hover:bg-indigo-600 text-slate-400 hover:text-white transition-colors border border-slate-600 hover:border-indigo-500"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </button>
      </div>
    </form>
  );
}
