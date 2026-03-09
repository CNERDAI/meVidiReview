import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router';
import { admin } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import AppLayout from '../components/layout/AppLayout';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import Card from '../components/ui/Card';

const ROLES = [
  { id: 1, name: 'Super Admin', key: 'super_admin' },
  { id: 2, name: 'Admin', key: 'admin' },
  { id: 3, name: 'Member', key: 'member' },
  { id: 4, name: 'Stakeholder', key: 'stakeholder' },
];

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

function RoleBadge({ role }) {
  const styles = {
    super_admin: 'bg-purple-600/30 text-purple-300',
    admin: 'bg-indigo-600/30 text-indigo-300',
    member: 'bg-slate-600/30 text-slate-300',
    stakeholder: 'bg-slate-600/30 text-slate-300',
  };
  const label = role ? role.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '—';
  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium ${styles[role] || 'bg-slate-600/30 text-slate-300'}`}>
      {label}
    </span>
  );
}

function CheckIcon({ ok }) {
  if (ok) {
    return (
      <span className="text-emerald-400" title="Yes">
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
        </svg>
      </span>
    );
  }
  return (
    <span className="text-red-400" title="No">
      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
      </svg>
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

function LockIcon() {
  return (
    <span className="inline-flex items-center justify-center px-2 py-1 text-slate-500" title="You cannot delete your own account">
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
      </svg>
    </span>
  );
}

export default function SuperAdminUsers() {
  const { user: currentUser } = useAuth();
  const [searchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') ?? '';
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(initialSearch);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [roleModal, setRoleModal] = useState(null);
  const [deleteModal, setDeleteModal] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await admin.getAllUsers({
        page,
        per_page: PER_PAGE,
      });
      const data = res?.data ?? res;
      setUsers(data?.users ?? []);
      setTotal(data?.total ?? 0);
    } catch (err) {
      setError(err.message || 'Failed to load users');
      setUsers([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleRoleChange = async (userId, roleId) => {
    setActionLoading(true);
    try {
      await admin.updateUserRole(userId, roleId);
      setUsers((prev) =>
        prev.map((u) =>
          u.id === userId ? { ...u, role_id: roleId, role_name: ROLES.find((r) => r.id === roleId)?.key ?? u.role_name } : u
        )
      );
      setRoleModal(null);
    } catch (err) {
      setError(err.message || 'Failed to update role');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async (userId) => {
    setActionLoading(true);
    try {
      await admin.deleteUser(userId);
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      setTotal((t) => Math.max(0, t - 1));
      setDeleteModal(null);
    } catch (err) {
      setError(err.message || 'Failed to delete user');
    } finally {
      setActionLoading(false);
    }
  };

  const totalPages = Math.ceil(total / PER_PAGE) || 1;
  const hasPrev = page > 1;
  const hasNext = page < totalPages;

  const filteredUsers = search
    ? users.filter(
        (u) =>
          (u.name || '').toLowerCase().includes(search.toLowerCase()) ||
          (u.email || '').toLowerCase().includes(search.toLowerCase())
      )
    : users;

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
              <h1 className="text-2xl font-semibold text-slate-200">User Management</h1>
              <p className="text-slate-400 text-sm mt-0.5">{total} user{total !== 1 ? 's' : ''}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4">
          <Input
            placeholder="Search by name or email..."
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
        ) : filteredUsers.length === 0 ? (
          <Card className="text-center py-16">
            <div className="text-slate-400 mb-4">
              <svg className="w-16 h-16 mx-auto text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            </div>
            <p className="text-slate-300 font-medium">No users found</p>
            <p className="text-slate-500 text-sm mt-1">
              {search ? 'Try a different search term.' : 'No users in the system yet.'}
            </p>
          </Card>
        ) : (
          <>
            <Card className="overflow-hidden p-0">
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-slate-700 bg-slate-800/50">
                      <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Name</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Email</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Role</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Verified</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Approved</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Created</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-slate-400">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => (
                      <tr key={u.id} className="border-b border-slate-700/50 hover:bg-slate-800/30">
                        <td className="py-3 px-4 text-slate-200">{u.name || '—'}</td>
                        <td className="py-3 px-4 text-slate-300">{u.email}</td>
                        <td className="py-3 px-4">
                          <RoleBadge role={u.role_name || u.role} />
                        </td>
                        <td className="py-3 px-4">
                          <CheckIcon ok={!!u.is_email_verified} />
                        </td>
                        <td className="py-3 px-4">
                          <CheckIcon ok={!!u.is_admin_approved} />
                        </td>
                        <td className="py-3 px-4 text-slate-400">{formatDate(u.created_at)}</td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex justify-end gap-2 items-center">
                            <select
                              className="px-2 py-1 rounded bg-slate-800 border border-slate-700 text-slate-200 text-sm"
                              value={u.role_id ?? ''}
                              onChange={(e) => {
                                const roleId = parseInt(e.target.value, 10);
                                if (roleId && roleId !== u.role_id) {
                                  setRoleModal({ user: u, roleId });
                                }
                              }}
                            >
                              {ROLES.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.name}
                                </option>
                              ))}
                            </select>
                            {currentUser?.id === u.id ? (
                              <LockIcon />
                            ) : (
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => setDeleteModal({ user: u })}
                              >
                                Delete
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="lg:hidden divide-y divide-slate-700">
                {filteredUsers.map((u) => (
                  <div key={u.id} className="p-4">
                    <p className="font-medium text-slate-200">{u.name || '—'}</p>
                    <p className="text-sm text-slate-400">{u.email}</p>
                    <div className="flex flex-wrap gap-2 mt-2 items-center">
                      <RoleBadge role={u.role_name || u.role} />
                      <span className="text-xs text-slate-500">
                        Verified: {u.is_email_verified ? '✓' : '✗'} · Approved: {u.is_admin_approved ? '✓' : '✗'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{formatDate(u.created_at)}</p>
                    <div className="flex gap-2 mt-3">
                      <select
                        className="flex-1 px-2 py-1.5 rounded bg-slate-800 border border-slate-700 text-slate-200 text-sm"
                        value={u.role_id ?? ''}
                        onChange={(e) => {
                          const roleId = parseInt(e.target.value, 10);
                          if (roleId && roleId !== u.role_id) setRoleModal({ user: u, roleId });
                        }}
                      >
                        {ROLES.map((r) => (
                          <option key={r.id} value={r.id}>{r.name}</option>
                        ))}
                      </select>
                      {currentUser?.id === u.id ? (
                        <LockIcon />
                      ) : (
                        <Button size="sm" variant="danger" onClick={() => setDeleteModal({ user: u })}>
                          Delete
                        </Button>
                      )}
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
          isOpen={!!roleModal}
          onClose={() => setRoleModal(null)}
          title="Change Role"
        >
          {roleModal && (
            <div className="space-y-4">
              <p className="text-slate-300">
                Change <strong className="text-slate-200">{roleModal.user.name || roleModal.user.email}</strong> to{' '}
                <strong className="text-slate-200">{ROLES.find((r) => r.id === roleModal.roleId)?.name}</strong>?
              </p>
              <div className="flex gap-2 justify-end">
                <Button variant="secondary" onClick={() => setRoleModal(null)} disabled={actionLoading}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  loading={actionLoading}
                  onClick={() => handleRoleChange(roleModal.user.id, roleModal.roleId)}
                >
                  Confirm
                </Button>
              </div>
            </div>
          )}
        </Modal>

        <Modal
          isOpen={!!deleteModal}
          onClose={() => setDeleteModal(null)}
          title="Delete User"
        >
          {deleteModal && (
            <div className="space-y-4">
              <p className="text-slate-300">
                Permanently delete <strong className="text-slate-200">{deleteModal.user.name || deleteModal.user.email}</strong>? This action cannot be undone.
              </p>
              <div className="flex gap-2 justify-end">
                <Button variant="secondary" onClick={() => setDeleteModal(null)} disabled={actionLoading}>
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  loading={actionLoading}
                  onClick={() => handleDelete(deleteModal.user.id)}
                >
                  Delete
                </Button>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </AppLayout>
  );
}
