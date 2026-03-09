import { useState, useEffect, useRef } from 'react';
import { Link, useParams, useNavigate } from 'react-router';
import { useAuth } from '../contexts/AuthContext';
import { invitations } from '../services/api';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';

export default function InvitePage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [invitation, setInvitation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [accepting, setAccepting] = useState(false);
  const autoAccepted = useRef(false);

  useEffect(() => {
    if (!token) {
      setError('Invalid invitation link');
      setLoading(false);
      return;
    }
    let cancelled = false;
    invitations
      .getByToken(token)
      .then((res) => {
        if (!cancelled) {
          const data = res?.data ?? res;
          setInvitation(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || 'Invalid or expired invitation');
          setInvitation(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [token]);

  // Auto-accept once both the invitation details are loaded and the user is logged in.
  // This covers the case where the user returns to this page after logging in or
  // registering a new account via the invite link.
  useEffect(() => {
    if (!user || !invitation || !token || accepting || autoAccepted.current) return;
    autoAccepted.current = true;
    setAccepting(true);
    invitations
      .accept(token)
      .then((res) => {
        const data = res?.data ?? res;
        const production = data?.production;
        if (production?.id) {
          navigate(`/productions/${production.id}`, { replace: true });
        } else {
          navigate('/dashboard', { replace: true });
        }
      })
      .catch((err) => {
        autoAccepted.current = false;
        setError(err.message || 'Failed to accept invitation');
        setAccepting(false);
      });
  }, [user, invitation, token, accepting, navigate]);

  const handleAccept = async () => {
    if (!token || accepting) return;
    autoAccepted.current = true;
    setAccepting(true);
    setError(null);
    try {
      const res = await invitations.accept(token);
      const data = res?.data ?? res;
      const production = data?.production;
      if (production?.id) {
        navigate(`/productions/${production.id}`, { replace: true });
      } else {
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      autoAccepted.current = false;
      setError(err.message || 'Failed to accept invitation');
      setAccepting(false);
    }
  };

  if (loading || accepting) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="animate-pulse text-slate-400">
          {accepting ? 'Accepting invitation…' : 'Loading invitation…'}
        </div>
      </div>
    );
  }

  if (error && !invitation) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <Card className="max-w-md w-full text-center">
          <div className="text-red-400 mb-4">
            <svg className="w-16 h-16 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h1 className="text-xl font-semibold text-slate-200 mb-2">Invalid or Expired Invitation</h1>
          <p className="text-slate-400 mb-6">{error}</p>
          <Link
            to="/login"
            className="inline-flex items-center justify-center font-medium rounded-lg px-6 py-3 bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white"
          >
            Go to Log In
          </Link>
        </Card>
      </div>
    );
  }

  const roleLabel = invitation?.role ? invitation.role.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '';

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <Card className="max-w-md w-full">
        <h1 className="text-xl font-semibold text-slate-200 mb-2">You're Invited</h1>
        <p className="text-slate-400 mb-6">
          <span className="text-slate-300 font-medium">{invitation?.inviter_name || 'Someone'}</span>
          {' '}has invited you to join
        </p>
        <div className="rounded-lg bg-slate-800 border border-slate-700 p-4 mb-6">
          <p className="font-medium text-slate-200">{invitation?.production_title || 'Production'}</p>
          <p className="text-slate-500 text-sm mt-1">Role: {roleLabel}</p>
          {invitation?.email && (
            <p className="text-slate-500 text-sm">Invitation sent to: {invitation.email}</p>
          )}
        </div>

        {error && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-red-300 mb-6">
            {error}
          </div>
        )}

        {user ? (
          <div className="space-y-3">
            <Button
              onClick={handleAccept}
              loading={accepting}
              disabled={accepting}
              className="w-full"
            >
              Accept Invitation
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-slate-400 text-sm mb-4">
              Log in or create an account to accept this invitation.
            </p>
            <Link
              to="/login"
              state={{ from: { pathname: `/invite/${token}` } }}
              className="block w-full text-center px-6 py-3 rounded-lg font-medium bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white transition-colors"
            >
              Log In to Accept
            </Link>
            <Link
              to="/register"
              state={{ from: { pathname: `/invite/${token}` } }}
              className="block w-full text-center px-6 py-3 rounded-lg font-medium bg-slate-700 hover:bg-slate-600 text-slate-200 transition-colors"
            >
              Create Account to Accept
            </Link>
          </div>
        )}
      </Card>
    </div>
  );
}
