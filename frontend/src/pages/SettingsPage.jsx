import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { auth } from '../services/api';
import AppLayout from '../components/layout/AppLayout';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Card from '../components/ui/Card';
import Toast from '../components/ui/Toast';

function RoleBadge({ role }) {
  const styles = {
    super_admin: 'bg-purple-600/30 text-purple-300',
    admin: 'bg-indigo-600/30 text-indigo-300',
    member: 'bg-slate-600/30 text-slate-300',
    user: 'bg-slate-600/30 text-slate-300',
    viewer: 'bg-slate-700/50 text-slate-400',
  };
  const label = role ? role.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '';
  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium ${styles[role] || styles.viewer}`}>
      {label}
    </span>
  );
}

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const [profileName, setProfileName] = useState(user?.name || '');

  useEffect(() => {
    setProfileName(user?.name || '');
  }, [user?.name]);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [toast, setToast] = useState(null);

  const passwordsMatch = newPassword && confirmPassword && newPassword === confirmPassword;
  const meetsRequirements =
    newPassword.length >= 8 &&
    /[a-z]/.test(newPassword) &&
    /[A-Z]/.test(newPassword) &&
    /\d/.test(newPassword) &&
    /[^a-zA-Z0-9]/.test(newPassword);

  async function handleSaveProfile(e) {
    e.preventDefault();
    setProfileError('');
    if (!profileName.trim()) {
      setProfileError('Name is required.');
      return;
    }
    setProfileLoading(true);
    try {
      await auth.updateProfile({ name: profileName.trim() });
      await refreshUser();
      setToast({ message: 'Profile updated successfully', type: 'success' });
    } catch (err) {
      setProfileError(err.message || 'Failed to update profile.');
      setToast({ message: err.message || 'Failed to update profile', type: 'error' });
    } finally {
      setProfileLoading(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPasswordError('');
    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('Please fill in all fields.');
      return;
    }
    if (!passwordsMatch || !meetsRequirements) {
      setPasswordError('Passwords do not match or do not meet requirements.');
      return;
    }
    setPasswordLoading(true);
    try {
      await auth.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setToast({ message: 'Password changed successfully', type: 'success' });
    } catch (err) {
      setPasswordError(err.message || 'Failed to change password.');
      setToast({ message: err.message || 'Failed to change password', type: 'error' });
    } finally {
      setPasswordLoading(false);
    }
  }

  return (
    <AppLayout>
      <div className="max-w-2xl space-y-6">
        <h1 className="text-2xl font-bold text-slate-200">Settings</h1>

        <Card>
          <h2 className="text-lg font-semibold text-slate-200 mb-4">Profile</h2>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            {profileError && (
              <p className="text-sm text-[var(--color-danger)]">{profileError}</p>
            )}
            <Input
              label="Name"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder="Your name"
            />
            <Input
              label="Email"
              value={user?.email || ''}
              readOnly
              className="bg-slate-900 cursor-not-allowed"
            />
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-400">Role:</span>
              <RoleBadge role={user?.role_name || user?.role} />
            </div>
            <Button type="submit" variant="primary" loading={profileLoading}>
              Save Profile
            </Button>
          </form>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold text-slate-200 mb-4">Change Password</h2>
          <form onSubmit={handleChangePassword} className="space-y-4">
            {passwordError && (
              <p className="text-sm text-[var(--color-danger)]">{passwordError}</p>
            )}
            <Input
              label="Current Password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
            />
            <Input
              label="New Password"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••"
            />
            <Input
              label="Confirm New Password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              error={confirmPassword && !passwordsMatch ? 'Passwords do not match' : undefined}
            />
            <p className="text-xs text-slate-500">
              Password must be 8+ characters with uppercase, lowercase, number, and special character.
            </p>
            <Button
              type="submit"
              variant="primary"
              loading={passwordLoading}
              disabled={!passwordsMatch || !meetsRequirements}
            >
              Change Password
            </Button>
          </form>
        </Card>
      </div>

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onDismiss={() => setToast(null)}
        />
      )}
    </AppLayout>
  );
}
