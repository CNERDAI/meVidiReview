import { useState, useEffect, useCallback } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '../contexts/AuthContext';
import { productions, videos, invitations, admin } from '../services/api';
import useGoogleDrive from '../hooks/useGoogleDrive';
import AppLayout from '../components/layout/AppLayout';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import Card from '../components/ui/Card';

const DEFAULT_UPLOAD_LIMIT_MB = 100;

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatFileSize(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function StatusBadge({ status }) {
  const styles = {
    active: 'bg-emerald-600/30 text-emerald-300',
    archived: 'bg-amber-600/30 text-amber-300',
    deleted: 'bg-red-600/30 text-red-300',
  };
  const label = status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Unknown';
  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium ${styles[status] || styles.deleted}`}>
      {label}
    </span>
  );
}

export default function ProductionDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [production, setProduction] = useState(null);
  const [videoList, setVideoList] = useState([]);
  const [team, setTeam] = useState([]);
  const [pendingInvites, setPendingInvites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);

  const [editTitle, setEditTitle] = useState('');
  const [editBrief, setEditBrief] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editStatus, setEditStatus] = useState('active');
  const [editLoading, setEditLoading] = useState(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  const [inviteCanComment, setInviteCanComment] = useState(true);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState(null);

  const [uploadFile, setUploadFile] = useState(null);
  const [uploadThumbFile, setUploadThumbFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [uploadMode, setUploadMode] = useState('upload');
  const [gdriveFile, setGdriveFile] = useState(null);
  const [gdriveLoading, setGdriveLoading] = useState(false);

  const [resendingId, setResendingId] = useState(null);
  const [resendSuccess, setResendSuccess] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailSelectedIds, setEmailSelectedIds] = useState([]);
  const [emailNotes, setEmailNotes] = useState('');
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailError, setEmailError] = useState(null);
  const [emailSuccess, setEmailSuccess] = useState(null);

  const [uploadLimitMB, setUploadLimitMB] = useState(DEFAULT_UPLOAD_LIMIT_MB);
  const uploadLimitBytes = uploadLimitMB * 1024 * 1024;

  const gdrive = useGoogleDrive();

  const userRole = user?.role_name || user?.role;
  const prodRole = team.find((m) => m.user_id === user?.id)?.role;
  const isAdmin = userRole === 'super_admin' || prodRole === 'admin';
  const canUpload = userRole === 'super_admin' || !!prodRole;

  // Exclude invitations for users already in team (avoids "pending" when user has joined)
  const teamEmails = new Set(team.map((m) => (m.user_email || '').toLowerCase()).filter(Boolean));
  const visibleInvites = pendingInvites.filter((inv) => !teamEmails.has((inv.email || '').toLowerCase()));

  const fetchData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [prodRes, videosRes, teamRes, invitesRes, limitRes] = await Promise.all([
        productions.get(id),
        videos.list(id),
        productions.getTeam(id),
        invitations.getByProduction(id).catch(() => null),
        admin.getUploadLimit().catch(() => null),
      ]);
      const prod = prodRes?.data ?? prodRes;
      const vids = videosRes?.data?.videos ?? videosRes?.videos ?? [];
      const members = teamRes?.data?.members ?? teamRes?.members ?? [];
      const invites = invitesRes?.data?.invitations ?? invitesRes?.invitations ?? [];

      const limitMB = limitRes?.data?.max_upload_size_mb ?? limitRes?.max_upload_size_mb ?? DEFAULT_UPLOAD_LIMIT_MB;
      setUploadLimitMB(Number(limitMB) || DEFAULT_UPLOAD_LIMIT_MB);

      setProduction(prod);
      setVideoList(Array.isArray(vids) ? vids : []);
      setTeam(Array.isArray(members) ? members : []);
      setPendingInvites(Array.isArray(invites) ? invites : []);
    } catch (err) {
      setError(err.message || 'Failed to load production');
      setProduction(null);
      setVideoList([]);
      setTeam([]);
      setPendingInvites([]);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const emailableMembers = team;

  const openEmailModal = () => {
    setEmailSelectedIds(emailableMembers.map((m) => m.user_id));
    setEmailNotes('');
    setEmailError(null);
    setEmailSuccess(null);
    setEmailModalOpen(true);
  };

  const closeEmailModal = () => {
    setEmailModalOpen(false);
    setEmailNotes('');
    setEmailSelectedIds([]);
    setEmailError(null);
    setEmailSuccess(null);
  };

  const toggleEmailRecipient = (userId) => {
    setEmailSelectedIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    if (!id || emailSelectedIds.length === 0) return;
    setEmailLoading(true);
    setEmailError(null);
    setEmailSuccess(null);
    try {
      const res = await productions.notify(id, {
        recipient_ids: emailSelectedIds,
        notes: emailNotes.trim(),
      });
      const data = res?.data ?? res;
      setEmailSuccess(`Email sent to ${data?.sent ?? emailSelectedIds.length} team member(s).`);
      if (data?.errors?.length) {
        setEmailError(`Some emails failed: ${data.errors.join(', ')}`);
      }
    } catch (err) {
      setEmailError(err.message || 'Failed to send emails');
    } finally {
      setEmailLoading(false);
    }
  };

  const openEditModal = () => {
    setEditTitle(production?.title ?? '');
    setEditBrief(production?.brief ?? '');
    setEditDueDate(production?.due_date ? production.due_date.slice(0, 10) : '');
    setEditStatus(production?.status ?? 'active');
    setEditModalOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!id) return;
    setEditLoading(true);
    try {
      await productions.update(id, {
        title: editTitle.trim(),
        brief: editBrief.trim() || null,
        due_date: editDueDate || null,
        status: editStatus,
      });
      setProduction((p) => ({ ...p, title: editTitle, brief: editBrief, due_date: editDueDate, status: editStatus }));
      setEditModalOpen(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setEditLoading(false);
    }
  };

  const handleInviteSubmit = async (e) => {
    e.preventDefault();
    if (!id || !inviteEmail.trim()) return;
    setInviteLoading(true);
    setInviteError(null);
    try {
      const res = await invitations.send(id, {
        email: inviteEmail.trim().toLowerCase(),
        role: inviteRole,
        can_comment: inviteCanComment,
      });
      const data = res?.data ?? res;
      if (data?.email_sent === false) {
        setInviteError(`Email failed to send: ${data.email_error || 'unknown error'}`);
        setError(`Invitation created but email failed to send: ${data.email_error || 'unknown error'}`);
      } else {
        setInviteEmail('');
        setInviteRole('member');
        setInviteCanComment(true);
        setInviteModalOpen(false);
      }
      fetchData();
    } catch (err) {
      setInviteError(err.message || 'Failed to send invitation');
    } finally {
      setInviteLoading(false);
    }
  };

  const handleRemoveMember = async (userId) => {
    if (!id) return;
    try {
      await productions.removeTeamMember(id, userId);
      fetchData();
    } catch (err) {
      setError(err.message);
    }
  };

  const [updatingMemberId, setUpdatingMemberId] = useState(null);
  const handleUpdateMember = async (userId, updates) => {
    if (!id) return;
    setUpdatingMemberId(userId);
    try {
      await productions.updateTeamMember(id, userId, updates);
      fetchData();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingMemberId(null);
    }
  };

  const handleDeleteInvite = async (inviteId) => {
    if (!id) return;
    try {
      await invitations.delete(id, inviteId);
      fetchData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleResendInvite = async (inviteId) => {
    if (!id) return;
    setResendingId(inviteId);
    setResendSuccess(null);
    try {
      await invitations.resend(id, inviteId);
      setError(null);
      setResendSuccess(inviteId);
      setTimeout(() => setResendSuccess((prev) => (prev === inviteId ? null : prev)), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setResendingId(null);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!id || !uploadFile) return;

    if (uploadFile.size > uploadLimitBytes) {
      setUploadError(
        `Files larger than ${uploadLimitMB} MB must be added via Google Drive. Please use the Google Drive tab instead.`
      );
      return;
    }

    setUploadLoading(true);
    setUploadError(null);
    setUploadProgress(0);
    try {
      const formData = new FormData();
      formData.append('video', uploadFile);
      const res = await videos.upload(id, formData, (p) => setUploadProgress(p * 100));
      const video = res?.data ?? res;
      if (video?.id && uploadThumbFile) {
        try {
          const thumbFormData = new FormData();
          thumbFormData.append('thumbnail', uploadThumbFile);
          await videos.uploadThumbnail(video.id, thumbFormData);
        } catch {
          // Thumbnail optional, ignore
        }
      }
      if (video?.id) {
        setVideoList((prev) => [...prev, video]);
      }
      closeUploadModal();
      fetchData();
    } catch (err) {
      setUploadError(err.message || 'Upload failed');
    } finally {
      setUploadLoading(false);
    }
  };

  const handleGoogleDrivePick = async () => {
    if (!gdrive.isSignedIn) {
      gdrive.signIn();
      return;
    }
    try {
      const file = await gdrive.openPicker();
      if (file) {
        setGdriveFile(file);
      }
    } catch (err) {
      setUploadError(err.message || 'Failed to open Google Drive picker');
    }
  };

  const handleGoogleDriveAdd = async () => {
    if (!id || !gdriveFile) return;
    setGdriveLoading(true);
    setUploadError(null);
    try {
      // Force fresh consent to ensure we have write scope for sharing
      await gdrive.ensureTokenWithConsent();
      await gdrive.makeFilePublic(gdriveFile.fileId);
      const res = await videos.addGoogleDrive(id, {
        google_drive_file_id: gdriveFile.fileId,
        filename: gdriveFile.filename,
        mime_type: gdriveFile.mimeType,
        file_size: gdriveFile.fileSize,
      });
      const video = res?.data ?? res;
      if (video?.id) {
        setVideoList((prev) => [...prev, video]);
      }
      closeUploadModal();
      fetchData();
    } catch (err) {
      setUploadError(err.message || 'Failed to add Google Drive video');
    } finally {
      setGdriveLoading(false);
    }
  };

  const closeUploadModal = () => {
    setUploadModalOpen(false);
    setUploadFile(null);
    setUploadThumbFile(null);
    setUploadProgress(0);
    setUploadError(null);
    setGdriveFile(null);
    setUploadMode('upload');
  };

  const handleDeleteVideo = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      const res = await videos.delete(deleteTarget.id);
      const data = res?.data ?? res;
      if (data?.permanent) {
        setVideoList((prev) => prev.filter((v) => v.id !== deleteTarget.id));
      } else {
        setVideoList((prev) =>
          prev.map((v) => (v.id === deleteTarget.id ? { ...v, status: 'deleted' } : v))
        );
      }
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      setError(err.message || 'Failed to delete video');
      setDeleteTarget(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-slate-700 rounded w-1/3" />
          <div className="h-32 bg-slate-700 rounded" />
          <div className="h-48 bg-slate-700 rounded" />
        </div>
      </AppLayout>
    );
  }

  if (error || !production) {
    return (
      <AppLayout>
        <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-red-300">
          {error || 'Production not found'}
        </div>
        <Link to="/dashboard" className="mt-4 inline-block text-indigo-400 hover:text-indigo-300">
          Back to Dashboard
        </Link>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-200">{production.title}</h1>
            <div className="flex items-center gap-3 mt-2 text-sm text-slate-400">
              <StatusBadge status={production.status} />
              <span>Created {formatDate(production.created_at)}</span>
              {production.due_date && (
                <span>Due {formatDate(production.due_date)}</span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {canUpload && (
              <Button variant="secondary" onClick={openEmailModal}>
                Email
              </Button>
            )}
            {isAdmin && (
              <Button variant="secondary" onClick={openEditModal}>
                Edit
              </Button>
            )}
          </div>
        </div>

        {production.brief && (
          <Card>
            <h2 className="text-lg font-medium text-slate-200 mb-2">Brief</h2>
            <p className="text-slate-400 whitespace-pre-wrap">{production.brief}</p>
          </Card>
        )}

        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-medium text-slate-200">Videos</h2>
            {canUpload && (
              <Button size="sm" onClick={() => setUploadModalOpen(true)}>
                Upload
              </Button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {videoList.map((video) => {
              const isDeleted = video.status === 'deleted';
              return (
                <Card key={video.id} hoverable={!isDeleted} className={isDeleted ? 'opacity-50' : ''}>
                  {isDeleted ? (
                    <div>
                      <div className="aspect-video bg-gradient-to-br from-slate-800 to-slate-900 rounded-lg mb-3 flex items-center justify-center overflow-hidden">
                        <svg className="w-12 h-12 text-red-500/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </div>
                      <p className="font-medium text-slate-400 truncate line-through">{video.original_filename}</p>
                    </div>
                  ) : (
                    <Link to={`/productions/${id}/review/${video.id}`}>
                      <div className="aspect-video bg-gradient-to-br from-slate-700 to-slate-800 rounded-lg mb-3 flex items-center justify-center overflow-hidden">
                        <svg className="w-12 h-12 text-slate-500" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      </div>
                      <p className="font-medium text-slate-200 truncate">{video.original_filename}</p>
                    </Link>
                  )}
                  <p className="text-slate-500 text-sm flex items-center gap-1.5 mt-1">
                    {formatFileSize(video.file_size)} · {formatDate(video.created_at)}
                    {video.source_type === 'google_drive' && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-blue-600/20 text-blue-300 text-xs">
                        <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M7.71 3.5L1.15 15l3.43 5.98L11.14 9.48 7.71 3.5zm1.14 0l6.87 11.97H23.16l-3.43-5.99H8.85zm7.28 12.97L12.7 22.5h13.73l3.43-5.98H16.13z" transform="scale(0.85) translate(1,1)" />
                        </svg>
                        Drive
                      </span>
                    )}
                    {isDeleted && <StatusBadge status="deleted" />}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    {!isDeleted && (
                      <Link
                        to={`/productions/${id}/review/${video.id}`}
                        className="text-sm text-indigo-400 hover:text-indigo-300"
                      >
                        Review →
                      </Link>
                    )}
                    {!isDeleted && (
                      <a
                        href={videos.getDownloadUrl(video.id, {
                          gdriveToken: video.source_type === 'google_drive' ? gdrive.getAccessToken() : undefined,
                        })}
                        className="ml-auto p-1.5 rounded-lg text-slate-500 hover:text-indigo-400 hover:bg-indigo-500/10 transition-colors"
                        title="Download video"
                        download
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                      </a>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(video)}
                        className={`${isDeleted ? '' : ''} p-1.5 rounded-lg transition-colors ${
                          isDeleted
                            ? 'text-red-400 hover:text-red-300 hover:bg-red-500/10'
                            : 'text-slate-500 hover:text-red-400 hover:bg-red-500/10'
                        }`}
                        title={isDeleted ? 'Permanently remove' : 'Delete video'}
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
          {videoList.length === 0 && (
            <Card className="text-center py-12 text-slate-500">
              No videos yet. {canUpload && 'Click Upload to add one.'}
            </Card>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-medium text-slate-200">Team</h2>
            {isAdmin && (
              <Button size="sm" variant="secondary" onClick={() => setInviteModalOpen(true)}>
                Invite
              </Button>
            )}
          </div>
          <Card>
            <ul className="space-y-3">
              {team.map((m) => (
                <li key={m.user_id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-3 border-b border-slate-700 last:border-0">
                  <div className="min-w-0 flex-1">
                    <span className="text-slate-200">{m.user_name || m.user_email || 'Unknown'}</span>
                    {isAdmin && m.user_id !== user?.id ? (
                      <div className="flex flex-wrap items-center gap-2 mt-1.5">
                        <select
                          value={m.role ?? 'member'}
                          onChange={(e) => handleUpdateMember(m.user_id, { role: e.target.value })}
                          disabled={updatingMemberId === m.user_id}
                          className="px-2 py-1 rounded text-xs bg-slate-800 border border-slate-700 text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        >
                          <option value="admin">Admin</option>
                          <option value="member">Member</option>
                          <option value="stakeholder">Stakeholder</option>
                        </select>
                        <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={!!m.can_comment}
                            onChange={(e) => handleUpdateMember(m.user_id, { can_comment: e.target.checked })}
                            disabled={updatingMemberId === m.user_id}
                            className="rounded border-slate-600 bg-slate-800 text-indigo-500 focus:ring-indigo-500"
                          />
                          Can comment
                        </label>
                      </div>
                    ) : (
                      <span className="ml-2 px-2 py-0.5 rounded text-xs bg-slate-700 text-slate-400 capitalize">
                        {m.role}
                        {m.can_comment === false && ' · No comment'}
                      </span>
                    )}
                  </div>
                  {isAdmin && m.user_id !== user?.id && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(m.user_id)}
                      className="text-slate-400 hover:text-red-400 text-sm"
                    >
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {team.length === 0 && visibleInvites.length === 0 && (
              <p className="text-slate-500 text-center py-4">No team members yet.</p>
            )}
          </Card>

          {visibleInvites.length > 0 && (
            <div className="mt-4">
              <h3 className="text-sm font-medium text-slate-400 mb-2">Invitations</h3>
              <Card>
                <ul className="space-y-3">
                  {visibleInvites.map((inv) => {
                    const statusStyles = {
                      pending: 'bg-amber-600/20 text-amber-300',
                      accepted: 'bg-emerald-600/20 text-emerald-300',
                      expired: 'bg-red-600/20 text-red-300',
                    };
                    return (
                      <li key={inv.id} className="flex items-center justify-between py-2 border-b border-slate-700 last:border-0">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-slate-200 truncate">{inv.email}</span>
                            <span className="px-2 py-0.5 rounded text-xs bg-slate-700 text-slate-400 capitalize">
                              {inv.role}
                            </span>
                            <span className={`px-2 py-0.5 rounded text-xs font-medium ${statusStyles[inv.status] || statusStyles.pending}`}>
                              {inv.status}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Invited by {inv.inviter_name || 'Unknown'} · {formatDate(inv.created_at)}
                            {inv.status === 'pending' && inv.expires_at && (
                              <> · Expires {formatDate(inv.expires_at)}</>
                            )}
                          </p>
                        </div>
                        {isAdmin && (
                          <div className="flex items-center gap-2 ml-3 flex-shrink-0">
                            {inv.status === 'pending' && (
                              resendSuccess === inv.id ? (
                                <span className="text-emerald-400 text-sm">Sent ✓</span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleResendInvite(inv.id)}
                                  disabled={resendingId === inv.id}
                                  className="text-indigo-400 hover:text-indigo-300 text-sm disabled:opacity-50"
                                  title="Resend email"
                                >
                                  {resendingId === inv.id ? 'Sending…' : 'Resend'}
                                </button>
                              )
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteInvite(inv.id)}
                              className="text-slate-400 hover:text-red-400 text-sm"
                              title="Delete invitation"
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </div>
          )}
        </div>
      </div>

      <Modal isOpen={emailModalOpen} onClose={closeEmailModal} title="Email Team">
        {emailSuccess ? (
          <div className="space-y-4">
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-emerald-300">
              {emailSuccess}
            </div>
            {emailError && (
              <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 px-4 py-3 text-amber-300 text-sm">
                {emailError}
              </div>
            )}
            <Button onClick={closeEmailModal}>Done</Button>
          </div>
        ) : (
          <form onSubmit={handleEmailSubmit} className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-slate-300">Recipients</label>
                <div className="flex gap-3 text-xs">
                  <button
                    type="button"
                    className="text-indigo-400 hover:text-indigo-300"
                    onClick={() => setEmailSelectedIds(emailableMembers.map((m) => m.user_id))}
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    className="text-slate-400 hover:text-slate-300"
                    onClick={() => setEmailSelectedIds([])}
                  >
                    Clear
                  </button>
                </div>
              </div>
              {emailableMembers.length === 0 ? (
                <p className="text-slate-500 text-sm py-2">No other team members to email.</p>
              ) : (
                <ul className="space-y-1 max-h-48 overflow-y-auto rounded-lg bg-slate-800 border border-slate-700 p-2">
                  {emailableMembers.map((m) => (
                    <li key={m.user_id}>
                      <label className="flex items-center gap-2.5 px-2 py-1.5 rounded-md hover:bg-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={emailSelectedIds.includes(m.user_id)}
                          onChange={() => toggleEmailRecipient(m.user_id)}
                          className="rounded border-slate-600 bg-slate-800 text-indigo-500 focus:ring-indigo-500"
                        />
                        <span className="flex-1 min-w-0">
                          <span className="text-slate-200 text-sm truncate block">
                            {m.user_name || m.user_email || 'Unknown'}
                          </span>
                          {m.user_name && (
                            <span className="text-slate-500 text-xs truncate block">{m.user_email}</span>
                          )}
                        </span>
                        <span className="text-xs text-slate-500 capitalize flex-shrink-0">{m.role}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">
                Notes <span className="text-slate-500 font-normal">(optional)</span>
              </label>
              <textarea
                value={emailNotes}
                onChange={(e) => setEmailNotes(e.target.value)}
                rows={4}
                placeholder="Add any notes or comments for the reviewers…"
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
            </div>
            <p className="text-xs text-slate-500">
              Recipients will receive an email with the production name, a note that edits have been made, your optional notes, and a direct link to view and comment.
            </p>
            {emailError && (
              <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3 py-2 text-sm text-red-300">
                {emailError}
              </div>
            )}
            <div className="flex gap-2 pt-2">
              <Button
                type="submit"
                loading={emailLoading}
                disabled={emailSelectedIds.length === 0 || emailableMembers.length === 0}
              >
                Send Email{emailSelectedIds.length > 0 ? ` (${emailSelectedIds.length})` : ''}
              </Button>
              <Button type="button" variant="ghost" onClick={closeEmailModal}>Cancel</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal isOpen={editModalOpen} onClose={() => setEditModalOpen(false)} title="Edit Production">
        <form onSubmit={handleEditSubmit} className="space-y-4">
          <Input
            label="Title"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            required
          />
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Brief</label>
            <textarea
              value={editBrief}
              onChange={(e) => setEditBrief(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200"
            />
          </div>
          <Input
            label="Due Date"
            type="date"
            value={editDueDate}
            onChange={(e) => setEditDueDate(e.target.value)}
          />
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Status</label>
            <select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200"
            >
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div className="flex gap-2 pt-2">
            <Button type="submit" loading={editLoading}>Save</Button>
            <Button type="button" variant="ghost" onClick={() => setEditModalOpen(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={inviteModalOpen} onClose={() => setInviteModalOpen(false)} title="Invite Team Member">
        <form onSubmit={handleInviteSubmit} className="space-y-4">
          <Input
            label="Email"
            type="email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            required
          />
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Role</label>
            <select
              value={inviteRole}
              onChange={(e) => {
                const role = e.target.value;
                setInviteRole(role);
                setInviteCanComment(role !== 'stakeholder');
              }}
              className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200"
            >
              <option value="member">Member</option>
              <option value="stakeholder">Stakeholder</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={inviteCanComment}
              onChange={(e) => setInviteCanComment(e.target.checked)}
              className="rounded border-slate-600 bg-slate-800 text-indigo-500 focus:ring-indigo-500"
            />
            <span className="text-slate-300">Can comment</span>
          </label>
          {inviteError && (
            <p className="text-sm text-red-400">{inviteError}</p>
          )}
          <div className="flex gap-2 pt-2">
            <Button type="submit" loading={inviteLoading}>Send Invitation</Button>
            <Button type="button" variant="ghost" onClick={() => setInviteModalOpen(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title={deleteTarget?.status === 'deleted' ? 'Permanently Remove Video' : 'Delete Video'}
      >
        <div className="space-y-4">
          {deleteTarget?.status === 'deleted' ? (
            <>
              <p className="text-slate-300">
                Permanently remove{' '}
                <span className="font-medium text-slate-200">{deleteTarget?.original_filename}</span>
                {' '}from the system?
              </p>
              <p className="text-sm text-slate-500">
                {deleteTarget?.source_type === 'google_drive'
                  ? 'The database record will be removed. The file will remain in Google Drive.'
                  : 'The video file and all associated data will be permanently erased.'}
                {' '}This cannot be undone.
              </p>
            </>
          ) : (
            <>
              <p className="text-slate-300">
                Are you sure you want to delete{' '}
                <span className="font-medium text-slate-200">{deleteTarget?.original_filename}</span>?
              </p>
              <p className="text-sm text-slate-500">
                The video will be marked as deleted. You can permanently remove it later.
              </p>
            </>
          )}
          <div className="flex gap-2 pt-2">
            <Button
              variant="danger"
              onClick={handleDeleteVideo}
              loading={deleteLoading}
            >
              {deleteTarget?.status === 'deleted' ? 'Remove Permanently' : 'Delete'}
            </Button>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={uploadModalOpen} onClose={closeUploadModal} title="Add Video">
        {/* Mode tabs */}
        <div className="flex border-b border-slate-700 mb-4">
          <button
            type="button"
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              uploadMode === 'upload'
                ? 'text-indigo-400 border-b-2 border-indigo-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            onClick={() => { setUploadMode('upload'); setUploadError(null); }}
          >
            Upload File
          </button>
          {gdrive.available && (
            <button
              type="button"
              className={`px-4 py-2 text-sm font-medium transition-colors flex items-center gap-1.5 ${
                uploadMode === 'google_drive'
                  ? 'text-indigo-400 border-b-2 border-indigo-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              onClick={() => { setUploadMode('google_drive'); setUploadError(null); }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M7.71 3.5L1.15 15l3.43 5.98L11.14 9.48 7.71 3.5zm1.14 0l6.87 11.97H23.16l-3.43-5.99H8.85zm7.28 12.97L12.7 22.5h13.73l3.43-5.98H16.13z" transform="scale(0.85) translate(1,1)" />
              </svg>
              Google Drive
            </button>
          )}
        </div>

        {uploadMode === 'upload' && (
          <form onSubmit={handleUpload} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Video File</label>
              <input
                type="file"
                accept="video/*"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setUploadFile(f);
                  setUploadError(null);
                  if (f && f.size > uploadLimitBytes) {
                    setUploadError(
                      `This file is ${(f.size / (1024 * 1024)).toFixed(0)} MB. Files larger than ${uploadLimitMB} MB must be added via Google Drive to save server storage.`
                    );
                  }
                }}
                className="w-full text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-slate-700 file:text-slate-200"
              />
              <p className="text-xs text-slate-500 mt-1">
                Max {uploadLimitMB} MB for direct upload. Larger files must use Google Drive.
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Thumbnail (optional)</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setUploadThumbFile(e.target.files?.[0] || null)}
                className="w-full text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-slate-700 file:text-slate-200"
              />
            </div>
            {uploadProgress > 0 && uploadProgress < 100 && (
              <div className="w-full bg-slate-700 rounded-full h-2">
                <div
                  className="bg-indigo-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}
            {uploadError && (
              <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3 py-2 text-sm text-red-300">
                {uploadError}
                {uploadFile && uploadFile.size > uploadLimitBytes && gdrive.available && (
                  <button
                    type="button"
                    className="block mt-1.5 text-indigo-400 hover:text-indigo-300 font-medium"
                    onClick={() => { setUploadMode('google_drive'); setUploadError(null); setUploadFile(null); }}
                  >
                    Switch to Google Drive →
                  </button>
                )}
              </div>
            )}
            <div className="flex gap-2 pt-2">
              <Button
                type="submit"
                loading={uploadLoading}
                disabled={!uploadFile || (uploadFile && uploadFile.size > uploadLimitBytes)}
              >
                Upload
              </Button>
              <Button type="button" variant="ghost" onClick={closeUploadModal}>Cancel</Button>
            </div>
          </form>
        )}

        {uploadMode === 'google_drive' && (
          <div className="space-y-4">
            {!gdrive.isSignedIn ? (
              <div className="text-center py-6">
                <svg className="w-12 h-12 text-slate-500 mx-auto mb-3" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M7.71 3.5L1.15 15l3.43 5.98L11.14 9.48 7.71 3.5zm1.14 0l6.87 11.97H23.16l-3.43-5.99H8.85zm7.28 12.97L12.7 22.5h13.73l3.43-5.98H16.13z" transform="scale(0.85) translate(1,1)" />
                </svg>
                <p className="text-slate-300 mb-4">
                  Sign in with Google to select a video from your Drive.
                  <br />
                  <span className="text-slate-500 text-sm">The video stays on Google Drive — no upload needed.</span>
                </p>
                <Button onClick={gdrive.signIn}>
                  Sign in with Google
                </Button>
              </div>
            ) : !gdriveFile ? (
              <div className="text-center py-6">
                <p className="text-slate-300 mb-4">
                  Pick a video from your Google Drive.
                  <br />
                  <span className="text-slate-500 text-sm">Supported: MP4, MOV, WebM</span>
                </p>
                <Button onClick={handleGoogleDrivePick}>
                  Open Google Drive
                </Button>
              </div>
            ) : (
              <div>
                <div className="rounded-lg bg-slate-800 border border-slate-700 p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-indigo-600/20 flex items-center justify-center flex-shrink-0">
                    <svg className="w-5 h-5 text-indigo-400" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-slate-200 font-medium truncate">{gdriveFile.filename}</p>
                    <p className="text-slate-500 text-sm">
                      {gdriveFile.fileSize ? `${(gdriveFile.fileSize / (1024 * 1024)).toFixed(1)} MB` : 'Unknown size'}
                      {' · '}Google Drive
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGdriveFile(null)}
                    className="text-slate-400 hover:text-red-400 text-sm"
                  >
                    Remove
                  </button>
                </div>
                <p className="text-xs text-slate-500 mt-2">
                  The file will be shared as "anyone with the link can view" for playback.
                </p>
              </div>
            )}

            {uploadError && (
              <p className="text-sm text-red-400">{uploadError}</p>
            )}

            {gdriveFile && (
              <div className="flex gap-2 pt-2">
                <Button onClick={handleGoogleDriveAdd} loading={gdriveLoading}>
                  Add Video
                </Button>
                <Button type="button" variant="ghost" onClick={closeUploadModal}>Cancel</Button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}
