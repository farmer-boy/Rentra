import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { aiAPI } from '../../api/ai';
import { ApiError } from '../../api/api-error';

type ToolKey = 'search' | 'recommendations' | 'copy' | 'scan' | 'rent' | 'agreement' | 'chat' | 'maintenance' | 'reviews' | 'risk';
const cards: { key: ToolKey; title: string; description: string }[] = [
  { key: 'search', title: 'Search helper', description: 'Turn a plain-language request into browse filters.' },
  { key: 'recommendations', title: 'Explain recommendations', description: 'Show why current rule-based matches fit your preferences.' },
  { key: 'copy', title: 'Listing description draft', description: 'Draft factual copy from details you provide; review before saving.' },
  { key: 'scan', title: 'Listing completeness check', description: 'Check listing fields and repeated image URLs. Photo contents are not analyzed.' },
  { key: 'rent', title: 'Rent guidance', description: 'Compare a rent against Rentra listings where enough comparable data exists.' },
  { key: 'agreement', title: 'Agreement explainer', description: 'Summarize key agreement fields in plain language.' },
  { key: 'chat', title: 'Reply draft', description: 'Create a reply suggestion. It will never be sent automatically.' },
  { key: 'maintenance', title: 'Maintenance triage', description: 'Suggest a category, urgency, and practical next steps.' },
  { key: 'reviews', title: 'Review overview', description: 'Summarize ratings and optional quick tags; review comments are excluded.' },
  { key: 'risk', title: 'Admin listing checklist', description: 'Surface metadata checks for a human moderator.' },
];

function pretty(value: unknown) {
  return JSON.stringify(value, null, 2);
}

export default function RentraAI({ admin = false }: { admin?: boolean }) {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const [selected, setSelected] = useState<ToolKey>('search');
  const [query, setQuery] = useState('');
  const [listingId, setListingId] = useState('');
  const [agreementId, setAgreementId] = useState('');
  const [conversationId, setConversationId] = useState('');
  const [intent, setIntent] = useState('');
  const [title, setTitle] = useState('');
  const [propertyType, setPropertyType] = useState('APARTMENT');
  const [area, setArea] = useState('');
  const [city, setCity] = useState('Lahore');
  const [rent, setRent] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [consented, setConsented] = useState(false);
  const [result, setResult] = useState<unknown>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const roles = user?.roles ?? (user?.role ? [user.role] : []);
  const available = cards.filter((item) => item.key !== 'risk' || admin).filter((item) => item.key !== 'copy' || admin || roles.includes('LANDLORD'));
  const run = async () => {
    if (!consented) { setError('Tick the local processing consent box first.'); return; }
    setBusy(true); setError(''); setResult(null);
    try {
      let data: unknown;
      switch (selected) {
        case 'search': data = await aiAPI.parseSearch(query); break;
        case 'recommendations': data = await aiAPI.recommendations(); break;
        case 'copy': data = await aiAPI.listingCopy({ title, type: propertyType, city, ...(area ? { area } : {}) }); break;
        case 'scan': data = admin ? await aiAPI.adminRisk(listingId) : await aiAPI.scanListing(listingId); break;
        case 'rent': data = await aiAPI.rentGuidance({ city, propertyType, ...(area ? { area } : {}), ...(rent ? { rent: Number(rent) } : {}) }); break;
        case 'agreement': data = await aiAPI.explainAgreement(agreementId); break;
        case 'chat': data = await aiAPI.draftReply(conversationId, intent); break;
        case 'maintenance': data = await aiAPI.triageMaintenance(subject, description); break;
        case 'reviews': data = await aiAPI.reviewSummary(); break;
        case 'risk': data = await aiAPI.adminRisk(listingId); break;
      }
      setResult(data);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'This local assistant could not complete the request.';
      setError(e instanceof ApiError && e.status === 404 && message.includes('/ai/')
        ? 'This backend deployment does not include the current AI routes yet. Deploy the latest backend commit, then retry.'
        : message);
    }
    finally { setBusy(false); }
  };

  const field = (label: string, value: string, set: (value: string) => void, placeholder: string, multiline = false) => (
    <label className="block text-sm text-[var(--text)]">{label}{multiline ? <textarea className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3" rows={4} value={value} onChange={(e) => set(e.target.value)} placeholder={placeholder} /> : <input className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3" value={value} onChange={(e) => set(e.target.value)} placeholder={placeholder} />}</label>
  );
  const resultRecord = result && typeof result === 'object' ? result as Record<string, unknown> : null;
  const parsedFilters = resultRecord?.filters && typeof resultRecord.filters === 'object'
    ? resultRecord.filters as Record<string, unknown>
    : null;
  const recommendationItems = Array.isArray(resultRecord?.items) ? resultRecord.items as Array<Record<string, unknown>> : [];
  const rentRange = resultRecord?.rentRange && typeof resultRecord.rentRange === 'object'
    ? resultRecord.rentRange as Record<string, unknown>
    : null;

  return <main className="mx-auto max-w-6xl space-y-5 p-5 text-[var(--text)]">
        <header><p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Rentra assistant</p><h1 className="mt-1 text-3xl font-bold">Local AI tools</h1><p className="mt-2 text-sm text-text-muted">These assistants run in Rentra’s backend with local rules. No external AI provider or separate AI service is needed.</p></header>
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm">Privacy: the selected information is processed by Rentra’s backend only for this request; no external AI provider receives it. These are explainable local rules, templates, and Rentra-data comparisons—not a generative language model. Photo pixels are not analyzed. Check suggestions before acting.</div>
    <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
      <nav className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">{available.map((card) => <button key={card.key} onClick={() => { setSelected(card.key); setResult(null); setError(''); }} className={`w-full rounded-xl px-3 py-3 text-left ${selected === card.key ? 'bg-primary text-primary-contrast' : 'hover:bg-[var(--surface-muted)]'}`}><span className="block font-semibold">{card.title}</span><span className="mt-1 block text-xs opacity-80">{card.description}</span></button>)}</nav>
      <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-xl font-semibold">{cards.find((c) => c.key === selected)?.title}</h2>
        {selected === 'search' && field('What are you looking for?', query, setQuery, '2 bedroom furnished flat in Lahore under Rs. 60,000')}
        {selected === 'copy' && <div className="grid gap-3 sm:grid-cols-2">{field('Listing title', title, setTitle, 'Bright apartment near ...')}{field('City', city, setCity, 'Lahore')}{field('Area', area, setArea, 'Gulberg')}<label className="block text-sm">Property type<select className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3" value={propertyType} onChange={(event) => setPropertyType(event.target.value)}>{['APARTMENT','FLAT','HOUSE','PORTION','ROOM','HOSTEL','STUDIO','FARMHOUSE','GUEST_HOUSE'].map((type) => <option key={type} value={type}>{type.replaceAll('_', ' ')}</option>)}</select></label></div>}
        {['scan', 'risk'].includes(selected) && field('Listing ID', listingId, setListingId, 'Paste listing ID')}
        {selected === 'rent' && <div className="grid gap-3 sm:grid-cols-2">{field('City', city, setCity, 'Lahore')}{field('Area (optional)', area, setArea, 'Gulberg')}{field('Asking rent (optional)', rent, setRent, '60000')}<label className="block text-sm">Property type<select className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3" value={propertyType} onChange={(event) => setPropertyType(event.target.value)}>{['APARTMENT','FLAT','HOUSE','PORTION','ROOM','HOSTEL','STUDIO','FARMHOUSE','GUEST_HOUSE'].map((type) => <option key={type} value={type}>{type.replaceAll('_', ' ')}</option>)}</select></label></div>}
        {selected === 'agreement' && field('Agreement ID', agreementId, setAgreementId, 'Paste agreement ID')}
        {selected === 'chat' && <div className="grid gap-3 sm:grid-cols-2">{field('Conversation ID', conversationId, setConversationId, 'Paste conversation ID')}{field('What should the reply address?', intent, setIntent, 'Arrange a property viewing')}</div>}
        {selected === 'maintenance' && <div className="space-y-3">{field('Issue title', subject, setSubject, 'Water leak in bathroom')}{field('Describe the problem', description, setDescription, 'When it started and what is affected', true)}</div>}
        {selected === 'recommendations' && <p className="text-sm text-text-muted">Uses your Rentra preferences and available published listings.</p>}
        {selected === 'reviews' && <p className="text-sm text-text-muted">Only visible verified review ratings and quick tags are summarized.</p>}
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consented} onChange={(e) => setConsented(e.target.checked)} className="mt-1" /><span>I agree to process the fields shown above with Rentra’s local assistant for this request.</span></label>
        <button disabled={busy} onClick={() => void run()} className="rounded-xl bg-primary px-5 py-3 font-semibold text-primary-contrast disabled:opacity-60">{busy ? 'Working…' : 'Get suggestion'}</button>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {result !== null && <>
          {selected === 'search' && <button type="button" onClick={() => {
          const filters = (result as { filters?: Record<string, unknown> }).filters ?? {};
          const params = new URLSearchParams();
          for (const [key, value] of Object.entries(filters)) if (value !== null && value !== undefined && value !== '' && !(Array.isArray(value) && value.length === 0)) params.set(key, Array.isArray(value) ? value.join(',') : String(value));
          navigate(`/dashboard/listings?${params.toString()}`);
          }} className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-semibold">Open browse with these filters</button>}
          {selected === 'search' && parsedFilters && <div className="rounded-xl border border-[var(--border)] p-4"><h3 className="font-semibold">Filters found</h3><dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">{Object.entries(parsedFilters).map(([key, value]) => <div key={key} className="flex justify-between gap-3 border-b border-[var(--border)] py-1"><dt className="text-text-muted">{key.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)}</dt><dd className="text-right font-medium">{value === null || value === '' || (Array.isArray(value) && value.length === 0) ? 'Not specified' : Array.isArray(value) ? value.join(', ') : String(value)}</dd></div>)}</dl><p className="mt-3 text-xs text-text-muted">{String(resultRecord?.notice ?? '')}</p></div>}
          {selected === 'rent' && <div className="rounded-xl border border-[var(--border)] p-4"><p className="text-sm">{String(resultRecord?.summary ?? '')}</p>{rentRange && <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">{[['Low', rentRange.min], ['Median', rentRange.median], ['High', rentRange.max]].map(([label, value]) => <div key={String(label)} className="rounded-lg bg-[var(--surface-muted)] p-3"><p className="text-xs text-text-muted">{String(label)}</p><p className="mt-1 font-bold">PKR {Number(value).toLocaleString()}</p></div>)}</div>}<p className="mt-3 text-xs text-text-muted">Sample size: {String(resultRecord?.sampleSize ?? 0)} · {String(resultRecord?.method ?? '')}</p></div>}
          {selected === 'recommendations' && <div className="space-y-2">{recommendationItems.length ? recommendationItems.map((item) => <article key={String(item.id)} className="rounded-xl border border-[var(--border)] p-4"><div className="flex justify-between gap-3"><h3 className="font-semibold">{String(item.title)}</h3><span className="text-sm font-bold">{item.score == null ? 'Suggested' : `${String(item.score)} / 100`}</span></div><p className="mt-1 text-sm text-text-muted">{[item.area, item.city].filter(Boolean).join(', ')} · PKR {Number(item.rent ?? 0).toLocaleString()}</p><p className="mt-2 text-xs">{String(item.reason ?? '')}</p></article>) : <p className="text-sm text-text-muted">{String(resultRecord?.notice ?? 'No matching recommendations are available.')}</p>}</div>}
          <details className="rounded-xl bg-[var(--surface-muted)] p-3"><summary className="cursor-pointer text-xs font-semibold">Technical response</summary><pre className="mt-3 max-h-[24rem] overflow-auto whitespace-pre-wrap text-xs">{pretty(result)}</pre></details>
        </>}
      </section>
    </div>
  </main>;
}
