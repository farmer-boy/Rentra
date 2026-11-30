import React from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import { LocationPicker, type SelectedLocation } from '../../components/LocationPicker';
import { ActionButton, Notice, ScreenHeading } from '../../components/MobileKit';
import { WorkspaceTabBar } from '../../components/WorkspaceTabBar';
import { rentraTheme as theme } from '../../theme';
import { useAuthStore } from '../../store/authStore';

const propertyTypes = ['HOUSE', 'APARTMENT', 'FLAT', 'PORTION', 'ROOM', 'HOSTEL', 'HOTEL', 'GUEST_HOUSE', 'STUDIO', 'FARMHOUSE', 'PG', 'SHARED_ROOM', 'OTHER'];
const rentalModes = ['DAILY', 'NIGHTLY', 'WEEKLY', 'MONTHLY', 'LONG_TERM'];
const furnishing = ['FURNISHED', 'SEMI_FURNISHED', 'UNFURNISHED'];
const genders = ['MALE', 'FEMALE', 'MIXED'];
const categories = ['EXTERIOR', 'MAIN_ROOM', 'KITCHEN', 'BATHROOM', 'BEDROOM', 'OTHER'];
const MIN_PHOTOS = 5;
const MAX_PHOTOS = 15;
const MAX_BYTES = 10 * 1024 * 1024;
const emptyForm = () => ({
  title: '', description: '', type: '', rentalMode: 'MONTHLY', price: '', securityDeposit: '', estimatedUtilities: '', utilitiesIncluded: false,
  bedrooms: '0', bathrooms: '1', areaSizeSqft: '', areaSizeMarla: '', floor: '', furnishedStatus: 'UNFURNISHED',
  hostelBedsPerRoom: '4', hostelGenderPolicy: '', mealsIncluded: false, country: 'Pakistan', province: '', city: '', area: '', blockSector: '', address: '', latitude: '', longitude: '', rules: '', amenities: '', evidenceUrls: '',
});
type Form = ReturnType<typeof emptyForm>;
type ExistingPhoto = { id: string; url: string; altText?: string | null; sortOrder?: number; isPrimary?: boolean };
type PhotoDraft = { uri: string; name: string; type: string; size: number; width: number; height: number; category: string };
const display = (value: string) => value.replaceAll('_', ' ').toLowerCase().replace(/^./, (letter) => letter.toUpperCase());
const imageList = (body: any): ExistingPhoto[] => Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : [];

export function LandlordPropertyEditorScreen({ navigation, route }: any) {
  const requestedId = route.params?.propertyId as string | undefined;
  const user = useAuthStore((state) => state.user);
  const setActiveWorkspace = useAuthStore((state) => state.setActiveWorkspace);
  const queryClient = useQueryClient();
  const [form, setForm] = React.useState<Form>(emptyForm);
  const [step, setStep] = React.useState(0);
  const [savedId, setSavedId] = React.useState<string | undefined>(requestedId);
  const [verificationStatus, setVerificationStatus] = React.useState<string>('UNVERIFIED');
  const [existingPhotos, setExistingPhotos] = React.useState<ExistingPhoto[]>([]);
  const [photos, setPhotos] = React.useState<PhotoDraft[]>([]);
  const [error, setError] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const propertyQuery = useQuery({ queryKey: ['mobile-property-edit', requestedId], enabled: Boolean(requestedId), queryFn: async () => { const response = await api.get(`/properties/${encodeURIComponent(requestedId!)}`); return response.data?.data ?? response.data; } });

  React.useEffect(() => {
    const property = propertyQuery.data;
    if (!property) return;
    setSavedId(property.id);
    setVerificationStatus(property.verificationStatus ?? 'UNVERIFIED');
    setExistingPhotos((property.images ?? []).map((image: any) => ({ ...image, altText: image.altText || 'OTHER' })));
    setForm({
      ...emptyForm(), title: property.title ?? '', description: property.description ?? '', type: property.propertyType ?? '', rentalMode: property.rentalMode ?? 'MONTHLY',
      price: String(property.price ?? ''), securityDeposit: property.securityDeposit == null ? '' : String(property.securityDeposit), estimatedUtilities: property.estimatedUtilities == null ? '' : String(property.estimatedUtilities),
      utilitiesIncluded: Boolean(property.utilitiesIncluded), bedrooms: String(property.bedrooms ?? 0), bathrooms: String(property.bathrooms ?? 1), areaSizeSqft: property.areaSizeSqft == null ? '' : String(property.areaSizeSqft),
      areaSizeMarla: property.areaSizeMarla == null ? '' : String(property.areaSizeMarla), floor: property.floor ?? '', furnishedStatus: property.furnishedStatus ?? 'UNFURNISHED',
      hostelBedsPerRoom: String(property.hostelBedsPerRoom ?? 4), hostelGenderPolicy: property.hostelGenderPolicy ?? '', mealsIncluded: Boolean(property.mealsIncluded),
      country: property.country ?? property.location?.parent?.parent?.parent?.name ?? 'Pakistan', province: property.location?.parent?.parent?.name ?? '', city: property.city ?? '', area: property.area ?? '',
      blockSector: '', address: property.address ?? '', latitude: property.latitude == null ? '' : String(property.latitude), longitude: property.longitude == null ? '' : String(property.longitude),
      rules: property.rules ?? '', amenities: (property.amenities ?? []).map((item: any) => item.amenity?.name ?? item.name).filter(Boolean).join(', '), evidenceUrls: '',
    });
  }, [propertyQuery.data]);

  const update = (key: keyof Form, value: string | boolean) => setForm((current) => ({ ...current, [key]: value }));
  const photoCount = existingPhotos.length + photos.length;
  const validate = (target: number, forSubmission = false) => {
    const problems: string[] = [];
    if (target === 0) {
      if (!form.title.trim()) problems.push('Enter a property title.');
      if (!form.type) problems.push('Choose a property type.');
      if (!form.rentalMode) problems.push('Choose a rental duration.');
      if (form.type === 'HOSTEL' && !form.hostelGenderPolicy) problems.push('Choose who this hostel is for.');
      if (form.type === 'HOSTEL' && Number(form.hostelBedsPerRoom) < 1) problems.push('Enter the number of beds in each hostel room.');
    }
    if (target === 1) {
      if (!form.province.trim()) problems.push('Enter the province.');
      if (!form.city.trim()) problems.push('Enter the city.');
      if (!form.area.trim()) problems.push('Enter the area or neighborhood.');
      if (!form.address.trim()) problems.push('Enter the street address.');
      if ((form.latitude.trim() === '') !== (form.longitude.trim() === '')) problems.push('Select both map coordinates or leave both blank.');
      if (form.latitude && (!Number.isFinite(Number(form.latitude)) || Number(form.latitude) < -90 || Number(form.latitude) > 90)) problems.push('Enter a valid latitude.');
      if (form.longitude && (!Number.isFinite(Number(form.longitude)) || Number(form.longitude) < -180 || Number(form.longitude) > 180)) problems.push('Enter a valid longitude.');
    }
    if (target === 2) {
      if (!/^\d+$/.test(form.price)) problems.push('Enter a whole-number rent.');
      if (form.securityDeposit && !/^\d+$/.test(form.securityDeposit)) problems.push('Enter a valid security deposit.');
      if (!/^\d+$/.test(form.bedrooms) || !/^\d+$/.test(form.bathrooms)) problems.push('Enter valid bedroom and bathroom counts.');
      if (form.areaSizeSqft && !/^\d+$/.test(form.areaSizeSqft)) problems.push('Enter the property area in square feet.');
      if (form.type === 'HOSTEL' && form.hostelGenderPolicy && !genders.includes(form.hostelGenderPolicy)) problems.push('Choose a valid hostel gender policy.');
    }
    if (target === 3) {
      if (photoCount < MIN_PHOTOS) problems.push(`Add at least ${MIN_PHOTOS} photos before continuing.`);
      if (photoCount > MAX_PHOTOS) problems.push(`A property can have at most ${MAX_PHOTOS} photos.`);
      const urls = form.evidenceUrls.split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
      if (urls.length > 10 || urls.some((value) => { try { return new URL(value).protocol !== 'https:'; } catch { return true; } })) problems.push('Use up to 10 valid HTTPS verification evidence links.');
      if (forSubmission && !urls.length) problems.push('Add at least one HTTPS evidence link before submitting for verification.');
    }
    return problems;
  };

  const goNext = () => {
    const problems = validate(step);
    if (problems.length) { setError(problems.join(' ')); return; }
    setError(''); setStep((current) => Math.min(4, current + 1));
  };

  const pickPhotos = async () => {
    const remaining = MAX_PHOTOS - photoCount;
    if (remaining <= 0) { setError(`A property can have at most ${MAX_PHOTOS} photos.`); return; }
    setError('');
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.78,
      orderedSelection: true,
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    if (result.canceled) return;
    const valid: PhotoDraft[] = [];
    for (const asset of result.assets) {
      const ext = asset.fileName?.split('.').pop()?.toLowerCase();
      const fallbackType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
      const mime = asset.mimeType || fallbackType;
      const size = asset.fileSize ?? 0;
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime) || (size > 0 && size > MAX_BYTES)) { setError('Photos must be JPG, PNG, or WebP and 10 MB or smaller.'); continue; }
      if (asset.width < 720 || asset.height < 720) { setError('Each property photo must be at least 720 × 720 pixels.'); continue; }
      valid.push({ uri: asset.uri, name: asset.fileName || `rentra-property-${Date.now()}-${valid.length + 1}.${mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg'}`, type: mime, size, width: asset.width, height: asset.height, category: 'OTHER' });
    }
    setPhotos((current) => [...current, ...valid].slice(0, Math.max(0, MAX_PHOTOS - existingPhotos.length)));
  };

  const removeExistingPhoto = async (photo: ExistingPhoto) => {
    if (photoCount <= MIN_PHOTOS) { setError(`Keep at least ${MIN_PHOTOS} photos on the property.`); return; }
    if (!savedId) return;
    try {
      await api.delete(`/properties/${encodeURIComponent(savedId)}/images/${encodeURIComponent(photo.id)}`);
      setExistingPhotos((current) => current.filter((item) => item.id !== photo.id));
      setError('');
    } catch (cause: any) { setError(cause?.response?.data?.message ?? 'This photo could not be removed.'); }
  };

  const saveProperty = async (submitForVerification: boolean) => {
    const problems = [0, 1, 2, 3].flatMap((index) => validate(index, submitForVerification && index === 3));
    if (problems.length) { setError([...new Set(problems)].join(' ')); setStep(problems.some((item) => item.toLowerCase().includes('photo') || item.toLowerCase().includes('evidence')) ? 3 : problems.some((item) => item.toLowerCase().includes('province') || item.toLowerCase().includes('city') || item.toLowerCase().includes('address') || item.toLowerCase().includes('map')) ? 1 : problems.some((item) => item.toLowerCase().includes('rent') || item.toLowerCase().includes('bedroom') || item.toLowerCase().includes('area')) ? 2 : 0); return; }
    setSaving(true); setError('');
    let propertyId = savedId;
    try {
      const payload: Record<string, unknown> = {
        title: form.title.trim(), description: form.description.trim(), type: form.type, rentalMode: form.rentalMode, price: Number(form.price),
        bedrooms: Number(form.bedrooms), bathrooms: Number(form.bathrooms), country: form.country.trim() || 'Pakistan', province: form.province.trim(), city: form.city.trim(), area: form.area.trim(), address: form.address.trim(),
        furnishedStatus: form.furnishedStatus, utilitiesIncluded: form.utilitiesIncluded,
        ...(form.securityDeposit ? { securityDeposit: Number(form.securityDeposit) } : {}),
        ...(form.estimatedUtilities ? { estimatedUtilities: Number(form.estimatedUtilities) } : {}),
        ...(form.areaSizeSqft ? { areaSizeSqft: Number(form.areaSizeSqft), areaSizeUnit: 'sqft' } : {}),
        ...(form.areaSizeMarla ? { areaSizeMarla: Number(form.areaSizeMarla), areaSizeUnit: 'marla' } : {}),
        ...(form.floor.trim() ? { floor: form.floor.trim() } : {}), ...(form.rules.trim() ? { rules: form.rules.trim() } : {}),
        ...(form.type === 'HOSTEL' ? { hostelBedsPerRoom: Number(form.hostelBedsPerRoom), hostelRentPerBed: Number(form.price), hostelGenderPolicy: form.hostelGenderPolicy, mealsIncluded: form.mealsIncluded } : {}),
        ...(form.latitude && form.longitude ? { latitude: Number(form.latitude), longitude: Number(form.longitude) } : {}),
      };
      let property: any;
      if (propertyId) property = (await api.patch(`/properties/${encodeURIComponent(propertyId)}`, payload)).data;
      else {
        property = (await api.post('/properties', payload)).data;
        propertyId = property.id;
        if (!propertyId) throw new Error('Property was saved, but Rentra did not return its reference. Refresh My properties before trying again.');
        setSavedId(propertyId);
      }
      const listingId = property.listings?.[0]?.id;
      if (listingId) await api.put(`/listings/${encodeURIComponent(listingId)}/amenities`, { amenities: form.amenities.split(',').map((value) => value.trim()).filter(Boolean) });
      if (photos.length) {
        const body = new FormData();
        photos.forEach((photo) => body.append('files', { uri: photo.uri, name: photo.name, type: photo.type } as any));
        body.append('photoCategories', JSON.stringify(photos.map((photo) => photo.category)));
        const uploaded = (await api.post(`/properties/${encodeURIComponent(propertyId!)}/images`, body, { headers: { 'Content-Type': 'multipart/form-data' } })).data;
        setExistingPhotos(imageList(uploaded));
        setPhotos([]);
      }
      if (submitForVerification) {
        if (property.verificationStatus === 'PENDING') throw new Error('A property verification submission is already pending.');
        await api.post(`/verification/properties/${encodeURIComponent(propertyId!)}`, { evidenceUrls: form.evidenceUrls.split(/\r?\n/).map((value) => value.trim()).filter(Boolean) });
        setVerificationStatus('PENDING');
      }
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['landlord-listings'] }), queryClient.invalidateQueries({ queryKey: ['mobile-resource'] }), queryClient.invalidateQueries({ queryKey: ['mobile-property-edit'] })]);
      if (user?.role !== 'ADMIN' && !user?.roles?.includes('ADMIN')) setActiveWorkspace('LANDLORD');
      Alert.alert(submitForVerification ? 'Submitted for verification' : 'Property saved', submitForVerification ? 'The property is now in the admin verification queue. Evidence links are shared with the verification reviewers.' : 'Your property details and photos were saved. Submit it for verification when ready.');
      navigation.goBack();
    } catch (cause: any) {
      setError(cause?.response?.data?.message ?? cause?.message ?? 'The property could not be saved. Please retry.');
    } finally { setSaving(false); }
  };

  const field = (label: string, key: keyof Form, options: { number?: boolean; multiline?: boolean; placeholder?: string; maxLength?: number } = {}) => <View style={styles.field} key={key}><Text style={styles.label}>{label}</Text><TextInput accessibilityLabel={label} value={String(form[key])} onChangeText={(value) => update(key, value)} placeholder={options.placeholder ?? label} placeholderTextColor={theme.colors.textSubtle} keyboardType={options.number ? 'number-pad' : 'default'} multiline={options.multiline} maxLength={options.maxLength} style={[styles.input, options.multiline && styles.multiline]} /></View>;
  const chips = (values: string[], current: string, onPick: (value: string) => void) => <View style={styles.chips}>{values.map((value) => <Pressable key={value} accessibilityRole="button" onPress={() => onPick(value)} style={[styles.chip, current === value && styles.chipSelected]}><Text style={[styles.chipText, current === value && styles.chipTextSelected]}>{display(value)}</Text></Pressable>)}</View>;
  const mapSelect = (location: SelectedLocation) => setForm((current) => ({ ...current, latitude: String(location.latitude), longitude: String(location.longitude), country: location.country || current.country, province: location.province || current.province, city: location.city || current.city, area: location.area || current.area, address: location.address || current.address }));
  const loadingEdit = Boolean(requestedId && propertyQuery.isLoading);

  return <View style={styles.frame}>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <ScreenHeading eyebrow="LANDLORD WORKSPACE" title={requestedId ? 'Edit property' : 'Add a property'} subtitle="Enter property details, choose its exact location, add at least five photos, then submit private evidence links for review." />
      {loadingEdit ? <ActivityIndicator color={theme.colors.primary} style={{ margin: 20 }} /> : null}
      {propertyQuery.isError ? <Notice title="Property details could not be loaded" message="Retry from My properties before editing." tone="error" action={{ title: 'Retry', onPress: () => void propertyQuery.refetch() }} /> : null}
      {error ? <Notice title="Please check this step" message={error} tone="error" /> : null}
      {!loadingEdit && !propertyQuery.isError ? <>
        <View style={styles.stepper}>{['Property', 'Location', 'Pricing', 'Photos', 'Review'].map((label, index) => <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected: step === index }} onPress={() => { if (index <= step) setStep(index); else { const issues = Array.from({ length: index }, (_, i) => i).flatMap((i) => validate(i)); if (!issues.length) setStep(index); else { setError(issues[0]); setStep(Math.max(0, index - 1)); } } }} style={[styles.step, step === index && styles.activeStep]}><Text style={[styles.stepText, step === index && styles.activeStepText]}>{index + 1} · {label}</Text></Pressable>)}</View>
        {step === 0 ? <View style={styles.card}>
          {field('Property title', 'title', { maxLength: 120, placeholder: 'e.g. Bright two-bedroom apartment' })}
          <Text style={styles.label}>Property type</Text>{chips(propertyTypes, form.type, (value) => update('type', value))}
          <Text style={styles.label}>Rental duration</Text>{chips(rentalModes, form.rentalMode, (value) => update('rentalMode', value))}
          {field('Description', 'description', { multiline: true, maxLength: 5000, placeholder: 'Describe the property and what makes it useful to renters.' })}
          {form.type === 'HOSTEL' ? <><Text style={styles.section}>Hostel details</Text>{field('Beds per room', 'hostelBedsPerRoom', { number: true })}<Text style={styles.label}>Hostel occupancy</Text>{chips(genders, form.hostelGenderPolicy, (value) => update('hostelGenderPolicy', value))}<View style={styles.switchRow}><Text style={styles.label}>Meals included</Text><Switch value={form.mealsIncluded} onValueChange={(value) => update('mealsIncluded', value)} trackColor={{ true: theme.colors.green }} /></View></> : null}
        </View> : null}
        {step === 1 ? <View style={styles.card}>
          <LocationPicker latitude={form.latitude ? Number(form.latitude) : undefined} longitude={form.longitude ? Number(form.longitude) : undefined} onSelect={mapSelect} />
          {field('Country', 'country')}{field('Province', 'province')}{field('City', 'city')}{field('Area or neighborhood', 'area')}{field('Block or sector (optional)', 'blockSector')}{field('Street address', 'address')}
        </View> : null}
        {step === 2 ? <View style={styles.card}>
          <Text style={styles.label}>{form.type === 'HOSTEL' ? 'Monthly rent per bed (PKR)' : 'Rent (PKR)'}</Text>{field('Rent', 'price', { number: true })}
          {field('Security deposit (PKR, optional)', 'securityDeposit', { number: true })}{field('Estimated monthly utilities (PKR, optional)', 'estimatedUtilities', { number: true })}
          <View style={styles.switchRow}><Text style={styles.label}>Utilities included in rent</Text><Switch value={form.utilitiesIncluded} onValueChange={(value) => update('utilitiesIncluded', value)} trackColor={{ true: theme.colors.green }} /></View>
          {form.type !== 'HOSTEL' ? <><View style={styles.twoFields}>{field('Bedrooms', 'bedrooms', { number: true })}{field('Bathrooms', 'bathrooms', { number: true })}</View>{field('Area (sq ft)', 'areaSizeSqft', { number: true })}{field('Area (marla, optional)', 'areaSizeMarla', { number: true })}{field('Floor (optional)', 'floor')}</> : null}
          <Text style={styles.label}>Furnishing</Text>{chips(furnishing, form.furnishedStatus, (value) => update('furnishedStatus', value))}
          {field('Amenities (comma separated)', 'amenities', { placeholder: 'Wi-Fi, Parking, Kitchen, Security' })}{field('House rules (optional)', 'rules', { multiline: true, maxLength: 2000 })}
        </View> : null}
        {step === 3 ? <View style={styles.card}>
          <Text style={styles.section}>Property photos ({photoCount}/{MAX_PHOTOS})</Text><Text style={styles.hint}>Add at least {MIN_PHOTOS} JPG, PNG, or WebP photos. Each photo must be at least 720 × 720 pixels and under 10 MB. New photos stay selected until you remove them or save.</Text>
          <ActionButton title="Choose photos from phone" variant="secondary" disabled={photoCount >= MAX_PHOTOS} onPress={() => void pickPhotos()} style={styles.pickButton} />
          <View style={styles.photoGrid}>{existingPhotos.map((photo) => <View key={photo.id} style={styles.photoCard}><Image source={{ uri: photo.url }} style={styles.photo} /><Pressable accessibilityRole="button" accessibilityLabel="Remove property photo" onPress={() => void removeExistingPhoto(photo)} style={styles.removePhoto}><Text style={styles.removeText}>×</Text></Pressable><Text style={styles.photoLabel}>{display(photo.altText ?? 'OTHER')}</Text></View>)}{photos.map((photo, index) => <View key={`${photo.uri}-${index}`} style={styles.photoCard}><Image source={{ uri: photo.uri }} style={styles.photo} /><Pressable accessibilityRole="button" accessibilityLabel="Remove selected property photo" onPress={() => setPhotos((current) => current.filter((_, i) => i !== index))} style={styles.removePhoto}><Text style={styles.removeText}>×</Text></Pressable>{chips(categories, photo.category, (value) => setPhotos((current) => current.map((item, i) => i === index ? { ...item, category: value } : item)))}<Text style={styles.photoLabel}>{Math.max(1, Math.round(photo.size / 1024))} KB · {photo.width} × {photo.height}</Text></View>)}</View>
          {field('Verification evidence links (one HTTPS URL per line)', 'evidenceUrls', { multiline: true, maxLength: 2048, placeholder: 'Paste the secure document link(s) for Rentra administrators.' })}
          <Text style={styles.hint}>Evidence links are sent to Rentra’s verification endpoint and shown in the admin review workflow. They are not included in public listing data. Add at least one link to submit for verification.</Text>
        </View> : null}
        {step === 4 ? <View style={styles.card}>
          <Text style={styles.section}>Review property details</Text><Text style={styles.previewTitle}>{form.title || 'Untitled property'}</Text><Text style={styles.hint}>{display(form.type)} · {display(form.rentalMode)} · {form.area}, {form.city}</Text>
          <Text style={styles.previewRent}>Rs. {Number(form.price || 0).toLocaleString()} / {display(form.rentalMode)}</Text>
          <View style={styles.previewFacts}><Text style={styles.fact}>{form.bedrooms} bedrooms</Text><Text style={styles.fact}>{form.bathrooms} bathrooms</Text>{form.areaSizeSqft ? <Text style={styles.fact}>{Number(form.areaSizeSqft).toLocaleString()} sqft</Text> : null}</View>
          <Text style={styles.body}>{form.description || 'No description added.'}</Text>
          <Text style={styles.hint}>Location · {form.address}, {form.area}, {form.city}, {form.province}</Text>
          <View style={styles.photoGrid}>{existingPhotos.slice(0, 6).map((photo) => <Image key={photo.id} source={{ uri: photo.url }} style={styles.previewPhoto} />)}{photos.slice(0, 6).map((photo, index) => <Image key={`${photo.uri}-${index}`} source={{ uri: photo.uri }} style={styles.previewPhoto} />)}</View>
          {verificationStatus === 'PENDING' ? <Notice title="Verification is already pending" message="You can save property edits, but do not submit a second review request." /> : <Text style={styles.hint}>Submitting for verification shares only the evidence links and property details with the verification reviewers.</Text>}
        </View> : null}
        <View style={styles.actions}>
          <ActionButton title="‹ Back" variant="secondary" disabled={step === 0 || saving} onPress={() => { setError(''); setStep((current) => Math.max(0, current - 1)); }} style={styles.actionButton} />
          {step < 4 ? <ActionButton title="Continue ›" onPress={goNext} disabled={saving} style={styles.actionButton} /> : <>
            <ActionButton title={saving ? 'Saving…' : 'Save property'} variant="secondary" loading={saving} onPress={() => void saveProperty(false)} style={styles.actionButton} />
            <ActionButton title={saving ? 'Submitting…' : 'Save and submit for verification'} disabled={verificationStatus === 'PENDING'} loading={saving} onPress={() => void saveProperty(true)} style={[styles.actionButton, styles.submit]} />
          </>}
        </View>
      </> : null}
    </ScrollView>
    <WorkspaceTabBar role="LANDLORD" active="account" navigation={navigation} />
  </View>;
}

const styles = StyleSheet.create({ frame: { flex: 1, backgroundColor: theme.colors.background }, content: { padding: 16, paddingBottom: 26 }, stepper: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }, step: { paddingVertical: 8, paddingHorizontal: 9, borderRadius: 16, backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border }, activeStep: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }, stepText: { color: theme.colors.textMuted, fontSize: 10, fontWeight: '700' }, activeStepText: { color: theme.colors.white }, card: { backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border, borderRadius: 14, padding: 13, marginBottom: 11 }, field: { flex: 1, marginBottom: 10 }, label: { color: theme.colors.textMuted, fontSize: 12, fontWeight: '700', marginBottom: 6 }, input: { minHeight: 44, borderWidth: 1, borderColor: theme.colors.borderStrong, borderRadius: 9, paddingHorizontal: 11, color: theme.colors.text, backgroundColor: theme.colors.surface }, multiline: { minHeight: 90, paddingTop: 10, textAlignVertical: 'top' }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }, chip: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: 17, paddingHorizontal: 9, paddingVertical: 7, backgroundColor: theme.colors.surface }, chipSelected: { borderColor: theme.colors.primary, backgroundColor: theme.colors.primary }, chipText: { color: theme.colors.textMuted, fontSize: 10, fontWeight: '700' }, chipTextSelected: { color: theme.colors.white }, section: { color: theme.colors.text, fontSize: 15, fontWeight: '800', marginBottom: 8 }, switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 5 }, twoFields: { flexDirection: 'row', gap: 10 }, hint: { color: theme.colors.textMuted, fontSize: 11, lineHeight: 16, marginVertical: 7 }, pickButton: { marginBottom: 8 }, photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 9 }, photoCard: { width: '48%', padding: 7, borderRadius: 10, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surfaceMuted, position: 'relative' }, photo: { width: '100%', height: 112, borderRadius: 7 }, removePhoto: { position: 'absolute', top: 11, right: 11, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }, removeText: { color: theme.colors.danger, fontSize: 20, lineHeight: 23, fontWeight: '900' }, photoLabel: { color: theme.colors.textMuted, fontSize: 10, marginTop: 4 }, actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4, marginBottom: 10 }, actionButton: { flexGrow: 1, minWidth: '46%' }, submit: { backgroundColor: theme.colors.green }, previewTitle: { color: theme.colors.text, fontSize: 18, fontWeight: '800' }, previewRent: { color: theme.colors.text, fontSize: 17, fontWeight: '900', marginVertical: 8 }, previewFacts: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginVertical: 8 }, fact: { color: theme.colors.textMuted, fontSize: 11, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 14, backgroundColor: theme.colors.surfaceMuted }, body: { color: theme.colors.textMuted, fontSize: 12, lineHeight: 18, marginTop: 8 }, previewPhoto: { width: 77, height: 67, borderRadius: 7 } });
