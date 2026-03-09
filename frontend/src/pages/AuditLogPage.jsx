import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router';
import { admin } from '../services/api';
import AppLayout from '../components/layout/AppLayout';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Card from '../components/ui/Card';

const PER_PAGE = 20;
const REFRESH_INTERVAL = 30000; // 30 seconds

function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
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

export default function AuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState('');
  const [resourceFilter, setResourceFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page,
        per_page: PER_PAGE,
        ...(actionFilter && { action: actionFilter }),
        ...(resourceFilter && { resource_type: resourceFilter }),
        ...(dateFrom && { date_from: dateFrom }),
        ...(dateTo && { date_to: dateTo }),
      };
      const res = await admin.getAuditLog(params);
      const data = res?.data ?? res;
      setLogs(data?.logs ?? []);
      setTotal(data?.total ?? 0);
    } catch (err) {
      setError(err.message || 'Failed to load audit log');
      setLogs([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, actionFilter, resourceFilter, dateFrom, dateTo]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  useEffect(() => {
    const id = setInterval(fetchLogs, REFRESH_INTERVAL);
    return () => clearInterval(id);
  }, [fetchLogs]);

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
              <h1 className="text-2xl font-semibold text-slate-200">Audit Log</h1>
              <p className="text-slate-400 text-sm mt-0.5">Platform activity history (auto-refreshes every 30s)</p>
            </div>
          </div>
        </div>

        <Card>
          <h2 className="text-sm font-medium text-slate-400 mb-3">Filters</h2>
          <div className="flex flex-wrap gap-4">
            <div className="min-w-[140px]">
              <label className="block text-xs text-slate-500 mb-1">Action</label>
              <select
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm"
                value={actionFilter}
                onChange={(e) => {
                  setActionFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All</option>
                <option value="user_approve">User Approve</option>
                <option value="user_reject">User Reject</option>
                <option value="user_role_update">User Role Update</option>
                <option value="user_delete">User Delete</option>
                <option value="production_create">Production Create</option>
                <option value="production_update">Production Update</option>
                <option value="production_archive">Production Archive</option>
                <option value="production_delete">Production Delete</option>
                <option value="video_archive">Video Archive</option>
              </select>
            </div>
            <div className="min-w-[140px]">
              <label className="block text-xs text-slate-500 mb-1">Resource Type</label>
              <select
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-sm"
                value={resourceFilter}
                onChange={(e) => {
                  setResourceFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All</option>
                <option value="user">User</option>
                <option value="production">Production</option>
                <option value="video_asset">Video</option>
              </select>
            </div>
            <div className="min-w-[140px]">
              <label className="block text-xs text-slate-500 mb-1">Date From</label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="py-2"
              />
            </div>
            <div className="min-w-[140px]">
              <label className="block text-xs text-slate-500 mb-1">Date To</label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className="py-2"
              />
            </div>
          </div>
        </Card>

        {error && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-red-300">
            {error}
          </div>
        )}

        {loading ? (
          <Card>
            <TableSkeleton />
          </Card>
        ) : logs.length === 0 ? (
          <Card className="text-center py-16">
            <div className="text-slate-400 mb-4">
              <svg className="w-16 h-16 mx-auto text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
            <p className="text-slate-300 font-medium">No audit log entries</p>
            <p className="text-slate-500 text-sm mt-1">
              {actionFilter || resourceFilter || dateFrom || dateTo
                ? 'Try adjusting your filters.'
                : 'No activity recorded yet.'}
            </p>
          </Card>
        ) : (
          <>
            <Card className="overflow-hidden p-0">
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-slate-700 bg-slate-800/50">
                      <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Date/Time</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">User</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Action</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Resource</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">Resource ID</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-slate-400">IP Address</th>
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log) => (
                      <React.Fragment key={log.id}>
                        <tr
                          className="border-b border-slate-700/50 hover:bg-slate-800/30 cursor-pointer"
                          onClick={() => setExpandedId(expandedId === log.id ? null : log.id)}
                        >
                          <td className="py-3 px-4 text-slate-300 text-sm">{formatDateTime(log.created_at)}</td>
                          <td className="py-3 px-4 text-slate-200">{log.user_name || '—'}</td>
                          <td className="py-3 px-4 text-slate-300">{log.action || '—'}</td>
                          <td className="py-3 px-4 text-slate-300">{log.resource_type || '—'}</td>
                          <td className="py-3 px-4 text-slate-400">{log.resource_id ?? '—'}</td>
                          <td className="py-3 px-4 text-slate-400 text-sm">{log.ip_address || '—'}</td>
                          <td className="py-3 px-2">
                            <button
                              type="button"
                              className="p-1 rounded text-slate-400 hover:text-slate-200"
                              aria-label={expandedId === log.id ? 'Collapse' : 'Expand'}
                            >
                              <svg
                                className={`w-4 h-4 transition-transform ${expandedId === log.id ? 'rotate-180' : ''}`}
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                              </svg>
                            </button>
                          </td>
                        </tr>
                        {expandedId === log.id && log.details != null && (
                          <tr className="bg-slate-800/50">
                            <td colSpan={7} className="py-3 px-4">
                              <pre className="text-xs text-slate-400 overflow-x-auto whitespace-pre-wrap break-words">
                                {(() => {
                                  try {
                                    const parsed = typeof log.details === 'string' ? JSON.parse(log.details) : log.details;
                                    return JSON.stringify(parsed, null, 2);
                                  } catch {
                                    return String(log.details);
                                  }
                                })()}
                              </pre>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="lg:hidden divide-y divide-slate-700">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="p-4"
                    onClick={() => setExpandedId(expandedId === log.id ? null : log.id)}
                  >
                    <p className="text-sm font-medium text-slate-200">{log.action}</p>
                    <p className="text-xs text-slate-400">{log.user_name || '—'}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      {log.resource_type} #{log.resource_id ?? '—'} · {formatDateTime(log.created_at)}
                    </p>
                    {expandedId === log.id && log.details != null && (
                      <pre className="mt-2 text-xs text-slate-400 overflow-x-auto whitespace-pre-wrap break-words bg-slate-800/50 p-2 rounded">
                        {(() => {
                          try {
                            const parsed = typeof log.details === 'string' ? JSON.parse(log.details) : log.details;
                            return JSON.stringify(parsed, null, 2);
                          } catch {
                            return String(log.details);
                          }
                        })()}
                      </pre>
                    )}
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
      </div>
    </AppLayout>
  );
}
