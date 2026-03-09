import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../contexts/AuthContext';
import { productions } from '../services/api';
import AppLayout from '../components/layout/AppLayout';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Card from '../components/ui/Card';

const PER_PAGE = 12;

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

function ProductionCardSkeleton() {
  return (
    <Card className="animate-pulse">
      <div className="aspect-video bg-slate-700 rounded-lg mb-4" />
      <div className="h-5 bg-slate-700 rounded w-3/4 mb-2" />
      <div className="h-4 bg-slate-700 rounded w-full mb-1" />
      <div className="h-4 bg-slate-700 rounded w-2/3 mb-4" />
      <div className="flex justify-between items-center">
        <div className="h-5 bg-slate-700 rounded w-20" />
        <div className="h-8 bg-slate-700 rounded w-16" />
      </div>
    </Card>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');

  const canCreateProduction = !!user;

  const fetchProductions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, per_page: PER_PAGE };
      if (search.trim()) params.search = search.trim();
      const res = await productions.list(params);
      setData(res?.data ?? res);
    } catch (err) {
      setError(err.message || 'Failed to load productions');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    fetchProductions();
  }, [fetchProductions]);

  const productionsList = data?.productions ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / PER_PAGE);
  const hasPrev = page > 1;
  const hasNext = page < totalPages;

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-slate-200">
              Welcome{user?.name ? `, ${user.name}` : ''}
            </h1>
            <p className="text-slate-400 mt-1">Manage and review your video productions</p>
          </div>
          {canCreateProduction && (
            <Link
              to="/productions/new"
              className="inline-flex items-center justify-center font-medium rounded-lg px-6 py-3 text-base bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white transition-all duration-200"
            >
              New Production
            </Link>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <Input
              placeholder="Search productions by title..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="max-w-md"
            />
          </div>
          <div className="flex items-center gap-4 text-sm text-slate-400">
            <span>{total} production{total !== 1 ? 's' : ''}</span>
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-red-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <ProductionCardSkeleton key={i} />
            ))}
          </div>
        ) : productionsList.length === 0 ? (
          <Card className="text-center py-16">
            <div className="text-slate-400 mb-4">
              <svg className="w-16 h-16 mx-auto text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </div>
            <p className="text-slate-300 font-medium">No productions yet</p>
            <p className="text-slate-500 text-sm mt-1">
              {search ? 'Try a different search term.' : 'Create your first production to get started.'}
            </p>
            {canCreateProduction && !search && (
              <Link
                to="/productions/new"
                className="inline-flex items-center justify-center font-medium rounded-lg px-6 py-3 mt-4 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white transition-all duration-200"
              >
                New Production
              </Link>
            )}
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {productionsList.map((prod) => (
                <Card key={prod.id} hoverable className="flex flex-col">
                  <Link to={`/productions/${prod.id}`} className="block">
                    <div className="aspect-video bg-gradient-to-br from-slate-700 to-slate-800 rounded-lg mb-4 flex items-center justify-center">
                      <svg className="w-12 h-12 text-slate-500" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </div>
                    <h3 className="font-semibold text-slate-200 truncate">{prod.title}</h3>
                    <p className="text-slate-500 text-sm mt-1 line-clamp-2 min-h-[2.5rem]">
                      {prod.brief || 'No description'}
                    </p>
                    <div className="flex items-center gap-2 mt-3 flex-wrap">
                      <StatusBadge status={prod.status} />
                      <span className="text-slate-500 text-xs">{formatDate(prod.created_at)}</span>
                      {prod.creator_name && (
                        <span className="text-slate-500 text-xs">· {prod.creator_name}</span>
                      )}
                    </div>
                  </Link>
                  <div className="mt-4 pt-4 border-t border-slate-700">
                    <Link
                      to={`/productions/${prod.id}`}
                      className="block w-full text-center px-3 py-1.5 text-sm font-medium rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 transition-colors"
                    >
                      View
                    </Link>
                  </div>
                </Card>
              ))}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-4">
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
