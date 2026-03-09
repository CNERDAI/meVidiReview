import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../contexts/AuthContext';
import { productions, invitations } from '../services/api';
import AppLayout from '../components/layout/AppLayout';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Card from '../components/ui/Card';

const ROLES = [
  { value: 'member', label: 'Member' },
  { value: 'stakeholder', label: 'Stakeholder' },
];

export default function CreateProductionPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [brief, setBrief] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [members, setMembers] = useState([]);
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState('member');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const addMember = () => {
    const email = memberEmail.trim().toLowerCase();
    if (!email) {
      setErrors((e) => ({ ...e, memberEmail: 'Email is required' }));
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setErrors((e) => ({ ...e, memberEmail: 'Invalid email address' }));
      return;
    }
    if (members.some((m) => m.email === email)) {
      setErrors((e) => ({ ...e, memberEmail: 'Already added' }));
      return;
    }
    setMembers((prev) => [...prev, { email, role: memberRole }]);
    setMemberEmail('');
    setMemberRole('member');
    setErrors((e) => ({ ...e, memberEmail: null }));
  };

  const removeMember = (email) => {
    setMembers((prev) => prev.filter((m) => m.email !== email));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};

    if (!title.trim()) {
      newErrors.title = 'Title is required';
    }

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    setLoading(true);
    try {
      const payload = {
        title: title.trim(),
        brief: brief.trim() || undefined,
        due_date: dueDate || undefined,
      };
      const res = await productions.create(payload);
      const prod = res?.data ?? res;
      const productionId = prod?.id;

      if (!productionId) {
        throw new Error('Failed to create production');
      }

      for (const m of members) {
        try {
          await invitations.send(productionId, {
            email: m.email,
            role: m.role,
            can_comment: m.role !== 'stakeholder',
          });
        } catch (invErr) {
          console.warn('Could not invite', m.email, invErr);
        }
      }

      navigate(`/productions/${productionId}`);
    } catch (err) {
      setErrors({ submit: err.message || 'Failed to create production' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto">
        <h1 className="text-2xl font-semibold text-slate-200 mb-6">Create Production</h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <div className="space-y-4">
              <Input
                label="Title"
                required
                placeholder="Production title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                error={errors.title}
              />
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Brief / Description</label>
                <textarea
                  placeholder="Describe the production..."
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  rows={4}
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent"
                />
              </div>
              <Input
                label="Due Date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </Card>

          <Card>
            <h2 className="text-lg font-medium text-slate-200 mb-4">Team Members</h2>
            <p className="text-sm text-slate-500 mb-4">
              Add team members by email. They will receive an invitation to join the production.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Input
                type="email"
                placeholder="email@example.com"
                value={memberEmail}
                onChange={(e) => setMemberEmail(e.target.value)}
                error={errors.memberEmail}
                className="flex-1"
              />
              <select
                value={memberRole}
                onChange={(e) => setMemberRole(e.target.value)}
                className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
              >
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
              <Button type="button" variant="secondary" onClick={addMember}>
                Add
              </Button>
            </div>
            {members.length > 0 && (
              <ul className="mt-4 space-y-2">
                {members.map((m) => (
                  <li
                    key={m.email}
                    className="flex items-center justify-between py-2 px-3 rounded-lg bg-slate-800 border border-slate-700"
                  >
                    <span className="text-slate-200">{m.email}</span>
                    <span className="text-slate-500 text-sm capitalize">{m.role}</span>
                    <button
                      type="button"
                      onClick={() => removeMember(m.email)}
                      className="text-slate-400 hover:text-red-400 text-sm"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {errors.submit && (
            <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-red-300">
              {errors.submit}
            </div>
          )}

          <div className="flex gap-3">
            <Button type="submit" loading={loading} disabled={loading}>
              Create Production
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => navigate('/dashboard')}
            >
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </AppLayout>
  );
}
