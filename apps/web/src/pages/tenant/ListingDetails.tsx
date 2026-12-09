import { useEffect, useState } from 'react';
import {
  Bath,
  BedDouble,
  Check,
  Heart,
  LocateFixed,
  MapPin,
  MessageCircle,
  Navigation,
  Ruler,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CircleMarker, MapContainer, TileLayer } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import toast from 'react-hot-toast';
import { listingsAPI } from '../../api/listings';
import { propertiesAPI } from '../../api/properties';
import { reviewsAPI, type PropertyReviewRecord } from '../../api/reviews';
import { messagesAPI } from '../../api/messages';
import { availabilityAPI } from '../../api/availability';
import { bookingsAPI } from '../../api/bookings';
import { rentalRequestsAPI } from '../../api/rentalRequests';
import { viewingAPI } from '../../api/rentalExtras';
import { ApiError, toApiError } from '../../api/api-error';
import { useAuthStore } from '../../store/authStore';
import PriceBadge from '../../components/ui/PriceBadge';
import { cloudinaryImageUrl } from '../../utils/cloudinaryImage';
import {
  rentraQueryKeys,
  useFavoriteStatus,
  useListingDetails,
  useListingReviewSummary,
  useToggleFavorite,
} from '../../hooks/useRentraQueries';

type Listing = {
  id: string;
  title: string;
  description: string;
  city: string;
  area: string;
  address: string;
  type: string;
  rent: number;
  deposit: number;
  estimatedRent?: number | null;
  priceBadge?: 'Fair' | 'Overpriced' | 'Good deal' | null;
  propertyId?: string;
  isRentraVerified?: boolean;
  lastVerifiedAt?: string | null;
  estimatedUtilities?: number | null;
  utilitiesIncluded?: boolean | null;
  landlordResponseRate?: number | null;
  landlordAverageResponseHours?: number | null;
  landlordResponseSampleSize?: number;
  latitude?: number | null;
  longitude?: number | null;
  bedrooms: number;
  bathrooms: number;
  sqft: number;
  furnishedStatus: string;
  rentalDuration: string;
  availableFrom?: string;
  photos?: string[];
  images?: Array<{ url: string; altText?: string }>;
  amenities?: Array<{ amenity: { name: string } }>;
  nearbyLandmarks?: Array<{
    category: string;
    name: string;
    distanceKm?: number;
  }>;
  property?: { latitude?: number | null; longitude?: number | null } | null;
  hostelDetails?: {
    buildingName: string;
    availableBeds: number;
    bedCapacity: number;
    genderPolicy: string;
    messIncluded: boolean;
    wifiIncluded: boolean;
    laundryIncluded: boolean;
    electricityIncluded: boolean;
    securityIncluded: boolean;
  };
  hostelRooms?: Array<{
    id: string;
    roomNumber: string;
    roomType: string;
    price: number;
    capacity: number;
    availableBeds: number;
    beds: Array<{ id: string; bedNumber: string; status: string }>;
  }>;
  _count?: { propertyViews: number; favorites: number; rentalRequests: number };
  landlord: {
    id: string;
    fullName: string;
    isVerified: boolean;
    trustScore?: number;
  };
};

type RoomType = {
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
  rooms: Array<{
    id: string;
    roomNumber: string;
    floor: string | null;
    capacity: number;
    basePrice: number | null;
    isAvailable: boolean;
    rentalRequests?: Array<{ id: string }>;
  }>;
};

type HotelUnitAvailability = {
  units?: Array<{
    hotelRoomId: string;
    roomNumber: string;
    floor: string | null;
    roomTypeId: string | null;
    status: string;
  }>;
};

type HotelListingDetails = {
  hotel?: {
    starRating?: number | null;
    totalFloors?: number | null;
    checkInTime?: string | null;
    checkOutTime?: string | null;
    facilities?: string[];
  } | null;
};

function distanceInKm(
  fromLatitude: number,
  fromLongitude: number,
  toLatitude: number,
  toLongitude: number,
) {
  const radians = (degrees: number) => degrees * (Math.PI / 180);
  const latitudeDelta = radians(toLatitude - fromLatitude);
  const longitudeDelta = radians(toLongitude - fromLongitude);
  const value =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(fromLatitude)) *
      Math.cos(radians(toLatitude)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

export default function ListingDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuthStore();
  const isAdmin = Boolean(
    location.pathname.startsWith('/admin/') ||
    user?.roles?.includes('ADMIN') ||
    user?.role === 'ADMIN',
  );
  const [selectedImage, setSelectedImage] = useState(0);
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState(1);
  const [selectedHotelFloor, setSelectedHotelFloor] = useState('');
  const [selectedHotelRoomId, setSelectedHotelRoomId] = useState('');
  const [rentalHotelRoomId, setRentalHotelRoomId] = useState('');
  const [selectedHostelBedId, setSelectedHostelBedId] = useState('');
  const [hostelRequestRoomId, setHostelRequestRoomId] = useState('');
  const [hostelRequestMode, setHostelRequestMode] = useState<'ROOM' | 'BED'>(
    'BED',
  );
  const [hostelRequestBedId, setHostelRequestBedId] = useState('');
  const [moveInDate, setMoveInDate] = useState('');
  const [duration, setDuration] = useState(12);
  const [requestMessage, setRequestMessage] = useState('');
  const [viewingAt, setViewingAt] = useState('');
  const [actionPending, setActionPending] = useState(false);
  const [distanceFromMeKm, setDistanceFromMeKm] = useState<number | null>(null);
  const [directionsOrigin, setDirectionsOrigin] = useState<string | null>(null);
  const [locationError, setLocationError] = useState('');
  const [checkingLocation, setCheckingLocation] = useState(false);
  const listingQuery = useListingDetails<Listing>(id ?? '');
  const listing = listingQuery.data;
  const favoriteQuery = useFavoriteStatus(id ?? '', isAuthenticated);
  const ratingQuery = useListingReviewSummary(id ?? '');
  const propertyReviewsQuery = useQuery({
    queryKey: ['reviews', 'property', id, 1],
    queryFn: () => reviewsAPI.getForProperty(id ?? '', { page: 1, limit: 5 }),
    enabled: Boolean(id),
  });
  const roomTypesQuery = useQuery({
    queryKey: ['properties', 'room-types', listing?.propertyId],
    queryFn: () =>
      propertiesAPI.getRoomTypes<RoomType>(listing?.propertyId ?? ''),
    enabled: Boolean(
      listing?.propertyId &&
      ['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(listing.type),
    ),
  });
  const hotelDetailsQuery = useQuery({
    queryKey: ['properties', 'hotel-details', listing?.propertyId],
    queryFn: () =>
      propertiesAPI.details<HotelListingDetails>(listing?.propertyId ?? ''),
    enabled: Boolean(
      listing?.propertyId &&
      ['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(listing.type),
    ),
  });
  const hasValidStay = Boolean(checkIn && checkOut && checkIn < checkOut);
  const hotelAvailabilityQuery = useQuery({
    queryKey: [
      'properties',
      'hotel-room-availability',
      listing?.propertyId,
      checkIn,
      checkOut,
    ],
    queryFn: async () =>
      (await availabilityAPI.forProperty(listing?.propertyId ?? '', {
        startDate: checkIn,
        endDate: checkOut,
      })) as HotelUnitAvailability,
    enabled: Boolean(
      listing?.propertyId &&
      ['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(listing.type) &&
      hasValidStay,
    ),
    refetchInterval: hasValidStay ? 15_000 : false,
    refetchOnWindowFocus: true,
  });
  const toggleFavorite = useToggleFavorite();
  const saved = favoriteQuery.data?.saved ?? false;
  const rating = ratingQuery.data;
  const error =
    listingQuery.error instanceof ApiError
      ? listingQuery.error.message
      : listingQuery.error
        ? 'Property could not be loaded.'
        : '';
  const loading = listingQuery.isPending;
  const ratingError = ratingQuery.isError;
  const usesHotelInventory = ['HOTEL', 'GUEST_HOUSE', 'RESORT'].includes(
    listing?.type ?? '',
  );
  const usesHostelInventory = listing?.type === 'HOSTEL';
  const hotelRoomAvailability = new Map(
    (hotelAvailabilityQuery.data?.units ?? []).map((unit) => [
      unit.hotelRoomId,
      unit.status,
    ]),
  );
  const configuredHotelFloors = Array.from(
    { length: Math.min(100, hotelDetailsQuery.data?.hotel?.totalFloors ?? 0) },
    (_, index) => `Floor ${index + 1}`,
  );
  const observedHotelFloors =
    roomTypesQuery.data?.flatMap((roomType) =>
      roomType.rooms.map((room) => room.floor ?? 'Unassigned'),
    ) ?? [];
  const hotelFloorOptions = [
    ...new Set([...configuredHotelFloors, ...observedHotelFloors]),
  ].sort((left, right) => {
    const leftNumber = Number(
      left.match(/\d+/)?.[0] ?? Number.MAX_SAFE_INTEGER,
    );
    const rightNumber = Number(
      right.match(/\d+/)?.[0] ?? Number.MAX_SAFE_INTEGER,
    );
    return leftNumber - rightNumber || left.localeCompare(right);
  });
  const activeHotelFloor = selectedHotelFloor || hotelFloorOptions[0] || '';
  useEffect(() => {
    if (
      hotelFloorOptions.length &&
      !hotelFloorOptions.includes(selectedHotelFloor)
    ) {
      setSelectedHotelFloor(hotelFloorOptions[0]);
    }
  }, [hotelFloorOptions.join('|'), selectedHotelFloor]);
  const hotelRoomOptions =
    roomTypesQuery.data?.flatMap((roomType) =>
      roomType.rooms
        .filter(
          (room) =>
            (room.floor ?? 'Unassigned') === activeHotelFloor &&
            room.isAvailable &&
            (!hasValidStay ||
              hotelRoomAvailability.get(room.id) === 'AVAILABLE'),
        )
        .map((room) => ({
          ...room,
          typeName: `${roomType.category.replaceAll('_', ' ')} ${roomType.bedType.replaceAll('_', ' ')}`,
        })),
    ) ?? [];
  useEffect(() => {
    if (
      hasValidStay &&
      !hotelAvailabilityQuery.isPending &&
      !hotelAvailabilityQuery.isError &&
      selectedHotelRoomId &&
      !hotelRoomOptions.some((room) => room.id === selectedHotelRoomId)
    ) {
      setSelectedHotelRoomId('');
    }
  }, [
    hasValidStay,
    hotelAvailabilityQuery.isPending,
    hotelAvailabilityQuery.isError,
    hotelRoomOptions,
    selectedHotelRoomId,
  ]);
  useEffect(() => {
    if (!id || isAdmin) return;
    const sessionKey = 'rentra-view-session';
    let sessionId = sessionStorage.getItem(sessionKey);
    if (!sessionId) {
      sessionId = crypto.randomUUID();
      sessionStorage.setItem(sessionKey, sessionId);
    }
    listingsAPI.recordView(id, sessionId).catch(() => {
      console.warn('Could not record property view.');
    });
  }, [id, isAdmin]);

  if (error)
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-3 pb-8 sm:px-5 lg:px-6">
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
        >
          {error}
        </div>
      </div>
    );
  if (loading || !listing)
    return (
      <div className="mx-auto max-w-5xl space-y-4 px-3 pb-8 sm:px-5 lg:px-6">
        <div
          role="status"
          className="rounded-2xl border border-border bg-surface p-6 text-sm text-text-muted"
        >
          Loading property details…
        </div>
      </div>
    );

  const gallery = listing.images?.length
    ? listing.images.map((image) => image.url)
    : (listing.photos ?? []);
  const amenities = listing.amenities?.map((item) => item.amenity.name) ?? [];
  const locationLabel = [listing.area, listing.city].filter(Boolean).join(', ');
  const mapLatitude = listing.latitude ?? listing.property?.latitude;
  const mapLongitude = listing.longitude ?? listing.property?.longitude;
  const mapSearchText = [listing.address, listing.area, listing.city]
    .filter(Boolean)
    .join(', ');
  const hasMapCoordinates =
    typeof mapLatitude === 'number' &&
    typeof mapLongitude === 'number' &&
    Number.isFinite(mapLatitude) &&
    Number.isFinite(mapLongitude) &&
    mapLatitude >= -90 &&
    mapLatitude <= 90 &&
    mapLongitude >= -180 &&
    mapLongitude <= 180;
  const directionsUrl = hasMapCoordinates
    ? `https://www.google.com/maps/dir/?api=1&destination=${mapLatitude},${mapLongitude}${directionsOrigin ? `&origin=${encodeURIComponent(directionsOrigin)}` : ''}&travelmode=driving`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapSearchText)}`;
  const checkDistanceFromMe = () => {
    setLocationError('');
    setDistanceFromMeKm(null);
    setDirectionsOrigin(null);
    if (!navigator.geolocation) {
      setLocationError(
        'This browser does not support location access. You can still open the property pin in Maps.',
      );
      return;
    }
    setCheckingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (hasMapCoordinates) {
          const distance = distanceInKm(
            position.coords.latitude,
            position.coords.longitude,
            mapLatitude!,
            mapLongitude!,
          );
          setDistanceFromMeKm(distance);
          setDirectionsOrigin(
            `${position.coords.latitude},${position.coords.longitude}`,
          );
        }
        setCheckingLocation(false);
      },
      () => {
        setLocationError(
          'Could not access your current location. Allow location permission in your browser and try again.',
        );
        setCheckingLocation(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  };
  const toggleSaved = async () => {
    if (!isAuthenticated) {
      navigate('/login', {
        state: { from: `${location.pathname}${location.search}` },
      });
      return;
    }
    try {
      await toggleFavorite.mutateAsync({ id: listing.id, saved });
      toast.success(saved ? 'Removed from saved properties' : 'Property saved');
    } catch (cause) {
      toast.error(
        cause instanceof ApiError
          ? cause.message
          : 'Could not update saved properties.',
      );
    }
  };
  const startChat = async () => {
    if (!isAuthenticated) {
      navigate('/login', {
        state: { from: `${location.pathname}${location.search}` },
      });
      return;
    }
    try {
      const conversation = await messagesAPI.getOrCreateConversation(
        listing.landlord.id,
        listing.id,
      );
      const otherParticipant =
        conversation.participant1Id === user?.id
          ? conversation.participant2
          : conversation.participant1;
      navigate('/dashboard/messages', {
        state: { conversation: { ...conversation, otherParticipant } },
      });
    } catch (cause) {
      toast.error(
        toApiError(cause).message || 'Could not start a conversation.',
      );
    }
  };
  const submitRentalRequest = async () => {
    if (!listing.propertyId || !user) return;
    if (
      usesHostelInventory &&
      (!hostelRequestRoomId ||
        (hostelRequestMode === 'BED' && !hostelRequestBedId))
    ) {
      toast.error(
        'Choose a free hostel room and either the whole room or one free bed.',
      );
      return;
    }
    if (usesHotelInventory && !rentalHotelRoomId) {
      toast.error('Choose an available hotel room first.');
      return;
    }
    setActionPending(true);
    try {
      await rentalRequestsAPI.create(listing.propertyId, {
        moveInDate: moveInDate || undefined,
        duration,
        occupants: guests,
        message: requestMessage.trim() || undefined,
        ...(usesHostelInventory && {
          selectedHostelRoomId: hostelRequestRoomId,
        }),
        ...(usesHostelInventory &&
          hostelRequestMode === 'BED' && {
            selectedHostelBedId: hostelRequestBedId,
          }),
        ...(usesHotelInventory && { selectedHotelRoomId: rentalHotelRoomId }),
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['rental-requests'] }),
        queryClient.invalidateQueries({
          queryKey: rentraQueryKeys.notifications,
        }),
        queryClient.invalidateQueries({ queryKey: ['listing', id] }),
      ]);
      toast.success('Rental request sent to the landlord.');
      navigate('/dashboard/my-requests');
    } catch (cause) {
      toast.error(
        toApiError(cause).message || 'Could not submit the rental request.',
      );
    } finally {
      setActionPending(false);
    }
  };
  const requestViewing = async () => {
    if (!user || !viewingAt) {
      toast.error('Choose a date and time first.');
      return;
    }
    try {
      await viewingAPI.request({
        listingId: listing.id,
        scheduledAt: new Date(viewingAt).toISOString(),
      });
      toast.success('Viewing request sent. Track it in Viewings.');
      setViewingAt('');
    } catch (cause) {
      toast.error(toApiError(cause).message || 'Could not request a viewing.');
    }
  };
  const submitBooking = async () => {
    if (!listing.propertyId) return;
    if (!checkIn || !checkOut || checkIn >= checkOut) {
      toast.error('Choose a valid check-in and check-out date.');
      return;
    }
    if (usesHotelInventory && !selectedHotelRoomId) {
      toast.error('Select an available room before continuing.');
      return;
    }
    if (usesHostelInventory && !selectedHostelBedId) {
      toast.error('Select an available bed before continuing.');
      return;
    }
    setActionPending(true);
    try {
      const availability = (await availabilityAPI.forProperty(
        listing.propertyId,
        {
          startDate: checkIn,
          endDate: checkOut,
          ...(selectedHotelRoomId && { hotelRoomId: selectedHotelRoomId }),
          ...(selectedHostelBedId && { hostelBedId: selectedHostelBedId }),
        },
      )) as { dates?: Array<{ status: string }> };
      if (
        !availability.dates?.length ||
        availability.dates.some((day) => day.status !== 'AVAILABLE')
      ) {
        toast.error('The property is not available for all selected dates.');
        return;
      }
      await bookingsAPI.create({
        propertyId: listing.propertyId,
        checkIn,
        checkOut,
        guests,
        ...(selectedHotelRoomId && { hotelRoomId: selectedHotelRoomId }),
        ...(selectedHostelBedId && { hostelBedId: selectedHostelBedId }),
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: rentraQueryKeys.bookings }),
        queryClient.invalidateQueries({
          queryKey: rentraQueryKeys.notifications,
        }),
      ]);
      toast.success(
        'Booking request created. Check its status in your bookings.',
      );
      navigate('/dashboard/my-bookings');
    } catch (cause) {
      toast.error(toApiError(cause).message || 'Could not create the booking.');
    } finally {
      setActionPending(false);
    }
  };
  const roles = user?.roles ?? (user?.role ? [user.role] : []);
  const canRent = roles.includes('TENANT');
  const isShortTerm = ['DAILY', 'NIGHTLY', 'WEEKLY'].includes(
    listing.rentalDuration,
  );
  const hostelBedOptions =
    listing.hostelRooms?.flatMap((room) =>
      room.beds
        .filter((bed) => bed.status === 'AVAILABLE')
        .map((bed) => ({
          ...bed,
          roomNumber: room.roomNumber,
          roomType: room.roomType,
          price: room.price,
        })),
    ) ?? [];
  const hostelRequestRooms = (listing.hostelRooms ?? []).filter((room) =>
    hostelRequestMode === 'ROOM'
      ? room.capacity > 0 &&
        room.beds.length === room.capacity &&
        room.beds.every((bed) => bed.status === 'AVAILABLE')
      : room.beds.some((bed) => bed.status === 'AVAILABLE'),
  );
  const hostelRequestBeds =
    listing.hostelRooms
      ?.find((room) => room.id === hostelRequestRoomId)
      ?.beds.filter((bed) => bed.status === 'AVAILABLE') ?? [];
  const reviews: PropertyReviewRecord[] = propertyReviewsQuery.data?.data ?? [];
  return (
    <div className="mx-auto min-w-0 max-w-6xl space-y-5 overflow-x-hidden px-3 pb-10 text-text sm:px-5 lg:px-6">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.35fr_1fr]">
        <section className="min-w-0 space-y-3 rounded-2xl border border-border bg-surface p-3 shadow-sm sm:p-4">
          <div className="relative h-[min(55vw,440px)] min-h-[260px] overflow-hidden rounded-xl bg-surface2">
            {gallery[selectedImage] ? (
              <img
                src={cloudinaryImageUrl(gallery[selectedImage], 'gallery')}
                alt={listing.title}
                decoding="async"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-text-muted">
                No property image available
              </div>
            )}
            {listing.isRentraVerified && (
              <span className="absolute left-4 top-4 inline-flex items-center gap-1 rounded-full border border-primary/20 bg-surface px-3 py-1.5 text-xs font-semibold text-primary shadow-sm">
                <ShieldCheck size={14} /> Rentra verified
              </span>
            )}
          </div>
          {gallery.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {gallery.map((image, index) => (
                <button
                  key={image}
                  onClick={() => setSelectedImage(index)}
                  aria-label={`Show image ${index + 1}`}
                  className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg border-2 ${index === selectedImage ? 'border-emerald-500' : 'border-transparent'}`}
                >
                  <img
                    src={cloudinaryImageUrl(image, 'thumbnail')}
                    alt={`${listing.title} ${index + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </section>
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
          <div className="border-b border-border pb-4">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">
              {listing.type.replaceAll('_', ' ')}
            </p>
            <h1 className="mt-1 text-2xl font-extrabold leading-tight sm:text-3xl">
              {listing.title}
            </h1>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-text-muted">
              <MapPin size={15} className="shrink-0 text-primary" />{' '}
              {locationLabel || 'Location not provided'}
            </p>
          </div>
          <div className="flex min-h-10 items-center gap-2 rounded-lg bg-surface2 px-3 py-2">
            <Star size={16} className="text-amber-500" />
            {ratingError ? (
              <span className="text-sm text-text-muted">
                Rating information is unavailable.
              </span>
            ) : rating?.count ? (
              <>
                <strong>{Number(rating.averageRating).toFixed(1)}</strong>
                <span className="text-sm text-text-muted">
                  from {rating.count}{' '}
                  {rating.count === 1 ? 'review' : 'reviews'}
                </span>
              </>
            ) : rating ? (
              <span className="text-sm text-text-muted">No reviews yet</span>
            ) : (
              <span className="text-sm text-text-muted">Loading rating...</span>
            )}
          </div>
          <p className="text-3xl font-extrabold text-primary">
            Rs. {listing.rent.toLocaleString()}{' '}
            <span className="text-sm font-medium text-text-muted">
              / {listing.rentalDuration.toLowerCase().replaceAll('_', ' ')}
            </span>
          </p>
          <PriceBadge badge={listing.priceBadge} />
          {listing.estimatedRent != null && (
            <p className="text-xs text-text-muted">
              Model estimate: Rs. {listing.estimatedRent.toLocaleString()} ·
              synthetic sample estimate, not a valuation
            </p>
          )}
          <div className="rounded-xl border border-border bg-surface2 p-3 text-sm">
            <p>
              <strong>Rentra verification:</strong>{' '}
              {listing.isRentraVerified
                ? `Verified${listing.lastVerifiedAt ? ` on ${new Date(listing.lastVerifiedAt).toLocaleDateString()}` : ''}`
                : 'Not verified'}
            </p>
            <p className="mt-1">
              <strong>
                {['MONTHLY', 'LONG_TERM'].includes(listing.rentalDuration)
                  ? 'Estimated monthly total'
                  : 'Rent plus estimated monthly utilities'}
                :
              </strong>{' '}
              PKR{' '}
              {(
                listing.rent +
                (listing.utilitiesIncluded
                  ? 0
                  : (listing.estimatedUtilities ?? 0))
              ).toLocaleString()}
              {listing.utilitiesIncluded
                ? ' (utilities included)'
                : listing.estimatedUtilities == null
                  ? ' (utilities not estimated)'
                  : ' including estimated utilities'}
            </p>
            {listing.estimatedUtilities != null &&
              !listing.utilitiesIncluded && (
                <p className="text-xs text-text-muted">
                  Utility cost is a landlord estimate and may vary by usage.
                </p>
              )}
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {usesHostelInventory ? (
              <>
                <div className="rounded-xl border border-border bg-surface2/50 p-3">
                  <BedDouble className="mx-auto mb-1 text-primary" size={19} />
                  <strong>{listing.hostelRooms?.length ?? 0}</strong>
                  <p className="text-xs text-text-muted">Rooms</p>
                </div>
                <div className="rounded-xl border border-border bg-surface2/50 p-3">
                  <BedDouble className="mx-auto mb-1 text-primary" size={19} />
                  <strong>{listing.hostelDetails?.availableBeds ?? 0}</strong>
                  <p className="text-xs text-text-muted">Beds available</p>
                </div>
                <div className="rounded-xl border border-border bg-surface2/50 p-3">
                  <BedDouble className="mx-auto mb-1 text-primary" size={19} />
                  <strong>{listing.hostelDetails?.bedCapacity ?? 0}</strong>
                  <p className="text-xs text-text-muted">Total beds</p>
                </div>
              </>
            ) : usesHotelInventory ? (
              <>
                <div className="col-span-3 rounded-xl border border-border bg-surface2/50 p-3">
                  <strong>
                    {roomTypesQuery.data?.reduce(
                      (sum, roomType) => sum + roomType.numberOfRooms,
                      0,
                    ) ?? '—'}
                  </strong>
                  <p className="text-xs text-text-muted">Rooms in inventory</p>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-xl border border-border bg-surface2/50 p-3">
                  <BedDouble className="mx-auto mb-1 text-primary" size={19} />
                  <strong>{listing.bedrooms}</strong>
                  <p className="text-xs text-text-muted">Bedrooms</p>
                </div>
                <div className="rounded-xl border border-border bg-surface2/50 p-3">
                  <Bath className="mx-auto mb-1 text-primary" size={19} />
                  <strong>{listing.bathrooms}</strong>
                  <p className="text-xs text-text-muted">Bathrooms</p>
                </div>
                <div className="rounded-xl border border-border bg-surface2/50 p-3">
                  <Ruler className="mx-auto mb-1 text-primary" size={19} />
                  <strong>{listing.sqft.toLocaleString()}</strong>
                  <p className="text-xs text-text-muted">sqft</p>
                </div>
              </>
            )}
          </div>
          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            <span className="rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
              <Check size={13} className="mr-1 inline" />
              {listing.furnishedStatus.replaceAll('_', ' ')}
            </span>
            {amenities.map((amenity) => (
              <span
                key={amenity}
                className="rounded-full border border-border bg-surface2 px-3 py-1.5 text-xs text-text-muted"
              >
                {amenity}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-border pt-4 text-sm">
            <div>
              <p className="text-xs text-text-muted">Security deposit</p>
              <p className="mt-1 font-semibold">
                {listing.deposit
                  ? `Rs. ${listing.deposit.toLocaleString()}`
                  : 'Not specified'}
              </p>
            </div>
            <div>
              <p className="text-xs text-text-muted">Available from</p>
              <p className="mt-1 font-semibold">
                {listing.availableFrom
                  ? new Date(listing.availableFrom).toLocaleDateString()
                  : 'Now / not specified'}
              </p>
            </div>
          </div>
        </section>
      </div>

      {usesHotelInventory && (
        <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
          <div>
            <h2 className="text-lg font-bold">Hotel and room details</h2>
            {hotelDetailsQuery.data?.hotel && (
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-text-muted">
                {hotelDetailsQuery.data.hotel.starRating != null && (
                  <span>
                    <strong>
                      {hotelDetailsQuery.data.hotel.starRating} star
                    </strong>{' '}
                    rating
                  </span>
                )}
                {hotelDetailsQuery.data.hotel.totalFloors != null && (
                  <span>
                    <strong>{hotelDetailsQuery.data.hotel.totalFloors}</strong>{' '}
                    floors
                  </span>
                )}
                {hotelDetailsQuery.data.hotel.checkInTime && (
                  <span>
                    Check-in{' '}
                    <strong>{hotelDetailsQuery.data.hotel.checkInTime}</strong>
                  </span>
                )}
                {hotelDetailsQuery.data.hotel.checkOutTime && (
                  <span>
                    Check-out{' '}
                    <strong>{hotelDetailsQuery.data.hotel.checkOutTime}</strong>
                  </span>
                )}
              </div>
            )}
            {!!hotelDetailsQuery.data?.hotel?.facilities?.length && (
              <div className="mt-3 flex flex-wrap gap-2">
                {hotelDetailsQuery.data.hotel.facilities.map((facility) => (
                  <span
                    key={facility}
                    className="rounded-full border border-border bg-surface2 px-2.5 py-1 text-xs"
                  >
                    {facility}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div>
            <h3 className="text-sm font-semibold">
              Room types and nightly rates
            </h3>
            {roomTypesQuery.isPending ? (
              <p className="mt-2 text-sm text-text-muted">
                Loading room types…
              </p>
            ) : roomTypesQuery.isError ? (
              <p role="alert" className="mt-2 text-sm text-red-600">
                Room types could not be loaded.
              </p>
            ) : roomTypesQuery.data?.length ? (
              <div className="mt-2 grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {roomTypesQuery.data.map((roomType) => (
                  <article
                    key={roomType.id}
                    className="min-w-0 overflow-hidden rounded-lg border border-border bg-surface2/40 p-3 text-sm"
                  >
                    <h4 className="break-words font-semibold">
                      {roomType.category.replaceAll('_', ' ')} ·{' '}
                      {roomType.bedType.replaceAll('_', ' ')}
                    </h4>
                    <p className="mt-1 text-xs text-text-muted">
                      Up to {roomType.capacity} guests ·{' '}
                      {roomType.numberOfRooms} rooms
                    </p>
                    <strong className="mt-2 block break-words text-primary">
                      PKR {roomType.price.toLocaleString()} / night
                    </strong>
                    <p className="mt-2 break-words text-xs text-text-muted">
                      {roomType.attachedBathroom
                        ? 'Attached bathroom'
                        : 'Shared bathroom'}{' '}
                      · {roomType.mealPlan.replaceAll('_', ' ').toLowerCase()}
                      {roomType.floors.length
                        ? ` · Floor: ${roomType.floors.join(', ')}`
                        : ''}
                    </p>
                    {!!roomType.amenities.length && (
                      <p className="mt-1 break-words text-xs text-text-muted">
                        Facilities: {roomType.amenities.join(', ')}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-text-muted">
                Room type details have not been added yet.
              </p>
            )}
          </div>
          {!!roomTypesQuery.data?.some((roomType) => roomType.rooms.length) && (
            <section className="min-w-0 rounded-xl border border-border bg-surface2/40 p-3 sm:p-4">
              <h3 className="font-semibold">Individual room availability</h3>
              <label className="mt-3 block w-full max-w-sm text-xs font-medium">
                Choose floor
                <select
                  value={activeHotelFloor}
                  onChange={(event) => {
                    setSelectedHotelFloor(event.target.value);
                    setSelectedHotelRoomId('');
                    setRentalHotelRoomId('');
                  }}
                  className="mt-1 w-full min-w-0 rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                >
                  {hotelFloorOptions.map((floor) => (
                    <option key={floor} value={floor}>
                      {floor}
                    </option>
                  ))}
                </select>
              </label>
              <p className="mt-2 text-xs text-text-muted">
                Choose check-in and check-out dates to see each room’s status. A
                booking blocks that room for its dates; other rooms remain
                available.
              </p>
              {hotelAvailabilityQuery.isError && hasValidStay && (
                <p role="alert" className="mt-2 text-xs text-red-600">
                  Room availability could not be checked.{' '}
                  <button
                    type="button"
                    className="underline"
                    onClick={() => void hotelAvailabilityQuery.refetch()}
                  >
                    Retry
                  </button>
                </p>
              )}
              <div className="mt-3 grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {roomTypesQuery.data.flatMap((roomType) =>
                  roomType.rooms
                    .filter(
                      (room) =>
                        (room.floor ?? 'Unassigned') === activeHotelFloor,
                    )
                    .map((room) => {
                      const status = !room.isAvailable
                        ? room.rentalRequests?.length
                          ? 'RESERVED'
                          : 'BOOKED'
                        : !hasValidStay
                          ? 'SELECT DATES'
                          : hotelAvailabilityQuery.isPending
                            ? 'CHECKING'
                            : hotelAvailabilityQuery.isError
                              ? 'CHECK FAILED'
                              : (hotelRoomAvailability.get(room.id) ??
                                'UNAVAILABLE');
                      const statusClass =
                        status === 'AVAILABLE'
                          ? 'bg-emerald-50 text-emerald-800'
                          : status === 'BOOKED' || status === 'HOLD'
                            ? 'bg-rose-50 text-rose-800'
                            : status === 'RESERVED'
                              ? 'bg-amber-50 text-amber-800'
                              : status === 'SELECT DATES' ||
                                  status === 'CHECKING'
                                ? 'bg-blue-50 text-blue-800'
                                : 'bg-gray-100 text-gray-700';
                      return (
                        <div
                          key={room.id}
                          className="flex min-w-0 items-center justify-between gap-2 rounded-md border border-border bg-surface px-2.5 py-2 text-xs"
                        >
                          <span className="min-w-0 break-words">
                            <strong>Room {room.roomNumber}</strong>
                            {room.floor ? ` · ${room.floor}` : ''}
                            <span className="block break-words text-text-muted">
                              {roomType.category.replaceAll('_', ' ')} ·{' '}
                              {roomType.bedType.replaceAll('_', ' ')} · Rs.{' '}
                              {(
                                room.basePrice ?? roomType.price
                              ).toLocaleString()}{' '}
                              / night
                            </span>
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2 py-1 font-semibold ${statusClass}`}
                          >
                            {status}
                          </span>
                        </div>
                      );
                    }),
                )}
              </div>
            </section>
          )}
        </section>
      )}

      <section className="grid grid-cols-1 items-start gap-5 md:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0 space-y-5">
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <h2 className="mb-3 text-lg font-bold">About this property</h2>
            <p className="whitespace-pre-line text-sm leading-7 text-text-muted">
              {listing.description ||
                'The landlord has not added a description yet.'}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <h2 className="mb-3 text-lg font-bold">Location</h2>
            <div className="rounded-xl border border-border bg-surface2 p-4 text-sm">
              <p className="font-semibold">{locationLabel}</p>
              <p className="mt-1 text-text-muted">
                {listing.address || 'Street address not provided'}
              </p>
            </div>
            {!!listing.nearbyLandmarks?.length && (
              <div className="mt-4">
                <h3 className="mb-2 font-semibold">Nearby places</h3>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {listing.nearbyLandmarks.map((place, index) => (
                    <li
                      key={`${place.category}-${place.name}-${index}`}
                      className="rounded-lg border border-border bg-surface2 p-3 text-sm"
                    >
                      <span className="font-medium">
                        {place.category.replaceAll('_', ' ')}
                      </span>
                      <span className="text-text-muted">
                        {' '}
                        · {place.name}
                        {place.distanceKm != null
                          ? ` · ${place.distanceKm} km`
                          : ''}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-text-muted">
                  Nearby-place names and distances are provided by the landlord.
                </p>
              </div>
            )}
            {hasMapCoordinates ? (
              <>
                <div className="mt-3 h-64 overflow-hidden rounded-xl border">
                  <MapContainer
                    center={[mapLatitude!, mapLongitude!]}
                    zoom={14}
                    scrollWheelZoom={false}
                    className="h-full w-full"
                  >
                    <TileLayer
                      attribution="&copy; OpenStreetMap contributors"
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <CircleMarker
                      center={[mapLatitude!, mapLongitude!]}
                      radius={8}
                      pathOptions={{ color: 'rgb(var(--rentra-primary))' }}
                    />
                  </MapContainer>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={directionsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-contrast"
                  >
                    <Navigation size={16} /> Open directions
                  </a>
                  <button
                    type="button"
                    onClick={checkDistanceFromMe}
                    disabled={checkingLocation}
                    className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-semibold disabled:cursor-wait disabled:opacity-60"
                  >
                    <LocateFixed size={16} />{' '}
                    {checkingLocation
                      ? 'Finding your location…'
                      : 'Distance from me'}
                  </button>
                </div>
                {distanceFromMeKm !== null && (
                  <p className="mt-2 text-sm font-medium" role="status">
                    This property is approximately{' '}
                    {distanceFromMeKm < 1
                      ? `${Math.round(distanceFromMeKm * 1000)} m`
                      : `${distanceFromMeKm.toFixed(1)} km`}{' '}
                    from your current location in a straight line. Road distance
                    and travel time may differ.
                  </p>
                )}
                {locationError && (
                  <p className="mt-2 text-sm text-red-600" role="alert">
                    {locationError}
                  </p>
                )}
                <p className="mt-2 text-xs text-text-muted">
                  Your location is requested only when you tap “Distance from
                  me”. Open directions sends the destination to Google Maps.
                </p>
              </>
            ) : (
              <>
                <p className="mt-3 rounded-lg border border-dashed border-border p-3 text-xs text-text-muted">
                  This listing has no saved map pin. You can still search its
                  address and area in Google Maps.
                </p>
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-contrast"
                >
                  <Navigation size={16} /> Open area in Maps
                </a>
              </>
            )}
          </div>
          {listing.hostelDetails && (
            <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
              <h2 className="mb-3 text-lg font-bold">Hostel facilities</h2>
              <div className="grid grid-cols-2 gap-2 text-sm">
                {[
                  [
                    'Available beds',
                    `${listing.hostelDetails.availableBeds} / ${listing.hostelDetails.bedCapacity}`,
                  ],
                  ['Rooms', String(listing.hostelRooms?.length ?? 0)],
                  ['Gender', listing.hostelDetails.genderPolicy],
                  [
                    'Mess',
                    listing.hostelDetails.messIncluded
                      ? 'Included'
                      : 'Not included',
                  ],
                  [
                    'WiFi',
                    listing.hostelDetails.wifiIncluded
                      ? 'Included'
                      : 'Not included',
                  ],
                  [
                    'Laundry',
                    listing.hostelDetails.laundryIncluded
                      ? 'Included'
                      : 'Not included',
                  ],
                  [
                    'Security',
                    listing.hostelDetails.securityIncluded
                      ? 'Included'
                      : 'Not included',
                  ],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-border bg-surface2/50 p-3"
                  >
                    <span className="text-xs text-text-muted">{label}</span>
                    <p className="font-semibold">{value}</p>
                  </div>
                ))}
              </div>
              {!!listing.hostelRooms?.length && (
                <div className="mt-3 space-y-2">
                  <h3 className="text-sm font-semibold">
                    Room and bed availability
                  </h3>
                  {listing.hostelRooms.map((room) => (
                    <div
                      key={room.id}
                      className="rounded-lg border border-border bg-surface2/50 px-3 py-2 text-sm"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-semibold">{room.roomNumber}</span>
                        <span className="font-semibold">
                          {room.availableBeds}/{room.capacity} beds free
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {room.beds.map((bed) => (
                          <span
                            key={bed.id}
                            className={`rounded-full border px-2 py-0.5 text-xs ${bed.status === 'AVAILABLE' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : bed.status === 'RESERVED' ? 'border-amber-200 bg-amber-50 text-amber-800' : bed.status === 'OCCUPIED' ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-border bg-surface text-text-muted'}`}
                          >
                            Bed {bed.bedNumber} ·{' '}
                            {bed.status === 'AVAILABLE'
                              ? 'Available'
                              : bed.status === 'RESERVED'
                                ? 'Reserved'
                                : bed.status === 'OCCUPIED'
                                  ? 'Booked'
                                  : 'Maintenance'}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          <section
            aria-labelledby="property-reviews-heading"
            className="rounded-2xl border border-border bg-surface p-5 shadow-sm"
          >
            <h2
              id="property-reviews-heading"
              className="mb-3 text-lg font-bold"
            >
              Guest reviews
            </h2>
            {propertyReviewsQuery.isPending ? (
              <p className="text-sm text-text-muted">Loading reviews...</p>
            ) : propertyReviewsQuery.isError ? (
              <div role="alert" className="text-sm text-red-600">
                Reviews could not be loaded.{' '}
                <button
                  onClick={() => void propertyReviewsQuery.refetch()}
                  className="underline"
                >
                  Retry
                </button>
              </div>
            ) : reviews.length ? (
              <div className="space-y-3">
                {reviews.map((review) => (
                  <article
                    key={review.id}
                    className="rounded-xl border border-border bg-surface2/40 p-4"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <p className="font-semibold">
                        {review.user?.fullName ?? 'Rentra user'}
                      </p>
                      <span className="inline-flex items-center gap-1 text-sm">
                        <Star size={14} className="text-amber-500" />{' '}
                        {review.rating}/5
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-text-muted">
                      {new Date(review.createdAt).toLocaleDateString()}
                    </p>
                    {review.comment && (
                      <p className="mt-3 text-sm leading-6 text-text-muted">
                        {review.comment}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-border p-4 text-sm text-text-muted">
                No property reviews have been posted yet.
              </p>
            )}
          </section>
        </div>

        <aside className="h-fit space-y-4 md:sticky md:top-4 rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <h2 className="border-b border-border pb-3 text-lg font-bold">
            Landlord and contact
          </h2>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-lg font-bold text-primary">
              {listing.landlord.fullName.slice(0, 1) || '?'}
            </div>
            <div>
              <p className="font-bold">{listing.landlord.fullName}</p>
              <p className="text-xs text-text-muted">Property owner</p>
            </div>
          </div>
          <div className="space-y-2 rounded-xl border border-border bg-surface2/50 p-3 text-sm">
            {listing.landlord.isVerified && (
              <p className="font-medium text-primary">
                <ShieldCheck size={15} className="mr-1 inline" />
                Identity verified
              </p>
            )}
            <p className="flex items-center gap-1">
              <Star size={15} className="text-amber-500" /> Trust Score:{' '}
              <strong>
                {listing.landlord.trustScore ?? 'Not available'}
                {listing.landlord.trustScore != null ? '/100' : ''}
              </strong>
            </p>
            <p>
              Response rate:{' '}
              <strong>
                {listing.landlordResponseRate == null
                  ? 'New'
                  : `${listing.landlordResponseRate}%`}
              </strong>
              {listing.landlordResponseSampleSize ? (
                <span className="text-xs text-text-muted">
                  {' '}
                  · {listing.landlordResponseSampleSize} recent requests
                </span>
              ) : null}
            </p>
            <p>
              Typical reply:{' '}
              <strong>
                {listing.landlordAverageResponseHours == null
                  ? 'Not enough data'
                  : listing.landlordAverageResponseHours < 1
                    ? 'under 1 hour'
                    : `${listing.landlordAverageResponseHours} hours`}
              </strong>
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => void toggleSaved()}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-border px-3 py-2 text-sm font-semibold transition hover:bg-surface2"
            >
              <Heart size={16} fill={saved ? 'currentColor' : 'none'} />{' '}
              {saved ? 'Saved' : 'Save'}
            </button>
            <button
              onClick={() => void startChat()}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-border px-3 py-2 text-sm font-semibold transition hover:bg-surface2"
            >
              <MessageCircle size={16} /> Chat
            </button>
          </div>
          <button
            onClick={() => {
              const ids = JSON.parse(
                localStorage.getItem('rentra:compare-listings') || '[]',
              ) as string[];
              if (!ids.includes(listing.id) && ids.length >= 3) {
                toast.error(
                  'Compare up to three properties. Remove one first.',
                );
                return;
              }
              localStorage.setItem(
                'rentra:compare-listings',
                JSON.stringify([...new Set([...ids, listing.id])]),
              );
              navigate('/compare');
            }}
            className="w-full rounded-lg border border-border px-3 py-2 text-sm font-semibold hover:bg-surface2"
          >
            Add to property comparison
          </button>
          {listing.propertyId && canRent ? (
            <div className="space-y-3 border-t border-border pt-4">
              <div className="space-y-2 rounded-xl border border-border p-3">
                <h3 className="font-semibold">Schedule a viewing</h3>
                <label className="block text-xs">
                  Preferred date and time
                  <input
                    type="datetime-local"
                    min={new Date(Date.now() + 60_000)
                      .toISOString()
                      .slice(0, 16)}
                    value={viewingAt}
                    onChange={(event) => setViewingAt(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                  />
                </label>
                <button
                  onClick={() => void requestViewing()}
                  className="w-full rounded-lg border border-primary px-3 py-2 text-sm font-semibold text-primary"
                >
                  Request viewing
                </button>
                <p className="text-xs text-text-muted">
                  The landlord must confirm the appointment. Manage it under
                  Viewings.
                </p>
              </div>
              {isShortTerm ? (
                <>
                  <h3 className="font-semibold">Book a stay</h3>
                  <label className="block text-xs">
                    Check-in
                    <input
                      type="date"
                      min={new Date().toISOString().slice(0, 10)}
                      value={checkIn}
                      onChange={(event) => setCheckIn(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                    />
                  </label>
                  <label className="block text-xs">
                    Check-out
                    <input
                      type="date"
                      min={checkIn || new Date().toISOString().slice(0, 10)}
                      value={checkOut}
                      onChange={(event) => setCheckOut(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                    />
                  </label>
                  <label className="block text-xs">
                    Guests
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={guests}
                      onChange={(event) =>
                        setGuests(Number(event.target.value))
                      }
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                    />
                  </label>
                  {usesHotelInventory &&
                    (roomTypesQuery.isError ? (
                      <div role="alert" className="text-xs text-red-600">
                        Room inventory could not be loaded.{' '}
                        <button
                          onClick={() => void roomTypesQuery.refetch()}
                          className="underline"
                        >
                          Retry
                        </button>
                      </div>
                    ) : (
                      <label className="block text-xs">
                        Available hotel / guest-house room
                        <select
                          value={selectedHotelRoomId}
                          onChange={(event) =>
                            setSelectedHotelRoomId(event.target.value)
                          }
                          className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                        >
                          <option value="">
                            {roomTypesQuery.isPending
                              ? 'Loading room inventory...'
                              : hasValidStay && hotelAvailabilityQuery.isPending
                                ? 'Checking room availability...'
                                : 'Select a room'}
                          </option>
                          {hotelRoomOptions
                            .filter((room) => room.capacity >= guests)
                            .map((room) => (
                              <option key={room.id} value={room.id}>
                                {room.typeName} · Room {room.roomNumber}
                                {room.floor ? ` · Floor ${room.floor}` : ''} ·
                                Rs. {(room.basePrice ?? 0).toLocaleString()}
                              </option>
                            ))}
                        </select>
                      </label>
                    ))}
                  {usesHotelInventory &&
                    hasValidStay &&
                    hotelAvailabilityQuery.isError && (
                      <p role="alert" className="text-xs text-red-600">
                        Could not check room availability for these dates.{' '}
                        <button
                          type="button"
                          className="underline"
                          onClick={() => void hotelAvailabilityQuery.refetch()}
                        >
                          Retry
                        </button>
                      </p>
                    )}
                  {usesHotelInventory &&
                    !roomTypesQuery.isPending &&
                    !roomTypesQuery.isError &&
                    !hotelAvailabilityQuery.isPending &&
                    hotelRoomOptions.filter((room) => room.capacity >= guests)
                      .length === 0 && (
                      <p className="text-xs text-amber-700">
                        No rooms are available for the selected dates and guest
                        count.
                      </p>
                    )}
                  {usesHostelInventory && (
                    <label className="block text-xs">
                      Available hostel bed
                      <select
                        value={selectedHostelBedId}
                        onChange={(event) =>
                          setSelectedHostelBedId(event.target.value)
                        }
                        className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                      >
                        <option value="">Select a bed</option>
                        {hostelBedOptions.map((bed) => (
                          <option key={bed.id} value={bed.id}>
                            Room {bed.roomNumber} · Bed {bed.bedNumber} · Rs.{' '}
                            {bed.price.toLocaleString()}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {usesHostelInventory && hostelBedOptions.length === 0 && (
                    <p className="text-xs text-amber-700">
                      No available hostel beds are currently listed.
                    </p>
                  )}
                  <button
                    disabled={
                      actionPending ||
                      roomTypesQuery.isPending ||
                      (usesHotelInventory &&
                        (roomTypesQuery.isError ||
                          hotelRoomOptions.length === 0)) ||
                      (usesHostelInventory && hostelBedOptions.length === 0)
                    }
                    onClick={() => void submitBooking()}
                    className="w-full rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-primary-contrast disabled:opacity-50"
                  >
                    {actionPending
                      ? 'Checking availability...'
                      : 'Check availability and request booking'}
                  </button>
                  <p className="text-xs leading-5 text-gray-500">
                    The backend rechecks the selected dates, inventory, and
                    price. A booking request is not a completed or paid
                    reservation. Online payment is not currently configured.
                  </p>
                </>
              ) : (
                <>
                  <h3 className="font-semibold">Request this rental</h3>
                  {usesHotelInventory && (
                    <div className="space-y-2 rounded-xl border border-border bg-surface2/50 p-3">
                      <p className="text-sm font-semibold">
                        Choose the exact hotel room for your agreement
                      </p>
                      {roomTypesQuery.isError ? (
                        <p role="alert" className="text-xs text-red-600">
                          Room inventory could not be loaded.{' '}
                          <button
                            type="button"
                            className="underline"
                            onClick={() => void roomTypesQuery.refetch()}
                          >
                            Retry
                          </button>
                        </p>
                      ) : (
                        <label className="block text-xs">
                          Available room
                          <select
                            value={rentalHotelRoomId}
                            onChange={(event) =>
                              setRentalHotelRoomId(event.target.value)
                            }
                            className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                          >
                            <option value="">
                              {roomTypesQuery.isPending
                                ? 'Loading rooms...'
                                : 'Select a room'}
                            </option>
                            {hotelRoomOptions
                              .filter((room) => room.capacity >= guests)
                              .map((room) => (
                                <option key={room.id} value={room.id}>
                                  {room.typeName} · {room.roomNumber}
                                  {room.floor ? ` · Floor ${room.floor}` : ''}
                                </option>
                              ))}
                          </select>
                        </label>
                      )}
                      {hotelRoomOptions.length === 0 &&
                        !roomTypesQuery.isPending && (
                          <p className="text-xs text-amber-700">
                            No unreserved hotel rooms are available. Other room
                            types remain visible on this listing.
                          </p>
                        )}
                      <p className="text-xs text-text-muted">
                        The selected room is held for this request and becomes
                        booked if the landlord accepts and creates the
                        agreement. Other rooms stay available.
                      </p>
                    </div>
                  )}
                  {usesHostelInventory && (
                    <div className="space-y-2 rounded-xl border border-border bg-surface2/50 p-3">
                      <p className="text-sm font-semibold">
                        Choose your hostel accommodation
                      </p>
                      <label className="block text-xs">
                        What do you need?
                        <select
                          value={hostelRequestMode}
                          onChange={(event) => {
                            setHostelRequestMode(
                              event.target.value as 'ROOM' | 'BED',
                            );
                            setHostelRequestRoomId('');
                            setHostelRequestBedId('');
                            setGuests(1);
                          }}
                          className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                        >
                          <option value="BED">One bed / seat</option>
                          <option value="ROOM">The whole room</option>
                        </select>
                      </label>
                      <label className="block text-xs">
                        Available room
                        <select
                          value={hostelRequestRoomId}
                          onChange={(event) => {
                            setHostelRequestRoomId(event.target.value);
                            setHostelRequestBedId('');
                            const room = listing.hostelRooms?.find(
                              (item) => item.id === event.target.value,
                            );
                            setGuests(
                              hostelRequestMode === 'ROOM'
                                ? (room?.capacity ?? 1)
                                : 1,
                            );
                          }}
                          className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                        >
                          <option value="">Select a room</option>
                          {hostelRequestRooms.map((room) => (
                            <option key={room.id} value={room.id}>
                              {room.roomNumber} · {room.availableBeds}/
                              {room.capacity} beds free · PKR{' '}
                              {(
                                room.price *
                                (hostelRequestMode === 'ROOM'
                                  ? room.capacity
                                  : 1)
                              ).toLocaleString()}{' '}
                              / month
                            </option>
                          ))}
                        </select>
                      </label>
                      {hostelRequestMode === 'BED' && hostelRequestRoomId && (
                        <label className="block text-xs">
                          Free bed / seat
                          <select
                            value={hostelRequestBedId}
                            onChange={(event) =>
                              setHostelRequestBedId(event.target.value)
                            }
                            className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                          >
                            <option value="">Select a bed</option>
                            {hostelRequestBeds.map((bed) => (
                              <option key={bed.id} value={bed.id}>
                                Bed {bed.bedNumber}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      {hostelRequestRooms.length === 0 && (
                        <p className="text-xs text-amber-700">
                          No inventory matches this selection. Try choosing one
                          free bed or check another room.
                        </p>
                      )}
                      <p className="text-xs text-text-muted">
                        The selected bed or whole room is held while the
                        landlord reviews your request. The remaining free seats
                        stay listed.
                      </p>
                    </div>
                  )}
                  <label className="block text-xs">
                    Move-in date
                    <input
                      type="date"
                      value={moveInDate}
                      onChange={(event) => setMoveInDate(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                    />
                  </label>
                  <label className="block text-xs">
                    Duration (months)
                    <input
                      type="number"
                      min={1}
                      value={duration}
                      onChange={(event) =>
                        setDuration(Number(event.target.value))
                      }
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                    />
                  </label>
                  <label className="block text-xs">
                    Occupants
                    <input
                      type="number"
                      min={1}
                      max={
                        usesHostelInventory
                          ? hostelRequestMode === 'BED'
                            ? 1
                            : (listing.hostelRooms?.find(
                                (room) => room.id === hostelRequestRoomId,
                              )?.capacity ?? 1)
                          : undefined
                      }
                      value={guests}
                      onChange={(event) =>
                        setGuests(Number(event.target.value))
                      }
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                    />
                  </label>
                  <label className="block text-xs">
                    Message (optional)
                    <textarea
                      maxLength={2000}
                      value={requestMessage}
                      onChange={(event) =>
                        setRequestMessage(event.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                    />
                  </label>
                  <button
                    disabled={
                      actionPending ||
                      (usesHotelInventory &&
                        (roomTypesQuery.isPending ||
                          roomTypesQuery.isError ||
                          hotelRoomOptions.length === 0))
                    }
                    onClick={() => void submitRentalRequest()}
                    className="w-full rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-primary-contrast disabled:opacity-50"
                  >
                    {actionPending
                      ? 'Sending request...'
                      : 'Send rental request'}
                  </button>
                </>
              )}
            </div>
          ) : listing.propertyId && !isAuthenticated ? (
            <button
              onClick={() =>
                navigate('/login', {
                  state: { from: `${location.pathname}${location.search}` },
                })
              }
              className="w-full rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-primary-contrast"
            >
              Sign in to rent or book
            </button>
          ) : !listing.propertyId ? (
            <p className="text-xs text-gray-500">
              Online rental requests and bookings are unavailable because this
              listing has no linked property record.
            </p>
          ) : (
            <p className="text-xs text-gray-500">
              Rental requests and bookings are available to tenant accounts.
            </p>
          )}
        </aside>
      </section>
    </div>
  );
}
