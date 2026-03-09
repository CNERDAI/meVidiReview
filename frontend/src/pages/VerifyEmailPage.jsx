import { useState, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router';
import { auth } from '../services/api';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';

export default function VerifyEmailPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email || '';
  const from = location.state?.from ?? null;
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState('');
  const inputRefs = useRef([]);

  function handleCodeChange(index, value) {
    if (value.length > 1) {
      const digits = value.replace(/\D/g, '').slice(0, 6).split('');
      const newCode = [...code];
      digits.forEach((d, i) => {
        if (index + i < 6) newCode[index + i] = d;
      });
      setCode(newCode);
      const nextIdx = Math.min(index + digits.length, 5);
      inputRefs.current[nextIdx]?.focus();
      return;
    }
    const digit = value.replace(/\D/g, '').slice(-1);
    const newCode = [...code];
    newCode[index] = digit;
    setCode(newCode);
    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index, e) {
    if (e.key === 'Backspace' && !code[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
      const newCode = [...code];
      newCode[index - 1] = '';
      setCode(newCode);
    }
  }

  function handlePaste(e) {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    const newCode = [...code];
    pasted.split('').forEach((d, i) => { newCode[i] = d; });
    setCode(newCode);
    const nextIdx = Math.min(pasted.length, 5);
    inputRefs.current[nextIdx]?.focus();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const fullCode = code.join('');
    if (fullCode.length !== 6) {
      setError('Please enter all 6 digits.');
      return;
    }
    if (!email) {
      setError('Email not found. Please register again.');
      return;
    }
    setLoading(true);
    try {
      await auth.verifyEmail(email, fullCode);
      navigate('/login', { replace: true, state: { verified: true, from } });
    } catch (err) {
      setError(err.message || 'Invalid code. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (!email) return;
    setResendMessage('');
    setResendLoading(true);
    try {
      await auth.resendVerificationCode(email);
      setResendMessage('Verification code sent. Check your email.');
    } catch (err) {
      setResendMessage(err.message || 'Could not resend. Please try again later.');
    } finally {
      setResendLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-surface)] px-4">
      <Card className="w-full max-w-md">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-slate-200">Verify your email</h1>
          <p className="mt-2 text-sm text-slate-400">
            We sent a 6-digit code to <strong className="text-slate-300">{email || 'your email'}</strong>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-[var(--color-danger)]">
              {error}
            </div>
          )}
          <div className="flex gap-2 justify-center">
            {code.map((digit, i) => (
              <input
                key={i}
                ref={(el) => (inputRefs.current[i] = el)}
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={digit}
                onChange={(e) => handleCodeChange(i, e.target.value)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                onPaste={handlePaste}
                className="w-11 h-12 text-center text-lg font-semibold rounded-lg bg-slate-800 border border-slate-700 text-slate-200 focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent"
              />
            ))}
          </div>
          <Button type="submit" variant="primary" className="w-full" loading={loading}>
            Verify
          </Button>
        </form>

        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={handleResend}
            disabled={resendLoading}
            className="text-sm text-[var(--color-primary)] hover:underline disabled:opacity-50"
          >
            {resendLoading ? 'Sending…' : 'Resend code'}
          </button>
          {resendMessage && (
            <p className={`mt-2 text-sm ${resendMessage.includes('sent') ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
              {resendMessage}
            </p>
          )}
        </div>

        <p className="mt-6 text-center text-sm text-slate-400">
          <a href="/login" className="text-[var(--color-primary)] hover:underline">
            Back to login
          </a>
        </p>
      </Card>
    </div>
  );
}
