import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ListingPublicationStatus,
  PropertyType,
  ReviewType,
} from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { JwtPayload } from '../../common/types/jwt-payload';
import {
  AiChatDraftDto,
  AiListingCopyDto,
  AiMaintenanceDto,
  AiRentGuidanceDto,
  AiSearchDto,
} from './ai.dto';
import { RecommendationQueryDto } from './dto/recommendation-query.dto';
import { RecommendationsService } from './recommendations.service';

function editDistance(left: string, right: string): number {
  const rows = Array.from({ length: left.length + 1 }, () =>
    Array<number>(right.length + 1).fill(0),
  );
  for (let i = 0; i <= left.length; i += 1) rows[i][0] = i;
  for (let j = 0; j <= right.length; j += 1) rows[0][j] = j;
  for (let i = 1; i <= left.length; i += 1) {
    for (let j = 1; j <= right.length; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + cost,
      );
      if (
        i > 1 &&
        j > 1 &&
        left[i - 1] === right[j - 2] &&
        left[i - 2] === right[j - 1]
      ) {
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + cost);
      }
    }
  }
  return rows[left.length][right.length];
}

function fuzzyWordMatches(word: string, candidate: string): boolean {
  if (word === candidate) return true;
  if (word.length < 3 || candidate.length < 3) return false;
  const longest = Math.max(word.length, candidate.length);
  const allowed = longest <= 4 ? 1 : Math.min(2, Math.floor(longest / 4));
  return editDistance(word, candidate) <= allowed;
}

function textContainsTerm(text: string, term: string): boolean {
  if (term.includes(' ')) {
    const normalized = text.replaceAll('-', ' ');
    if (normalized.includes(term)) return true;
  }
  const words = text.match(/[a-z0-9]+/g) ?? [];
  const terms = term.match(/[a-z0-9]+/g) ?? [];
  return terms.some((candidate) =>
    words.some((word) => fuzzyWordMatches(word, candidate)),
  );
}

function canonicalCity(value: string): string {
  const knownCities = [
    'Islamabad',
    'Rawalpindi',
    'Lahore',
    'Karachi',
    'Faisalabad',
    'Multan',
    'Peshawar',
    'Quetta',
    'Gujranwala',
    'Sialkot',
    'Hyderabad',
    'Bahawalpur',
    'Abbottabad',
  ];
  const words = value.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return (
    knownCities.find((city) =>
      words.some((word) => fuzzyWordMatches(word, city.toLowerCase())),
    ) ?? value.trim()
  );
}

function fuzzyPhraseMatches(text: string, phrase: string): boolean {
  const textWords =
    text
      .toLowerCase()
      .replaceAll('-', ' ')
      .match(/[a-z0-9]+/g) ?? [];
  const phraseWords =
    phrase
      .toLowerCase()
      .replaceAll('-', ' ')
      .match(/[a-z0-9]+/g) ?? [];
  if (!phraseWords.length || phraseWords.length > textWords.length)
    return false;
  return textWords.some((_, start) =>
    phraseWords.every((part, offset) => {
      const word = textWords[start + offset];
      return word !== undefined && fuzzyWordMatches(word, part);
    }),
  );
}

@Injectable()
export class AiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly recommendations: RecommendationsService,
  ) {}

  private consent(value: boolean) {
    if (!value)
      throw new ForbiddenException(
        'Confirm local processing before continuing.',
      );
  }

  parseSearch(dto: AiSearchDto) {
    this.consent(dto.consent);
    const query = dto.query.trim();
    const text = query.toLowerCase();
    const words = text.match(/[a-z0-9]+/g) ?? [];
    const filters: Record<string, string | number | string[] | null> = {
      city: null,
      area: null,
      propertyType: null,
      minRent: null,
      maxRent: null,
      bedrooms: null,
      furnishedStatus: null,
      rentalDuration: null,
      amenities: [],
    };

    const cityAliases: Array<[string, string[]]> = [
      ['Islamabad', ['islamabad', 'isb']],
      ['Rawalpindi', ['rawalpindi', 'pindi']],
      ['Lahore', ['lahore', 'lhr']],
      ['Karachi', ['karachi', 'khi']],
      ['Faisalabad', ['faisalabad', 'fsd']],
      ['Multan', ['multan']],
      ['Peshawar', ['peshawar']],
      ['Quetta', ['quetta']],
      ['Gujranwala', ['gujranwala']],
      ['Sialkot', ['sialkot']],
      ['Hyderabad', ['hyderabad']],
      ['Bahawalpur', ['bahawalpur']],
      ['Abbottabad', ['abbottabad']],
    ];
    filters.city =
      cityAliases.find(([, aliases]) =>
        aliases.some((alias) =>
          alias.includes(' ')
            ? text.includes(alias)
            : words.some((word) => fuzzyWordMatches(word, alias)),
        ),
      )?.[0] ?? null;

    const areas = [
      'DHA Phase 1',
      'DHA Phase 2',
      'DHA Phase 3',
      'DHA Phase 4',
      'DHA Phase 5',
      'DHA Phase 6',
      'DHA Phase 7',
      'DHA Phase 8',
      'DHA',
      'Gulberg',
      'Johar Town',
      'Model Town',
      'Bahria Town',
      'Wapda Town',
      'Askari',
      'Cantt',
      'Sultan Town',
      'Clifton',
      'Defence',
      'North Nazimabad',
      'Gulshan-e-Iqbal',
      'Saddar',
      'F-6',
      'F-7',
      'F-8',
      'F-10',
      'G-9',
      'G-10',
      'Bahria Enclave',
    ];
    const normalizedWords = text.replaceAll('-', ' ').match(/[a-z0-9]+/g) ?? [];
    filters.area =
      areas.find((area) => {
        const areaWords =
          area
            .toLowerCase()
            .replaceAll('-', ' ')
            .match(/[a-z0-9]+/g) ?? [];
        if (!areaWords.length || areaWords.length > normalizedWords.length)
          return false;
        return normalizedWords.some((_, start) =>
          areaWords.every((part, offset) => {
            const word = normalizedWords[start + offset];
            return (
              word !== undefined &&
              (part.length < 3 ? word === part : fuzzyWordMatches(word, part))
            );
          }),
        );
      }) ?? null;

    const amount = String.raw`(?:rs\.?|pkr)?\s*([\d,]+(?:\.\d+)?)\s*(k|thousand|lac|lakh)?`;
    const parseAmount = (match: RegExpMatchArray | null) => {
      if (!match?.[1]) return null;
      const value = Number(match[1].replaceAll(',', ''));
      const suffix = (match[2] ?? '').toLowerCase();
      return Math.round(
        value *
          (suffix === 'k' || suffix === 'thousand'
            ? 1000
            : suffix === 'lac' || suffix === 'lakh'
              ? 100000
              : 1),
      );
    };
    const maxRent = text.match(
      new RegExp(
        String.raw`(?:under|below|upto|up to|max(?:imum)?|budget(?: of)?|less than|tak|se kam)\s*${amount}`,
        'i',
      ),
    );
    const minRent = text.match(
      new RegExp(
        String.raw`(?:above|over|minimum|more than|se zyada|kam az kam)\s*${amount}`,
        'i',
      ),
    );
    const numberWords: Record<string, string> = {
      one: '1',
      two: '2',
      three: '3',
      four: '4',
      five: '5',
      six: '6',
      seven: '7',
      eight: '8',
      nine: '9',
      ten: '10',
    };
    const bedroomIndex = words.findIndex((word) =>
      ['bed', 'beds', 'bedroom', 'bedrooms', 'br'].some((candidate) =>
        fuzzyWordMatches(word, candidate),
      ),
    );
    const bedroomNumber =
      bedroomIndex > 0
        ? (numberWords[words[bedroomIndex - 1]] ?? words[bedroomIndex - 1])
        : null;
    const bedroomFallback = text.match(/(\d+)\s*(?:bed(?:room)?s?|br)\b/);
    const maxRentValue = parseAmount(maxRent);
    const minRentValue = parseAmount(minRent);
    if (maxRentValue !== null) filters.maxRent = maxRentValue;
    if (minRentValue !== null) filters.minRent = minRentValue;
    if (bedroomNumber && /^\d+$/.test(bedroomNumber)) {
      filters.bedrooms = Number(bedroomNumber);
    } else if (bedroomFallback?.[1]) {
      filters.bedrooms = Number(bedroomFallback[1]);
    }

    const furnishing = [
      ['SEMI_FURNISHED', /\bsemi[- ]furnished\b/],
      ['UNFURNISHED', /\bunfurnished\b/],
      ['FURNISHED', /\bfurnished\b/],
    ] as const;
    filters.furnishedStatus =
      furnishing.find(([, pattern]) => pattern.test(text))?.[0] ?? null;

    const propertyTypes: Array<[string, string[]]> = [
      ['APARTMENT', ['apartment', 'apartments', 'flat', 'flats']],
      ['HOUSE', ['house', 'houses', 'ghar', 'home', 'homes']],
      ['ROOM', ['room', 'rooms', 'kamra', 'kamray']],
      ['HOSTEL', ['hostel', 'hostels', 'hostal']],
      ['HOTEL', ['hotel', 'hotels']],
      ['PG', ['pg', 'paying guest']],
      ['SHARED_ROOM', ['shared room', 'sharing']],
      ['STUDIO', ['studio', 'studios']],
      ['PORTION', ['portion', 'portions']],
      ['FARMHOUSE', ['farmhouse', 'farmhouses']],
      ['GUEST_HOUSE', ['guest house', 'guesthouse']],
    ];
    filters.propertyType =
      propertyTypes.find(([, terms]) =>
        terms.some((term) => {
          if (term.includes(' ')) return text.includes(term);
          return words.some((word) => fuzzyWordMatches(word, term));
        }),
      )?.[0] ?? null;

    const durations: Array<[string, string[]]> = [
      ['MONTHLY', ['monthly', 'per month']],
      ['WEEKLY', ['weekly', 'per week']],
      ['DAILY', ['daily', 'per day']],
      ['NIGHTLY', ['nightly', 'per night']],
    ] as const;
    filters.rentalDuration =
      durations.find(([, terms]) =>
        terms.some((term) => text.includes(term)),
      )?.[0] ?? null;
    const amenityRules: Array<[string, string[]]> = [
      ['parking', ['parking']],
      ['wifi', ['wifi', 'wi-fi']],
      ['kitchen', ['kitchen']],
      ['security', ['security']],
      ['generator', ['generator']],
      ['air conditioning', ['air conditioning', 'ac']],
      ['water', ['water']],
      ['electricity', ['electricity']],
      ['laundry', ['laundry']],
      ['lift', ['lift', 'elevator']],
      ['mess', ['mess']],
    ];
    filters.amenities = amenityRules
      .filter(([, terms]) =>
        terms.some((term) =>
          term.includes(' ')
            ? text.includes(term)
            : words.some((word) => fuzzyWordMatches(word, term)),
        ),
      )
      .map(([amenity]) => amenity);

    return {
      filters,
      interpretation: query,
      notice:
        'Rentra’s local parser corrects common spelling mistakes in known property types, cities, areas, and amenities. Unspecified property type remains unrestricted, so bedroom-only searches can show matching flats, houses, and other types. Review the filters before searching; no external AI provider is used.',
    };
  }

  listingCopy(user: JwtPayload, dto: AiListingCopyDto) {
    this.consent(dto.consent);
    if (!user.roles?.includes('LANDLORD') && !user.roles?.includes('ADMIN'))
      throw new ForbiddenException();
    const location = [dto.area, dto.city].filter(Boolean).join(', ');
    const details: string[] = [];
    if (dto.bedrooms !== undefined) details.push(`${dto.bedrooms} bedroom(s)`);
    if (dto.bathrooms !== undefined)
      details.push(`${dto.bathrooms} bathroom(s)`);
    if (dto.furnishedStatus)
      details.push(dto.furnishedStatus.replaceAll('_', ' ').toLowerCase());
    const amenities = dto.amenities?.filter((item) => item.trim()) ?? [];
    const paragraphs = [
      `${dto.title} is a ${dto.type.replaceAll('_', ' ').toLowerCase()} available in ${location}.`,
    ];
    if (details.length)
      paragraphs.push(`Property details include ${details.join(', ')}.`);
    if (amenities.length)
      paragraphs.push(`Listed amenities: ${amenities.join(', ')}.`);
    if (dto.rent !== undefined)
      paragraphs.push(
        `The listed rent is PKR ${dto.rent.toLocaleString()}. Confirm the payment schedule and any additional charges with the landlord.`,
      );
    if (dto.rules?.trim()) paragraphs.push(`House rules: ${dto.rules.trim()}`);
    const missingDetails = [
      dto.bedrooms === undefined && 'bedroom count',
      dto.bathrooms === undefined && 'bathroom count',
      dto.rent === undefined && 'rent and payment period',
      amenities.length === 0 && 'confirmed amenities',
      !dto.furnishedStatus && 'furnishing status',
    ].filter((item): item is string => Boolean(item));
    return {
      description: paragraphs.join('\n\n'),
      missingDetails,
      notice:
        'Draft uses only the facts entered. Review it and correct anything before publishing.',
    };
  }

  private async listingData(id: string, user: JwtPayload, adminOnly = false) {
    const listing = await this.prisma.listing.findUnique({
      where: { id },
      include: {
        images: { take: 15, select: { url: true } },
        property: { select: { ownerId: true } },
        amenities: { include: { amenity: { select: { name: true } } } },
      },
    });
    if (!listing) throw new NotFoundException('Listing not found');
    const admin = user.roles?.includes('ADMIN') ?? false;
    if (adminOnly && !admin) throw new ForbiddenException();
    const owner =
      user.sub === listing.landlordId || user.sub === listing.property?.ownerId;
    if (
      listing.publicationStatus !== ListingPublicationStatus.PUBLISHED &&
      !owner &&
      !admin
    )
      throw new NotFoundException('Listing not found');
    return {
      title: listing.title,
      description: listing.description,
      city: listing.city,
      area: listing.area,
      address: listing.address,
      rent: listing.rent,
      type: listing.type,
      bedrooms: listing.bedrooms,
      bathrooms: listing.bathrooms,
      amenities: listing.amenities.map((item) => item.amenity.name),
      photoUrls: [
        ...new Set([
          ...listing.images.map((image) => image.url),
          ...listing.photos,
        ]),
      ].slice(0, 15),
      duplicatePhotoCount:
        [...listing.images.map((image) => image.url), ...listing.photos]
          .length -
        new Set([
          ...listing.images.map((image) => image.url),
          ...listing.photos,
        ]).size,
    };
  }

  async scanListing(id: string, user: JwtPayload, consent: boolean) {
    this.consent(consent);
    const listing = await this.listingData(id, user);
    const flags: { kind: string; message: string }[] = [];
    if (listing.rent <= 0)
      flags.push({ kind: 'data', message: 'Rent is missing or non-positive.' });
    if ((listing.description ?? '').trim().length < 40)
      flags.push({
        kind: 'completeness',
        message:
          'Description is very short; verify key terms and included facilities.',
      });
    if (
      listing.title.trim().toLowerCase() ===
      listing.address.trim().toLowerCase()
    )
      flags.push({
        kind: 'consistency',
        message: 'Title and address are identical; check the listing details.',
      });
    if (listing.photoUrls.length < 5)
      flags.push({
        kind: 'photos',
        message: `Only ${listing.photoUrls.length} unique photo(s) are attached; Rentra listings require at least 5.`,
      });
    if (listing.duplicatePhotoCount > 0)
      flags.push({
        kind: 'duplicate_photos',
        message: `${listing.duplicatePhotoCount} repeated photo URL(s) were found.`,
      });
    if (!listing.city.trim() || !listing.area.trim())
      flags.push({
        kind: 'location',
        message:
          'City or area is missing; confirm the location before relying on this listing.',
      });
    return {
      riskLevel: flags.length ? 'REVIEW' : 'LOW',
      flags,
      assessment: 'HUMAN_REVIEW_REQUIRED',
      nextSteps: [
        'Check the source listing and evidence yourself.',
        'This local check does not inspect image content or establish fraud.',
      ],
      visualAnalysis: 'not_available_local_model',
      method:
        'Explainable metadata rules; this check does not analyze image pixels.',
    };
  }

  async rentGuidance(dto: AiRentGuidanceDto) {
    this.consent(dto.consent);
    const searchCity = canonicalCity(dto.city);
    const requestedTypes: PropertyType[] =
      dto.propertyType === PropertyType.APARTMENT ||
      dto.propertyType === PropertyType.FLAT
        ? [PropertyType.APARTMENT, PropertyType.FLAT]
        : [dto.propertyType];
    const listings = await this.prisma.listing.findMany({
      where: {
        publicationStatus: ListingPublicationStatus.PUBLISHED,
        availability: 'AVAILABLE',
        type: { in: requestedTypes },
        city: { contains: searchCity, mode: 'insensitive' },
        ...(dto.rentalDuration ? { rentalDuration: dto.rentalDuration } : {}),
        agreements: {
          none: {
            status: 'ACTIVE',
            OR: [{ endDate: null }, { endDate: { gt: new Date() } }],
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: 500,
      select: { rent: true, area: true, type: true, bedrooms: true },
    });
    const sameType = listings.filter((item) =>
      requestedTypes.includes(item.type),
    );
    // Never mix other property types into rent guidance. Relaxing bedroom or
    // area filters can be explained, but the user's selected property type is
    // a hard constraint (FLAT and APARTMENT are equivalent for this purpose).
    const typeScope = sameType;
    const bedroomMatches =
      dto.bedrooms === undefined
        ? typeScope
        : typeScope.filter((item) => item.bedrooms === dto.bedrooms);
    const cityFallback =
      bedroomMatches.length >= 3 ? bedroomMatches : typeScope;
    const areaMatches = dto.area
      ? cityFallback.filter((item) => fuzzyPhraseMatches(item.area, dto.area!))
      : cityFallback;
    const usedAreaFilter = Boolean(dto.area && areaMatches.length >= 3);
    const rows = usedAreaFilter ? areaMatches : cityFallback;
    const values = rows.map((item) => item.rent).sort((a, b) => a - b);
    const middle = Math.floor(values.length / 2);
    const enoughComparables = values.length >= 3;
    const median = !enoughComparables
      ? null
      : values.length % 2
        ? values[middle]
        : Math.round((values[middle - 1] + values[middle]) / 2);
    const comparisonPercent =
      median === null || dto.rent === undefined || median === 0
        ? null
        : Math.round(((dto.rent - median) / median) * 1000) / 10;
    const scopeType = `${dto.propertyType.toLowerCase().replaceAll('_', ' ')} listings`;
    const relaxedDetails = [
      dto.bedrooms !== undefined && bedroomMatches.length < 3
        ? `the ${dto.bedrooms}-bedroom filter was relaxed`
        : '',
      dto.area && !usedAreaFilter
        ? `fewer than 3 matches were found in ${dto.area}, so the wider city sample is used`
        : '',
    ].filter(Boolean);
    let utilitiesNote =
      'Utilities can vary with usage and provider billing. Check whether the listing includes utilities and confirm recent bills.';
    if (comparisonPercent !== null)
      utilitiesNote += ` The entered rent is ${Math.abs(comparisonPercent)}% ${comparisonPercent > 0 ? 'above' : comparisonPercent < 0 ? 'below' : 'at'} this sample median.`;
    const period = (dto.rentalDuration ?? 'MONTHLY').toLowerCase();
    return {
      summary:
        median === null
          ? values.length === 0
            ? `No available published ${scopeType} were found in ${searchCity}. Other property types are excluded; try another area or city.`
            : `Only ${values.length} matching ${scopeType} were found in ${searchCity}; at least 3 are needed to show a rent range. Other property types are excluded. Try removing the area/bedroom filter or selecting another property type.`
          : `Among ${values.length} available published Rentra ${scopeType}${usedAreaFilter ? ` in ${dto.area}` : ` in ${dto.city}`}, asking rents range from PKR ${values[0].toLocaleString()} to PKR ${values[values.length - 1].toLocaleString()}, with a median of PKR ${median.toLocaleString()} per ${period}.${relaxedDetails.length ? ` ${relaxedDetails.join('; ')}.` : ''} This is a platform sample, not the entire local market.`,
      rentRange: enoughComparables
        ? {
            min: values[0],
            median,
            max: values[values.length - 1],
            currency: 'PKR',
            period: period.toUpperCase(),
          }
        : null,
      comparisonPercent: enoughComparables ? comparisonPercent : null,
      utilitiesNote,
      sampleSize: values.length,
      comparisonScope: {
        city: searchCity,
        ...(usedAreaFilter ? { area: dto.area } : {}),
        propertyType: requestedTypes,
        ...(dto.bedrooms !== undefined && bedroomMatches.length >= 3
          ? { bedrooms: dto.bedrooms }
          : {}),
      },
      fallbackNotes: relaxedDetails,
      method:
        'Descriptive statistics from currently available published Rentra listings; this does not use synthetic training data.',
      limitations: [
        'Rentra listing sample only',
        'Listing prices may differ from completed rental prices',
        'No independent appraisal',
      ],
    };
  }

  async personalizedRecommendations(userId: string, consent: boolean) {
    this.consent(consent);
    const result = await this.recommendations.findAll(
      { page: 1, limit: 10 } as RecommendationQueryDto,
      userId,
    );
    return {
      items: result.items.map((item) => ({
        id: item.property.id,
        title: item.property.title,
        city: item.property.city,
        area: item.property.area,
        rent: item.property.price,
        score: item.score,
        reason:
          item.reasons.slice(0, 3).join('; ') ||
          'Matches available listing details.',
      })),
      notice:
        'Recommendations use Rentra listing details and your activity. Check each property before contacting the landlord.',
    };
  }

  async explainAgreement(id: string, userId: string, consent: boolean) {
    this.consent(consent);
    const agreement = await this.prisma.agreement.findUnique({
      where: { id },
      include: {
        listing: { select: { title: true } },
        property: { select: { title: true } },
      },
    });
    if (
      !agreement ||
      (agreement.tenantId !== userId && agreement.landlordId !== userId)
    )
      throw new NotFoundException('Agreement not found');
    const lines = [
      `Property: ${agreement.listing?.title ?? agreement.property?.title ?? 'Not specified'}`,
      `Status: ${agreement.status}`,
      `Rent: PKR ${agreement.monthlyRent.toLocaleString()}`,
      `Security deposit: ${
        agreement.securityDeposit === null
          ? 'Not specified'
          : `PKR ${agreement.securityDeposit.toLocaleString()}`
      }`,
      `Start: ${agreement.startDate.toISOString().slice(0, 10)}`,
      `End: ${agreement.endDate?.toISOString().slice(0, 10) ?? 'Not specified'}`,
      `Payment due day: ${agreement.paymentDueDay ?? 'Not specified'}`,
    ];
    if (agreement.rules?.trim()) lines.push(`Rules: ${agreement.rules.trim()}`);
    return {
      explanation: lines.join('\n'),
      notice:
        'Plain-language field summary only; not legal advice. Ask a qualified local professional about legal rights or disputes.',
    };
  }

  async draftReply(id: string, user: JwtPayload, dto: AiChatDraftDto) {
    this.consent(dto.consent);
    const conversation = await this.prisma.conversation.findUnique({
      where: { id },
      include: {
        participant1: { select: { roles: true } },
        participant2: { select: { roles: true } },
        userStates: {
          where: { userId: user.sub },
          select: { clearedAt: true },
        },
      },
    });
    if (
      !conversation ||
      (conversation.participant1Id !== user.sub &&
        conversation.participant2Id !== user.sub)
    )
      throw new NotFoundException('Conversation not found');
    if (
      conversation.participant1.roles.includes('ADMIN') ||
      conversation.participant2.roles.includes('ADMIN')
    )
      throw new ForbiddenException(
        'AI reply drafts are unavailable for support inboxes.',
      );
    const clearedAt = conversation.userStates[0]?.clearedAt;
    const messages = await this.prisma.message.findMany({
      where: {
        conversationId: id,
        ...(clearedAt ? { createdAt: { gte: clearedAt } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 8,
      include: { sender: { select: { id: true } } },
    });
    const latestOther = messages.find((item) => item.sender.id !== user.sub);
    const intent =
      `${dto.intent ?? ''} ${latestOther?.content ?? ''}`.toLowerCase();
    const drafts: Array<[string, string]> = [
      [
        'availability',
        'Thanks for your message. I’ll confirm the current availability and get back to you.',
      ],
      [
        'viewing',
        'Thanks for your interest. Please share a couple of suitable times so we can arrange a viewing.',
      ],
      [
        'rent',
        'Thanks for asking. I’ll confirm the rent, payment schedule, and any included utilities before we proceed.',
      ],
      [
        'document',
        'Thanks. Please share which documents you need, and I’ll confirm what I can provide through Rentra.',
      ],
      [
        'maintenance',
        'Thanks for letting me know. I’ve noted the issue and will review it. If there is immediate danger, please move away and contact local emergency help.',
      ],
    ];
    const selected = drafts.find(([key]) => intent.includes(key));
    return {
      draft:
        selected?.[1] ??
        'Thanks for your message. I’ll review the details and get back to you shortly.',
      notice:
        'Local template suggestion. Edit it before sending; nothing was sent.',
    };
  }

  triageMaintenance(dto: AiMaintenanceDto) {
    this.consent(dto.consent);
    const text = `${dto.subject} ${dto.description}`.toLowerCase();
    const categories: Array<[string, string[]]> = [
      ['PLUMBING', ['leak', 'pipe', 'drain', 'tap', 'toilet', 'water']],
      [
        'ELECTRICAL',
        [
          'wire',
          'electric',
          'electricity',
          'electrify',
          'socket',
          'breaker',
          'spark',
          'power',
        ],
      ],
      [
        'APPLIANCE',
        [
          'fridge',
          'refrigerator',
          'oven',
          'stove',
          'washing machine',
          'heater',
          'air conditioner',
        ],
      ],
      [
        'STRUCTURAL',
        [
          'ceiling',
          'roof',
          'wall crack',
          'structural',
          'foundation',
          'collapse',
        ],
      ],
      ['CLEANING', ['clean', 'pest', 'mold', 'mould', 'garbage']],
    ];
    const category =
      categories.find(([, terms]) =>
        terms.some((term) => textContainsTerm(text, term)),
      )?.[0] ?? 'OTHER';
    const urgent = [
      'fire',
      'smoke',
      'gas smell',
      'gas leak',
      'sparking',
      'electric shock',
      'flood',
      'collapse',
      'exposed wire',
    ].some((term) => text.includes(term));
    return {
      category,
      priority: urgent ? 'URGENT' : 'NORMAL',
      rationale: 'Priority is based on safety keywords and needs human review.',
      safeNextSteps: urgent
        ? [
            'Keep away from the affected area and warn other occupants.',
            'Contact local emergency services or a qualified professional if anyone may be in immediate danger.',
            'Notify your landlord as soon as it is safe.',
          ]
        : [
            'Share photos and the time the issue started with your landlord.',
            'Do not attempt repairs that require a licensed professional.',
          ],
      urgentSafety: urgent,
      notice:
        'This is a local keyword-based suggestion, not a safety diagnosis. You can change the category and priority.',
    };
  }

  async summarizeReviews(userId: string, consent: boolean) {
    this.consent(consent);
    const reviews = await this.prisma.review.findMany({
      where: {
        OR: [
          { landlordId: userId, reviewType: ReviewType.LANDLORD },
          { tenantId: userId, reviewType: ReviewType.TENANT },
        ],
        agreementId: { not: null },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        agreementId: true,
        rating: true,
        quickTags: true,
        createdAt: true,
      },
    });
    const agreementIds = [
      ...new Set(
        reviews
          .map((item) => item.agreementId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const paired = agreementIds.length
      ? await this.prisma.review.findMany({
          where: { agreementId: { in: agreementIds } },
          select: { agreementId: true, reviewType: true },
        })
      : [];
    const sides = new Map<string, Set<ReviewType>>();
    paired.forEach((item) => {
      if (item.agreementId) {
        const set = sides.get(item.agreementId) ?? new Set<ReviewType>();
        set.add(item.reviewType);
        sides.set(item.agreementId, set);
      }
    });
    const visible = reviews.filter(
      (item) =>
        !item.agreementId ||
        (sides.get(item.agreementId)?.has(ReviewType.LANDLORD) &&
          sides.get(item.agreementId)?.has(ReviewType.TENANT)) ||
        Date.now() >= item.createdAt.getTime() + 14 * 86400000,
    );
    const tags = visible.flatMap((item) => item.quickTags);
    const counts = new Map<string, number>();
    tags.forEach((tag) => counts.set(tag, (counts.get(tag) ?? 0) + 1));
    const ratings = visible.map((item) => item.rating);
    const averageRating = ratings.length
      ? Math.round(
          (ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length) *
            10,
        ) / 10
      : null;
    return {
      count: ratings.length,
      averageRating,
      summary: ratings.length
        ? `${ratings.length} published reviews average ${averageRating}/5.`
        : 'No published reviews are available to summarize.',
      positiveThemes: [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([tag]) => tag),
      improvementThemes: [],
      notice:
        'Summary uses rating and quick-tag counts only; it does not judge individual people.',
    };
  }

  async fraudReview(id: string, user: JwtPayload, consent: boolean) {
    this.consent(consent);
    if (!user.roles?.includes('ADMIN')) throw new ForbiddenException();
    const listing = await this.listingData(id, user, true);
    const scan = await this.scanListing(id, user, true);
    return {
      ...scan,
      reviewerChecklist: [
        'Compare submitted photos with current property images.',
        'Check evidence documents in the admin-only verification section.',
        'Contact the landlord if details remain unclear.',
      ],
      notice:
        'Rule-based flags are leads for human review only and must not decide approval or rejection.',
      listing: {
        title: listing.title,
        city: listing.city,
        area: listing.area,
      },
    };
  }
}
