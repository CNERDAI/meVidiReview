import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router';
import { admin } from '../services/api';
import AppLayout from '../components/layout/AppLayout';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';

export default function SuperAdminSettings() {
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [uploadLimit, setUploadLimit] = useState('100');

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await admin.getSettings();
      const s = res?.data?.settings ?? res?.settings ?? {};
      setSettings(s);
      setUploadLimit(s.max_upload_size_mb ?? '100');
    } catch (err) {
      setError(err.message || 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    const val = parseInt(uploadLimit, 10);
    if (isNaN(val) || val < 1 || val > 10240) {
      setError('Upload limit must be between 1 and 10,240 MB');
      setSaving(false);
      return;
    }

    try {
      const res = await admin.updateSettings({ max_upload_size_mb: val });
      const s = res?.data?.settings ?? res?.settings ?? {};
      setSettings(s);
      setUploadLimit(s.max_upload_size_mb ?? String(val));
      setSuccess('Settings saved successfully');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err.message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Link
            to="/super-admin"
            className="text-slate-400 hover:text-slate-200 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <div>
            <h1 className="text-2xl font-semibold text-slate-200">Platform Settings</h1>
            <p className="text-slate-400 mt-1">Configure global platform parameters</p>
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-red-300">
            {error}
          </div>
        )}
        {success && (
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-emerald-300">
            {success}
          </div>
        )}

        {loading ? (
          <Card className="animate-pulse">
            <div className="h-6 bg-slate-700 rounded w-48 mb-4" />
            <div className="h-10 bg-slate-700 rounded w-32 mb-2" />
            <div className="h-4 bg-slate-700 rounded w-64" />
          </Card>
        ) : (
          <form onSubmit={handleSave}>
            <Card>
              <h2 className="text-lg font-semibold text-slate-200 mb-4 flex items-center gap-2">
                <svg className="w-5 h-5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                Video Upload Limits
              </h2>

              <div className="space-y-4">
                <div className="max-w-xs">
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">
                    Max Direct Upload Size (MB)
                  </label>
                  <Input
                    type="number"
                    min="1"
                    max="10240"
                    value={uploadLimit}
                    onChange={(e) => setUploadLimit(e.target.value)}
                  />
                  <p className="text-xs text-slate-500 mt-1.5">
                    Files larger than this limit must be uploaded via Google Drive.
                    Range: 1 – 10,240 MB (10 GB).
                  </p>
                </div>

                <div className="rounded-lg bg-slate-800/50 border border-slate-700/50 px-4 py-3">
                  <p className="text-sm text-slate-400">
                    <span className="font-medium text-slate-300">Current limit:</span>{' '}
                    {settings.max_upload_size_mb ?? '100'} MB
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    This applies to both the backend validation and the frontend upload form.
                    Users uploading files that exceed this limit will be prompted to use Google Drive instead.
                  </p>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-3">
                <Button type="submit" loading={saving}>
                  Save Settings
                </Button>
              </div>
            </Card>
          </form>
        )}
      </div>
    </AppLayout>
  );
}
