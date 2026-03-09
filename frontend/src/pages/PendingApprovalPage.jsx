import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { auth } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';

export default function PendingApprovalPage() {
  const { refreshUser } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  async function handleCheckStatus() {
    setMessage('');
    setLoading(true);
    try {
      const data = await auth.me();
      if (data?.is_admin_approved) {
        await refreshUser();
        setMessage('Approved! Redirecting…');
        navigate('/dashboard', { replace: true });
        return;
      }
      setMessage('Your account is still pending approval.');
    } catch {
      setMessage('To check if you\'re approved, try logging in.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-surface)] px-4">
      <Card className="w-full max-w-md text-center">
        <div className="flex justify-center mb-4">
          <svg
            className="w-16 h-16 text-slate-500"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-slate-200">Account Pending Approval</h1>
        <p className="mt-3 text-slate-400">
          Your account has been created. An administrator needs to approve your access before you can sign in.
        </p>
        <p className="mt-2 text-sm text-slate-500">
          You will be able to log in once your account has been approved.
        </p>

        {message && (
          <p className={`mt-4 text-sm ${message.includes('Approved') ? 'text-[var(--color-success)]' : 'text-slate-400'}`}>
            {message}
          </p>
        )}

        <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
          <Button variant="primary" onClick={handleCheckStatus} loading={loading}>
            Check Status
          </Button>
          <Link to="/login">
            <Button variant="secondary">Back to Login</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
