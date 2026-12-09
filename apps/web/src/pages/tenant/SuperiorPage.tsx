import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { ClipboardList, Pencil, Plus, Trash2, X } from 'lucide-react';
import { toApiError } from '../../api/api-error';
import {
  superiorAPI,
  type SuperiorEntry,
  type SuperiorEntryInput,
} from '../../api/superior';
import Card from '../../components/ui/Card';

const emptyForm: SuperiorEntryInput = {
  title: '',
  category: '',
  description: '',
};

function getErrorMessage(error: unknown) {
  return toApiError(error).message;
}

export default function SuperiorPage() {
  const [entries, setEntries] = useState<SuperiorEntry[]>([]);
  const [form, setForm] = useState<SuperiorEntryInput>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadEntries = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await superiorAPI.list();
      if (!Array.isArray(result)) throw new Error('Invalid server response.');
      setEntries(result);
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const input = {
        title: form.title.trim(),
        category: form.category.trim(),
        description: form.description.trim(),
      };
      if (editingId) {
        const updated = await superiorAPI.update(editingId, input);
        setEntries((current) =>
          current.map((entry) => (entry.id === updated.id ? updated : entry)),
        );
      } else {
        const created = await superiorAPI.create(input);
        setEntries((current) => [created, ...current]);
      }
      setForm(emptyForm);
      setEditingId(null);
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setSaving(false);
    }
  };

  const beginEdit = (entry: SuperiorEntry) => {
    setEditingId(entry.id);
    setForm({
      title: entry.title,
      category: entry.category,
      description: entry.description,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const remove = async (entry: SuperiorEntry) => {
    if (!window.confirm(`Delete “${entry.title}”?`)) return;
    setError('');
    try {
      await superiorAPI.remove(entry.id);
      setEntries((current) => current.filter((item) => item.id !== entry.id));
      if (editingId === entry.id) {
        setEditingId(null);
        setForm(emptyForm);
      }
    } catch (cause) {
      setError(getErrorMessage(cause));
    }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(emptyForm);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 text-[var(--text)]">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--text-muted)]">
          Tenant workspace
        </p>
        <h1 className="mt-1 text-2xl font-extrabold">Superior</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Add information and manage your saved entries.
        </p>
      </header>

      <Card className="p-5">
        <form onSubmit={(event) => void submit(event)} className="space-y-4">
          <h2 className="font-semibold">
            {editingId ? 'Edit entry' : 'Add an entry'}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">
              Title
              <input
                required
                maxLength={120}
                value={form.title}
                onChange={(event) =>
                  setForm((current) => ({ ...current, title: event.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
                placeholder="For example, Apartment viewing notes"
              />
            </label>
            <label className="text-sm font-medium">
              Category
              <input
                required
                maxLength={80}
                value={form.category}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    category: event.target.value,
                  }))
                }
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
                placeholder="Viewing, note, preference…"
              />
            </label>
          </div>
          <label className="block text-sm font-medium">
            Description
            <textarea
              required
              maxLength={2000}
              rows={4}
              value={form.description}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
              placeholder="Enter the details you want to save"
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-contrast disabled:opacity-60"
            >
              {editingId ? <Pencil size={16} /> : <Plus size={16} />}
              {saving ? 'Saving…' : editingId ? 'Save changes' : 'Save entry'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={cancelEdit}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-semibold"
              >
                <X size={16} /> Cancel
              </button>
            )}
          </div>
        </form>
      </Card>

      <section aria-labelledby="superior-entries-heading" className="space-y-3">
        <h2 id="superior-entries-heading" className="text-lg font-bold">
          Your saved entries
        </h2>
        {loading ? (
          <Card className="p-5 text-sm text-[var(--text-muted)]">
            <p role="status">Loading entries…</p>
          </Card>
        ) : error && entries.length === 0 ? (
          <Card className="p-5">
            <button
              onClick={() => void loadEntries()}
              className="text-sm font-semibold text-primary"
            >
              Retry loading
            </button>
          </Card>
        ) : entries.length === 0 ? (
          <Card className="p-8 text-center">
            <ClipboardList
              className="mx-auto mb-3 text-[var(--text-muted)]"
              size={24}
            />
            <p className="font-semibold">No entries yet</p>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Your saved entries will appear here.
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            {entries.map((entry) => (
              <Card
                key={entry.id}
                className="flex flex-col justify-between gap-4 p-4 sm:flex-row"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{entry.title}</h3>
                    <span className="rounded-full bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--text-muted)]">
                      {entry.category}
                    </span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-[var(--text-muted)]">
                    {entry.description}
                  </p>
                  <p className="mt-2 text-xs text-[var(--text-muted)]">
                    Updated {new Date(entry.updatedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => beginEdit(entry)}
                    aria-label={`Edit ${entry.title}`}
                    className="rounded-lg border border-[var(--border)] p-2 hover:bg-[var(--bg)]"
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(entry)}
                    aria-label={`Delete ${entry.title}`}
                    className="rounded-lg border border-[var(--border)] p-2 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
