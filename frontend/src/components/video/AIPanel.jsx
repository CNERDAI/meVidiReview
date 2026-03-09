import { useState } from 'react';
import { ai } from '../../services/api';
import Button from '../ui/Button';
import Card from '../ui/Card';

export default function AIPanel({ productionId }) {
  const [collapsed, setCollapsed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [activeAction, setActiveAction] = useState(null);

  const runAction = async (action) => {
    if (!productionId || loading) return;
    setLoading(true);
    setActiveAction(action);
    setResult(null);
    setCollapsed(false);
    try {
      let res;
      switch (action) {
        case 'summarize':
          res = await ai.summarize(productionId);
          break;
        case 'themes':
          res = await ai.themes(productionId);
          break;
        case 'revisionNotes':
          res = await ai.revisionNotes(productionId);
          break;
        default:
          return;
      }
      const data = res?.data ?? res;
      setResult({ action, data });
    } catch (err) {
      setResult({ action, error: err.message || 'Request failed' });
    } finally {
      setLoading(false);
      setActiveAction(null);
    }
  };

  const d = result?.data;
  let resultContent = null;
  if (d?.summary) {
    resultContent = d.summary;
  } else if (d?.themes?.length) {
    resultContent = d.themes.join(', ') + (d.note ? `\n\n${d.note}` : '');
  } else if (d?.revision_notes?.length) {
    resultContent = d.revision_notes
      .map((n) => `[${n.timestamp || ''}] ${n.author || ''}: ${n.note || ''}`)
      .join('\n\n') + (d.note ? `\n\n${d.note}` : '');
  } else if (d) {
    resultContent = JSON.stringify(d, null, 2);
  }

  return (
    <Card className="mt-4">
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="w-full flex items-center justify-between text-left"
      >
        <h3 className="text-sm font-semibold text-slate-200">AI Assistant</h3>
        <svg
          className={`w-5 h-5 text-slate-400 transition-transform ${collapsed ? '' : 'rotate-180'}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {!collapsed && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => runAction('summarize')}
              loading={loading && activeAction === 'summarize'}
              disabled={loading}
            >
              Summarize Feedback
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => runAction('themes')}
              loading={loading && activeAction === 'themes'}
              disabled={loading}
            >
              Detect Themes
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => runAction('revisionNotes')}
              loading={loading && activeAction === 'revisionNotes'}
              disabled={loading}
            >
              Draft Revision Notes
            </Button>
          </div>

          {loading && (
            <div className="flex items-center gap-2 text-slate-400 text-sm">
              <svg
                className="animate-spin h-4 w-4"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              Processing...
            </div>
          )}

          {result && !loading && (
            <div className="rounded-lg border border-slate-700 bg-slate-900/50 p-3 text-sm">
              {result.error ? (
                <p className="text-red-400">{result.error}</p>
              ) : (
                <pre className="whitespace-pre-wrap text-slate-300 font-sans">
                  {resultContent}
                </pre>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
