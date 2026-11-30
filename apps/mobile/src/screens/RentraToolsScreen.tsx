import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { listingsAPI } from '../api/listings';
import { ActionButton, Notice, ScreenFrame, ScreenHeading, SurfaceCard } from '../components/MobileKit';
import { rentraTheme as theme } from '../theme';
import { useAuthStore } from '../store/authStore';

type Tool = 'search' | 'copy' | 'rent' | 'maintenance' | 'scan' | 'recommendations' | 'agreement' | 'chat' | 'reviews' | 'risk';
const toolTitles: Record<Tool, string> = { search: 'Search helper', copy: 'Listing copy', rent: 'Rent guidance', maintenance: 'Maintenance triage', scan: 'Listing scan', recommendations: 'Recommendations', agreement: 'Agreement explainer', chat: 'Reply draft', reviews: 'Review summary', risk: 'Admin risk review' };
const asArray = (body: any): any[] => Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : Array.isArray(body?.items) ? body.items : [];

export function RentraToolsScreen() {
  const user = useAuthStore((state) => state.user);
  const [tool, setTool] = React.useState<Tool>('search');
  const [consent, setConsent] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [city, setCity] = React.useState('');
  const [area, setArea] = React.useState('');
  const [rent, setRent] = React.useState('');
  const [subject, setSubject] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [propertyTitle, setPropertyTitle] = React.useState('');
  const [propertyType, setPropertyType] = React.useState('APARTMENT');
  const [amenities, setAmenities] = React.useState('');
  const [referenceId, setReferenceId] = React.useState('');
  const [intent, setIntent] = React.useState('');
  const [result, setResult] = React.useState<unknown>();
  const isAdmin = user?.roles?.includes('ADMIN') || user?.role === 'ADMIN';
  const isLandlord = user?.roles?.includes('LANDLORD') || user?.role === 'LANDLORD';
  const isTenant = user?.roles?.includes('TENANT') || user?.role === 'TENANT';
  const allowedTools = (Object.keys(toolTitles) as Tool[]).filter((key) => {
    if (isAdmin) return key === 'scan' || key === 'risk';
    if (key === 'copy') return Boolean(isLandlord && !isAdmin);
    if (key === 'risk') return false;
    if (key === 'recommendations' || key === 'maintenance') return Boolean(isTenant && !isAdmin);
    return true;
  });
  React.useEffect(() => { if (!allowedTools.includes(tool)) setTool(allowedTools[0] ?? 'search'); }, [tool, allowedTools.join('|')]);
  const choices = useQuery({
    queryKey: ['mobile-ai-choices', tool, user?.id],
    enabled: ['scan', 'risk', 'agreement', 'chat'].includes(tool),
    queryFn: async () => {
      if (tool === 'agreement') return asArray((await api.get('/agreements/my')).data);
      if (tool === 'chat') return asArray((await api.get('/conversations')).data);
      if (isAdmin) return asArray((await api.get('/admin/listings', { params: { page: 1, limit: 50 } })).data);
      if (isLandlord) return (await listingsAPI.mine()).data;
      return (await listingsAPI.search({ page: 1, limit: 50, availability: 'AVAILABLE' })).data;
    },
  });
  const action = useMutation({
    mutationFn: async () => {
      if (tool === 'search') return (await api.post('/ai/search/parse', { query: query.trim(), consent })).data;
      if (tool === 'copy') return (await api.post('/ai/listing/copy', { title: propertyTitle.trim(), type: propertyType, city: city.trim(), area: area.trim() || undefined, rent: rent ? Number(rent) : undefined, amenities: amenities.split(',').map((item) => item.trim()).filter(Boolean), consent })).data;
      if (tool === 'rent') return (await api.post('/ai/rent/guidance', { city: city.trim(), area: area.trim() || undefined, rent: rent ? Number(rent) : undefined, propertyType, consent })).data;
      if (tool === 'maintenance') return (await api.post('/ai/maintenance/triage', { subject: subject.trim(), description: description.trim(), consent })).data;
      if (tool === 'scan') return (await api.post(`/ai/listing/${encodeURIComponent(referenceId)}/scan`, { consent })).data;
      if (tool === 'risk') return (await api.post(`/ai/admin/listing/${encodeURIComponent(referenceId)}/risk`, { consent })).data;
      if (tool === 'recommendations') return (await api.post('/ai/recommendations', { consent })).data;
      if (tool === 'agreement') return (await api.post(`/ai/agreement/${encodeURIComponent(referenceId)}/explain`, { consent })).data;
      if (tool === 'chat') return (await api.post(`/ai/chat/${encodeURIComponent(referenceId)}/draft`, { intent: intent.trim() || undefined, consent })).data;
      return (await api.post('/ai/reviews/summary', { consent })).data;
    },
    onSuccess: setResult,
  });
  const allowed = consent && (tool === 'search' ? query.trim().length >= 3 : tool === 'copy' ? propertyTitle.trim().length >= 3 && city.trim().length >= 2 : tool === 'rent' ? city.trim().length >= 2 : tool === 'maintenance' ? subject.trim().length >= 4 && description.trim().length >= 10 : ['scan','risk','agreement','chat'].includes(tool) ? Boolean(referenceId) : true);
  const resultRows: Array<[string, unknown]> = result && typeof result === 'object' && !Array.isArray(result)
    ? Object.entries(result as Record<string, unknown>)
    : [['Suggestion', result]];
  const consentDescription = tool === 'chat'
    ? 'I agree that Rentra may process up to eight recent messages in this conversation with its local reply template. The draft will not be sent.'
    : tool === 'agreement'
      ? 'I agree that Rentra may process the selected agreement fields with its local explainer. This is not legal advice.'
      : tool === 'reviews'
        ? 'I agree that Rentra may summarize my published review ratings and quick tags using its local rules.'
        : tool === 'recommendations'
          ? 'I agree that Rentra may use my Rentra activity and published listing details to explain these recommendations locally.'
          : tool === 'scan' || tool === 'risk'
            ? 'I agree that Rentra may check listing fields and photo presence. Photo contents are not analyzed.'
            : 'I agree to process only the fields shown above with Rentra’s private local assistant for this request.';

  return <ScreenFrame>
    <ScreenHeading eyebrow="RENTRA ASSISTANT" title="Local AI tools" subtitle="These tools run through Rentra’s private local rules service. No hosted model or photo-content analysis is used; review suggestions before acting." />
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>{allowedTools.map((key) => <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: tool === key }} onPress={() => { setTool(key); setResult(undefined); setReferenceId(''); action.reset(); }} style={[styles.tab, tool === key && styles.activeTab]}><Text style={[styles.tabText, tool === key && styles.activeText]}>{toolTitles[key]}</Text></Pressable>)}</ScrollView>
    <SurfaceCard>
      <Text style={styles.title}>{toolTitles[tool]}</Text>
      {tool === 'search' ? <Field label="What are you looking for?" value={query} onChangeText={setQuery} placeholder="e.g. 2 bedroom home in Lahore under Rs. 50,000" multiline /> : null}
      {tool === 'copy' ? <>
        <Field label="Listing title" value={propertyTitle} onChangeText={setPropertyTitle} placeholder="e.g. Bright two-bedroom apartment" />
        <Text style={styles.label}>Property type</Text><View style={styles.typeRow}>{['APARTMENT','HOUSE','HOSTEL','ROOM','STUDIO','PORTION'].map((value)=><Pressable key={value} onPress={()=>setPropertyType(value)} style={[styles.typeChip,propertyType===value&&styles.typeChipSelected]}><Text style={[styles.typeText,propertyType===value&&styles.typeTextSelected]}>{value.replaceAll('_',' ')}</Text></Pressable>)}</View>
      </> : null}
      {tool === 'rent' ? <>
        <Field label="City" value={city} onChangeText={setCity} placeholder="Lahore" />
        <Field label="Area (optional)" value={area} onChangeText={setArea} placeholder="DHA, Gulberg…" />
        <Field label="Asking rent (optional)" value={rent} onChangeText={setRent} placeholder="50000" keyboardType="number-pad" />
        <Text style={styles.label}>Property type</Text><View style={styles.typeRow}>{['APARTMENT','HOUSE','HOSTEL','ROOM','STUDIO'].map((value)=><Pressable key={value} onPress={()=>setPropertyType(value)} style={[styles.typeChip,propertyType===value&&styles.typeChipSelected]}><Text style={[styles.typeText,propertyType===value&&styles.typeTextSelected]}>{value}</Text></Pressable>)}</View>
      </> : null}
      {tool === 'copy' ? <><Field label="City" value={city} onChangeText={setCity} placeholder="Lahore"/><Field label="Area (optional)" value={area} onChangeText={setArea} placeholder="Gulberg, DHA…"/><Field label="Rent (optional, PKR)" value={rent} onChangeText={setRent} placeholder="50000" keyboardType="number-pad"/><Field label="Amenities (comma separated)" value={amenities} onChangeText={setAmenities} placeholder="Parking, Wi-Fi, kitchen" multiline/></> : null}
      {tool === 'maintenance' ? <>
        <Field label="Issue" value={subject} onChangeText={setSubject} placeholder="Water leak" />
        <Field label="Describe the issue" value={description} onChangeText={setDescription} placeholder="Tell us what happened and where…" multiline />
      </> : null}
      {['scan','risk','agreement','chat'].includes(tool) ? <>
        <Text style={styles.label}>{tool === 'agreement' ? 'Choose your agreement' : tool === 'chat' ? 'Choose a conversation' : 'Choose a listing'}</Text>
        {choices.isLoading ? <ActivityIndicator color={theme.colors.primary}/> : null}
        {choices.isError ? <Text style={styles.errorText}>Your items could not be loaded. You can paste a reference below.</Text> : null}
        {(choices.data ?? []).slice(0, 30).map((item: any) => {
          const id = String(item.id ?? item.listingId ?? '');
          const label = tool === 'agreement' ? item.property?.title ?? item.listing?.title ?? `Agreement · ${String(item.status ?? '')}` : tool === 'chat' ? item.listing?.title ?? item.property?.title ?? item.otherParticipant?.fullName ?? 'Conversation' : item.title ?? 'Rental listing';
          const detail = tool === 'agreement' ? String(item.status ?? '') : tool === 'chat' ? item.lastMessage?.content ?? '' : [item.area,item.city,`Rs. ${Number(item.rent ?? item.price ?? 0).toLocaleString()}`].filter(Boolean).join(' · ');
          return <Pressable key={id} onPress={()=>setReferenceId(id)} style={[styles.choice,referenceId===id&&styles.choiceSelected]}><View style={styles.choiceText}><Text numberOfLines={1} style={styles.choiceTitle}>{label}</Text>{detail ? <Text numberOfLines={1} style={styles.choiceDetail}>{detail}</Text> : null}</View><Text style={styles.choiceMark}>{referenceId===id?'✓':'›'}</Text></Pressable>;
        })}
        <Field label="Or paste the reference ID" value={referenceId} onChangeText={setReferenceId} placeholder="Rentra reference ID"/>
        {tool === 'chat' ? <Field label="Reply intent (optional)" value={intent} onChangeText={setIntent} placeholder="availability, viewing, rent, document, maintenance"/> : null}
      </> : null}
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: consent }} onPress={() => setConsent((value) => !value)} style={styles.consent}><View style={[styles.checkbox, consent && styles.checked]}>{consent ? <Text style={styles.check}>✓</Text> : null}</View><Text style={styles.consentText}>{consentDescription}</Text></Pressable>
      <ActionButton title="Get suggestion" disabled={!allowed} loading={action.isPending} onPress={() => { setResult(undefined); action.mutate(); }} />
    </SurfaceCard>
    {action.isError ? <Notice title="Rentra assistant is unavailable" message={(action.error as any)?.response?.data?.message ?? 'Check the app server connection and retry.'} tone="error" action={{ title: 'Try again', onPress: () => action.mutate() }} /> : null}
    {result !== undefined ? <SurfaceCard><Text style={styles.title}>Suggestion</Text>{resultRows.map(([key, value]) => <View key={key} style={styles.resultRow}><Text style={styles.resultLabel}>{key.replace(/([A-Z])/g, ' $1').replace(/^./, (letter) => letter.toUpperCase())}</Text><Text selectable style={styles.result}>{formatSuggestion(value)}</Text></View>)}<Text style={styles.note}>This is guidance only. Check listing details and rental terms directly before deciding.</Text></SurfaceCard> : null}
  </ScreenFrame>;
}

function Field({ label, ...props }: { label: string } & React.ComponentProps<typeof TextInput>) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput {...props} placeholderTextColor={theme.colors.textSubtle} style={[styles.input, props.multiline && styles.multiline]} /></View>;
}

function formatSuggestion(value: unknown): string {
  if (value == null || value === '') return 'Not provided';
  if (Array.isArray(value)) return value.length ? value.map((item) => item && typeof item === 'object' ? Object.entries(item as Record<string, unknown>).map(([key, child]) => `${key.replace(/([A-Z])/g, ' $1')}: ${formatSuggestion(child)}`).join(' · ') : String(item)).map((item) => `• ${item}`).join('\n') : 'None';
  if (typeof value === 'object') return Object.entries(value as Record<string, unknown>).map(([key, item]) => `${key.replace(/([A-Z])/g, ' $1')}: ${formatSuggestion(item)}`).join('\n');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

const styles = StyleSheet.create({ tabs: { flexDirection: 'row', gap: 6, marginBottom: 12 }, tab: { minHeight: 40, justifyContent: 'center', alignItems: 'center', borderRadius: 18, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface, paddingHorizontal: 12 }, activeTab: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }, tabText: { color: theme.colors.textMuted, textAlign: 'center', fontSize: 10, fontWeight: '700' }, activeText: { color: theme.colors.white }, title: { color: theme.colors.text, fontSize: 17, fontWeight: '800', marginBottom: 12 }, field: { marginBottom: 13 }, label: { color: theme.colors.text, fontSize: 13, fontWeight: '600', marginBottom: 6 }, input: { color: theme.colors.text, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 10, paddingHorizontal: 12, minHeight: 46, fontSize: 14 }, multiline: { minHeight: 90, textAlignVertical: 'top', paddingTop: 11 }, typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }, typeChip: { paddingHorizontal: 9, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface }, typeChipSelected: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primary }, typeText: { color: theme.colors.textMuted, fontSize: 10, fontWeight: '700' }, typeTextSelected: { color: theme.colors.white }, choice: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, marginBottom: 7, borderRadius: 10, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface }, choiceSelected: { borderColor: theme.colors.green, backgroundColor: theme.colors.greenSoft }, choiceText: { flex: 1 }, choiceTitle: { color: theme.colors.text, fontSize: 12, fontWeight: '800' }, choiceDetail: { color: theme.colors.textMuted, fontSize: 10, marginTop: 3 }, choiceMark: { color: theme.colors.green, fontSize: 18, fontWeight: '900' }, errorText: { color: theme.colors.danger, fontSize: 11, marginBottom: 8 }, consent: { flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 14 }, checkbox: { width: 21, height: 21, borderRadius: 5, borderWidth: 1, borderColor: theme.colors.borderStrong, alignItems: 'center', justifyContent: 'center' }, checked: { backgroundColor: theme.colors.green, borderColor: theme.colors.green }, check: { color: theme.colors.white, fontWeight: '800' }, consentText: { color: theme.colors.textMuted, flex: 1, fontSize: 12, lineHeight: 17 }, resultRow: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: theme.colors.border }, resultLabel: { color: theme.colors.textMuted, fontSize: 11, fontWeight: '800', textTransform: 'capitalize', marginBottom: 3 }, result: { color: theme.colors.text, fontSize: 13, lineHeight: 19 }, note: { color: theme.colors.textSubtle, fontSize: 11, lineHeight: 16, marginTop: 12 } });
