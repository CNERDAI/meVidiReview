import { useState } from 'react';
import { useNavigate } from 'react-router';
import { auth } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Card from '../components/ui/Card';

const PASSWORD_REQUIREMENTS = [
  'At least 8 characters',
  'Mix of uppercase and lowercase',
  'At least one number',
  'At least one special character',
];

export default function ChangePasswordPage() {
  const { refreshUser } = useAuth();
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const passwordsMatch = newPassword && confirmPassword && newPassword === confirmPassword;
  const meetsRequirements =
    newPassword.length >= 8 &&
    /[a-z]/.test(newPassword) &&
    /[A-Z]/.test(newPassword) &&
    /\d/.test(newPassword) &&
    /[^a-zA-Z0-9]/.test(newPassword);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!currentPassword) {
      setError('Please enter your current password.');
      return;
    }
    if (!meetsRequirements) {
      setError('New password does not meet the requirements.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await auth.changePassword(currentPassword, newPassword);
      await refreshUser();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Failed to change password. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-surface)] px-4">
      <Card className="w-full max-w-md">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-slate-200">Change Your Password</h1>
          <p className="mt-2 text-sm text-slate-400">
            You must change your password before continuing.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-[var(--color-danger)]">
              {error}
            </div>
          )}
          <Input
            label="Current Password"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="••••••••"
            required
          />
          <Input
            label="New Password"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="••••••••"
            required
          />
          <Input
            label="Confirm New Password"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="••••••••"
            error={confirmPassword && !passwordsMatch ? 'Passwords do not match' : undefined}
            required
          />

          <div className="rounded-lg bg-slate-800/50 p-3">
            <p className="text-sm font-medium text-slate-300 mb-2">Password requirements:</p>
            <ul className="text-sm text-slate-400 space-y-1">
              {PASSWORD_REQUIREMENTS.map((req) => (
                <li key={req}>• {req}</li>
              ))}
            </ul>
          </div>

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            loading={loading}
            disabled={!passwordsMatch || !meetsRequirements}
          >
            Change Password
          </Button>
        </form>
      </Card>
    </div>
  );
}
