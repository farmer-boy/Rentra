# Database Reference

## Source and conventions

The authoritative schema is [`../packages/database/prisma/schema.prisma`](../packages/database/prisma/schema.prisma); migration history is represented in the migration directories under [`../packages/database/prisma/migrations/`](../packages/database/prisma/migrations/migration_lock.toml). PostgreSQL is configured with `DATABASE_URL` and `DIRECT_URL`. Prisma `String` identifiers generally use `cuid()`; database-native types and `@map` names are noted in schema. `?` means nullable; `[]` means a relation/list; `@id`, `@unique`, `@@unique`, `@index`, `@default`, and `@relation` define constraints and behavior.

## Complete model field inventory

The full field/type/key/relation inventory below is generated from the current Prisma schema; update it whenever the schema changes. Relation details and enum definitions remain explicit in the schema, which is linked rather than duplicated incompletely.

### Complete Prisma model inventory

Field inventory generated directly from the checked-in Prisma schema (59 models). Types retain Prisma notation. `@id` marks primary key; `@relation` shows relation fields and scalar FK declarations; defaults, unique keys, checks and indexes are retained verbatim. The schema remains authoritative for exact SQL-native mappings.

#### `User`

- `id`: `String`    @id @default(cuid())
- `email`: `String`    @unique
- `phone`: `String`    @unique
- `password`: `String`
- `fullName`: `String`
- `cnic`: `String?`   @unique
- `roles`: `Role[]`    @default([TENANT])
- `trustScore`: `Int`       @default(50)
- `isVerified`: `Boolean`   @default(false)
- `emailVerifiedAt`: `DateTime?`
- `phoneVerifiedAt`: `DateTime?`
- `isSuspended`: `Boolean`   @default(false)
- `supportBlockedUntil`: `DateTime?`
- `supportWarningCount`: `Int`       @default(0)
- `createdAt`: `DateTime`  @default(now())
- `updatedAt`: `DateTime`  @updatedAt
- `profile`: `UserProfile?`
- `landlordProfile`: `LandlordProfile?`
- `agentProfile`: `AgentProfile?`
- `verificationRecords`: `VerificationRecord[]`
- `properties`: `Property[]`
- `managedProperties`: `PropertyManager[]`
- `listings`: `Listing[]`
- `favorites`: `Favorite[]`
- `savedSearches`: `SavedSearch[]`
- `reviews`: `Review[]`
- `reviewsAsLandlord`: `Review[]`                     @relation("ReviewLandlord")
- `reviewsAsTenant`: `Review[]`                     @relation("ReviewTenant")
- `agreementPresence`: `AgreementPresence[]`
- `terminationReviewsGiven`: `AgreementTerminationReview[]` @relation("TerminationReviewReviewer")
- `terminationReviewsReceived`: `AgreementTerminationReview[]` @relation("TerminationReviewTarget")
- `bookings`: `Booking[]`
- `propertyViews`: `PropertyView[]`
- `notifications`: `Notification[]`
- `reports`: `Report[]`                     @relation("ReportReporter")
- `reportsAssigned`: `Report[]`                     @relation("AssignedReports")
- `adminActions`: `AdminAction[]`
- `rentalsAsTenant`: `RentalRequest[]`              @relation("RequestTenant")
- `rentalsAsLandlord`: `RentalRequest[]`              @relation("RequestLandlord")
- `tenantAgreements`: `Agreement[]`                  @relation("TenantAgreements")
- `landlordAgreements`: `Agreement[]`                  @relation("LandlordAgreements")
- `payments`: `Payment[]`
- `boostOrders`: `BoostOrder[]`
- `disputesCreated`: `Dispute[]`                    @relation("DisputeCreator")
- `disputesAssigned`: `Dispute[]`                    @relation("AssignedDisputes")
- `conversationsAsUser1`: `Conversation[]`               @relation("User1")
- `conversationsAsUser2`: `Conversation[]`               @relation("User2")
- `conversationStates`: `ConversationUserState[]`
- `sentMessages`: `Message[]`                    @relation("Sender")
- `messageStars`: `MessageStar[]`
- `verificationTokens`: `VerificationToken[]`
- `resetPasswordTokens`: `ResetPasswordToken[]`
- `refreshTokens`: `RefreshToken[]`
- `trustScores`: `TrustScore[]`
- `verificationSubmissions`: `VerificationSubmission[]`     @relation("VerificationSubmitter")
- `reviewedVerifications`: `VerificationSubmission[]`     @relation("VerificationReviewer")
- `verificationChallenges`: `VerificationChallenge[]`
- `supportTickets`: `SupportTicket[]`
- `supportTicketMessages`: `SupportTicketMessage[]`
- `maintenanceRequestsAsTenant`: `MaintenanceRequest[]`         @relation("MaintenanceTenant")
- `maintenanceRequestsAsLandlord`: `MaintenanceRequest[]`         @relation("MaintenanceLandlord")
- `viewingAppointmentsAsTenant`: `ViewingAppointment[]`          @relation("ViewingTenant")
- `viewingAppointmentsAsLandlord`: `ViewingAppointment[]`          @relation("ViewingLandlord")
- `depositEntriesAsActor`: `DepositLedgerEntry[]`          @relation("DepositLedgerActor")
- `depositEntriesAsConfirmer`: `DepositLedgerEntry[]`          @relation("DepositLedgerConfirmer")

#### `UserProfile`

- `id`: `String`   @id @default(cuid())
- `userId`: `String`   @unique
- `bio`: `String?`
- `avatarUrl`: `String?`
- `city`: `String?`
- `country`: `String?`  @default("Pakistan")
- `isBusiness`: `Boolean`  @default(false)
- `createdAt`: `DateTime` @default(now())
- `updatedAt`: `DateTime` @updatedAt
- `user`: `User` @relation(fields: [userId], references: [id], onDelete: Cascade)

#### `VerificationRecord`

- `id`: `String`                 @id @default(cuid())
- `userId`: `String`
- `recordType`: `String`
- `status`: `UserVerificationStatus` @default(PENDING)
- `fileUrl`: `String?`
- `notes`: `String?`
- `createdAt`: `DateTime`               @default(now())
- `reviewedAt`: `DateTime?`
- `user`: `User` @relation(fields: [userId], references: [id], onDelete: Cascade)
- `@@index([userId, status])`

#### `AgentProfile`

- `id`: `String`   @id @default(cuid())
- `userId`: `String`   @unique
- `companyName`: `String?`
- `licenseNumber`: `String?`
- `isVerified`: `Boolean`  @default(false)
- `createdAt`: `DateTime` @default(now())
- `updatedAt`: `DateTime` @updatedAt
- `user`: `User` @relation(fields: [userId], references: [id], onDelete: Cascade)

#### `LandlordProfile`

- `id`: `String`   @id @default(cuid())
- `userId`: `String`   @unique
- `displayName`: `String?`
- `bio`: `String?`
- `avatarUrl`: `String?`
- `isVerified`: `Boolean`  @default(false)
- `createdAt`: `DateTime` @default(now())
- `updatedAt`: `DateTime` @updatedAt
- `user`: `User` @relation(fields: [userId], references: [id], onDelete: Cascade)

#### `Location`

- `id`: `String`        @id @default(cuid())
- `name`: `String`
- `slug`: `String`
- `level`: `LocationLevel`
- `parentId`: `String?`
- `latitude`: `Float?`
- `longitude`: `Float?`
- `createdAt`: `DateTime`      @default(now())
- `updatedAt`: `DateTime`      @updatedAt
- `parent`: `Location?`  @relation("LocationHierarchy", fields: [parentId], references: [id], onDelete: Cascade)
- `children`: `Location[]` @relation("LocationHierarchy")
- `properties`: `Property[]` @relation("PropertyLocation")
- `listings`: `Listing[]`  @relation("ListingLocation")
- `@@unique([parentId, slug])`
- `@@index([level])`
- `@@index([parentId])`
- `@@index([latitude, longitude])`

#### `Property`

- `id`: `String`              @id @default(cuid())
- `ownerId`: `String`
- `title`: `String`
- `description`: `String?`
- `propertyType`: `PropertyType`
- `rentalMode`: `RentalDuration`      @default(MONTHLY)
- `price`: `Int`                 @default(0)
- `securityDeposit`: `Int?`
- `estimatedUtilities`: `Int?`
- `utilitiesIncluded`: `Boolean?`
- `bedrooms`: `Int`                 @default(0)
- `bathrooms`: `Int`                 @default(0)
- `areaSizeSqft`: `Int?`
- `areaSizeMarla`: `Float?`
- `areaSizeUnit`: `String?`
- `floor`: `String?`
- `furnishedStatus`: `FurnishedStatus`     @default(UNFURNISHED)
- `hostelBedsPerRoom`: `Int?`
- `hostelRentPerBed`: `Int?`
- `hostelGenderPolicy`: `HostelGenderPolicy?`
- `mealsIncluded`: `Boolean`             @default(false)
- `availability`: `ListingAvailability` @default(AVAILABLE)
- `rules`: `String?`
- `status`: `PropertyStatus`      @default(PENDING_VERIFICATION)
- `verificationStatus`: `VerificationStatus`  @default(UNVERIFIED)
- `country`: `String`              @default("Pakistan")
- `city`: `String?`
- `area`: `String?`
- `address`: `String`
- `latitude`: `Float?`
- `longitude`: `Float?`
- `locationId`: `String?`
- `createdAt`: `DateTime`            @default(now())
- `updatedAt`: `DateTime`            @updatedAt
- `owner`: `User`                     @relation(fields: [ownerId], references: [id], onDelete: Cascade)
- `location`: `Location?`                @relation("PropertyLocation", fields: [locationId], references: [id], onDelete: SetNull)
- `managers`: `PropertyManager[]`
- `images`: `PropertyImage[]`          @relation("PropertyImageProperty")
- `amenities`: `PropertyAmenity[]`
- `listings`: `Listing[]`
- `favorites`: `Favorite[]`               @relation("FavoriteProperty")
- `views`: `PropertyView[]`           @relation("PropertyViewProperty")
- `bookings`: `Booking[]`
- `rentalRequests`: `RentalRequest[]`
- `agreements`: `Agreement[]`
- `reviews`: `Review[]`                 @relation("ReviewProperty")
- `reports`: `Report[]`                 @relation("ReportProperty")
- `availabilityData`: `Availability[]`
- `hotel`: `Hotel?`
- `hostel`: `Hostel?`
- `disputes`: `Dispute[]`
- `conversations`: `Conversation[]`
- `verificationSubmissions`: `VerificationSubmission[]`
- `maintenanceRequests`: `MaintenanceRequest[]`
- `@@index([ownerId, status])`
- `@@index([verificationStatus, status])`
- `@@index([status, createdAt])`
- `@@index([status, price])`
- `@@index([status, bedrooms, bathrooms])`
- `@@index([status, rentalMode, furnishedStatus, availability])`
- `@@index([propertyType, status])`
- `@@index([rentalMode, status])`
- `@@index([price])`
- `@@index([propertyType])`
- `@@index([city, area])`
- `@@index([locationId])`
- `@@index([latitude, longitude])`

#### `PropertyManager`

- `id`: `String`   @id @default(cuid())
- `propertyId`: `String`
- `userId`: `String`
- `createdAt`: `DateTime` @default(now())
- `property`: `Property` @relation(fields: [propertyId], references: [id], onDelete: Cascade)
- `user`: `User`     @relation(fields: [userId], references: [id], onDelete: Cascade)
- `@@unique([propertyId, userId])`
- `@@index([userId])`

#### `PropertyImage`

- `id`: `String`   @id @default(cuid())
- `propertyId`: `String?`
- `listingId`: `String?`
- `url`: `String`
- `publicId`: `String?`
- `altText`: `String?`
- `sortOrder`: `Int`      @default(0)
- `isPrimary`: `Boolean`  @default(false)
- `createdAt`: `DateTime` @default(now())
- `property`: `Property?` @relation("PropertyImageProperty", fields: [propertyId], references: [id], onDelete: Cascade)
- `listing`: `Listing?`  @relation("ListingImage", fields: [listingId], references: [id], onDelete: Cascade)
- `@@index([propertyId, sortOrder])`
- `@@index([listingId, sortOrder])`

#### `Amenity`

- `id`: `String`   @id @default(cuid())
- `name`: `String`   @unique
- `createdAt`: `DateTime` @default(now())
- `listings`: `PropertyAmenity[]`

#### `PropertyAmenity`

- `id`: `String`  @id @default(cuid())
- `propertyId`: `String?`
- `listingId`: `String?`
- `amenityId`: `String`
- `property`: `Property?` @relation(fields: [propertyId], references: [id], onDelete: Cascade)
- `listing`: `Listing?`  @relation("ListingAmenity", fields: [listingId], references: [id], onDelete: Cascade)
- `amenity`: `Amenity`   @relation(fields: [amenityId], references: [id], onDelete: Cascade)
- `@@unique([propertyId, amenityId])`
- `@@unique([listingId, amenityId])`
- `@@index([propertyId])`
- `@@index([listingId])`
- `@@index([amenityId])`

#### `Listing`

- `id`: `String`                   @id @default(cuid())
- `propertyId`: `String?`
- `title`: `String`
- `description`: `String`
- `rules`: `String?`
- `area`: `String`
- `city`: `String`
- `address`: `String`
- `type`: `PropertyType`
- `bedrooms`: `Int`
- `bathrooms`: `Int`
- `unitCount`: `Int`                      @default(1)
- `roomCount`: `Int`                      @default(0)
- `sqft`: `Int`
- `rent`: `Int`
- `estimatedRent`: `Int?`
- `priceBadge`: `String?`
- `deposit`: `Int?`
- `estimatedUtilities`: `Int?`
- `utilitiesIncluded`: `Boolean?`
- `rentalDuration`: `RentalDuration`           @default(MONTHLY)
- `listingMode`: `ListingMode`              @default(LONG_TERM)
- `availableFrom`: `DateTime?`
- `latitude`: `Float?`
- `longitude`: `Float?`
- `status`: `ListingStatus`            @default(PENDING)
- `publicationStatus`: `ListingPublicationStatus` @default(PUBLISHED)
- `availability`: `ListingAvailability`      @default(AVAILABLE)
- `furnishedStatus`: `FurnishedStatus`          @default(UNFURNISHED)
- `fraudScore`: `Float`                    @default(0)
- `photos`: `String[]`
- `landlordId`: `String`
- `locationId`: `String?`
- `isFeatured`: `Boolean`                  @default(false)
- `isInstantBookable`: `Boolean`                  @default(false)
- `createdAt`: `DateTime`                 @default(now())
- `updatedAt`: `DateTime`                 @updatedAt
- `property`: `Property?`         @relation(fields: [propertyId], references: [id], onDelete: SetNull)
- `landlord`: `User`              @relation(fields: [landlordId], references: [id], onDelete: Cascade)
- `location`: `Location?`         @relation("ListingLocation", fields: [locationId], references: [id], onDelete: SetNull)
- `images`: `PropertyImage[]`   @relation("ListingImage")
- `amenities`: `PropertyAmenity[]` @relation("ListingAmenity")
- `hostelDetails`: `HostelDetails?`
- `hostelRooms`: `HostelRoom[]`
- `favorites`: `Favorite[]`        @relation("FavoriteListing")
- `rentalRequests`: `RentalRequest[]`
- `viewingAppointments`: `ViewingAppointment[]`
- `agreements`: `Agreement[]`
- `reviews`: `Review[]`          @relation("ReviewListing")
- `reports`: `Report[]`          @relation("ReportListing")
- `propertyViews`: `PropertyView[]`    @relation("PropertyViewListing")
- `conversations`: `Conversation[]`    @relation("ConversationListing")
- `bookings`: `Booking[]`
- `availabilityData`: `Availability[]`
- `@@index([city])`
- `@@index([area])`
- `@@index([type])`
- `@@index([status])`
- `@@index([rent])`
- `@@index([bedrooms])`
- `@@index([roomCount])`
- `@@index([landlordId])`
- `@@index([locationId])`
- `@@index([latitude, longitude])`

#### `Hotel`

- `id`: `String`   @id @default(cuid())
- `propertyId`: `String`   @unique
- `starRating`: `Int?`
- `checkInTime`: `String?`
- `checkOutTime`: `String?`
- `createdAt`: `DateTime` @default(now())
- `updatedAt`: `DateTime` @updatedAt
- `property`: `Property`    @relation(fields: [propertyId], references: [id], onDelete: Cascade)
- `roomTypes`: `RoomType[]`
- `rooms`: `HotelRoom[]`

#### `RoomType`

- `id`: `String`   @id @default(cuid())
- `hotelId`: `String`
- `name`: `String`
- `capacity`: `Int`
- `price`: `Int`
- `amenities`: `String[]`
- `numberOfRooms`: `Int`      @default(0)
- `createdAt`: `DateTime` @default(now())
- `updatedAt`: `DateTime` @updatedAt
- `hotel`: `Hotel`       @relation(fields: [hotelId], references: [id], onDelete: Cascade)
- `rooms`: `HotelRoom[]`
- `@@unique([hotelId, name])`
- `@@index([hotelId])`

#### `HotelRoom`

- `id`: `String`   @id @default(cuid())
- `hotelId`: `String`
- `roomNumber`: `String`
- `roomTypeId`: `String?`
- `capacity`: `Int`
- `basePrice`: `Int?`
- `isAvailable`: `Boolean`  @default(true)
- `createdAt`: `DateTime` @default(now())
- `updatedAt`: `DateTime` @updatedAt
- `hotel`: `Hotel`          @relation(fields: [hotelId], references: [id], onDelete: Cascade)
- `roomType`: `RoomType?`      @relation(fields: [roomTypeId], references: [id], onDelete: SetNull)
- `bookings`: `Booking[]`
- `availability`: `Availability[]`
- `@@unique([hotelId, roomNumber])`
- `@@index([hotelId])`
- `@@index([roomTypeId])`

#### `Hostel`

- `id`: `String`   @id @default(cuid())
- `propertyId`: `String`   @unique
- `genderPolicy`: `String?`
- `createdAt`: `DateTime` @default(now())
- `updatedAt`: `DateTime` @updatedAt
- `property`: `Property`     @relation(fields: [propertyId], references: [id], onDelete: Cascade)
- `rooms`: `HostelRoom[]`

#### `HostelDetails`

- `id`: `String`             @id @default(cuid())
- `listingId`: `String`             @unique
- `buildingName`: `String`
- `genderPolicy`: `HostelGenderPolicy`
- `bedCapacity`: `Int`
- `availableBeds`: `Int`
- `messIncluded`: `Boolean`            @default(false)
- `wifiIncluded`: `Boolean`            @default(false)
- `laundryIncluded`: `Boolean`            @default(false)
- `electricityIncluded`: `Boolean`            @default(false)
- `securityIncluded`: `Boolean`            @default(false)
- `createdAt`: `DateTime`           @default(now())
- `updatedAt`: `DateTime`           @updatedAt
- `listing`: `Listing` @relation(fields: [listingId], references: [id], onDelete: Cascade)

#### `HostelRoom`

- `id`: `String`              @id @default(cuid())
- `listingId`: `String`
- `hostelId`: `String?`
- `roomNumber`: `String`
- `roomType`: `String`              @default("STANDARD")
- `capacity`: `Int`
- `availableBeds`: `Int`
- `genderPolicy`: `HostelGenderPolicy?`
- `price`: `Int`                 @default(0)
- `createdAt`: `DateTime`            @default(now())
- `updatedAt`: `DateTime`            @updatedAt
- `listing`: `Listing`        @relation(fields: [listingId], references: [id], onDelete: Cascade)
- `hostel`: `Hostel?`        @relation(fields: [hostelId], references: [id], onDelete: SetNull)
- `beds`: `HostelBed[]`
- `availability`: `Availability[]`
- `@@unique([listingId, roomNumber])`
- `@@index([listingId])`

#### `HostelBed`

- `id`: `String`          @id @default(cuid())
- `hostelRoomId`: `String`
- `bedNumber`: `String`
- `status`: `HostelBedStatus` @default(AVAILABLE)
- `createdAt`: `DateTime`        @default(now())
- `updatedAt`: `DateTime`        @updatedAt
- `room`: `HostelRoom`     @relation(fields: [hostelRoomId], references: [id], onDelete: Cascade)
- `bookings`: `Booking[]`
- `availability`: `Availability[]`
- `@@unique([hostelRoomId, bedNumber])`
- `@@index([hostelRoomId])`

#### `Availability`

- `id`: `String`             @id @default(cuid())
- `propertyId`: `String?`
- `listingId`: `String?`
- `hotelRoomId`: `String?`
- `hostelRoomId`: `String?`
- `hostelBedId`: `String?`
- `date`: `DateTime`
- `status`: `AvailabilityStatus` @default(AVAILABLE)
- `holdUntil`: `DateTime?`
- `blockedReason`: `String?`
- `createdAt`: `DateTime`           @default(now())
- `updatedAt`: `DateTime`           @updatedAt
- `property`: `Property?`   @relation(fields: [propertyId], references: [id], onDelete: Cascade)
- `listing`: `Listing?`    @relation(fields: [listingId], references: [id], onDelete: Cascade)
- `hotelRoom`: `HotelRoom?`  @relation(fields: [hotelRoomId], references: [id], onDelete: Cascade)
- `hostelRoom`: `HostelRoom?` @relation(fields: [hostelRoomId], references: [id], onDelete: Cascade)
- `hostelBed`: `HostelBed?`  @relation(fields: [hostelBedId], references: [id], onDelete: Cascade)
- `@@unique([propertyId, listingId, hotelRoomId, hostelRoomId, hostelBedId, date])`
- `@@index([date, status])`
- `@@index([listingId, date])`
- `@@index([hotelRoomId, date])`
- `@@index([hostelBedId, date])`

#### `Booking`

- `id`: `String`        @id @default(cuid())
- `tenantId`: `String`
- `propertyId`: `String?`
- `listingId`: `String?`
- `hotelRoomId`: `String?`
- `hostelBedId`: `String?`
- `startDate`: `DateTime`
- `endDate`: `DateTime`
- `guests`: `Int`           @default(1)
- `totalAmount`: `Int`
- `currency`: `String`        @default("PKR")
- `status`: `BookingStatus` @default(PENDING)
- `holdExpiresAt`: `DateTime?`
- `confirmedAt`: `DateTime?`
- `cancelledAt`: `DateTime?`
- `createdAt`: `DateTime`      @default(now())
- `updatedAt`: `DateTime`      @updatedAt
- `tenant`: `User`           @relation(fields: [tenantId], references: [id], onDelete: Cascade)
- `property`: `Property?`      @relation(fields: [propertyId], references: [id], onDelete: SetNull)
- `listing`: `Listing?`       @relation(fields: [listingId], references: [id], onDelete: SetNull)
- `hotelRoom`: `HotelRoom?`     @relation(fields: [hotelRoomId], references: [id], onDelete: SetNull)
- `hostelBed`: `HostelBed?`     @relation(fields: [hostelBedId], references: [id], onDelete: SetNull)
- `payments`: `Payment[]`
- `reviews`: `Review[]`       @relation("ReviewBooking")
- `disputes`: `Dispute[]`
- `conversations`: `Conversation[]` @relation("BookingConversations")
- `@@index([tenantId, status])`
- `@@index([status, startDate, endDate])`
- `@@index([propertyId, status])`
- `@@index([hotelRoomId, status])`
- `@@index([hostelBedId, status])`

#### `Favorite`

- `id`: `String`   @id @default(cuid())
- `userId`: `String`
- `listingId`: `String?`
- `propertyId`: `String?`
- `createdAt`: `DateTime` @default(now())
- `user`: `User`      @relation(fields: [userId], references: [id], onDelete: Cascade)
- `listing`: `Listing?`  @relation("FavoriteListing", fields: [listingId], references: [id], onDelete: Cascade)
- `property`: `Property?` @relation("FavoriteProperty", fields: [propertyId], references: [id], onDelete: Cascade)
- `@@unique([userId, listingId])`
- `@@unique([userId, propertyId])`
- `@@index([listingId])`
- `@@index([propertyId])`

#### `RentalRequest`

- `id`: `String`              @id @default(cuid())
- `listingId`: `String?`
- `propertyId`: `String?`
- `tenantId`: `String`
- `landlordId`: `String`
- `moveInDate`: `DateTime?`
- `durationMonths`: `Int?`
- `occupants`: `Int`                 @default(1)
- `message`: `String?`
- `status`: `RentalRequestStatus` @default(PENDING)
- `respondedAt`: `DateTime?`
- `createdAt`: `DateTime`            @default(now())
- `updatedAt`: `DateTime`            @updatedAt
- `listing`: `Listing?`    @relation(fields: [listingId], references: [id], onDelete: SetNull)
- `property`: `Property?`   @relation(fields: [propertyId], references: [id], onDelete: SetNull)
- `tenant`: `User`        @relation("RequestTenant", fields: [tenantId], references: [id], onDelete: Cascade)
- `landlord`: `User`        @relation("RequestLandlord", fields: [landlordId], references: [id], onDelete: Cascade)
- `agreements`: `Agreement[]` @relation("AgreementRequest")
- `payments`: `Payment[]`
- `@@index([listingId, tenantId])`
- `@@index([landlordId, status])`
- `@@index([tenantId, status])`
- `@@index([propertyId, status])`
- `@@index([listingId, status])`

#### `Agreement`

- `id`: `String`          @id @default(cuid())
- `listingId`: `String`
- `propertyId`: `String?`
- `tenantId`: `String`
- `landlordId`: `String`
- `rentalRequestId`: `String?`
- `monthlyRent`: `Int`             @map("rent")
- `securityDeposit`: `Int?`            @map("deposit")
- `startDate`: `DateTime`
- `endDate`: `DateTime?`
- `paymentDueDay`: `Int`             @default(1)
- `rules`: `String?`
- `terminationReason`: `String?`
- `pdfUrl`: `String?`
- `status`: `AgreementStatus` @default(DRAFT)
- `createdAt`: `DateTime`        @default(now())
- `updatedAt`: `DateTime`        @updatedAt
- `listing`: `Listing?`                      @relation(fields: [listingId], references: [id], onDelete: Restrict)
- `property`: `Property?`                     @relation(fields: [propertyId], references: [id], onDelete: SetNull)
- `tenant`: `User`                          @relation("TenantAgreements", fields: [tenantId], references: [id], onDelete: Cascade)
- `landlord`: `User`                          @relation("LandlordAgreements", fields: [landlordId], references: [id], onDelete: Cascade)
- `rentalRequest`: `RentalRequest?`                @relation("AgreementRequest", fields: [rentalRequestId], references: [id], onDelete: SetNull)
- `payments`: `Payment[]`
- `disputes`: `Dispute[]`
- `reviews`: `Review[]`                      @relation("ReviewAgreement")
- `maintenanceRequests`: `MaintenanceRequest[]`
- `amendments`: `AgreementAmendment[]`
- `terminationRequests`: `AgreementTerminationRequest[]`
- `presenceRecords`: `AgreementPresence[]`
- `terminationReviews`: `AgreementTerminationReview[]`
- `depositLedger`: `DepositLedgerEntry[]`
- `@@index([tenantId, status])`
- `@@index([landlordId, status])`
- `@@index([propertyId, status])`

#### `ViewingAppointment`

- `id`: `String`                   @id @default(cuid())
- `listingId`: `String`
- `tenantId`: `String`
- `landlordId`: `String`
- `scheduledAt`: `DateTime`
- `status`: `ViewingAppointmentStatus` @default(REQUESTED)
- `tenantNote`: `String?`
- `landlordNote`: `String?`
- `respondedAt`: `DateTime?`
- `reminder24hSentAt`: `DateTime?`
- `reminder1hSentAt`: `DateTime?`
- `createdAt`: `DateTime`                 @default(now())
- `updatedAt`: `DateTime`                 @updatedAt
- `listing`: `Listing` @relation(fields: [listingId], references: [id], onDelete: Cascade)
- `tenant`: `User`    @relation("ViewingTenant", fields: [tenantId], references: [id], onDelete: Cascade)
- `landlord`: `User`    @relation("ViewingLandlord", fields: [landlordId], references: [id], onDelete: Cascade)
- `@@index([tenantId, scheduledAt])`
- `@@index([landlordId, status, scheduledAt])`
- `@@index([listingId, status, scheduledAt])`

#### `DepositLedgerEntry`

- `id`: `String`              @id @default(cuid())
- `agreementId`: `String`
- `actorId`: `String`
- `confirmedById`: `String?`
- `type`: `DepositLedgerType`
- `status`: `DepositLedgerStatus` @default(PENDING_CONFIRMATION)
- `amount`: `Int`
- `currency`: `String`              @default("PKR")
- `note`: `String?`
- `confirmedAt`: `DateTime?`
- `createdAt`: `DateTime`            @default(now())
- `updatedAt`: `DateTime`            @updatedAt
- `agreement`: `Agreement` @relation(fields: [agreementId], references: [id], onDelete: Cascade)
- `actor`: `User`      @relation("DepositLedgerActor", fields: [actorId], references: [id], onDelete: Cascade)
- `confirmedBy`: `User?`     @relation("DepositLedgerConfirmer", fields: [confirmedById], references: [id], onDelete: SetNull)
- `@@index([agreementId, createdAt])`
- `@@index([confirmedById, status])`

#### `AgreementAmendment`

- `id`: `String`                   @id @default(cuid())
- `agreementId`: `String`
- `proposedById`: `String`
- `proposedMonthlyRent`: `Int`
- `proposedSecurityDeposit`: `Int`
- `reason`: `String?`
- `status`: `AgreementAmendmentStatus` @default(PENDING)
- `decidedById`: `String?`
- `decisionNote`: `String?`
- `reviewRating`: `Int?`
- `reviewComment`: `String?`
- `createdAt`: `DateTime`                 @default(now())
- `decidedAt`: `DateTime?`
- `pendingAgreementId`: `String?`                  @unique
- `agreement`: `Agreement` @relation(fields: [agreementId], references: [id], onDelete: Cascade)
- `@@index([agreementId, status, createdAt])`

#### `AgreementTerminationRequest`

- `id`: `String`                            @id @default(cuid())
- `agreementId`: `String`
- `requestedById`: `String`
- `requestReason`: `String`
- `status`: `AgreementTerminationRequestStatus` @default(PENDING)
- `respondedById`: `String?`
- `decisionReason`: `String?`
- `reviewRating`: `Int?`
- `reviewComment`: `String?`
- `createdAt`: `DateTime`                          @default(now())
- `decidedAt`: `DateTime?`
- `pendingAgreementId`: `String?`                           @unique
- `agreement`: `Agreement`                      @relation(fields: [agreementId], references: [id], onDelete: Cascade)
- `responses`: `AgreementTerminationResponse[]`
- `reviews`: `AgreementTerminationReview[]`
- `@@index([agreementId, status, createdAt])`

#### `AgreementTerminationResponse`

- `id`: `String`                               @id @default(cuid())
- `terminationRequestId`: `String`
- `responderId`: `String`
- `decision`: `AgreementTerminationResponseDecision`
- `reason`: `String?`
- `reviewRating`: `Int?`
- `reviewComment`: `String?`
- `createdAt`: `DateTime`                             @default(now())
- `terminationRequest`: `AgreementTerminationRequest` @relation(fields: [terminationRequestId], references: [id], onDelete: Cascade)
- `@@index([terminationRequestId, createdAt])`
- `@@index([decision, createdAt])`

#### `AgreementTerminationReview`

- `id`: `String`   @id @default(cuid())
- `agreementId`: `String`
- `terminationRequestId`: `String`
- `reviewerId`: `String`
- `targetUserId`: `String`
- `rating`: `Int`
- `comment`: `String`
- `createdAt`: `DateTime` @default(now())
- `agreement`: `Agreement`                   @relation(fields: [agreementId], references: [id], onDelete: Cascade)
- `terminationRequest`: `AgreementTerminationRequest` @relation(fields: [terminationRequestId], references: [id], onDelete: Cascade)
- `reviewer`: `User`                        @relation("TerminationReviewReviewer", fields: [reviewerId], references: [id], onDelete: Cascade)
- `target`: `User`                        @relation("TerminationReviewTarget", fields: [targetUserId], references: [id], onDelete: Cascade)
- `@@unique([terminationRequestId, reviewerId])`
- `@@index([targetUserId, createdAt])`

#### `AgreementPresence`

- `id`: `String`   @id @default(cuid())
- `agreementId`: `String`
- `userId`: `String`
- `seenAt`: `DateTime` @default(now())
- `agreement`: `Agreement` @relation(fields: [agreementId], references: [id], onDelete: Cascade)
- `user`: `User`      @relation(fields: [userId], references: [id], onDelete: Cascade)
- `@@unique([agreementId, userId])`
- `@@index([agreementId, seenAt])`

#### `AgreementRejectionEscalation`

- `id`: `String`   @id @default(cuid())
- `scopeId`: `String`   @unique
- `propertyId`: `String?`
- `listingId`: `String`
- `propertyTitle`: `String`
- `tenantId`: `String`
- `landlordId`: `String`
- `tenantRejections`: `Int`
- `landlordRejections`: `Int`
- `createdAt`: `DateTime` @default(now())

#### `Payment`

- `id`: `String`              @id @default(cuid())
- `bookingId`: `String?`
- `rentalRequestId`: `String?`
- `agreementId`: `String?`
- `userId`: `String`              @map("tenantId")
- `amount`: `Int`
- `currency`: `String`              @default("PKR")
- `provider`: `PaymentProviderType` @default(LEGACY)
- `method`: `PaymentMethod?`
- `status`: `PaymentStatus`       @default(PENDING)
- `transactionId`: `String?`             @unique
- `refundTransactionId`: `String?`
- `idempotencyKey`: `String?`
- `receiptUrl`: `String?`
- `paidAt`: `DateTime?`
- `billingMonth`: `DateTime?`           @map("month")
- `dueAt`: `DateTime?`
- `createdAt`: `DateTime`            @default(now())
- `updatedAt`: `DateTime`            @updatedAt
- `booking`: `Booking?`              @relation(fields: [bookingId], references: [id], onDelete: SetNull)
- `rentalRequest`: `RentalRequest?`        @relation(fields: [rentalRequestId], references: [id], onDelete: SetNull)
- `agreement`: `Agreement?`            @relation(fields: [agreementId], references: [id], onDelete: SetNull)
- `user`: `User`                  @relation(fields: [userId], references: [id], onDelete: Cascade)
- `webhookEvents`: `PaymentWebhookEvent[]`
- `disputes`: `Dispute[]`
- `@@unique([userId, idempotencyKey])`
- `@@index([userId, status])`
- `@@index([agreementId, status])`
- `@@index([bookingId, status])`

#### `BoostOrder`

- `id`: `String`           @id @default(cuid())
- `userId`: `String`
- `status`: `BoostOrderStatus` @default(PENDING_PAYMENT)
- `subtotal`: `Int`
- `total`: `Int`
- `currency`: `String`           @default("PKR")
- `idempotencyKey`: `String?`
- `createdAt`: `DateTime`         @default(now())
- `updatedAt`: `DateTime`         @updatedAt
- `user`: `User`             @relation(fields: [userId], references: [id], onDelete: Cascade)
- `items`: `BoostOrderItem[]`
- `@@unique([userId, idempotencyKey])`
- `@@index([userId, createdAt])`
- `@@index([userId, status])`

#### `BoostOrderItem`

- `id`: `String` @id @default(cuid())
- `orderId`: `String`
- `productId`: `String`
- `productName`: `String`
- `quantity`: `Int`
- `unitPrice`: `Int`
- `lineTotal`: `Int`
- `order`: `BoostOrder` @relation(fields: [orderId], references: [id], onDelete: Cascade)
- `@@index([orderId])`

#### `PaymentWebhookEvent`

- `id`: `String`              @id @default(cuid())
- `provider`: `PaymentProviderType`
- `eventId`: `String`
- `paymentId`: `String`
- `receivedAt`: `DateTime`            @default(now())
- `payment`: `Payment` @relation(fields: [paymentId], references: [id], onDelete: Cascade)
- `@@unique([provider, eventId])`
- `@@index([paymentId, receivedAt])`

#### `Review`

- `id`: `String`            @id @default(cuid())
- `userId`: `String`
- `listingId`: `String?`
- `propertyId`: `String?`
- `bookingId`: `String?`
- `agreementId`: `String?`
- `landlordId`: `String?`
- `tenantId`: `String?`
- `reviewType`: `ReviewType`        @default(PROPERTY)
- `rating`: `Float`
- `comment`: `String?`
- `behaviour`: `Int?`
- `propertyCondition`: `Int?`
- `honesty`: `Int?`
- `maintenance`: `Int?`
- `responseTime`: `Int?`
- `rentPayment`: `Int?`
- `propertyCare`: `Int?`
- `agreementCompliance`: `Int?`
- `responsiveness`: `Int?`
- `propertyAccuracy`: `Int?`
- `agreementFairness`: `Int?`
- `privacy`: `Int?`
- `ruleFollowing`: `Int?`
- `moveOut`: `Int?`
- `quickTags`: `String[]`          @default([])
- `wouldRecommend`: `Boolean?`
- `cleanliness`: `Int?`
- `location`: `Int?`
- `accuracy`: `Int?`
- `communication`: `Int?`
- `facilities`: `Int?`
- `targetType`: `ReviewTargetType?`
- `createdAt`: `DateTime`          @default(now())
- `updatedAt`: `DateTime`          @updatedAt
- `user`: `User`       @relation(fields: [userId], references: [id], onDelete: Cascade)
- `landlord`: `User?`      @relation("ReviewLandlord", fields: [landlordId], references: [id], onDelete: Cascade)
- `tenant`: `User?`      @relation("ReviewTenant", fields: [tenantId], references: [id], onDelete: Cascade)
- `listing`: `Listing?`   @relation("ReviewListing", fields: [listingId], references: [id], onDelete: SetNull)
- `property`: `Property?`  @relation("ReviewProperty", fields: [propertyId], references: [id], onDelete: SetNull)
- `booking`: `Booking?`   @relation("ReviewBooking", fields: [bookingId], references: [id], onDelete: SetNull)
- `agreement`: `Agreement?` @relation("ReviewAgreement", fields: [agreementId], references: [id], onDelete: SetNull)
- `@@unique([bookingId, userId, reviewType])`
- `@@unique([agreementId, userId, reviewType])`
- `@@index([listingId, reviewType, createdAt])`
- `@@index([propertyId, reviewType, createdAt])`
- `@@index([landlordId, createdAt])`
- `@@index([tenantId, createdAt])`
- `@@index([userId, createdAt])`
- `@@index([bookingId])`
- `@@index([agreementId])`

#### `TrustScore`

- `id`: `String`      @id @default(cuid())
- `userId`: `String`
- `score`: `Int`
- `source`: `TrustSource`
- `reason`: `String?`
- `createdAt`: `DateTime`    @default(now())
- `user`: `User` @relation(fields: [userId], references: [id], onDelete: Cascade)
- `@@index([userId, createdAt])`

#### `Report`

- `id`: `String`           @id @default(cuid())
- `reporterId`: `String`
- `targetType`: `ReportTargetType`
- `targetId`: `String`
- `propertyId`: `String?`
- `listingId`: `String?`
- `messageId`: `String?`
- `reason`: `String`
- `description`: `String?`
- `status`: `ReportStatus`     @default(OPEN)
- `assignedAdminId`: `String?`
- `resolutionNote`: `String?`
- `resolvedAt`: `DateTime?`
- `violationConfirmed`: `Boolean`          @default(false)
- `createdAt`: `DateTime`         @default(now())
- `updatedAt`: `DateTime`         @updatedAt
- `reporter`: `User`      @relation("ReportReporter", fields: [reporterId], references: [id], onDelete: Cascade)
- `assignedAdmin`: `User?`     @relation("AssignedReports", fields: [assignedAdminId], references: [id], onDelete: SetNull)
- `property`: `Property?` @relation("ReportProperty", fields: [propertyId], references: [id], onDelete: SetNull)
- `listing`: `Listing?`  @relation("ReportListing", fields: [listingId], references: [id], onDelete: SetNull)
- `message`: `Message?`  @relation(fields: [messageId], references: [id], onDelete: SetNull)
- `@@index([status, createdAt])`
- `@@index([reporterId, createdAt])`
- `@@index([targetType, targetId, status])`
- `@@index([assignedAdminId, status, createdAt])`
- `@@index([listingId])`
- `@@index([messageId])`

#### `Dispute`

- `id`: `String`        @id @default(cuid())
- `propertyId`: `String?`
- `bookingId`: `String?`
- `paymentId`: `String?`
- `agreementId`: `String?`
- `createdById`: `String`        @map("tenantId")
- `type`: `DisputeType`   @default(AGREEMENT)
- `title`: `String`
- `description`: `String`
- `amount`: `Int?`
- `status`: `DisputeStatus` @default(OPEN)
- `resolution`: `String?`
- `assignedAdminId`: `String?`
- `resolutionNote`: `String?`
- `resolvedAt`: `DateTime?`
- `createdAt`: `DateTime`      @default(now())
- `updatedAt`: `DateTime`      @updatedAt
- `property`: `Property?`  @relation(fields: [propertyId], references: [id], onDelete: SetNull)
- `booking`: `Booking?`   @relation(fields: [bookingId], references: [id], onDelete: SetNull)
- `payment`: `Payment?`   @relation(fields: [paymentId], references: [id], onDelete: SetNull)
- `agreement`: `Agreement?` @relation(fields: [agreementId], references: [id], onDelete: SetNull)
- `createdBy`: `User`       @relation("DisputeCreator", fields: [createdById], references: [id], onDelete: Cascade)
- `assignedAdmin`: `User?`      @relation("AssignedDisputes", fields: [assignedAdminId], references: [id], onDelete: SetNull)
- `@@index([status, createdAt])`
- `@@index([createdById, createdAt])`
- `@@index([paymentId])`
- `@@index([assignedAdminId, status, createdAt])`

#### `ModerationAuditEvent`

- `id`: `String`   @id @default(cuid())
- `actorId`: `String?`
- `actorRole`: `String?`
- `entityType`: `String`
- `entityId`: `String`
- `action`: `String`
- `previousStatus`: `String?`
- `newStatus`: `String?`
- `reason`: `String?`
- `metadata`: `Json?`
- `createdAt`: `DateTime` @default(now())
- `@@index([entityType, entityId, createdAt])`
- `@@index([actorId, createdAt])`

#### `Conversation`

- `id`: `String`   @id @default(cuid())
- `participant1Id`: `String`
- `participant2Id`: `String`
- `listingId`: `String?`
- `propertyId`: `String?`
- `bookingId`: `String?`
- `lastMessageAt`: `DateTime` @default(now())
- `createdAt`: `DateTime` @default(now())
- `updatedAt`: `DateTime` @updatedAt
- `participant1`: `User`                    @relation("User1", fields: [participant1Id], references: [id], onDelete: Cascade)
- `participant2`: `User`                    @relation("User2", fields: [participant2Id], references: [id], onDelete: Cascade)
- `listing`: `Listing?`                @relation("ConversationListing", fields: [listingId], references: [id], onDelete: SetNull)
- `property`: `Property?`               @relation(fields: [propertyId], references: [id], onDelete: SetNull)
- `booking`: `Booking?`                @relation("BookingConversations", fields: [bookingId], references: [id], onDelete: SetNull)
- `messages`: `Message[]`
- `userStates`: `ConversationUserState[]`
- `@@unique([participant1Id, participant2Id, listingId])`
- `@@index([participant1Id, participant2Id])`
- `@@index([listingId])`
- `@@index([propertyId])`
- `@@index([bookingId])`

#### `ConversationUserState`

- `id`: `String`    @id @default(cuid())
- `conversationId`: `String`
- `userId`: `String`
- `archivedAt`: `DateTime?`
- `deletedAt`: `DateTime?`
- `clearedAt`: `DateTime?`
- `snoozedUntil`: `DateTime?`
- `mutedUntil`: `DateTime?`
- `isMuted`: `Boolean`   @default(false)
- `isFavorite`: `Boolean`   @default(false)
- `isPinned`: `Boolean`   @default(false)
- `isBlocked`: `Boolean`   @default(false)
- `createdAt`: `DateTime`  @default(now())
- `updatedAt`: `DateTime`  @updatedAt
- `conversation`: `Conversation` @relation(fields: [conversationId], references: [id], onDelete: Cascade)
- `user`: `User`         @relation(fields: [userId], references: [id], onDelete: Cascade)
- `@@unique([conversationId, userId])`
- `@@index([userId, archivedAt, deletedAt, snoozedUntil])`

#### `Message`

- `id`: `String`   @id @default(cuid())
- `conversationId`: `String`
- `senderId`: `String`
- `content`: `String`
- `attachmentUrl`: `String?`
- `isDelivered`: `Boolean`  @default(false)
- `isRead`: `Boolean`  @default(false)
- `createdAt`: `DateTime` @default(now())
- `updatedAt`: `DateTime` @updatedAt
- `conversation`: `Conversation`  @relation(fields: [conversationId], references: [id], onDelete: Cascade)
- `sender`: `User`          @relation("Sender", fields: [senderId], references: [id], onDelete: Cascade)
- `reports`: `Report[]`
- `stars`: `MessageStar[]`
- `@@index([conversationId, createdAt])`
- `@@index([senderId, createdAt])`

#### `MessageStar`

- `id`: `String`   @id @default(cuid())
- `messageId`: `String`
- `userId`: `String`
- `createdAt`: `DateTime` @default(now())
- `message`: `Message` @relation(fields: [messageId], references: [id], onDelete: Cascade)
- `user`: `User`    @relation(fields: [userId], references: [id], onDelete: Cascade)
- `@@unique([messageId, userId])`
- `@@index([userId, createdAt])`

#### `Notification`

- `id`: `String`           @id @default(cuid())
- `userId`: `String`
- `type`: `NotificationType`
- `title`: `String`
- `message`: `String`
- `data`: `Json?`
- `isRead`: `Boolean`          @default(false)
- `createdAt`: `DateTime`         @default(now())
- `user`: `User` @relation(fields: [userId], references: [id], onDelete: Cascade)
- `@@index([userId, isRead, createdAt])`

#### `SupportTicket`

- `id`: `String`                 @id @default(cuid())
- `userId`: `String`
- `category`: `SupportTicketCategory`
- `subject`: `String`
- `status`: `SupportTicketStatus`    @default(NEW)
- `createdAt`: `DateTime`               @default(now())
- `updatedAt`: `DateTime`               @updatedAt
- `messages`: `SupportTicketMessage[]`
- `user`: `User`                   @relation(fields: [userId], references: [id], onDelete: Cascade)
- `@@index([userId, status, updatedAt])`
- `@@index([status, updatedAt])`
- `@@index([createdAt])`

#### `SupportTicketMessage`

- `id`: `String`        @id @default(cuid())
- `ticketId`: `String`
- `senderId`: `String`
- `body`: `String`
- `createdAt`: `DateTime`      @default(now())
- `ticket`: `SupportTicket` @relation(fields: [ticketId], references: [id], onDelete: Cascade)
- `sender`: `User`          @relation(fields: [senderId], references: [id], onDelete: Cascade)
- `@@index([ticketId, createdAt])`
- `@@index([senderId, createdAt])`

#### `MaintenanceRequest`

- `id`: `String`                     @id @default(cuid())
- `agreementId`: `String`
- `propertyId`: `String`
- `tenantId`: `String`
- `landlordId`: `String`
- `category`: `MaintenanceRequestCategory`
- `priority`: `MaintenanceRequestPriority` @default(NORMAL)
- `status`: `MaintenanceRequestStatus`   @default(OPEN)
- `subject`: `String`
- `description`: `String`
- `resolvedAt`: `DateTime?`
- `createdAt`: `DateTime`                   @default(now())
- `updatedAt`: `DateTime`                   @updatedAt
- `agreement`: `Agreement` @relation(fields: [agreementId], references: [id], onDelete: Cascade)
- `property`: `Property`  @relation(fields: [propertyId], references: [id], onDelete: Cascade)
- `tenant`: `User`      @relation("MaintenanceTenant", fields: [tenantId], references: [id], onDelete: Cascade)
- `landlord`: `User`      @relation("MaintenanceLandlord", fields: [landlordId], references: [id], onDelete: Cascade)
- `@@index([tenantId, status, createdAt])`
- `@@index([landlordId, status, createdAt])`
- `@@index([propertyId, status])`
- `@@index([agreementId])`

#### `SavedSearch`

- `id`: `String`   @id @default(cuid())
- `userId`: `String`
- `name`: `String`
- `filtersJson`: `Json`
- `createdAt`: `DateTime` @default(now())
- `user`: `User` @relation(fields: [userId], references: [id], onDelete: Cascade)
- `@@index([userId, createdAt])`

#### `ContactMessage`

- `id`: `String`               @id @default(cuid())
- `name`: `String`
- `email`: `String`
- `phone`: `String`
- `message`: `String`
- `status`: `ContactMessageStatus` @default(NEW)
- `read`: `Boolean`              @default(false)
- `createdAt`: `DateTime`             @default(now())
- `updatedAt`: `DateTime`             @updatedAt

#### `AdminAction`

- `id`: `String`          @id @default(cuid())
- `adminId`: `String`
- `actionType`: `AdminActionType`
- `targetType`: `String`
- `targetId`: `String`
- `reason`: `String?`
- `createdAt`: `DateTime`        @default(now())
- `admin`: `User` @relation(fields: [adminId], references: [id], onDelete: Cascade)
- `@@index([adminId, createdAt])`

#### `VerificationToken`

- `id`: `String`   @id @default(cuid())
- `email`: `String`
- `token`: `String`   @unique
- `userId`: `String`
- `expiresAt`: `DateTime`
- `createdAt`: `DateTime` @default(now())
- `user`: `User` @relation(fields: [userId], references: [id], onDelete: Cascade)
- `@@unique([email, token])`

#### `PendingRegistration`

- `id`: `String`   @id @default(cuid())
- `email`: `String`   @unique
- `phone`: `String`   @unique
- `cnic`: `String?`  @unique
- `password`: `String`
- `fullName`: `String`
- `role`: `Role`     @default(TENANT)
- `codeHash`: `String`
- `codeAttempts`: `Int`      @default(0)
- `expiresAt`: `DateTime`
- `createdAt`: `DateTime` @default(now())
- `updatedAt`: `DateTime` @updatedAt
- `@@index([expiresAt])`

#### `VerificationSubmission`

- `id`: `String`             @id @default(cuid())
- `activeKey`: `String?`            @unique
- `userId`: `String`
- `propertyId`: `String?`
- `kind`: `VerificationKind`
- `status`: `VerificationStatus` @default(PENDING)
- `details`: `Json?`
- `evidenceUrls`: `String[]`           @default([])
- `reviewerId`: `String?`
- `reviewNotes`: `String?`
- `submittedAt`: `DateTime`           @default(now())
- `reviewedAt`: `DateTime?`
- `updatedAt`: `DateTime`           @updatedAt
- `user`: `User`      @relation("VerificationSubmitter", fields: [userId], references: [id], onDelete: Cascade)
- `reviewer`: `User?`     @relation("VerificationReviewer", fields: [reviewerId], references: [id], onDelete: SetNull)
- `property`: `Property?` @relation(fields: [propertyId], references: [id], onDelete: Cascade)
- `@@index([kind, status, submittedAt])`
- `@@index([userId, kind, submittedAt])`
- `@@index([propertyId, kind, submittedAt])`

#### `VerificationChallenge`

- `id`: `String`                    @id @default(cuid())
- `userId`: `String`
- `kind`: `VerificationChallengeKind`
- `target`: `String`
- `tokenHash`: `String`                    @unique
- `expiresAt`: `DateTime`
- `attempts`: `Int`                       @default(0)
- `consumedAt`: `DateTime?`
- `createdAt`: `DateTime`                  @default(now())
- `user`: `User` @relation(fields: [userId], references: [id], onDelete: Cascade)
- `@@index([userId, kind, createdAt])`
- `@@index([expiresAt])`

#### `ResetPasswordToken`

- `id`: `String`   @id @default(cuid())
- `email`: `String`
- `token`: `String`   @unique
- `userId`: `String`
- `expiresAt`: `DateTime`
- `createdAt`: `DateTime` @default(now())
- `user`: `User` @relation(fields: [userId], references: [id], onDelete: Cascade)
- `@@unique([email, token])`

#### `RefreshToken`

- `id`: `String`    @id @default(cuid())
- `userId`: `String`
- `tokenHash`: `String`    @unique
- `expiresAt`: `DateTime`
- `revokedAt`: `DateTime?`
- `createdAt`: `DateTime`  @default(now())
- `user`: `User` @relation(fields: [userId], references: [id], onDelete: Cascade)
- `@@index([userId, expiresAt])`

#### `PropertyView`

- `id`: `String`   @id @default(cuid())
- `propertyId`: `String?`
- `listingId`: `String?`
- `userId`: `String?`
- `sessionId`: `String?`
- `viewedAt`: `DateTime` @default(now())
- `property`: `Property?` @relation("PropertyViewProperty", fields: [propertyId], references: [id], onDelete: Cascade)
- `listing`: `Listing?`  @relation("PropertyViewListing", fields: [listingId], references: [id], onDelete: Cascade)
- `user`: `User?`     @relation(fields: [userId], references: [id], onDelete: SetNull)
- `@@index([listingId, viewedAt])`
- `@@index([propertyId, viewedAt])`
- `@@index([userId, viewedAt])`
- `@@index([sessionId, viewedAt])`


## Enums and integrity

All 45 enum declarations, values, and database check constraints are defined in the linked Prisma schema. Model-level unique keys and indexes are included in each model declaration. Referential actions are explicit on relation declarations. Review the schema as the source of truth before changing production data.

## Migration operations

```powershell
pnpm --filter @rentra/backend exec prisma migrate status --schema ..\..\packages\database\prisma\schema.prisma
pnpm --filter @rentra/backend exec prisma migrate deploy --schema ..\..\packages\database\prisma\schema.prisma
pnpm --filter @rentra/backend exec prisma generate --schema ..\..\packages\database\prisma\schema.prisma
```

Use `migrate dev` only for local development. Back up production before schema changes. Never resolve migration-history divergence by resetting a database with valuable data. The deployment verification for this task observed local PostgreSQL and reported the 54 local migrations up to date after applying the two pending migrations; another migration recorded only in that database was absent from this checkout, so histories must be reconciled before relying on a fresh environment.
