import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ImagePlus,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { listingsAPI } from '../../api/listings';
import { fairRentEstimateAPI } from '../../api/fairRentEstimate';
import { propertiesAPI, type PropertyRecord } from '../../api/properties';
import { toApiError } from '../../api/api-error';
import { verificationAPI } from '../../api/verification';
import Card from '../../components/ui/Card';
import { useAuthStore } from '../../store/authStore';
import {
  AREA_UNITS,
  convertAreaToSquareFeet,
  getAreaUnit,
} from '../../utils/areaUnits';
import PropertyLocationPicker from '../../components/maps/PropertyLocationPicker';

const PROPERTY_TYPES = [
  ['HOUSE', 'House'],
  ['APARTMENT', 'Apartment'],
  ['FLAT', 'Flat'],
  ['PORTION', 'Portion'],
  ['ROOM', 'Room'],
  ['HOSTEL', 'Hostel'],
  ['HOTEL', 'Hotel'],
  ['GUEST_HOUSE', 'Guest house'],
  ['RESORT', 'Resort'],
  ['STUDIO', 'Studio'],
  ['FARMHOUSE', 'Farmhouse'],
  ['PG', 'PG / Paying guest'],
  ['SHARED_ROOM', 'Shared room'],
  ['OTHER', 'Other'],
] as const;

const RENTAL_MODES = [
  'DAILY',
  'NIGHTLY',
  'WEEKLY',
  'MONTHLY',
  'LONG_TERM',
] as const;
const AMENITY_SUGGESTIONS = [
  'Wi-Fi',
  'Parking',
  'Air conditioning',
  'Kitchen',
  'Heating',
  'Laundry',
  'Security',
];
const LANDMARK_CATEGORIES = [
  ['SCHOOL', 'School / university'],
  ['HOSPITAL', 'Hospital / clinic'],
  ['PHARMACY', 'Pharmacy'],
  ['GROCERY', 'Grocery / market'],
  ['SHOPPING', 'Shopping centre'],
  ['PUBLIC_TRANSPORT', 'Public transport'],
  ['MOSQUE', 'Mosque'],
  ['PARK', 'Park'],
  ['BANK', 'Bank / ATM'],
  ['OTHER', 'Other'],
] as const;
type NearbyLandmark = { category: string; name: string; distanceKm: string };
const STEPS = ['Property', 'Location', 'Pricing', 'Facilities', 'Preview'];
const MIN_IMAGES = 5;
const MAX_IMAGES = 15;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const PHOTO_CATEGORIES = [
  ['EXTERIOR', 'Exterior'],
  ['MAIN_ROOM', 'Main room'],
  ['KITCHEN', 'Kitchen'],
  ['BATHROOM', 'Bathroom'],
  ['BEDROOM', 'Bedroom'],
  ['OTHER', 'Other'],
] as const;
const fileKey = (file: File) =>
  `${file.name}:${file.size}:${file.lastModified}`;

interface PropertyForm {
  title: string;
  description: string;
  type: string;
  rentalMode: string;
  price: string;
  securityDeposit: string;
  estimatedUtilities: string;
  utilitiesIncluded: boolean;
  bedrooms: string;
  bathrooms: string;
  areaSize: string;
  areaSizeUnit: string;
  floor: string;
  hostelBedsPerRoom: string;
  hostelRoomCount: string;
  hostelInitiallyOccupiedBeds: string;
  hotelStarRating: string;
  hotelTotalFloors: string;
  hotelRoomCount: string;
  hotelFloorRoomTotals: Record<string, string>;
  hotelCheckInTime: string;
  hotelCheckOutTime: string;
  hotelFacilities: string[];
  hotelRoomTypes: HotelRoomTypeForm[];
  hostelGenderPolicy: string;
  mealsIncluded: boolean;
  hostelWifiIncluded: boolean;
  hostelLaundryIncluded: boolean;
  hostelElectricityIncluded: boolean;
  hostelSecurityIncluded: boolean;
  furnishedStatus: string;
  country: string;
  province: string;
  city: string;
  area: string;
  blockSector: string;
  address: string;
  latitude: string;
  longitude: string;
  rules: string;
  amenities: string;
  nearbyLandmarks: NearbyLandmark[];
}

interface HotelRoomTypeForm {
  id?: string;
  floor: string;
  floorRoomCounts?: Record<string, string>;
  name: string;
  bedType: string;
  category: string;
  attachedBathroom: boolean;
  capacity: string;
  amenities: string[];
  mealPlan: string;
  price: string;
  numberOfRooms: string;
}

interface ExistingImage {
  id: string;
  url: string;
  altText?: string | null;
  sortOrder?: number;
  isPrimary?: boolean;
}

interface EditableProperty extends PropertyRecord {
  ownerId?: string;
  description?: string | null;
  rentalMode?: string;
  securityDeposit?: number | null;
  estimatedUtilities?: number | null;
  utilitiesIncluded?: boolean | null;
  bathrooms?: number;
  areaSizeSqft?: number | null;
  areaSizeMarla?: number | null;
  areaSizeUnit?: string | null;
  floor?: string | null;
  hostelBedsPerRoom?: number | null;
  hotel?: {
    starRating?: number | null;
    totalFloors?: number | null;
    checkInTime?: string | null;
    checkOutTime?: string | null;
    facilities?: string[];
    rooms?: Array<{ capacity?: number | null }>;
    roomTypes?: Array<{
      id: string;
      name: string;
      bedType: string;
      category: string;
      attachedBathroom: boolean;
      floors: string[];
      capacity: number;
      price: number;
      mealPlan: string;
      amenities: string[];
      numberOfRooms: number;
      rooms?: Array<{ floor: string | null }>;
    }>;
  } | null;
  hostelGenderPolicy?: string | null;
  mealsIncluded?: boolean;
  furnishedStatus?: string;
  rules?: string | null;
  images?: ExistingImage[];
  amenities?: Array<{ amenity?: { name?: string } }>;
  location?: {
    parent?: {
      name?: string;
      parent?: { name?: string; parent?: { name?: string } | null } | null;
    } | null;
  } | null;
  listings?: Array<{
    id: string;
    publicationStatus?: string;
    roomCount?: number;
    hostelDetails?: {
      wifiIncluded?: boolean;
      laundryIncluded?: boolean;
      electricityIncluded?: boolean;
      securityIncluded?: boolean;
    } | null;
  }>;
  nearbyLandmarks?: NearbyLandmark[] | null;
}

const emptyForm = (): PropertyForm => ({
  title: '',
  description: '',
  type: '',
  rentalMode: 'MONTHLY',
  price: '',
  securityDeposit: '',
  estimatedUtilities: '',
  utilitiesIncluded: false,
  bedrooms: '0',
  bathrooms: '1',
  areaSize: '',
  areaSizeUnit: 'sqft',
  floor: '',
  hostelBedsPerRoom: '4',
  hostelRoomCount: '1',
  hostelInitiallyOccupiedBeds: '0',
  hotelStarRating: '',
  hotelTotalFloors: '1',
  hotelRoomCount: '1',
  hotelFloorRoomTotals: { 'Floor 1': '1' },
  hotelCheckInTime: '14:00',
  hotelCheckOutTime: '11:00',
  hotelFacilities: [],
  hotelRoomTypes: [
    {
      floor: 'Floor 1',
      name: '',
      bedType: 'DOUBLE',
      category: 'STANDARD',
      attachedBathroom: true,
      capacity: '2',
      amenities: [],
      mealPlan: 'ROOM_ONLY',
      price: '',
      numberOfRooms: '1',
    },
  ],
  hostelGenderPolicy: '',
  mealsIncluded: false,
  hostelWifiIncluded: false,
  hostelLaundryIncluded: false,
  hostelElectricityIncluded: false,
  hostelSecurityIncluded: false,
  furnishedStatus: 'UNFURNISHED',
  country: 'Pakistan',
  province: '',
  city: '',
  area: '',
  blockSector: '',
  address: '',
  latitude: '',
  longitude: '',
  rules: '',
  amenities: '',
  nearbyLandmarks: [],
});

const inputClass =
  'mt-1 w-full rounded-lg border border-gray-300 bg-surface px-3 py-2 text-sm text-gray-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20   ';

const hotelFloorLabels = (count: number) =>
  Array.from(
    { length: Math.max(0, Math.min(100, count)) },
    (_, index) => `Floor ${index + 1}`,
  );

const roomTypeRoomCount = (roomType: HotelRoomTypeForm) =>
  Number(roomType.numberOfRooms) || 0;

const normalizeHotelFloor = (
  value: string | null | undefined,
  totalFloors: number,
) => {
  const parsed = Number(value?.match(/\d+/)?.[0] ?? 1);
  return `Floor ${Math.min(Math.max(parsed, 1), Math.max(1, totalFloors))}`;
};

const statusLabel = (status?: string) =>
  status?.replaceAll('_', ' ') || 'Status unavailable';

const toForm = (property: EditableProperty): PropertyForm => ({
  title: property.title ?? '',
  description: property.description ?? '',
  type: property.propertyType ?? '',
  rentalMode: property.rentalMode ?? 'MONTHLY',
  price: String(property.price ?? ''),
  securityDeposit:
    property.securityDeposit == null ? '' : String(property.securityDeposit),
  estimatedUtilities:
    property.estimatedUtilities == null
      ? ''
      : String(property.estimatedUtilities),
  utilitiesIncluded: Boolean(property.utilitiesIncluded),
  bedrooms: String(property.bedrooms ?? 0),
  bathrooms: String(property.bathrooms ?? 1),
  areaSize:
    property.areaSizeUnit?.startsWith('marla') && property.areaSizeMarla != null
      ? String(property.areaSizeMarla)
      : property.areaSizeSqft == null
        ? ''
        : String(property.areaSizeSqft),
  areaSizeUnit: property.areaSizeUnit ?? 'sqft',
  floor: String(property.floor ?? ''),
  hostelBedsPerRoom: String(property.hostelBedsPerRoom ?? 4),
  hostelRoomCount: String(Math.max(1, property.listings?.[0]?.roomCount ?? 1)),
  hostelInitiallyOccupiedBeds: '0',
  hotelStarRating:
    property.hotel?.starRating == null ? '' : String(property.hotel.starRating),
  hotelTotalFloors: String(property.hotel?.totalFloors ?? 1),
  hotelRoomCount: String(
    property.hotel?.roomTypes?.reduce(
      (sum, roomType) => sum + roomType.numberOfRooms,
      0,
    ) ??
      property.hotel?.rooms?.length ??
      1,
  ),
  hotelFloorRoomTotals: (() => {
    const floorCount = property.hotel?.totalFloors ?? 1;
    const totals = Object.fromEntries(
      hotelFloorLabels(floorCount).map((floor) => [floor, 0]),
    ) as Record<string, number>;
    let observedRooms = 0;
    for (const roomType of property.hotel?.roomTypes ?? []) {
      for (const room of roomType.rooms ?? []) {
        const parsed = Number(room.floor?.match(/\d+/)?.[0] ?? 1);
        const floor = `Floor ${Math.min(Math.max(parsed, 1), floorCount)}`;
        totals[floor] = (totals[floor] ?? 0) + 1;
        observedRooms += 1;
      }
    }
    if (
      !observedRooms &&
      (property.hotel?.roomTypes?.reduce(
        (sum, item) => sum + item.numberOfRooms,
        0,
      ) ?? 0) > 0
    ) {
      totals['Floor 1'] =
        property.hotel?.roomTypes?.reduce(
          (sum, item) => sum + item.numberOfRooms,
          0,
        ) ?? 0;
    }
    return Object.fromEntries(
      Object.entries(totals).map(([floor, count]) => [floor, String(count)]),
    );
  })(),
  hotelCheckInTime: property.hotel?.checkInTime ?? '14:00',
  hotelCheckOutTime: property.hotel?.checkOutTime ?? '11:00',
  hotelFacilities: property.hotel?.facilities ?? [],
  hotelRoomTypes: property.hotel?.roomTypes?.length
    ? property.hotel.roomTypes.flatMap((roomType) => {
        const floorCounts = new Map<string, number>();
        for (const room of roomType.rooms ?? []) {
          const floor = normalizeHotelFloor(
            room.floor,
            property.hotel?.totalFloors ?? 1,
          );
          floorCounts.set(floor, (floorCounts.get(floor) ?? 0) + 1);
        }
        if (!floorCounts.size) {
          const floor = normalizeHotelFloor(
            roomType.floors?.[0],
            property.hotel?.totalFloors ?? 1,
          );
          floorCounts.set(floor, roomType.numberOfRooms);
        }
        return [...floorCounts.entries()].map(([floor, count], index) => ({
          ...(index === 0 && { id: roomType.id }),
          floor,
          name: '',
          bedType: roomType.bedType,
          category: roomType.category,
          attachedBathroom: roomType.attachedBathroom,
          capacity: String(roomType.capacity),
          price: String(roomType.price),
          mealPlan: roomType.mealPlan,
          amenities: roomType.amenities ?? [],
          numberOfRooms: String(count),
        }));
      })
    : [
        {
          floor: 'Floor 1',
          name: '',
          bedType: 'DOUBLE',
          category: 'STANDARD',
          attachedBathroom: true,
          capacity: String(
            Math.max(1, property.hotel?.rooms?.[0]?.capacity ?? 2),
          ),
          amenities: [],
          mealPlan: 'ROOM_ONLY',
          price: String(property.price ?? ''),
          numberOfRooms: String(
            Math.max(1, property.hotel?.rooms?.length ?? 1),
          ),
        },
      ],
  hostelGenderPolicy: String(property.hostelGenderPolicy ?? ''),
  mealsIncluded: Boolean(property.mealsIncluded),
  hostelWifiIncluded: Boolean(
    property.listings?.[0]?.hostelDetails?.wifiIncluded,
  ),
  hostelLaundryIncluded: Boolean(
    property.listings?.[0]?.hostelDetails?.laundryIncluded,
  ),
  hostelElectricityIncluded: Boolean(
    property.listings?.[0]?.hostelDetails?.electricityIncluded,
  ),
  hostelSecurityIncluded: Boolean(
    property.listings?.[0]?.hostelDetails?.securityIncluded,
  ),
  furnishedStatus: property.furnishedStatus ?? 'UNFURNISHED',
  country:
    (typeof property.country === 'string' ? property.country : null) ??
    property.location?.parent?.parent?.parent?.name ??
    'Pakistan',
  province: property.location?.parent?.parent?.name ?? '',
  city: property.city ?? '',
  area: property.area ?? '',
  blockSector: '',
  address: property.address ?? '',
  latitude: property.latitude == null ? '' : String(property.latitude),
  longitude: property.longitude == null ? '' : String(property.longitude),
  rules: property.rules ?? '',
  amenities:
    property.amenities
      ?.map((item) => item.amenity?.name)
      .filter(Boolean)
      .join(', ') ?? '',
  nearbyLandmarks: Array.isArray(property.nearbyLandmarks)
    ? property.nearbyLandmarks.map((item) => ({
        category: item.category,
        name: item.name,
        distanceKm: item.distanceKm == null ? '' : String(item.distanceKm),
      }))
    : [],
});

export default function LandlordPostProperty() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const propertyId = searchParams.get('propertyId');
  const [form, setForm] = useState<PropertyForm>(emptyForm);
  const [step, setStep] = useState(0);
  const [files, setFiles] = useState<File[]>([]);
  const [verificationFiles, setVerificationFiles] = useState<
    Record<string, File>
  >({});
  const [verificationIsOwner, setVerificationIsOwner] = useState(true);
  const [photoTags, setPhotoTags] = useState<Record<string, string>>({});
  const [existingImages, setExistingImages] = useState<ExistingImage[]>([]);
  const [initialImages, setInitialImages] = useState<ExistingImage[]>([]);
  const [propertyStatus, setPropertyStatus] = useState<string>();
  const [verificationStatus, setVerificationStatus] = useState<string>();
  const [publicationStatus, setPublicationStatus] = useState<string>();
  const [initialHotelRoomTypes, setInitialHotelRoomTypes] = useState<
    HotelRoomTypeForm[]
  >([]);
  const [loading, setLoading] = useState(Boolean(propertyId));
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [draftError, setDraftError] = useState('');
  const [draftReady, setDraftReady] = useState(false);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [suggestedRent, setSuggestedRent] = useState<number | null>(null);
  const [rentEstimateLoading, setRentEstimateLoading] = useState(false);
  const [rentEstimateError, setRentEstimateError] = useState('');
  const submitLock = useRef(false);

  const draftKey = `rentra:landlord-property-draft:${user?.id ?? 'unknown'}:${propertyId ?? 'new'}`;

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setImageUrls(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  useEffect(() => {
    let active = true;
    setLoading(Boolean(propertyId));
    setInitialHotelRoomTypes([]);
    setDraftReady(false);
    setDraftError('');

    const restore = async () => {
      if (propertyId) {
        try {
          const property =
            await propertiesAPI.details<EditableProperty>(propertyId);
          if (!active) return;
          setForm(toForm(property));
          setInitialHotelRoomTypes(toForm(property).hotelRoomTypes);
          const normalizedImages = (property.images ?? []).map((image) => ({
            ...image,
            altText: PHOTO_CATEGORIES.some(([value]) => value === image.altText)
              ? image.altText
              : 'OTHER',
          }));
          setExistingImages(normalizedImages);
          setInitialImages(property.images ?? []);
          setPropertyStatus(property.status);
          setVerificationStatus(property.verificationStatus);
          setPublicationStatus(property.listings?.[0]?.publicationStatus);
        } catch (cause) {
          if (active)
            setSubmitError(
              toApiError(cause).message ||
                'Property details could not be loaded.',
            );
        } finally {
          if (active) {
            setLoading(false);
            setDraftReady(true);
          }
        }
        return;
      }

      try {
        const savedDraft = localStorage.getItem(draftKey);
        if (savedDraft) {
          const parsed: unknown = JSON.parse(savedDraft);
          if (parsed && typeof parsed === 'object') {
            const values = parsed as Record<string, unknown>;
            const defaults = emptyForm();
            const restored = Object.assign(
              defaults,
              Object.fromEntries(
                Object.keys(defaults).map((key) => [
                  key,
                  typeof values[key] === 'string' || Array.isArray(values[key])
                    ? values[key]
                    : defaults[key as keyof PropertyForm],
                ]),
              ),
            );
            if (
              typeof values.areaSize !== 'string' &&
              typeof values.areaSizeSqft === 'string'
            ) {
              restored.areaSize = values.areaSizeSqft;
              restored.areaSizeUnit = 'sqft';
            }
            const draftFloors = hotelFloorLabels(
              Number(restored.hotelTotalFloors) || 1,
            );
            restored.hotelRoomTypes = restored.hotelRoomTypes.flatMap(
              (roomType) => {
                if (roomType.floor)
                  return [
                    {
                      ...roomType,
                      floor: normalizeHotelFloor(
                        roomType.floor,
                        draftFloors.length,
                      ),
                    },
                  ];
                const counts =
                  roomType.floorRoomCounts &&
                  Object.keys(roomType.floorRoomCounts).length
                    ? roomType.floorRoomCounts
                    : {
                        [draftFloors[0]]: String(
                          Math.max(0, Number(roomType.numberOfRooms) || 0),
                        ),
                      };
                const populatedFloors = draftFloors.filter(
                  (floor) => Number(counts[floor]) > 0,
                );
                return (
                  populatedFloors.length ? populatedFloors : [draftFloors[0]]
                ).map((floor, index) => ({
                  ...roomType,
                  ...(index === 0 && roomType.id
                    ? { id: roomType.id }
                    : { id: undefined }),
                  floor,
                  numberOfRooms: String(Number(counts[floor]) || 0),
                }));
              },
            );
            const savedFloorTotals =
              values.hotelFloorRoomTotals &&
              typeof values.hotelFloorRoomTotals === 'object'
                ? (values.hotelFloorRoomTotals as Record<string, unknown>)
                : {};
            const hasCompleteFloorTotals = draftFloors.every(
              (floor) => typeof savedFloorTotals[floor] === 'string',
            );
            restored.hotelFloorRoomTotals = Object.fromEntries(
              draftFloors.map((floor) => [
                floor,
                hasCompleteFloorTotals
                  ? (savedFloorTotals[floor] as string)
                  : String(
                      restored.hotelRoomTypes
                        .filter((roomType) => roomType.floor === floor)
                        .reduce(
                          (sum, roomType) => sum + roomTypeRoomCount(roomType),
                          0,
                        ),
                    ),
              ]),
            );
            restored.hotelRoomCount = String(
              draftFloors.reduce(
                (sum, floor) =>
                  sum + (Number(restored.hotelFloorRoomTotals[floor]) || 0),
                0,
              ),
            );
            setForm(restored);
          }
        }
      } catch {
        setDraftError('The saved draft could not be read from this browser.');
      } finally {
        if (active) {
          setLoading(false);
          setDraftReady(true);
        }
      }
    };

    void restore();
    return () => {
      active = false;
    };
  }, [draftKey, propertyId]);

  useEffect(() => {
    if (!draftReady || propertyId) return;
    try {
      localStorage.setItem(draftKey, JSON.stringify(form));
    } catch {
      setDraftError(
        'This browser could not save the draft. You can continue, but it may not be recoverable after closing the tab.',
      );
    }
  }, [draftKey, draftReady, form, propertyId]);

  useEffect(() => {
    const size = Number(form.areaSize);
    const sizeMarla = convertAreaToSquareFeet(size, form.areaSizeUnit) / 272.25;
    const bedrooms = Number(form.bedrooms);
    const bathrooms = Number(form.bathrooms);
    const supportedPeriod = ['MONTHLY', 'LONG_TERM'].includes(form.rentalMode);
    if (
      !supportedPeriod ||
      !form.city.trim() ||
      !form.area.trim() ||
      !Number.isFinite(sizeMarla) ||
      sizeMarla <= 0 ||
      !Number.isInteger(bedrooms) ||
      bedrooms < 0 ||
      !Number.isInteger(bathrooms) ||
      bathrooms < 0
    ) {
      setSuggestedRent(null);
      setRentEstimateError('');
      setRentEstimateLoading(false);
      return;
    }

    let active = true;
    const timer = window.setTimeout(() => {
      setRentEstimateLoading(true);
      setRentEstimateError('');
      void fairRentEstimateAPI
        .estimate({
          city: form.city.trim(),
          area: form.area.trim(),
          bedrooms,
          bathrooms,
          sizeMarla,
          furnished: form.furnishedStatus === 'FURNISHED',
          propertyType: form.type,
          ...(Number(form.price) > 0 && { listedRent: Number(form.price) }),
        })
        .then((result) => {
          if (active) setSuggestedRent(result.fair_rent);
        })
        .catch(() => {
          if (active) {
            setSuggestedRent(null);
            setRentEstimateError('Rent suggestion is temporarily unavailable.');
          }
        })
        .finally(() => {
          if (active) setRentEstimateLoading(false);
        });
    }, 500);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    form.area,
    form.areaSize,
    form.areaSizeUnit,
    form.bathrooms,
    form.bedrooms,
    form.city,
    form.furnishedStatus,
    form.price,
    form.rentalMode,
    form.type,
  ]);

  const previewImages = useMemo(
    () => [...existingImages.map((image) => image.url), ...imageUrls],
    [existingImages, imageUrls],
  );

  const validationErrors = (targetStep = step) => {
    const errors: string[] = [];
    const price = Number(form.price);
    const deposit = Number(form.securityDeposit);
    const usesHotelInventory = ['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(
      form.type,
    );
    if (targetStep === 0) {
      if (!form.title.trim()) errors.push('property title');
      if (!form.type) errors.push('property type');
      if (!form.description.trim()) errors.push('description');
      if (
        form.type !== 'HOSTEL' &&
        !['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(form.type) &&
        (!Number.isInteger(Number(form.bedrooms)) || Number(form.bedrooms) < 0)
      )
        errors.push('bedrooms');
      if (
        form.type !== 'HOSTEL' &&
        !['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(form.type) &&
        (!Number.isInteger(Number(form.bathrooms)) ||
          Number(form.bathrooms) < 0)
      )
        errors.push('bathrooms');
      if (
        form.type === 'HOSTEL' &&
        (!Number.isInteger(Number(form.hostelBedsPerRoom)) ||
          Number(form.hostelBedsPerRoom) < 1)
      )
        errors.push('beds per room');
      if (
        form.type === 'HOSTEL' &&
        (!Number.isInteger(Number(form.hostelRoomCount)) ||
          Number(form.hostelRoomCount) < 1 ||
          Number(form.hostelRoomCount) * Number(form.hostelBedsPerRoom) > 1000)
      )
        errors.push('hostel room count or total bed count (maximum 1,000)');
      if (
        form.type === 'HOSTEL' &&
        (!Number.isInteger(Number(form.hostelInitiallyOccupiedBeds)) ||
          Number(form.hostelInitiallyOccupiedBeds) < 0 ||
          Number(form.hostelInitiallyOccupiedBeds) >
            Number(form.hostelRoomCount) * Number(form.hostelBedsPerRoom))
      )
        errors.push('occupied bed count');
      if (form.type === 'HOSTEL' && !form.hostelGenderPolicy)
        errors.push('hostel gender policy');
      if (['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(form.type)) {
        const floorCount = Number(form.hotelTotalFloors);
        const floors = hotelFloorLabels(floorCount);
        const assignedRoomCount = form.hotelRoomTypes.reduce(
          (sum, roomType) => sum + roomTypeRoomCount(roomType),
          0,
        );
        const floorTargetTotal = floors.reduce(
          (sum, floor) => sum + (Number(form.hotelFloorRoomTotals[floor]) || 0),
          0,
        );
        if (!Number.isInteger(floorCount) || floorCount < 1 || floorCount > 100)
          errors.push('a total floor count from 1 to 100');
        if (
          form.hotelRoomTypes.some(
            (roomType) =>
              roomTypeRoomCount(roomType) > 0 &&
              !floors.includes(roomType.floor),
          )
        )
          errors.push(
            'move room assignments from floors above the selected total floor count',
          );
        if (
          Object.entries(form.hotelFloorRoomTotals).some(
            ([floor, count]) => !floors.includes(floor) && Number(count) > 0,
          )
        )
          errors.push(
            'move room totals from floors above the selected total floor count',
          );
        if (
          floors.some(
            (floor) =>
              !Number.isInteger(
                Number(form.hotelFloorRoomTotals[floor] ?? 0),
              ) ||
              Number(form.hotelFloorRoomTotals[floor] ?? 0) < 0 ||
              Number(form.hotelFloorRoomTotals[floor] ?? 0) > 500,
          )
        )
          errors.push('a valid non-negative room total for each floor');
        if (
          !Number.isInteger(floorTargetTotal) ||
          floorTargetTotal < 1 ||
          floorTargetTotal > 500
        )
          errors.push(
            'a total hotel room count from 1 to 500 across all floors',
          );
        if (assignedRoomCount !== floorTargetTotal)
          errors.push(
            `room type counts must match the ${floorTargetTotal} rooms assigned to the floors (currently ${assignedRoomCount})`,
          );
        for (const floor of floors) {
          const assignedOnFloor = form.hotelRoomTypes
            .filter((roomType) => roomType.floor === floor)
            .reduce((sum, roomType) => sum + roomTypeRoomCount(roomType), 0);
          const expectedOnFloor = Number(form.hotelFloorRoomTotals[floor] ?? 0);
          if (assignedOnFloor !== expectedOnFloor)
            errors.push(
              `${floor} needs ${expectedOnFloor} assigned room(s), but its room types add up to ${assignedOnFloor}`,
            );
        }
        if (
          !form.hotelRoomTypes.some(
            (roomType) => roomTypeRoomCount(roomType) > 0,
          )
        )
          errors.push('at least one assigned hotel room type');
        if (
          form.hotelRoomTypes.some(
            (roomType) =>
              roomTypeRoomCount(roomType) > 0 &&
              (!Number.isInteger(Number(roomType.price)) ||
                Number(roomType.price) <= 0),
          )
        )
          errors.push(
            'a nightly price greater than zero for every assigned room type',
          );
        if (
          form.hotelRoomTypes.some(
            (roomType) =>
              !Number.isInteger(roomTypeRoomCount(roomType)) ||
              roomTypeRoomCount(roomType) < 0 ||
              roomTypeRoomCount(roomType) > 500,
          )
        )
          errors.push('a valid non-negative room count for each room type');
        if (
          form.hotelRoomTypes.some(
            (roomType) =>
              roomTypeRoomCount(roomType) > 0 &&
              (!Number.isInteger(Number(roomType.capacity)) ||
                Number(roomType.capacity) < 1 ||
                Number(roomType.capacity) > 20),
          )
        )
          errors.push(
            'a valid maximum guest count for every assigned room type',
          );
        if (
          form.hotelRoomTypes.some(
            (roomType) =>
              roomTypeRoomCount(roomType) > 0 &&
              (!roomType.bedType || !roomType.category || !roomType.mealPlan),
          )
        )
          errors.push(
            'bed type, category, and meal plan for every assigned room type',
          );
      }
    }
    if (targetStep === 1) {
      if (!form.country.trim()) errors.push('country');
      if (!form.province.trim()) errors.push('province');
      if (!form.city.trim()) errors.push('city');
      if (!form.area.trim()) errors.push('area / neighborhood');
      if (!form.address.trim()) errors.push('street address');
      if ((form.latitude.trim() === '') !== (form.longitude.trim() === ''))
        errors.push('both map coordinates or neither');
      if (
        form.latitude.trim() &&
        (!Number.isFinite(Number(form.latitude)) ||
          Number(form.latitude) < -90 ||
          Number(form.latitude) > 90)
      )
        errors.push('a valid map latitude');
      if (
        form.longitude.trim() &&
        (!Number.isFinite(Number(form.longitude)) ||
          Number(form.longitude) < -180 ||
          Number(form.longitude) > 180)
      )
        errors.push('a valid map longitude');
    }
    if (targetStep === 2) {
      if (!usesHotelInventory && (!Number.isInteger(price) || price < 1))
        errors.push('a whole-number rent greater than zero');
      if (form.securityDeposit && (!Number.isInteger(deposit) || deposit < 0))
        errors.push('a valid non-negative deposit');
      if (
        form.areaSize &&
        (!Number.isFinite(Number(form.areaSize)) || Number(form.areaSize) < 0)
      )
        errors.push('a valid property area');
    }
    if (targetStep === 3) {
      const count = existingImages.length + files.length;
      if (count < MIN_IMAGES)
        errors.push(`at least ${MIN_IMAGES} property photos`);
      if (count > MAX_IMAGES)
        errors.push(`no more than ${MAX_IMAGES} property photos`);
    }
    return errors;
  };

  const update = <K extends keyof PropertyForm>(
    key: K,
    value: PropertyForm[K],
  ) => {
    setForm((current) => {
      if (key === 'hotelTotalFloors') {
        const floorCount = Number(value);
        const floors = hotelFloorLabels(floorCount);
        const hasValidFloorCount =
          Number.isInteger(floorCount) && floorCount >= 1 && floorCount <= 100;
        const hotelRoomTypes = hasValidFloorCount
          ? current.hotelRoomTypes.filter((roomType) =>
              floors.includes(roomType.floor),
            )
          : current.hotelRoomTypes;
        const hotelFloorRoomTotals = hasValidFloorCount
          ? Object.fromEntries(
              floors.map((floor) => [
                floor,
                current.hotelFloorRoomTotals[floor] ?? '0',
              ]),
            )
          : { ...current.hotelFloorRoomTotals };
        for (const floor of floors)
          if (hotelFloorRoomTotals[floor] === undefined)
            hotelFloorRoomTotals[floor] = '0';
        const hotelRoomCount = floors.reduce(
          (sum, floor) => sum + (Number(hotelFloorRoomTotals[floor]) || 0),
          0,
        );
        return {
          ...current,
          hotelTotalFloors: value as string,
          hotelRoomTypes,
          hotelFloorRoomTotals,
          hotelRoomCount: String(hotelRoomCount),
        };
      }
      return {
        ...current,
        [key]: value,
        ...(key === 'type' &&
        ['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(String(value))
          ? { rentalMode: 'NIGHTLY' }
          : {}),
      };
    });
  };

  const updateHotelRoomType = (
    index: number,
    patch: Partial<HotelRoomTypeForm>,
  ) => {
    setForm((current) => {
      const hotelRoomTypes = current.hotelRoomTypes.map(
        (roomType, roomIndex) => {
          if (roomIndex !== index) return roomType;
          return { ...roomType, ...patch };
        },
      );
      const prices = hotelRoomTypes
        .filter((roomType) => roomTypeRoomCount(roomType) > 0)
        .map((roomType) => Number(roomType.price))
        .filter((price) => Number.isInteger(price) && price > 0);
      return {
        ...current,
        hotelRoomTypes,
        ...(prices.length ? { price: String(Math.min(...prices)) } : {}),
      };
    });
  };

  const updateHotelFloorRoomTotal = (floor: string, value: string) => {
    setForm((current) => {
      const hotelFloorRoomTotals = {
        ...current.hotelFloorRoomTotals,
        [floor]: value,
      };
      const hotelRoomCount = hotelFloorLabels(
        Number(current.hotelTotalFloors),
      ).reduce(
        (sum, label) => sum + (Number(hotelFloorRoomTotals[label]) || 0),
        0,
      );
      return {
        ...current,
        hotelFloorRoomTotals,
        hotelRoomCount: String(hotelRoomCount),
      };
    });
  };

  const addHotelRoomType = (floor: string) =>
    setForm((current) => ({
      ...current,
      hotelRoomTypes: [
        ...current.hotelRoomTypes,
        {
          floor,
          name: '',
          bedType: 'DOUBLE',
          category: 'STANDARD',
          attachedBathroom: true,
          capacity: '2',
          amenities: [],
          mealPlan: 'ROOM_ONLY',
          price: '',
          numberOfRooms: '0',
        },
      ],
    }));

  const removeHotelRoomType = (index: number) =>
    setForm((current) => {
      if (current.hotelRoomTypes.length <= 1) return current;
      const hotelRoomTypes = current.hotelRoomTypes.filter(
        (_, roomIndex) => roomIndex !== index,
      );
      const prices = hotelRoomTypes
        .filter((roomType) => roomTypeRoomCount(roomType) > 0)
        .map((roomType) => Number(roomType.price))
        .filter((price) => Number.isInteger(price) && price > 0);
      return {
        ...current,
        hotelRoomTypes,
        price: prices.length ? String(Math.min(...prices)) : '',
      };
    });

  const saveDraft = () => {
    if (propertyId) {
      toast(
        'Draft saving is available for new properties; existing properties save through the server.',
      );
      return;
    }
    try {
      localStorage.setItem(draftKey, JSON.stringify(form));
      toast.success('Draft saved on this device.');
      setDraftError('');
    } catch {
      setDraftError('The draft could not be saved to this browser.');
    }
  };

  const chooseFiles = async (selected: FileList | null) => {
    const picked = Array.from(selected ?? []);
    const validTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const allowed = picked.filter(
      (file) => validTypes.has(file.type) && file.size <= MAX_IMAGE_BYTES,
    );
    if (allowed.length !== picked.length) {
      toast.error('Photos must be JPG, PNG, or WebP and 10 MB or smaller.');
    }
    const dimensionChecked: File[] = [];
    for (const file of allowed) {
      try {
        const bitmap = await createImageBitmap(file);
        const largeEnough = bitmap.width >= 720 && bitmap.height >= 720;
        bitmap.close();
        if (largeEnough) dimensionChecked.push(file);
        else toast.error(`${file.name} must be at least 720 × 720 pixels.`);
      } catch {
        toast.error(`${file.name} could not be read as an image.`);
      }
    }
    const remaining = Math.max(
      0,
      MAX_IMAGES - existingImages.length - files.length,
    );
    if (dimensionChecked.length > remaining)
      toast.error(`A property can have at most ${MAX_IMAGES} photos.`);
    const next = dimensionChecked.slice(0, remaining);
    setFiles((current) => [...current, ...next]);
    setPhotoTags((current) => ({
      ...current,
      ...Object.fromEntries(next.map((file) => [fileKey(file), 'OTHER'])),
    }));
  };

  const moveImage = <T,>(
    items: T[],
    index: number,
    direction: -1 | 1,
    setItems: (next: T[]) => void,
  ) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const reordered = [...items];
    [reordered[index], reordered[target]] = [
      reordered[target],
      reordered[index],
    ];
    setItems(reordered);
  };

  const saveProperty = async (submitForVerification: boolean) => {
    if (submitLock.current) return;
    let hasPendingPropertySubmission = false;
    if (
      submitForVerification &&
      propertyId &&
      verificationStatus === 'PENDING'
    ) {
      try {
        const result = (await verificationAPI.mine()) as {
          submissions?: Array<{
            propertyId?: string | null;
            kind?: string;
            status?: string;
            evidenceCount?: number;
          }>;
        };
        hasPendingPropertySubmission = Boolean(
          result.submissions?.some(
            (submission) =>
              submission.propertyId === propertyId &&
              submission.kind === 'PROPERTY' &&
              submission.status === 'PENDING' &&
              (submission.evidenceCount ?? 0) > 0,
          ),
        );
      } catch (cause) {
        const message =
          toApiError(cause).message ||
          'Verification status could not be checked.';
        setSubmitError(message);
        toast.error(message);
        return;
      }
    }
    const errors = [
      ...validationErrors(0),
      ...validationErrors(1),
      ...validationErrors(2),
      ...validationErrors(3),
    ];
    if (submitForVerification) {
      const count = existingImages.length + files.length;
      if (count < MIN_IMAGES) errors.push(`at least ${MIN_IMAGES} photos`);
      if (count > MAX_IMAGES) errors.push(`no more than ${MAX_IMAGES} photos`);
      if (!hasPendingPropertySubmission && verificationStatus !== 'APPROVED') {
        const requiredEvidence = [
          'OWNERSHIP_PROOF',
          'UTILITY_BILL',
          ...(!verificationIsOwner
            ? ['AUTHORIZATION_LETTER', 'OWNER_CNIC']
            : []),
        ];
        const missingEvidence = requiredEvidence.filter(
          (field) => !verificationFiles[field],
        );
        if (missingEvidence.length) {
          errors.push(
            `property verification documents (${missingEvidence.join(', ')})`,
          );
        }
      }
    }
    if (errors.length) {
      const missingDetails = [...new Set(errors)];
      setSubmitError(
        `Please complete or correct: ${missingDetails.join(', ')}.`,
      );
      toast.error(`Please complete: ${missingDetails.join(', ')}.`);
      setStep(
        errors.some((item) =>
          [
            'country',
            'province',
            'city',
            'area / neighborhood',
            'street address',
          ].includes(item),
        )
          ? 1
          : errors.some(
                (item) =>
                  item.includes('rent') ||
                  item.includes('deposit') ||
                  item.includes('area'),
              )
            ? 2
            : errors.some(
                  (item) =>
                    item.includes('photos') ||
                    item.includes('verification documents'),
                )
              ? 3
              : 0,
      );
      return;
    }

    submitLock.current = true;
    setSubmitting(true);
    setSubmitError('');
    let savedProperty: EditableProperty | null = null;
    let followUpAction = 'saving property details';
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        type: form.type,
        rentalMode: ['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(form.type)
          ? 'NIGHTLY'
          : form.rentalMode,
        price: ['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(form.type)
          ? Math.min(
              ...form.hotelRoomTypes
                .filter((roomType) => roomTypeRoomCount(roomType) > 0)
                .map((roomType) => Number(roomType.price)),
            )
          : Number(form.price),
        ...(form.securityDeposit !== '' && {
          securityDeposit: Number(form.securityDeposit),
        }),
        ...(form.estimatedUtilities !== '' && {
          estimatedUtilities: Number(form.estimatedUtilities),
        }),
        utilitiesIncluded: form.utilitiesIncluded,
        bedrooms: ['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(form.type)
          ? 0
          : Number(form.bedrooms),
        bathrooms: ['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(form.type)
          ? 0
          : Number(form.bathrooms),
        ...(form.areaSize !== '' && {
          areaSizeSqft: Math.round(
            convertAreaToSquareFeet(Number(form.areaSize), form.areaSizeUnit),
          ),
          areaSizeUnit: form.areaSizeUnit,
        }),
        ...(form.areaSizeUnit.startsWith('marla') &&
          form.areaSize !== '' && { areaSizeMarla: Number(form.areaSize) }),
        ...(form.floor.trim() && { floor: form.floor.trim() }),
        ...(form.type === 'HOSTEL' && {
          hostelRentPerBed: Number(form.price),
          hostelGenderPolicy: form.hostelGenderPolicy,
          mealsIncluded: form.mealsIncluded,
          hostelWifiIncluded: form.hostelWifiIncluded,
          hostelLaundryIncluded: form.hostelLaundryIncluded,
          hostelElectricityIncluded: form.hostelElectricityIncluded,
          hostelSecurityIncluded: form.hostelSecurityIncluded,
          ...(!propertyId && {
            hostelBedsPerRoom: Number(form.hostelBedsPerRoom),
            hostelRoomCount: Number(form.hostelRoomCount),
            hostelInitiallyOccupiedBeds: Number(
              form.hostelInitiallyOccupiedBeds,
            ),
          }),
        }),
        ...(['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(form.type) && {
          hotelStarRating: form.hotelStarRating
            ? Number(form.hotelStarRating)
            : undefined,
          hotelTotalFloors: form.hotelTotalFloors
            ? Number(form.hotelTotalFloors)
            : undefined,
          hotelCheckInTime: form.hotelCheckInTime,
          hotelCheckOutTime: form.hotelCheckOutTime,
          hotelFacilities: form.hotelFacilities,
          ...(!propertyId && { hotelRoomCount: Number(form.hotelRoomCount) }),
          ...(!propertyId && {
            hotelRoomTypes: form.hotelRoomTypes
              .filter((roomType) => roomTypeRoomCount(roomType) > 0)
              .map((roomType, index) => {
                const floor = roomType.floor;
                const baseName =
                  roomType.name.trim() ||
                  `${roomType.category.replaceAll('_', ' ')} ${roomType.bedType.replaceAll('_', ' ')}`;
                const duplicateSuffix = form.hotelRoomTypes
                  .slice(0, index)
                  .filter(
                    (previous) =>
                      previous.floor === floor &&
                      (previous.name.trim() ||
                        `${previous.category.replaceAll('_', ' ')} ${previous.bedType.replaceAll('_', ' ')}`) ===
                        baseName,
                  ).length;
                return {
                  name: `${floor} ${baseName}${duplicateSuffix ? ` ${duplicateSuffix + 1}` : ''}`,
                  bedType: roomType.bedType,
                  category: roomType.category,
                  attachedBathroom: roomType.attachedBathroom,
                  floors: [floor],
                  floorRoomCounts: [
                    { floor, numberOfRooms: roomTypeRoomCount(roomType) },
                  ],
                  capacity: Number(roomType.capacity),
                  amenities: roomType.amenities,
                  mealPlan: roomType.mealPlan,
                  price: Number(roomType.price),
                  numberOfRooms: roomTypeRoomCount(roomType),
                };
              }),
          }),
        }),
        furnishedStatus: form.furnishedStatus,
        country: form.country.trim(),
        province: form.province.trim(),
        city: form.city.trim(),
        area: form.area.trim(),
        ...(form.blockSector.trim() && {
          blockSector: form.blockSector.trim(),
        }),
        address: form.address.trim(),
        ...(form.latitude.trim() &&
          form.longitude.trim() && {
            latitude: Number(form.latitude),
            longitude: Number(form.longitude),
          }),
        rules: form.rules.trim(),
        nearbyLandmarks: form.nearbyLandmarks
          .filter((landmark) => landmark.name.trim())
          .slice(0, 12)
          .map((landmark) => ({
            category: landmark.category,
            name: landmark.name.trim(),
            ...(landmark.distanceKm !== '' && {
              distanceKm: Number(landmark.distanceKm),
            }),
          })),
      };

      savedProperty = propertyId
        ? ((await propertiesAPI.update(
            propertyId,
            payload,
          )) as EditableProperty)
        : ((await propertiesAPI.create(payload)) as EditableProperty);

      if (
        propertyId &&
        ['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(form.type)
      ) {
        const roomTypeName = (roomType: HotelRoomTypeForm, index: number) => {
          const baseName =
            roomType.name.trim() ||
            `${roomType.category.replaceAll('_', ' ')} ${roomType.bedType.replaceAll('_', ' ')}`;
          const duplicates = form.hotelRoomTypes
            .slice(0, index)
            .filter(
              (previous) =>
                previous.floor === roomType.floor &&
                (previous.name.trim() ||
                  `${previous.category.replaceAll('_', ' ')} ${previous.bedType.replaceAll('_', ' ')}`) ===
                  baseName,
            ).length;
          return `${roomType.floor} ${baseName}${duplicates ? ` ${duplicates + 1}` : ''}`;
        };
        for (const [index, roomType] of form.hotelRoomTypes.entries()) {
          if (roomTypeRoomCount(roomType) === 0) continue;
          followUpAction = `saving room type ${index + 1}`;
          const body = {
            name: roomTypeName(roomType, index),
            bedType: roomType.bedType,
            category: roomType.category,
            attachedBathroom: roomType.attachedBathroom,
            floors: [roomType.floor],
            floorRoomCounts: [
              {
                floor: roomType.floor,
                numberOfRooms: roomTypeRoomCount(roomType),
              },
            ],
            capacity: Number(roomType.capacity),
            amenities: roomType.amenities,
            mealPlan: roomType.mealPlan,
            price: Number(roomType.price),
            numberOfRooms: roomTypeRoomCount(roomType),
          };
          if (roomType.id)
            await propertiesAPI.updateRoomType(roomType.id, body);
          else await propertiesAPI.createRoomType(savedProperty.id, body);
        }
        const currentIds = new Set(
          form.hotelRoomTypes.flatMap((roomType) =>
            roomType.id && roomTypeRoomCount(roomType) > 0 ? [roomType.id] : [],
          ),
        );
        for (const previous of initialHotelRoomTypes) {
          if (previous.id && !currentIds.has(previous.id))
            await propertiesAPI.deleteRoomType(previous.id);
        }
      }

      const linkedListingId = savedProperty.listings?.[0]?.id;
      if (linkedListingId) {
        followUpAction = 'saving listing facilities';
        await listingsAPI.setAmenities(
          linkedListingId,
          form.amenities
            .split(',')
            .map((value) => value.trim())
            .filter(Boolean),
        );
      } else if (form.amenities.trim()) {
        throw new Error(
          'The property was saved, but no linked listing was returned for its amenities.',
        );
      }

      const removedImages = initialImages.filter(
        (image) => !existingImages.some((current) => current.id === image.id),
      );
      followUpAction = 'updating property photos';
      await Promise.all(
        removedImages.map((image) =>
          propertiesAPI.deleteImage(savedProperty!.id, image.id),
        ),
      );
      await Promise.all(
        existingImages.map((image, index) =>
          propertiesAPI.updateImage(savedProperty!.id, image.id, {
            sortOrder: index,
            isPrimary: index === 0,
            altText: image.altText ?? undefined,
          }),
        ),
      );

      if (files.length) {
        followUpAction = `uploading ${files.length} property photo(s)`;
        const body = new FormData();
        files.forEach((file) => body.append('files', file));
        body.append(
          'photoCategories',
          JSON.stringify(
            files.map((file) => photoTags[fileKey(file)] ?? 'OTHER'),
          ),
        );
        await propertiesAPI.uploadImages(savedProperty.id, body);
      }

      if (submitForVerification && !hasPendingPropertySubmission) {
        followUpAction = 'uploading private verification documents';
        const verificationBody = new FormData();
        verificationBody.set('isOwner', String(verificationIsOwner));
        const documentTypes = [
          'OWNERSHIP_PROOF',
          'UTILITY_BILL',
          ...(!verificationIsOwner
            ? ['AUTHORIZATION_LETTER', 'OWNER_CNIC']
            : []),
        ];
        documentTypes.forEach((documentType) => {
          const document = verificationFiles[documentType];
          if (document) verificationBody.append(documentType, document);
        });
        await verificationAPI.submitProperty(
          savedProperty.id,
          verificationBody,
        );
      } else if (submitForVerification) {
        toast('A property verification submission is already pending.');
      }

      localStorage.removeItem(draftKey);
      const finalStatus =
        submitForVerification && savedProperty.verificationStatus !== 'PENDING'
          ? 'PENDING verification'
          : statusLabel(savedProperty.status);
      toast.success(
        propertyId
          ? `Property saved. Current status: ${finalStatus}.`
          : `Property created. Current status: ${finalStatus}.`,
      );
      navigate('/dashboard/properties');
    } catch (cause) {
      const message =
        toApiError(cause).message || 'The property could not be saved.';
      if (savedProperty) {
        localStorage.removeItem(draftKey);
        toast.error(
          `Property ${propertyId ? 'changes were saved' : 'was created'}, but ${followUpAction} failed: ${message}. Open it from My Properties to finish or retry.`,
        );
        navigate('/dashboard/properties');
      } else {
        setSubmitError(message);
        toast.error(message);
      }
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Card className="p-6">
        <p className="text-sm text-gray-600 ">Loading property details…</p>
      </Card>
    );
  }

  const isHotelListing = ['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(form.type);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 ">
            {propertyId ? 'Edit Property' : 'Add a Property'}
          </h1>
          <p className="mt-1 text-sm text-gray-600 ">
            Follow the steps to enter details, preview the listing, and submit
            eligible properties for verification.
          </p>
        </div>
        {!propertyId && (
          <button
            type="button"
            onClick={saveDraft}
            className="rounded-lg border px-3 py-2 text-sm font-semibold"
          >
            Save draft on this device
          </button>
        )}
      </header>

      {draftError && (
        <p
          role="status"
          className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800  "
        >
          {draftError}
        </p>
      )}
      {submitError && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-700  "
        >
          {submitError}
        </p>
      )}
      {propertyId && (
        <Card className="flex flex-wrap gap-x-6 gap-y-2 p-4 text-sm">
          <span>
            Property: <strong>{statusLabel(propertyStatus)}</strong>
          </span>
          <span>
            Verification: <strong>{statusLabel(verificationStatus)}</strong>
          </span>
          <span>
            Publication: <strong>{statusLabel(publicationStatus)}</strong>
          </span>
        </Card>
      )}

      <Card className="p-4">
        <ol
          className="grid grid-cols-2 gap-2 sm:grid-cols-5"
          aria-label="Property form progress"
        >
          {STEPS.map((label, index) => (
            <li key={label}>
              <button
                type="button"
                onClick={() => index < step && setStep(index)}
                aria-current={step === index ? 'step' : undefined}
                className={`w-full rounded-lg px-2 py-2 text-left text-xs font-semibold ${step === index ? 'bg-emerald-600 text-primary-contrast' : index < step ? 'bg-emerald-50 text-emerald-800  ' : 'bg-gray-100 text-gray-500 '}`}
              >
                <span className="mr-1">{index + 1}.</span>
                {isHotelListing && index === 2 ? 'Terms' : label}
              </button>
            </li>
          ))}
        </ol>
      </Card>

      {step === 0 && (
        <Card className="space-y-4 p-5">
          <h2 className="text-lg font-bold">Property details</h2>
          <label className="block text-sm font-medium">
            Title
            <input
              className={inputClass}
              maxLength={120}
              value={form.title}
              onChange={(event) => update('title', event.target.value)}
              required
            />
          </label>
          <label className="block text-sm font-medium">
            Property type
            <select
              className={inputClass}
              value={form.type}
              onChange={(event) => update('type', event.target.value)}
              required
            >
              <option value="">Choose a supported property type</option>
              {PROPERTY_TYPES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-4 sm:grid-cols-3">
            {form.type === 'HOSTEL' ? (
              <>
                <label className="block text-sm font-medium">
                  Number of rooms
                  <input
                    className={inputClass}
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    value={form.hostelRoomCount}
                    disabled={Boolean(propertyId)}
                    onChange={(event) =>
                      update('hostelRoomCount', event.target.value)
                    }
                  />
                </label>
                <label className="block text-sm font-medium">
                  Beds in each room
                  <input
                    className={inputClass}
                    type="number"
                    min="1"
                    max="50"
                    step="1"
                    value={form.hostelBedsPerRoom}
                    disabled={Boolean(propertyId)}
                    onChange={(event) =>
                      update('hostelBedsPerRoom', event.target.value)
                    }
                  />
                </label>
              </>
            ) : (
              !['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(form.type) && (
                <label className="block text-sm font-medium">
                  Bedrooms
                  <input
                    className={inputClass}
                    type="number"
                    min="0"
                    step="1"
                    value={form.bedrooms}
                    onChange={(event) => update('bedrooms', event.target.value)}
                  />
                </label>
              )
            )}
            {form.type !== 'HOSTEL' &&
              !['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(form.type) && (
                <label className="block text-sm font-medium">
                  Bathrooms
                  <input
                    className={inputClass}
                    type="number"
                    min="0"
                    step="1"
                    value={form.bathrooms}
                    onChange={(event) =>
                      update('bathrooms', event.target.value)
                    }
                  />
                </label>
              )}
            {form.type !== 'HOSTEL' && (
              <label className="block text-sm font-medium">
                Furnishing
                <select
                  className={inputClass}
                  value={form.furnishedStatus}
                  onChange={(event) =>
                    update('furnishedStatus', event.target.value)
                  }
                >
                  {['FURNISHED', 'SEMI_FURNISHED', 'UNFURNISHED'].map(
                    (value) => (
                      <option key={value} value={value}>
                        {statusLabel(value)}
                      </option>
                    ),
                  )}
                </select>
              </label>
            )}
            {['HOUSE', 'APARTMENT', 'FLAT', 'PORTION', 'STUDIO'].includes(
              form.type,
            ) && (
              <label className="block text-sm font-medium">
                Floor
                <input
                  className={inputClass}
                  value={form.floor}
                  onChange={(event) => update('floor', event.target.value)}
                  placeholder="Ground, 1st, upper, lower"
                />
              </label>
            )}
            {form.type === 'HOSTEL' && (
              <label className="block text-sm font-medium">
                Accommodation
                <select
                  className={inputClass}
                  value={form.hostelGenderPolicy}
                  onChange={(event) =>
                    update('hostelGenderPolicy', event.target.value)
                  }
                >
                  <option value="">Choose boys / girls / mixed</option>
                  <option value="MALE">Boys</option>
                  <option value="FEMALE">Girls</option>
                  <option value="MIXED">Mixed</option>
                </select>
              </label>
            )}
            {form.type === 'HOSTEL' && (
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={form.mealsIncluded}
                  onChange={(event) =>
                    update('mealsIncluded', event.target.checked)
                  }
                />
                Meals included
              </label>
            )}
            {form.type === 'HOSTEL' && (
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={form.hostelWifiIncluded}
                  onChange={(event) =>
                    update('hostelWifiIncluded', event.target.checked)
                  }
                />
                WiFi included
              </label>
            )}
            {form.type === 'HOSTEL' && (
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={form.hostelLaundryIncluded}
                  onChange={(event) =>
                    update('hostelLaundryIncluded', event.target.checked)
                  }
                />
                Laundry included
              </label>
            )}
            {form.type === 'HOSTEL' && (
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={form.hostelElectricityIncluded}
                  onChange={(event) =>
                    update('hostelElectricityIncluded', event.target.checked)
                  }
                />
                Electricity included
              </label>
            )}
            {form.type === 'HOSTEL' && (
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={form.hostelSecurityIncluded}
                  onChange={(event) =>
                    update('hostelSecurityIncluded', event.target.checked)
                  }
                />
                Security included
              </label>
            )}
            {form.type === 'HOSTEL' && !propertyId && (
              <label className="block text-sm font-medium">
                Beds already occupied
                <input
                  className={inputClass}
                  type="number"
                  min="0"
                  max={
                    Number(form.hostelRoomCount || 0) *
                    Number(form.hostelBedsPerRoom || 0)
                  }
                  step="1"
                  value={form.hostelInitiallyOccupiedBeds}
                  onChange={(event) =>
                    update('hostelInitiallyOccupiedBeds', event.target.value)
                  }
                />
              </label>
            )}
          </div>
          {['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(form.type) && (
            <section className="space-y-5 rounded-xl border border-border bg-surface2/40 p-4">
              <div>
                <h3 className="font-semibold">Hotel information</h3>
                <p className="mt-1 text-xs text-text-muted">
                  Set property-wide details, then define each room type and its
                  own nightly rate.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="block text-sm font-medium">
                  Star rating (optional)
                  <select
                    className={inputClass}
                    value={form.hotelStarRating}
                    onChange={(event) =>
                      update('hotelStarRating', event.target.value)
                    }
                  >
                    <option value="">Not specified</option>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} star{n > 1 ? 's' : ''}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm font-medium">
                  Total floors
                  <input
                    className={inputClass}
                    type="number"
                    min="1"
                    max="100"
                    value={form.hotelTotalFloors}
                    onChange={(event) =>
                      update('hotelTotalFloors', event.target.value)
                    }
                    placeholder="e.g. 5"
                    required
                  />
                </label>
                <label className="block text-sm font-medium">
                  Check-in time
                  <input
                    className={inputClass}
                    type="time"
                    value={form.hotelCheckInTime}
                    onChange={(event) =>
                      update('hotelCheckInTime', event.target.value)
                    }
                  />
                </label>
                <label className="block text-sm font-medium">
                  Check-out time
                  <input
                    className={inputClass}
                    type="time"
                    value={form.hotelCheckOutTime}
                    onChange={(event) =>
                      update('hotelCheckOutTime', event.target.value)
                    }
                  />
                </label>
              </div>
              <div>
                <p className="mb-2 text-sm font-medium">Hotel facilities</p>
                <div className="flex flex-wrap gap-2">
                  {[
                    'WiFi',
                    'Parking',
                    'Lift',
                    'Generator',
                    'Restaurant',
                    '24/7 Reception',
                    'CCTV',
                    'Laundry',
                    'Room Service',
                  ].map((facility) => (
                    <label
                      key={facility}
                      className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs ${form.hotelFacilities.includes(facility) ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-surface'}`}
                    >
                      <input
                        className="sr-only"
                        type="checkbox"
                        checked={form.hotelFacilities.includes(facility)}
                        onChange={(event) =>
                          update(
                            'hotelFacilities',
                            event.target.checked
                              ? [...form.hotelFacilities, facility]
                              : form.hotelFacilities.filter(
                                  (item) => item !== facility,
                                ),
                          )
                        }
                      />
                      {facility}
                    </label>
                  ))}
                </div>
              </div>
              <div className="grid gap-3 rounded-lg border border-border bg-surface p-3 sm:grid-cols-2 sm:items-end">
                <label className="block text-sm font-medium">
                  Total rooms across all floors
                  <input
                    className={`${inputClass} bg-surface2`}
                    type="number"
                    value={form.hotelRoomCount}
                    readOnly
                  />
                </label>
                <p className="text-xs text-text-muted">
                  Room totals are calculated from the floor-by-floor type counts
                  below. Each room keeps its own number, floor, and booking
                  status.
                </p>
              </div>
              <div className="space-y-4">
                <div>
                  <h3 className="font-semibold">Room types by floor</h3>
                  <p className="text-xs text-text-muted">
                    Each floor has its own room count, room type setup, and
                    nightly prices. The sum of room types must equal that
                    floor's total.
                  </p>
                </div>
                <div className="space-y-4">
                  {hotelFloorLabels(Number(form.hotelTotalFloors)).map(
                    (floor) => {
                      const floorRoomTypes = form.hotelRoomTypes
                        .map((roomType, index) => ({ roomType, index }))
                        .filter(({ roomType }) => roomType.floor === floor);
                      const assigned = floorRoomTypes.reduce(
                        (sum, { roomType }) =>
                          sum + roomTypeRoomCount(roomType),
                        0,
                      );
                      const expected = Number(
                        form.hotelFloorRoomTotals[floor] ?? 0,
                      );
                      const matches = assigned === expected;
                      return (
                        <article
                          key={floor}
                          className="space-y-4 rounded-xl border border-border bg-surface p-4"
                        >
                          <div className="grid items-end gap-3 sm:grid-cols-[1fr_200px]">
                            <div>
                              <h4 className="text-base font-semibold">
                                {floor}
                              </h4>
                              <p className="text-xs text-text-muted">
                                Add and price room types for this floor only.
                              </p>
                            </div>
                            <label className="block text-sm font-medium">
                              Total rooms on {floor}
                              <input
                                className={inputClass}
                                type="number"
                                min="0"
                                max="500"
                                step="1"
                                value={form.hotelFloorRoomTotals[floor] ?? '0'}
                                onChange={(event) =>
                                  updateHotelFloorRoomTotal(
                                    floor,
                                    event.target.value,
                                  )
                                }
                              />
                            </label>
                          </div>
                          {floorRoomTypes.map(
                            ({ roomType, index }, floorIndex) => (
                              <fieldset
                                key={
                                  roomType.id ?? `room-type-${floor}-${index}`
                                }
                                className="space-y-3 rounded-lg border border-border bg-surface2/30 p-3 sm:p-4"
                              >
                                <legend className="px-2 text-sm font-semibold">
                                  {floor} · Room type {floorIndex + 1}
                                </legend>
                                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                  <label className="block text-sm font-medium">
                                    Bed type
                                    <select
                                      className={inputClass}
                                      value={roomType.bedType}
                                      onChange={(event) =>
                                        updateHotelRoomType(index, {
                                          bedType: event.target.value,
                                        })
                                      }
                                    >
                                      {[
                                        ['SINGLE', 'Single bed'],
                                        ['DOUBLE', 'Double bed'],
                                        ['TWIN', 'Twin (2 single beds)'],
                                        ['TRIPLE', 'Triple (3 guests)'],
                                        ['FAMILY', 'Family (4+)'],
                                        ...(roomType.bedType === 'DORMITORY_BED'
                                          ? [
                                              [
                                                'DORMITORY_BED',
                                                'Dormitory bed (existing listing)',
                                              ],
                                            ]
                                          : []),
                                      ].map(([value, label]) => (
                                        <option key={value} value={value}>
                                          {label}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                  <label className="block text-sm font-medium">
                                    Category
                                    <select
                                      className={inputClass}
                                      value={roomType.category}
                                      onChange={(event) =>
                                        updateHotelRoomType(index, {
                                          category: event.target.value,
                                        })
                                      }
                                    >
                                      {[
                                        'ECONOMY',
                                        'STANDARD',
                                        'DELUXE',
                                        'EXECUTIVE',
                                        'SUITE',
                                      ].map((value) => (
                                        <option key={value} value={value}>
                                          {value.replaceAll('_', ' ')}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                  <label className="block text-sm font-medium">
                                    Max guests
                                    <input
                                      className={inputClass}
                                      type="number"
                                      min="1"
                                      max="20"
                                      value={roomType.capacity}
                                      onChange={(event) =>
                                        updateHotelRoomType(index, {
                                          capacity: event.target.value,
                                        })
                                      }
                                    />
                                  </label>
                                  <label className="block text-sm font-medium">
                                    Rooms of this type
                                    <input
                                      className={inputClass}
                                      type="number"
                                      min="0"
                                      max="500"
                                      step="1"
                                      value={roomType.numberOfRooms}
                                      onChange={(event) =>
                                        updateHotelRoomType(index, {
                                          numberOfRooms: event.target.value,
                                        })
                                      }
                                    />
                                  </label>
                                  <label className="block text-sm font-medium">
                                    Price per night (PKR)
                                    <input
                                      className={inputClass}
                                      type="number"
                                      min="1"
                                      step="1"
                                      value={roomType.price}
                                      onChange={(event) =>
                                        updateHotelRoomType(index, {
                                          price: event.target.value,
                                        })
                                      }
                                      placeholder="e.g. 6000"
                                    />
                                  </label>
                                  <label className="block text-sm font-medium">
                                    Meal plan
                                    <select
                                      className={inputClass}
                                      value={roomType.mealPlan}
                                      onChange={(event) =>
                                        updateHotelRoomType(index, {
                                          mealPlan: event.target.value,
                                        })
                                      }
                                    >
                                      <option value="ROOM_ONLY">
                                        Room only
                                      </option>
                                      <option value="BREAKFAST_INCLUDED">
                                        Breakfast included
                                      </option>
                                      <option value="FULL_BOARD">
                                        Full board
                                      </option>
                                    </select>
                                  </label>
                                  <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium">
                                    <input
                                      type="checkbox"
                                      checked={roomType.attachedBathroom}
                                      onChange={(event) =>
                                        updateHotelRoomType(index, {
                                          attachedBathroom:
                                            event.target.checked,
                                        })
                                      }
                                    />
                                    Attached bathroom
                                  </label>
                                </div>
                                <div>
                                  <p className="mb-2 text-sm font-medium">
                                    Room facilities
                                  </p>
                                  <div className="flex flex-wrap gap-x-4 gap-y-2">
                                    {[
                                      'AC',
                                      'Heater',
                                      'TV',
                                      'Balcony',
                                      'Hot Water',
                                      'Mini Fridge',
                                    ].map((facility) => (
                                      <label
                                        key={facility}
                                        className="flex items-center gap-1.5 text-xs"
                                      >
                                        <input
                                          type="checkbox"
                                          checked={roomType.amenities.includes(
                                            facility,
                                          )}
                                          onChange={(event) =>
                                            updateHotelRoomType(index, {
                                              amenities: event.target.checked
                                                ? [
                                                    ...roomType.amenities,
                                                    facility,
                                                  ]
                                                : roomType.amenities.filter(
                                                    (item) => item !== facility,
                                                  ),
                                            })
                                          }
                                        />
                                        {facility}
                                      </label>
                                    ))}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => removeHotelRoomType(index)}
                                  className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700"
                                >
                                  Delete room type
                                </button>
                              </fieldset>
                            ),
                          )}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p
                              className={`text-xs font-semibold ${matches ? 'text-emerald-700' : 'text-amber-700'}`}
                            >
                              {assigned} of {expected} rooms assigned ·{' '}
                              {matches
                                ? 'Floor totals match'
                                : 'Room type counts must match this floor total'}
                            </p>
                            <button
                              type="button"
                              onClick={() => addHotelRoomType(floor)}
                              className="rounded-lg border border-primary px-3 py-2 text-xs font-semibold text-primary"
                            >
                              + Add room type to {floor}
                            </button>
                          </div>
                        </article>
                      );
                    },
                  )}
                </div>
                <p className="text-xs text-text-muted">
                  Starting price: PKR{' '}
                  {form.hotelRoomTypes.filter(
                    (roomType) =>
                      roomTypeRoomCount(roomType) > 0 &&
                      Number(roomType.price) > 0,
                  ).length
                    ? Math.min(
                        ...form.hotelRoomTypes
                          .filter(
                            (roomType) =>
                              roomTypeRoomCount(roomType) > 0 &&
                              Number(roomType.price) > 0,
                          )
                          .map((roomType) => Number(roomType.price)),
                      ).toLocaleString()
                    : '—'}{' '}
                  per night ·{' '}
                  {form.hotelRoomTypes.reduce(
                    (sum, roomType) => sum + roomTypeRoomCount(roomType),
                    0,
                  )}{' '}
                  of {Number(form.hotelRoomCount) || 0} rooms assigned
                </p>
              </div>
            </section>
          )}
          {form.type === 'HOSTEL' && (
            <p className="rounded-lg bg-surface-2 p-3 text-sm text-text-muted">
              Total capacity:{' '}
              <strong className="text-text">
                {Number(form.hostelRoomCount || 0) *
                  Number(form.hostelBedsPerRoom || 0)}{' '}
                beds
              </strong>{' '}
              · Occupied at posting:{' '}
              <strong className="text-text">
                {propertyId
                  ? 'Manage in My Properties'
                  : Number(form.hostelInitiallyOccupiedBeds || 0)}
              </strong>{' '}
              · Free:{' '}
              <strong className="text-text">
                {propertyId
                  ? 'see inventory'
                  : Math.max(
                      0,
                      Number(form.hostelRoomCount || 0) *
                        Number(form.hostelBedsPerRoom || 0) -
                        Number(form.hostelInitiallyOccupiedBeds || 0),
                    )}
              </strong>
              . For a new hostel, the first N beds are marked occupied; adjust
              any individual bed from My Properties. Bookings keep these counts
              current.
              {propertyId
                ? ' Room and bed totals are locked when editing; manage each bed from My Properties.'
                : ''}
            </p>
          )}
          <label className="block text-sm font-medium">
            Description
            <textarea
              className={inputClass}
              maxLength={5000}
              rows={5}
              value={form.description}
              onChange={(event) => update('description', event.target.value)}
            />
          </label>
        </Card>
      )}

      {step === 1 && (
        <Card className="space-y-4 p-5">
          <h2 className="text-lg font-bold">Location</h2>
          <p className="text-sm text-gray-600 ">
            Enter the written address, then click the map to pin the exact
            property location. The pin is saved with the property.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ['country', 'Country'],
                ['province', 'Province / state'],
                ['city', 'City'],
                ['area', 'Area / neighborhood'],
                ['blockSector', 'Block / sector (optional)'],
                ['address', 'Street address'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="block text-sm font-medium">
                {label}
                <input
                  className={inputClass}
                  value={form[key]}
                  onChange={(event) => update(key, event.target.value)}
                  required={key !== 'blockSector'}
                  maxLength={key === 'address' ? 300 : undefined}
                />
              </label>
            ))}
          </div>
          <PropertyLocationPicker
            latitude={form.latitude}
            longitude={form.longitude}
            onChange={(latitude, longitude) =>
              setForm((current) => ({ ...current, latitude, longitude }))
            }
          />
        </Card>
      )}

      {step === 2 && (
        <Card className="space-y-4 p-5">
          <h2 className="text-lg font-bold">
            {isHotelListing
              ? 'Additional charges and property details'
              : 'Pricing and rental terms'}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {!isHotelListing && (
              <label className="block text-sm font-medium">
                Rental period
                <select
                  className={inputClass}
                  value={form.rentalMode}
                  onChange={(event) => update('rentalMode', event.target.value)}
                >
                  {RENTAL_MODES.map((value) => (
                    <option key={value} value={value}>
                      {statusLabel(value)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {!isHotelListing && (
              <label className="block text-sm font-medium">
                {form.type === 'HOSTEL'
                  ? 'Rent per bed (PKR)'
                  : form.rentalMode === 'NIGHTLY' || form.rentalMode === 'DAILY'
                    ? 'Daily / nightly price (PKR)'
                    : 'Rent (PKR)'}
                <input
                  className={inputClass}
                  type="number"
                  min="1"
                  step="1"
                  value={form.price}
                  onChange={(event) => update('price', event.target.value)}
                  required
                />
              </label>
            )}
            {!isHotelListing && (
              <div className="text-sm sm:col-span-2" aria-live="polite">
                {rentEstimateLoading && (
                  <p className="text-text-muted">Estimating a fair rent…</p>
                )}
                {suggestedRent !== null && (
                  <>
                    <p className="font-semibold text-emerald-700">
                      Suggested rent: Rs. {suggestedRent.toLocaleString()}
                    </p>
                    <p className="text-xs text-text-muted">
                      Placeholder model trained on synthetic Lahore rents—not a
                      market valuation.
                    </p>
                  </>
                )}
                {rentEstimateError && (
                  <p className="text-red-600">{rentEstimateError}</p>
                )}
                {!rentEstimateLoading &&
                  !suggestedRent &&
                  !rentEstimateError &&
                  ['MONTHLY', 'LONG_TERM'].includes(form.rentalMode) && (
                    <p className="text-xs text-text-muted">
                      Enter the city, area, bedrooms, bathrooms and property
                      size for a rent suggestion.
                    </p>
                  )}
              </div>
            )}
            <label className="block text-sm font-medium">
              Security deposit (PKR, optional)
              <input
                className={inputClass}
                type="number"
                min="0"
                step="1"
                value={form.securityDeposit}
                onChange={(event) =>
                  update('securityDeposit', event.target.value)
                }
              />
            </label>
            <label className="block text-sm font-medium">
              Estimated monthly utilities (PKR, optional)
              <input
                className={inputClass}
                type="number"
                min="0"
                step="1"
                value={form.estimatedUtilities}
                onChange={(event) =>
                  update('estimatedUtilities', event.target.value)
                }
                placeholder="e.g. 8,000"
              />
            </label>
            <label className="flex items-center gap-2 text-sm font-medium sm:pt-7">
              <input
                type="checkbox"
                checked={form.utilitiesIncluded}
                onChange={(event) =>
                  update('utilitiesIncluded', event.target.checked)
                }
              />
              Utilities included in rent
            </label>
            <div className="sm:col-span-2">
              <label
                className="block text-sm font-medium"
                htmlFor="property-area-size"
              >
                Property area{' '}
                {['HOUSE', 'APARTMENT', 'FLAT', 'PORTION'].includes(form.type)
                  ? '(sq ft or marla)'
                  : '(optional)'}
              </label>
              <div className="mt-1 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <input
                  id="property-area-size"
                  className={inputClass.replace('mt-1 ', '')}
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.areaSize}
                  onChange={(event) => update('areaSize', event.target.value)}
                  placeholder="Enter area"
                />
                <select
                  className={inputClass.replace('mt-1 ', '')}
                  aria-label="Property area unit"
                  value={form.areaSizeUnit}
                  onChange={(event) =>
                    update('areaSizeUnit', event.target.value)
                  }
                >
                  {AREA_UNITS.map((unit) => (
                    <option key={unit.value} value={unit.value}>
                      {unit.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
          <label className="block text-sm font-medium">
            House rules
            <textarea
              className={inputClass}
              maxLength={2000}
              rows={3}
              value={form.rules}
              onChange={(event) => update('rules', event.target.value)}
            />
          </label>
        </Card>
      )}

      {step === 3 && (
        <Card className="space-y-4 p-5">
          <h2 className="text-lg font-bold">
            Amenities, images, and property verification
          </h2>
          <p className="text-sm text-gray-600">
            Add at least 5 and no more than 15 photos to continue. Current
            count: {existingImages.length + files.length}/{MAX_IMAGES}.
          </p>
          <label className="block text-sm font-medium">
            Amenities{' '}
            <span className="font-normal text-gray-500">
              (comma-separated names)
            </span>
            <input
              className={inputClass}
              value={form.amenities}
              onChange={(event) => update('amenities', event.target.value)}
              placeholder={AMENITY_SUGGESTIONS.join(', ')}
            />
          </label>
          <section className="space-y-3 rounded-lg border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold">Nearby places</h3>
                <p className="text-sm text-gray-600">
                  Help renters find schools, healthcare, shops, and other useful
                  places. Add up to 12; distance is optional.
                </p>
              </div>
              <button
                type="button"
                disabled={submitting || form.nearbyLandmarks.length >= 12}
                onClick={() =>
                  update('nearbyLandmarks', [
                    ...form.nearbyLandmarks,
                    { category: 'SCHOOL', name: '', distanceKm: '' },
                  ])
                }
                className="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50"
              >
                Add a place
              </button>
            </div>
            {form.nearbyLandmarks.map((landmark, index) => (
              <div
                key={index}
                className="grid items-end gap-2 sm:grid-cols-[1fr_1.4fr_0.7fr_auto]"
              >
                <label className="block text-sm">
                  Place type
                  <select
                    className={inputClass}
                    value={landmark.category}
                    onChange={(event) =>
                      update(
                        'nearbyLandmarks',
                        form.nearbyLandmarks.map((item, row) =>
                          row === index
                            ? { ...item, category: event.target.value }
                            : item,
                        ),
                      )
                    }
                  >
                    {LANDMARK_CATEGORIES.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm">
                  Place name
                  <input
                    className={inputClass}
                    maxLength={120}
                    value={landmark.name}
                    onChange={(event) =>
                      update(
                        'nearbyLandmarks',
                        form.nearbyLandmarks.map((item, row) =>
                          row === index
                            ? { ...item, name: event.target.value }
                            : item,
                        ),
                      )
                    }
                    placeholder="e.g. City General Hospital"
                  />
                </label>
                <label className="block text-sm">
                  Distance (km)
                  <input
                    className={inputClass}
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={landmark.distanceKm}
                    onChange={(event) =>
                      update(
                        'nearbyLandmarks',
                        form.nearbyLandmarks.map((item, row) =>
                          row === index
                            ? { ...item, distanceKm: event.target.value }
                            : item,
                        ),
                      )
                    }
                    placeholder="Optional"
                  />
                </label>
                <button
                  type="button"
                  aria-label={`Remove nearby place ${index + 1}`}
                  onClick={() =>
                    update(
                      'nearbyLandmarks',
                      form.nearbyLandmarks.filter((_, row) => row !== index),
                    )
                  }
                  className="mb-1 rounded-lg border p-2 text-red-700"
                >
                  <X size={18} />
                </button>
              </div>
            ))}
          </section>
          <label className="block text-sm font-medium">
            Property photos{' '}
            <span className="font-normal text-gray-500">
              (5–15 for verification; JPG, PNG, WebP; at least 720 × 720 pixels;
              max 10 MB each)
            </span>
            <input
              className={`${inputClass} file:mr-3 file:rounded file:border-0 file:bg-emerald-50 file:px-3 file:py-1.5`}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={(event) => void chooseFiles(event.target.files)}
            />
          </label>
          {(existingImages.length > 0 || files.length > 0) && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {existingImages.map((image, index) => (
                <div
                  key={image.id}
                  className="overflow-hidden rounded-lg border"
                >
                  <div className="relative">
                    <img
                      src={image.url}
                      alt={image.altText || `Property image ${index + 1}`}
                      className="h-28 w-full object-cover"
                    />
                    <button
                      type="button"
                      aria-label={`Remove saved photo ${index + 1}`}
                      title="Remove photo"
                      onClick={() =>
                        setExistingImages((items) =>
                          items.filter((item) => item.id !== image.id),
                        )
                      }
                      className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white shadow hover:bg-red-600"
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <div className="space-y-2 p-2 text-xs">
                    <select
                      className="w-full rounded border px-2 py-1"
                      aria-label={`Saved photo ${index + 1} category`}
                      value={
                        PHOTO_CATEGORIES.some(
                          ([value]) => value === image.altText,
                        )
                          ? image.altText!
                          : 'OTHER'
                      }
                      onChange={(event) =>
                        setExistingImages((items) =>
                          items.map((item) =>
                            item.id === image.id
                              ? { ...item, altText: event.target.value }
                              : item,
                          ),
                        )
                      }
                    >
                      {PHOTO_CATEGORIES.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center justify-between">
                      <span>Saved photo {index + 1}</span>
                      <span className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={`Move saved image ${index + 1} up`}
                          disabled={index === 0}
                          onClick={() =>
                            moveImage(
                              existingImages,
                              index,
                              -1,
                              setExistingImages,
                            )
                          }
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move saved image ${index + 1} down`}
                          disabled={index === existingImages.length - 1}
                          onClick={() =>
                            moveImage(
                              existingImages,
                              index,
                              1,
                              setExistingImages,
                            )
                          }
                        >
                          <ArrowDown size={14} />
                        </button>
                      </span>
                    </div>
                  </div>
                </div>
              ))}
              {files.map((file, index) => (
                <div
                  key={`${file.name}-${index}`}
                  className="overflow-hidden rounded-lg border"
                >
                  <div className="relative">
                    <img
                      src={imageUrls[index] ?? ''}
                      alt={file.name}
                      className="h-28 w-full object-cover"
                    />
                    <button
                      type="button"
                      aria-label={`Remove ${file.name}`}
                      title="Remove photo"
                      onClick={() => {
                        setFiles((items) =>
                          items.filter((_, itemIndex) => itemIndex !== index),
                        );
                        setPhotoTags((tags) => {
                          const next = { ...tags };
                          delete next[fileKey(file)];
                          return next;
                        });
                      }}
                      className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white shadow hover:bg-red-600"
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <div className="space-y-2 p-2 text-xs">
                    <select
                      className="w-full rounded border px-2 py-1"
                      aria-label={`${file.name} photo category`}
                      value={photoTags[fileKey(file)] ?? 'OTHER'}
                      onChange={(event) =>
                        setPhotoTags((tags) => ({
                          ...tags,
                          [fileKey(file)]: event.target.value,
                        }))
                      }
                    >
                      {PHOTO_CATEGORIES.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate">{file.name}</span>
                      <span className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          aria-label={`Move new image ${index + 1} up`}
                          disabled={index === 0}
                          onClick={() => moveImage(files, index, -1, setFiles)}
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move new image ${index + 1} down`}
                          disabled={index === files.length - 1}
                          onClick={() => moveImage(files, index, 1, setFiles)}
                        >
                          <ArrowDown size={14} />
                        </button>
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <section className="space-y-3 rounded-lg border p-4">
            <div>
              <h3 className="font-semibold">Private ownership evidence</h3>
              <p className="text-sm text-gray-600">
                Required when submitting this property for admin verification.
                Documents are private and are not shown on the public listing.
              </p>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={verificationIsOwner}
                onChange={(event) =>
                  setVerificationIsOwner(event.target.checked)
                }
                disabled={submitting}
              />
              I am the owner of this property
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                [
                  'OWNERSHIP_PROOF',
                  'Ownership document (registry, fard, or allotment letter)',
                  true,
                ],
                [
                  'UTILITY_BILL',
                  'Utility bill showing this property address',
                  true,
                ],
                ...(!verificationIsOwner
                  ? [
                      [
                        'AUTHORIZATION_LETTER',
                        'Authorization letter / power of attorney',
                        true,
                      ],
                      ['OWNER_CNIC', "Property owner's CNIC copy", true],
                    ]
                  : []),
              ].map(([field, label]) => (
                <div key={String(field)} className="rounded-lg border p-3">
                  <label
                    htmlFor={`property-verification-${field}`}
                    className="block text-sm font-semibold"
                  >
                    {label}
                  </label>
                  <input
                    id={`property-verification-${field}`}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf"
                    disabled={submitting}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      if (
                        file.size > 5 * 1024 * 1024 ||
                        ![
                          'image/jpeg',
                          'image/png',
                          'image/webp',
                          'application/pdf',
                        ].includes(file.type)
                      ) {
                        toast.error(
                          'Choose a JPG, PNG, WebP, or PDF file up to 5 MB.',
                        );
                        event.target.value = '';
                        return;
                      }
                      setVerificationFiles((current) => ({
                        ...current,
                        [String(field)]: file,
                      }));
                    }}
                    className="mt-2 block w-full text-xs file:mr-3 file:rounded-md file:border-0 file:bg-surface2 file:px-3 file:py-2 file:font-semibold"
                  />
                  {verificationFiles[String(field)] && (
                    <p
                      className="mt-2 truncate text-xs"
                      title={verificationFiles[String(field)].name}
                    >
                      {verificationFiles[String(field)].name}
                    </p>
                  )}
                </div>
              ))}
            </div>
            <p className="text-xs text-gray-500">
              Proof of ownership and the utility bill are required. If you are
              not the owner, upload the authorization letter and the owner’s
              CNIC as well.
            </p>
          </section>
          {verificationStatus === 'PENDING' && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800  ">
              A property verification submission is already pending. You can
              save changes, but cannot create a duplicate submission.
            </p>
          )}
          <p className="text-xs text-gray-500">
            Phone verification is optional. A verified email is required when
            submitting verification evidence. This form does not collect or
            store CNIC or identity-document contents.
          </p>
        </Card>
      )}

      {step === 4 && (
        <Card className="space-y-5 p-5">
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900   ">
            <strong>Preview — not a published listing.</strong> The saved
            property and publication status are confirmed by the backend.
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              {previewImages[0] ? (
                <img
                  src={previewImages[0]}
                  alt={form.title || 'Property preview'}
                  className="h-64 w-full rounded-xl object-cover"
                />
              ) : (
                <div className="flex h-64 items-center justify-center rounded-xl bg-gray-100 text-gray-500 ">
                  <ImagePlus /> <span className="ml-2">No photos added</span>
                </div>
              )}
              {previewImages.length > 1 && (
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {previewImages.slice(1, 5).map((src, index) => (
                    <img
                      key={`${src}-${index}`}
                      src={src}
                      alt={`Property preview ${index + 2}`}
                      className="h-16 w-full rounded object-cover"
                    />
                  ))}
                </div>
              )}
            </div>
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                {PROPERTY_TYPES.find(([value]) => value === form.type)?.[1] ??
                  'Property'}
              </p>
              <h2 className="text-2xl font-bold">
                {form.title || 'Untitled property'}
              </h2>
              <p className="text-sm text-gray-600 ">
                {[form.area, form.city, form.province, form.country]
                  .filter(Boolean)
                  .join(', ')}
              </p>
              <p className="text-xl font-extrabold text-emerald-700">
                {Number(form.price) > 0 ? (
                  <>
                    PKR {Number(form.price).toLocaleString()}{' '}
                    <span className="text-sm font-medium">
                      {['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(form.type)
                        ? 'starting nightly room rate'
                        : form.type === 'HOSTEL'
                          ? `per bed / ${statusLabel(form.rentalMode).toLowerCase()}`
                          : statusLabel(form.rentalMode)}
                    </span>
                  </>
                ) : (
                  <span className="text-sm font-semibold text-rose-700">
                    Add a price above zero to continue
                  </span>
                )}
              </p>
              {form.type === 'HOSTEL' ? (
                <p className="text-sm">
                  {form.hostelRoomCount} rooms ·{' '}
                  {Number(form.hostelRoomCount || 0) *
                    Number(form.hostelBedsPerRoom || 0)}{' '}
                  beds ·{' '}
                  {propertyId
                    ? 'Occupancy managed per bed'
                    : `${form.hostelInitiallyOccupiedBeds} occupied · ${Math.max(0, Number(form.hostelRoomCount || 0) * Number(form.hostelBedsPerRoom || 0) - Number(form.hostelInitiallyOccupiedBeds || 0))} free`}
                </p>
              ) : ['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(form.type) ? (
                <>
                  <p className="text-sm">
                    {form.hotelRoomTypes.reduce(
                      (sum, roomType) => sum + roomTypeRoomCount(roomType),
                      0,
                    )}{' '}
                    of {form.hotelRoomCount} rooms assigned across{' '}
                    {hotelFloorLabels(Number(form.hotelTotalFloors)).length}{' '}
                    floors · every floor has its own room types and prices.
                  </p>
                  <p className="text-sm font-semibold">
                    Starting from PKR{' '}
                    {form.hotelRoomTypes.filter(
                      (roomType) =>
                        roomTypeRoomCount(roomType) > 0 &&
                        Number(roomType.price) > 0,
                    ).length
                      ? Math.min(
                          ...form.hotelRoomTypes
                            .filter(
                              (roomType) =>
                                roomTypeRoomCount(roomType) > 0 &&
                                Number(roomType.price) > 0,
                            )
                            .map((roomType) => Number(roomType.price)),
                        ).toLocaleString()
                      : '—'}{' '}
                    per night
                  </p>
                  {hotelFloorLabels(Number(form.hotelTotalFloors)).map(
                    (floor) => (
                      <div key={floor} className="space-y-1">
                        <p className="text-sm font-semibold">
                          {floor} · {form.hotelFloorRoomTotals[floor] || 0}{' '}
                          rooms
                        </p>
                        {form.hotelRoomTypes
                          .filter(
                            (roomType) =>
                              roomType.floor === floor &&
                              roomTypeRoomCount(roomType) > 0,
                          )
                          .map((roomType, index) => (
                            <p
                              key={roomType.id ?? `${floor}-${index}`}
                              className="pl-3 text-sm"
                            >
                              {roomType.category.replaceAll('_', ' ')} ·{' '}
                              {roomType.bedType.replaceAll('_', ' ')} ·{' '}
                              {roomTypeRoomCount(roomType)} rooms · PKR{' '}
                              {Number(roomType.price) > 0
                                ? Number(roomType.price).toLocaleString()
                                : '—'}{' '}
                              / night
                            </p>
                          ))}
                      </div>
                    ),
                  )}
                </>
              ) : (
                <p className="text-sm">
                  {form.bedrooms} bedrooms · {form.bathrooms} bathrooms
                  {form.areaSize &&
                    ` · ${form.areaSize} ${getAreaUnit(form.areaSizeUnit).shortLabel}`}
                </p>
              )}
              <p className="whitespace-pre-wrap text-sm text-gray-700 ">
                {form.description || 'No description provided.'}
              </p>
              {form.amenities.trim() && (
                <p className="text-sm">
                  <strong>Amenities:</strong> {form.amenities}
                </p>
              )}
              {form.nearbyLandmarks.some((landmark) =>
                landmark.name.trim(),
              ) && (
                <div className="text-sm">
                  <strong>Nearby places:</strong>
                  <ul className="mt-1 list-disc pl-5">
                    {form.nearbyLandmarks
                      .filter((landmark) => landmark.name.trim())
                      .map((landmark, index) => (
                        <li
                          key={`${landmark.category}-${landmark.name}-${index}`}
                        >
                          {LANDMARK_CATEGORIES.find(
                            ([value]) => value === landmark.category,
                          )?.[1] ?? 'Other'}
                          : {landmark.name}
                          {landmark.distanceKm &&
                            ` · ${landmark.distanceKm} km`}
                        </li>
                      ))}
                  </ul>
                </div>
              )}
              {form.rules.trim() && (
                <p className="whitespace-pre-wrap text-sm">
                  <strong>Rules:</strong> {form.rules}
                </p>
              )}
              {form.address && (
                <p className="text-sm">
                  <strong>Address:</strong> {form.address}
                </p>
              )}
              <p className="text-xs text-gray-500">
                {form.type === 'HOSTEL'
                  ? 'Bed availability updates when a tenant requests, books, or cancels a selected bed.'
                  : ['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(form.type)
                    ? 'Each room is created under its room type and checked for the selected booking dates.'
                    : 'This listing is requested or booked as one complete property.'}
              </p>
            </div>
          </div>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setStep((current) => Math.max(0, current - 1))}
          disabled={step === 0 || submitting}
          className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-40"
        >
          <ArrowLeft size={16} />
          Back
        </button>
        <div className="ml-auto flex flex-wrap gap-2">
          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => {
                const errors = validationErrors();
                if (errors.length) {
                  setSubmitError(
                    `Please complete or correct: ${errors.join(', ')}.`,
                  );
                  if (
                    step === 3 &&
                    errors.some((error) => error.includes('property photos'))
                  )
                    toast.error(
                      `Add ${Math.max(0, MIN_IMAGES - existingImages.length - files.length)} more photo(s) to continue.`,
                    );
                  return;
                }
                setSubmitError('');
                setStep((current) => current + 1);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-primary-contrast"
            >
              Next
              <ArrowRight size={16} />
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void saveProperty(false)}
                className="rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-50"
              >
                {submitting
                  ? 'Saving…'
                  : propertyId
                    ? 'Save changes'
                    : 'Create property'}
              </button>
              <button
                type="button"
                disabled={
                  submitting ||
                  verificationStatus === 'PENDING' ||
                  verificationStatus === 'APPROVED'
                }
                onClick={() => void saveProperty(true)}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-primary-contrast disabled:opacity-50"
              >
                {submitting
                  ? 'Submitting…'
                  : verificationStatus === 'APPROVED'
                    ? 'Property verified'
                    : 'Save and submit for verification'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
