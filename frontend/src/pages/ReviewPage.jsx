import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useParams } from 'react-router';
import { productions, videos, comments } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import AppLayout from '../components/layout/AppLayout';
import VideoPlayer from '../components/video/VideoPlayer';
import CommentList from '../components/comments/CommentList';
import CommentForm from '../components/comments/CommentForm';
import AIPanel from '../components/video/AIPanel';
import Button from '../components/ui/Button';
import useGoogleDrive from '../hooks/useGoogleDrive';

function aggregateMarkers(commentsList) {
  const bySeconds = {};
  for (const c of commentsList || []) {
    const s = Math.floor(c.timestamp_seconds ?? 0);
    bySeconds[s] = (bySeconds[s] ?? 0) + 1;
  }
  return Object.entries(bySeconds).map(([seconds, count]) => ({
    seconds: parseInt(seconds, 10),
    count,
  }));
}

export default function ReviewPage() {
  const { id: productionId, videoId } = useParams();
  const { user } = useAuth();
  const playerRef = useRef(null);
  const gdrive = useGoogleDrive();

  const [production, setProduction] = useState(null);
  const [video, setVideo] = useState(null);
  const [commentsList, setCommentsList] = useState([]);
  const [currentTime, setCurrentTime] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [videoError, setVideoError] = useState(null);
  const [streamKey, setStreamKey] = useState(0);

  const fetchData = useCallback(async () => {
    if (!productionId || !videoId) return;
    setLoading(true);
    setError(null);
    try {
      const [prodRes, videosRes, commentsRes] = await Promise.all([
        productions.get(productionId),
        videos.list(productionId),
        comments.list(videoId),
      ]);
      const prod = prodRes?.data ?? prodRes;
      const vids = videosRes?.data?.videos ?? videosRes?.videos ?? [];
      const cmts = commentsRes?.data?.comments ?? commentsRes?.comments ?? [];
      setProduction(prod);
      const v = Array.isArray(vids)
        ? vids.find((x) => x.id == videoId || String(x.id) === videoId)
        : null;
      setVideo(v ?? { id: videoId, title: 'Video', original_filename: 'Video' });
      setCommentsList(Array.isArray(cmts) ? cmts : []);
    } catch (err) {
      setError(err.message || 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [productionId, videoId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCommentAdded = () => {
    fetchData();
  };

  const handleJumpToTime = (seconds) => {
    playerRef.current?.seekTo?.(seconds);
  };

  const isGoogleDriveVideo = video?.source_type === 'google_drive';
  const needsGdriveSignIn = isGoogleDriveVideo && !gdrive.isSignedIn;
  const streamUrl = videoId
    ? videos.getStreamUrl(videoId, {
        gdriveToken: isGoogleDriveVideo ? gdrive.getAccessToken() : undefined,
        _t: streamKey || undefined,
      })
    : null;
  const markers = aggregateMarkers(commentsList);

  const handleVideoError = useCallback((msg) => {
    setVideoError(msg);
  }, []);

  const handleReSignIn = useCallback(() => {
    setVideoError(null);
    gdrive.signIn();
    const check = setInterval(() => {
      if (gdrive.getAccessToken()) {
        clearInterval(check);
        setStreamKey((k) => k + 1);
      }
    }, 500);
    setTimeout(() => clearInterval(check), 60000);
  }, [gdrive]);

  if (loading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center min-h-[200px] text-slate-400">
          Loading...
        </div>
      </AppLayout>
    );
  }

  if (error) {
    return (
      <AppLayout>
        <div className="text-red-400">{error}</div>
        <Link to={`/productions/${productionId}`} className="text-indigo-400 hover:underline mt-2 inline-block">
          Back to Production
        </Link>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="flex flex-col lg:flex-row gap-6 lg:h-[calc(100vh-3.5rem-3rem)]">
        {/* Main content */}
        <div className="flex-1 min-w-0 flex flex-col min-h-0">
          {/* Header */}
          <div className="flex flex-wrap items-center gap-3 mb-2 flex-shrink-0">
            <Link
              to={`/productions/${productionId}`}
              className="text-sm text-indigo-400 hover:text-indigo-300"
            >
              ← Back to Production
            </Link>
            <h1 className="text-lg font-semibold text-slate-200 truncate flex-1">
              {video?.title ?? video?.original_filename ?? 'Video Review'}
            </h1>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setAiPanelOpen((o) => !o)}
            >
              {aiPanelOpen ? 'Hide AI' : 'AI Assistant'}
            </Button>
          </div>

          {/* Video player */}
          <div className="flex-1 min-h-0 mb-2">
            {needsGdriveSignIn ? (
              <div className="flex flex-col items-center justify-center h-full min-h-[300px] rounded-xl border border-slate-700 bg-slate-800/50 p-8 text-center">
                <p className="text-slate-300 mb-4">
                  This video is stored on Google Drive. Sign in with Google to watch it.
                </p>
                <Button onClick={gdrive.signIn}>Sign in with Google</Button>
              </div>
            ) : (
              <>
                <VideoPlayer
                  key={streamKey}
                  ref={playerRef}
                  src={streamUrl}
                  onTimeUpdate={setCurrentTime}
                  onSeek={setCurrentTime}
                  onError={handleVideoError}
                  markers={markers}
                  currentTime={currentTime}
                />
                {videoError && isGoogleDriveVideo && (
                  <div className="mt-2 p-3 rounded-lg border border-amber-700/50 bg-amber-900/20 text-sm text-amber-300 flex items-center gap-3">
                    <span className="flex-1">Your Google session may have expired.</span>
                    <Button size="sm" onClick={handleReSignIn}>
                      Re-sign in with Google
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Comment form - pinned (hidden when user cannot comment) */}
          <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-4 flex-shrink-0">
            <h3 className="text-sm font-medium text-slate-300 mb-3">Add Comment</h3>
            <CommentForm
              videoId={videoId}
              currentTime={currentTime}
              onCommentAdded={handleCommentAdded}
              canComment={production?.me?.can_comment ?? true}
            />
          </div>
        </div>

        {/* Right sidebar - Activity Feed + AI Panel */}
        <aside className="w-full lg:w-96 flex-shrink-0 flex flex-col gap-4 lg:min-h-0">
          <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-4 flex-1 flex flex-col min-h-0">
            <h3 className="text-sm font-medium text-slate-300 mb-3 flex-shrink-0">Activity Feed</h3>
            <CommentList
              comments={commentsList}
              currentTime={currentTime}
              onJumpToTime={handleJumpToTime}
              onCommentsChanged={fetchData}
              currentUserId={user?.id}
            />
          </div>

          {aiPanelOpen && (
            <AIPanel productionId={productionId} />
          )}
        </aside>
      </div>
    </AppLayout>
  );
}
