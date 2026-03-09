import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router';
import { admin, productions } from '../services/api';
import AppLayout from '../components/layout/AppLayout';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import Card from '../components/ui/Card';

const PER_PAGE = 20;

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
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

function TableSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="h-12 bg-slate-700/50 rounded-lg animate-pulse" />
      ))}
    </div>
  );
}

export default function SuperAdminProductions() {
  const [productionsList, setProductionsList] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deleteModal, setDeleteModal] = useState(null);
  const [actionLoading, setActionLoading] = useState(null);

  const fetchProductions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await admin.getAllProductions({
        page,
        per_page: PER_PAGE,
        ...(search && { search }),
      });
      const data = res?.data ?? res;
      setProductionsList(data?.productions ?? []);
      setTotal(data?.total ?? 0);
    } catch (err) {
      setError(err.message || 'Failed to load productions');
      setProductionsList([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    fetchProductions();
  }, [fetchProductions]);

  const handleArchive = async (prod) => {
    if (prod.status === 'archived') return;
    setActionLoading(prod.id);
    try {
      await productions.update(prod.id, { status: 'archived' });
      setProductionsList((prev) =>
        prev.map((p) => (p.id === prod.id ? { ...p, status: 'archived' } : p))
      );
    } catch (err) {
      setError(err.message || 'Failed to archive');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRestore = async (prod) => {
    if (prod.status === 'active') return;
    setActionLoading(prod.id);
    try {
      await productions.update(prod.id, { status: 'active' });
      setProductionsList((prev) =>
        prev.map((p) => (p.id === prod.id ? { ...p, status: 'active' } : p))
      );
    } catch (err) {
      setError(err.message || 'Failed to restore');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (prod) => {
    setActionLoading(prod.id);
    try {
      const res = await productions.delete(prod.id);
      const data = res?.data ?? res;
      if (data?.permanent) {
        setProductionsList((prev) => prev.filter((p) => p.id !== prod.id));
      } else {
        setProductionsList((prev) =>
          prev.map((p) => (p.id === prod.id ? { ...p, status: 'deleted' } : p))
        );
      }
      setDeleteModal(null);
      fetchProductions();
    } catch (err) {
      setError(err.message || 'Failed to delete');
    } finally {
      setActionLoading(null);
    }
  };

  const totalPages = Math.ceil(total / PER_PAGE) || 1;
  const hasPrev = page > 1;
  const hasNext = page < totalPages;

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/super-admin"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition-colors"
              aria-label="Back"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </Link>
            <div>
              <h1 className="text-2xl font-semibold text-slate-200">All Productions</h1>
              <p className="text-slate-400 text-sm mt-0.5">{total} production{total !== 1 ? 's' : ''}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4">
          <Input
            placeholder="Search productions..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="max-w-md"
          />
        </div>

        {error && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-red-300">
            {error}
          </div>
        )}

        {loading ? (
          <Card>
            <TableSkeleton />
          </Card>
        ) : productionsList.length === 0 ? (
          <Card className="text-center py-16">
            <div className="text-slate-400 mb-4">
              <svg className="w-16 h-16 mx-auto text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </div>
            <p className="text-slate-300 font-medium">No productions found</p>
            <p className="text-slate-500 text-sm mt-1">
              {search ? 'Try a different search term.' : 'No productions in the system yet.'}
            </p>
          </Card>
        ) : (
          <>
            <Card className="overflow-hidden p-0">
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-slate-700 bg-slate-800/50">
                      <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Title</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Status</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Owner / Admin</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Videos</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Comments</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Created</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-slate-400">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {productionsList.map((prod) => (
                      <tr key={prod.id} className="border-b border-slate-700/50 hover:bg-slate-800/30">
                        <td className="py-3 px-4 text-slate-200 font-medium">{prod.title || '—'}</td>
                        <td className="py-3 px-4">
                          <StatusBadge status={prod.status} />
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-slate-300">
                            <Link
                              to={prod.creator_email ? `/super-admin/users?search=${encodeURIComponent(prod.creator_email)}` : '/super-admin/users'}
                              className="font-medium text-slate-200 hover:text-white hover:underline"
                            >
                              {prod.creator_name || '—'}
                            </Link>
                            {prod.creator_email && (
                              <span className="block text-xs text-slate-500 mt-0.5">{prod.creator_email}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-400">{prod.videos_count ?? '—'}</td>
                        <td className="py-3 px-4 text-slate-400">{prod.comments_count ?? '—'}</td>
                        <td className="py-3 px-4 text-slate-400">{formatDate(prod.created_at)}</td>
                        <td className="py-3 px-4">
                          <div className="flex justify-end gap-2 items-center">
                            <Link
                              to={`/productions/${prod.id}`}
                              className="px-3 py-1.5 text-sm rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 transition-colors"
                            >
                              View
                            </Link>
                            {(prod.status === 'archived' || prod.status === 'deleted') ? (
                              <Button
                                size="sm"
                                variant="secondary"
                                loading={actionLoading === prod.id}
                                disabled={!!actionLoading}
                                onClick={() => handleRestore(prod)}
                              >
                                Restore
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="secondary"
                                loading={actionLoading === prod.id}
                                disabled={!!actionLoading}
                                onClick={() => handleArchive(prod)}
                              >
                                Archive
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="danger"
                              loading={actionLoading === prod.id}
                              disabled={!!actionLoading}
                              onClick={() => setDeleteModal({ production: prod })}
                            >
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="lg:hidden divide-y divide-slate-700">
                {productionsList.map((prod) => (
                  <div key={prod.id} className="p-4">
                    <p className="font-medium text-slate-200">{prod.title || '—'}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <StatusBadge status={prod.status} />
                      <span className="text-xs text-slate-500">
                        {prod.creator_name || '—'}
                        {prod.creator_email && ` (${prod.creator_email})`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{formatDate(prod.created_at)}</p>
                    <div className="flex flex-wrap gap-2 mt-3">
                      <Link
                        to={`/productions/${prod.id}`}
                        className="px-3 py-1.5 text-sm rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200"
                      >
                        View
                      </Link>
                      {(prod.status === 'archived' || prod.status === 'deleted') ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={actionLoading === prod.id}
                          disabled={!!actionLoading}
                          onClick={() => handleRestore(prod)}
                        >
                          Restore
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={actionLoading === prod.id}
                          disabled={!!actionLoading}
                          onClick={() => handleArchive(prod)}
                        >
                          Archive
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="danger"
                        loading={actionLoading === prod.id}
                        disabled={!!actionLoading}
                        onClick={() => setDeleteModal({ production: prod })}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!hasPrev}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <span className="text-sm text-slate-400 px-4">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!hasNext}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}

        <Modal
          isOpen={!!deleteModal}
          onClose={() => setDeleteModal(null)}
          title={deleteModal?.production?.status === 'deleted' ? 'Permanently Remove Production' : 'Delete Production'}
        >
          {deleteModal && (
            <div className="space-y-4">
              {deleteModal.production.status === 'deleted' ? (
                <>
                  <p className="text-slate-300">
                    Permanently remove <strong className="text-slate-200">{deleteModal.production.title}</strong> and all its videos, comments, and data from the system?
                  </p>
                  <p className="text-sm text-slate-500">
                    Uploaded video files will be deleted from the server. Google Drive files will remain untouched. This cannot be undone.
                  </p>
                </>
              ) : (
                <p className="text-slate-300">
                  Delete <strong className="text-slate-200">{deleteModal.production.title}</strong>? You can permanently remove it later.
                </p>
              )}
              <div className="flex gap-2 justify-end">
                <Button variant="secondary" onClick={() => setDeleteModal(null)} disabled={!!actionLoading}>
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  loading={!!actionLoading}
                  onClick={() => handleDelete(deleteModal.production)}
                >
                  {deleteModal.production.status === 'deleted' ? 'Remove Permanently' : 'Delete'}
                </Button>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </AppLayout>
  );
}
