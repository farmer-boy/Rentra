import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BedDouble,
  Bell,
  Building2,
  ChevronRight,
  Mail,
  MapPin,
  Menu,
  Phone,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { listingsAPI } from '../../api/listings';
import { locationsAPI } from '../../api/locations';
import { useAuthStore } from '../../store/authStore';
import PriceBadge from '../../components/ui/PriceBadge';

interface FeaturedListing {
  id: string;
  title: string;
  area: string;
  city: string;
  rent: number;
  priceBadge?: 'Fair' | 'Overpriced' | 'Good deal' | null;
  bedrooms: number;
  type?: string;
  hostelDetails?: { availableBeds: number; bedCapacity: number } | null;
  hostelRooms?: Array<{ id: string }>;
  rentalDuration: string;
  images?: Array<{ url: string }>;
}

export default function HomePage() {
  const [city, setCity] = useState('');
  const [mobileMenu, setMobileMenu] = useState(false);
  const navigate = useNavigate();
  const { isAuthenticated, user, logout } = useAuthStore();
  const roles = user?.roles ?? (user?.role ? [user.role] : []);
  const homePath = roles.includes('ADMIN')
    ? '/admin'
    : roles.includes('LANDLORD')
      ? '/landlord'
      : '/tenant';
  const featuredListings = useQuery({
    queryKey: ['listings', 'home-featured'],
    queryFn: () => listingsAPI.getFeatured<FeaturedListing>(),
  });
  const cityQuery = useQuery({
    queryKey: ['locations', 'cities'],
    queryFn: () => locationsAPI.cities(),
  });
  const browseTo = isAuthenticated
    ? `/dashboard/listings${city ? `?city=${encodeURIComponent(city)}` : ''}`
    : '/register';
  const listingsPath = isAuthenticated ? '/dashboard/listings' : '/register';

  return (
    <main className="public-home min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 lg:px-8">
          <Link
            to="/"
            className="flex items-center gap-2.5"
            aria-label="Rentra home"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center">
              <img
                src="/logo.svg"
                alt=""
                className="h-full w-full rounded-xl object-contain"
              />
            </span>
            <span className="text-[22px] font-bold tracking-tight">
              Rentra<span className="text-[var(--green-soft)]">.</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-8 text-sm font-medium text-[var(--text2)] md:flex">
            <a href="#homes" className="transition hover:text-[var(--green)]">
              Find a home
            </a>
            <a
              href="#how-it-works"
              className="transition hover:text-[var(--green)]"
            >
              How it works
            </a>
            <a href="#trust" className="transition hover:text-[var(--green)]">
              Why Rentra
            </a>
            <Link
              to="/contact"
              className="transition hover:text-[var(--green)]"
            >
              Contact us
            </Link>
          </nav>
          <div className="items-center hidden gap-3 md:flex">
            {isAuthenticated ? (
              <>
                <Link
                  to="/favorites"
                  className="rounded-full px-3 py-2.5 text-sm font-semibold text-[var(--text2)] hover:bg-[var(--surface2)]"
                >
                  Favorites
                </Link>
                <Link
                  to={homePath}
                  className="rounded-full px-3 py-2.5 text-sm font-semibold text-[var(--text2)] hover:bg-[var(--surface2)]"
                >
                  My Rentra
                </Link>
                <button
                  onClick={logout}
                  className="rounded-full border border-[var(--border2)] px-4 py-2.5 text-sm font-semibold text-[var(--text2)]"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/favorites"
                  className="rounded-full px-3 py-2.5 text-sm font-semibold text-[var(--text2)] hover:bg-[var(--surface2)]"
                >
                  Favorites
                </Link>
                <Link
                  to="/login"
                  className="rounded-full px-4 py-2.5 text-sm font-semibold text-[var(--text2)] hover:bg-[var(--surface2)]"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-contrast shadow-sm transition hover:bg-primary-hover"
                >
                  Get started <ArrowRight className="inline ml-1" size={15} />
                </Link>
              </>
            )}
          </div>
          <button
            className="rounded-lg p-2 text-[var(--text2)] transition hover:bg-[var(--surface2)] md:hidden"
            onClick={() => setMobileMenu(!mobileMenu)}
            aria-label={mobileMenu ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenu}
          >
            {mobileMenu ? <X /> : <Menu />}
          </button>
        </div>
        {mobileMenu && (
          <div className="grid gap-1 border-t border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-[var(--text)] md:hidden">
            <a
              className="rounded-lg px-3 py-2 hover:bg-[var(--surface2)]"
              href="#homes"
              onClick={() => setMobileMenu(false)}
            >
              Find a home
            </a>
            <Link
              className="rounded-lg px-3 py-2 hover:bg-[var(--surface2)]"
              to="/contact"
              onClick={() => setMobileMenu(false)}
            >
              Contact us
            </Link>
            <Link
              className="rounded-lg px-3 py-2 hover:bg-[var(--surface2)]"
              to="/favorites"
              onClick={() => setMobileMenu(false)}
            >
              Favorites
            </Link>
            {isAuthenticated ? (
              <>
                <Link
                  className="rounded-lg px-3 py-2 hover:bg-[var(--surface2)]"
                  to={homePath}
                  onClick={() => setMobileMenu(false)}
                >
                  My Rentra
                </Link>
                <button
                  className="rounded-lg px-3 py-2 text-left hover:bg-[var(--surface2)]"
                  onClick={() => {
                    if (logout()) setMobileMenu(false);
                  }}
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link
                  className="rounded-lg px-3 py-2 hover:bg-[var(--surface2)]"
                  to="/login"
                  onClick={() => setMobileMenu(false)}
                >
                  Log in
                </Link>
                <Link
                  className="px-3 py-2 rounded-lg bg-primary text-primary-contrast"
                  to="/register"
                  onClick={() => setMobileMenu(false)}
                >
                  Create account
                </Link>
              </>
            )}
          </div>
        )}
      </header>

      <section className="relative isolate overflow-hidden bg-[#11171b] text-white">
        <div
          className="absolute inset-0 -z-20 bg-cover bg-[center_58%]"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=2200&q=90')",
          }}
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#080d10]/95 via-[#0b1115]/80 to-[#0b1115]/25" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#080d10]/80 via-transparent to-[#080d10]/15" />
        <div className="mx-auto grid min-h-[620px] max-w-7xl items-center gap-12 px-5 py-20 lg:grid-cols-[1.2fr_0.8fr] lg:px-8 lg:py-24">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold tracking-wide text-[#f1d7a3] backdrop-blur">
              <Sparkles size={14} /> A clearer way to rent in Pakistan
            </span>
            <h1 className="mt-7 text-5xl font-semibold leading-[1.04] tracking-[-0.05em] sm:text-6xl lg:text-7xl">
              Find a place
              <br />
              that feels like <span className="text-[#e0bd79]">yours.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-white/80 sm:text-lg">
              Thoughtful listings, clearer rental steps, and one trusted place
              to manage the journey from search to move-in.
            </p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                navigate(browseTo);
              }}
              className="mt-9 flex max-w-[680px] flex-col gap-2 rounded-2xl border border-white/20 bg-[#11191e]/80 p-2 shadow-2xl backdrop-blur-xl sm:flex-row sm:items-center"
            >
              <label className="flex min-h-14 flex-1 items-center gap-3 px-4">
                <MapPin size={19} className="shrink-0 text-[#e0bd79]" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55">
                    Where would you like to live?
                  </span>
                  <input
                    value={city}
                    onChange={(event) => setCity(event.target.value)}
                    placeholder="City, area or neighbourhood"
                    className="w-full bg-transparent pt-1 text-sm font-medium text-white outline-none placeholder:font-normal placeholder:text-white/55"
                  />
                </span>
              </label>
              <button className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-[#d2ad69] px-6 text-sm font-bold text-[#171b1d] transition hover:bg-[#e3c384]">
                <Search size={17} /> Explore homes
              </button>
            </form>
            {!!cityQuery.data?.length && (
              <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-white/65">
                <span className="mr-1">Popular locations</span>
                {cityQuery.data.slice(0, 4).map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setCity(item.name)}
                    className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 backdrop-blur transition hover:border-[#d2ad69] hover:text-[#f1d7a3]"
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="hidden justify-end lg:flex">
            <div className="w-full max-w-[330px] rounded-3xl border border-white/20 bg-[#10171c]/70 p-6 shadow-2xl backdrop-blur-xl">
              <div className="flex items-start justify-between">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#d2ad69]/15 text-[#e4c98d]">
                  <Building2 size={24} />
                </span>
                <span className="rounded-full border border-white/15 px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-white/65">
                  Rentra standard
                </span>
              </div>
              <h2 className="mt-7 text-2xl font-semibold leading-tight">
                A better rental starts with better details.
              </h2>
              <p className="mt-3 text-sm leading-6 text-white/65">
                Browse current listings and keep the important decisions in
                view.
              </p>
              <div className="my-6 h-px bg-white/15" />
              <div className="space-y-4 text-sm">
                {[
                  'Clear property information',
                  'Direct tenant and landlord workflows',
                  'Reviews and updates in one place',
                ].map((item) => (
                  <div
                    key={item}
                    className="flex items-center gap-3 text-white/80"
                  >
                    <ShieldCheck size={17} className="text-[#d2ad69]" />
                    {item}
                  </div>
                ))}
              </div>
              <Link
                to={listingsPath}
                className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-[#e4c98d] transition hover:gap-3"
              >
                See available homes <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </div>
        <div className="border-t border-white/15 bg-[#0b1115]/55 backdrop-blur">
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-3 px-5 py-4 text-xs text-white/70 sm:grid-cols-3 lg:px-8">
            <span className="flex items-center gap-2">
              <ShieldCheck size={15} className="text-[#d2ad69]" /> Property
              verification workflow
            </span>
            <span className="flex items-center gap-2">
              <Building2 size={15} className="text-[#d2ad69]" /> Search homes by
              location and type
            </span>
            <span className="flex items-center gap-2">
              <Bell size={15} className="text-[#d2ad69]" /> Rental updates in
              your workspace
            </span>
          </div>
        </div>
      </section>

      <section
        className="mx-auto max-w-7xl px-5 pt-10 lg:px-8 lg:pt-12"
        aria-label="Browse property types"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              type: 'APARTMENT',
              title: 'Apartments',
              sub: 'A practical place to settle',
              icon: <Building2 size={21} />,
            },
            {
              type: 'HOUSE',
              title: 'Houses',
              sub: 'Room for every chapter',
              icon: <Building2 size={21} />,
            },
            {
              type: 'ROOM',
              title: 'Rooms',
              sub: 'A simpler way to start',
              icon: <BedDouble size={21} />,
            },
            {
              type: 'HOSTEL',
              title: 'Hostels',
              sub: 'Flexible shared living',
              icon: <Building2 size={21} />,
            },
          ].map((item) => (
            <button
              key={item.type}
              onClick={() =>
                navigate(
                  isAuthenticated
                    ? `/dashboard/listings?propertyType=${item.type}`
                    : '/register',
                )
              }
              className="group flex items-center gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#c39d5b] hover:shadow-md"
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--surface2)] text-[#a77d38] transition group-hover:bg-[#c39d5b] group-hover:text-[#171b1d]">
                {item.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{item.title}</span>
                <span className="mt-1 block text-xs text-[var(--text3)]">
                  {item.sub}
                </span>
              </span>
              <ChevronRight
                size={17}
                className="text-[var(--text3)] transition group-hover:translate-x-0.5 group-hover:text-[#a77d38]"
              />
            </button>
          ))}
        </div>
      </section>

      <section
        id="homes"
        className="px-5 py-16 mx-auto max-w-7xl lg:px-8 lg:py-20"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--green-soft)]">
              A good place to start
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-[38px]">
              Homes worth coming home to
            </h2>
            <p className="mt-2 text-sm text-[var(--text3)]">
              {isAuthenticated
                ? 'Published listings currently available on Rentra.'
                : 'Create an account to browse available homes.'}
            </p>
          </div>
          <Link
            to={listingsPath}
            className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--green)] hover:gap-2"
          >
            {isAuthenticated ? 'See all homes' : 'Create account to browse'}{' '}
            <ArrowRight size={16} />
          </Link>
        </div>
        {featuredListings.isPending ? (
          <p className="mt-8 text-sm text-[var(--text3)]">
            Loading current listings...
          </p>
        ) : featuredListings.isError ? (
          <div role="alert" className="mt-8 text-sm text-[var(--red)]">
            Current listings could not be loaded.{' '}
            <button
              onClick={() => void featuredListings.refetch()}
              className="underline"
            >
              Retry
            </button>
          </div>
        ) : featuredListings.data?.length ? (
          <div className="grid gap-5 mt-8 sm:grid-cols-2 lg:grid-cols-3">
            {' '}
            {featuredListings.data.map((listing) => (
              <Link
                key={listing.id}
                to={
                  isAuthenticated
                    ? `/dashboard/listings/${listing.id}`
                    : '/register'
                }
                className="group overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
              >
                <div className="h-56 overflow-hidden bg-[var(--surface2)]">
                  {listing.images?.[0]?.url ? (
                    <img
                      src={listing.images[0].url}
                      alt={listing.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-[var(--text3)]">
                      No property image
                    </div>
                  )}
                </div>
                <div className="p-4">
                  <p className="flex items-center gap-1 text-xs text-[var(--text3)]">
                    <MapPin size={13} />
                    {[listing.area, listing.city].filter(Boolean).join(', ')}
                  </p>
                  <h3 className="mt-2 font-semibold">{listing.title}</h3>
                  <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3">
                    <p>
                      <strong className="text-lg text-[var(--green)]">
                        Rs. {listing.rent.toLocaleString()}
                      </strong>
                      <span className="text-xs text-[var(--text3)]">
                        {' '}
                        /{' '}
                        {listing.rentalDuration.toLowerCase().replace('_', ' ')}
                      </span>
                      <span className="ml-2 inline-flex align-middle">
                        <PriceBadge badge={listing.priceBadge} />
                      </span>
                    </p>
                    <span className="flex items-center gap-1 text-xs text-[var(--text2)]">
                      <BedDouble size={14} />
                      {listing.type === 'HOSTEL'
                        ? `${listing.hostelDetails?.availableBeds ?? 0} beds free · ${listing.hostelRooms?.length ?? 0} rooms`
                        : `${listing.bedrooms} bedrooms`}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-8 text-sm text-[var(--text3)]">
            There are no published listings to show right now.
          </p>
        )}
      </section>

      <section
        id="trust"
        className="border-y border-[var(--border)] bg-[var(--surface2)]"
      >
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:px-8 lg:py-20">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--green-soft)]">
              Renting, with the guesswork removed
            </p>
            <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-tight sm:text-[38px]">
              The details matter.
              <br />
              We help you feel sure.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-6 text-[var(--text2)]">
              From the first viewing to the monthly rent, Rentra keeps the
              important things clear for both tenants and landlords.
            </p>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-5 py-3 mt-6 text-sm font-semibold rounded-full bg-primary text-primary-contrast hover:bg-primary-hover"
            >
              Explore Rentra <ArrowRight size={16} />
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              {
                icon: <ShieldCheck />,
                title: 'Verified listings',
                body: 'Review and verification tools help build confidence in a property.',
              },
              {
                icon: <Building2 />,
                title: 'One rental workspace',
                body: 'Applications, agreements, payments and maintenance, all together.',
              },
              {
                icon: <Bell />,
                title: 'Helpful updates',
                body: 'See messages, application changes and reminders in one place.',
              },
              {
                icon: <Star />,
                title: 'Trust on both sides',
                body: 'Profiles and reviews help tenants and landlords make informed choices.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--green-dim)] text-[var(--green-soft)]">
                  {item.icon}
                </span>
                <h3 className="mt-4 text-sm font-semibold">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-5 text-[var(--text3)]">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        className="px-5 py-16 mx-auto max-w-7xl lg:px-8 lg:py-20"
      >
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--green-soft)]">
            Simple by design
          </p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">
            From search to settled
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[var(--text3)]">
            A straightforward flow that works for people looking for a home and
            people listing one.
          </p>
        </div>
        <div className="grid gap-4 mt-10 md:grid-cols-3">
          {[
            {
              n: '01',
              title: 'Find the right place',
              text: 'Search by city and area, explore listings, and save the homes you like.',
            },
            {
              n: '02',
              title: 'Connect and agree',
              text: 'Send a rental request, message the landlord, and manage your agreement.',
            },
            {
              n: '03',
              title: 'Stay on top of it',
              text: 'Follow payments, maintenance and updates from your own dashboard.',
            },
          ].map((item) => (
            <div
              key={item.n}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6"
            >
              <span className="text-xs font-bold tracking-widest text-[var(--green-soft)]">
                {item.n}
              </span>
              <h3 className="mt-4 text-lg font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm leading-6 text-[var(--text3)]">
                {item.text}
              </p>
              <ChevronRight
                className="mt-5 text-[var(--green-soft)]"
                size={19}
              />
            </div>
          ))}
        </div>
      </section>

      <section className="px-5 pb-16">
        <div className="flex flex-col gap-6 px-6 py-10 mx-auto max-w-7xl rounded-3xl bg-primary text-primary-contrast sm:flex-row sm:items-center sm:justify-between sm:px-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-contrast/80">
              Your next chapter starts here
            </p>
            <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">
              Ready to find a place that feels right?
            </h2>
            <p className="mt-2 text-sm text-primary-contrast/85">
              Join Rentra and make renting a little easier.
            </p>
          </div>
          <Link
            to="/register"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-full shrink-0 bg-surface text-primary hover:bg-surface2"
          >
            Create your account <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <footer className="border-t border-[var(--border)] bg-[var(--surface2)] px-5 py-12">
        <div className="mx-auto grid max-w-7xl gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr] lg:px-3">
          <div>
            <Link
              to="/"
              className="flex items-center gap-2.5"
              aria-label="Rentra home"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center">
                <img
                  src="/logo.svg"
                  alt=""
                  className="h-full w-full rounded-xl object-contain"
                />
              </span>
              <span className="text-xl font-bold tracking-tight">
                Rentra<span className="text-[var(--green-soft)]">.</span>
              </span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-6 text-[var(--text3)]">
              A clearer rental journey for tenants and landlords. Find a place
              you can trust.
            </p>
          </div>
          <div>
            <h2 className="text-sm font-semibold">Explore</h2>
            <ul className="mt-4 space-y-3 text-sm text-[var(--text3)]">
              <li>
                <a href="#homes" className="hover:text-[var(--green)]">
                  Browse homes
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-[var(--green)]">
                  How it works
                </a>
              </li>
              <li>
                <a href="#trust" className="hover:text-[var(--green)]">
                  Why Rentra
                </a>
              </li>
              <li>
                <Link to="/favorites" className="hover:text-[var(--green)]">
                  Saved homes
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold">Quick links</h2>
            <ul className="mt-4 space-y-3 text-sm text-[var(--text3)]">
              <li>
                <Link to="/contact" className="hover:text-[var(--green)]">
                  Contact us
                </Link>
              </li>
              <li>
                <Link to="/help" className="hover:text-[var(--green)]">
                  Help center
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-[var(--green)]">
                  Log in
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-[var(--green)]">
                  Create account
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold">Get in touch</h2>
            <ul className="mt-4 space-y-3 text-sm text-[var(--text3)]">
              <li>
                <a
                  href="mailto:support@rentra.pk"
                  className="inline-flex items-center gap-2 hover:text-[var(--green)]"
                >
                  <Mail size={16} />
                  subssems336@gmail.com
                </a>
              </li>
              <li>
                <a
                  href="tel:+923001234567"
                  className="inline-flex items-center gap-2 hover:text-[var(--green)]"
                >
                  <Phone size={16} />
                  +92 306 4141188
                </a>
              </li>
              <li>
                <a
                  href="https://www.instagram.com/invites/contact/?utm_source=ig_contact_invite&amp;utm_medium=copy_link&amp;utm_content=a4nn45c"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 hover:text-[var(--green)]"
                  aria-label="Visit Rentra on Instagram"
                >
                  <svg
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <rect x="3" y="3" width="18" height="18" rx="5" />
                    <circle cx="12" cy="12" r="4" />
                    <circle
                      cx="17.5"
                      cy="6.5"
                      r=".8"
                      fill="currentColor"
                      stroke="none"
                    />
                  </svg>
                  Instagram
                </a>
              </li>
              <li>
                <a
                  href="https://www.linkedin.com/in/farhan-dev-5224b0277/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 hover:text-[var(--green)]"
                  aria-label="Visit Rentra on LinkedIn"
                >
                  <svg
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.35V9h3.414v1.561h.049c.476-.9 1.637-1.85 3.37-1.85 3.601 0 4.266 2.37 4.266 5.455v6.286ZM5.337 7.433a2.062 2.062 0 1 1 0-4.124 2.062 2.062 0 0 1 0 4.124ZM3.559 9h3.558v11.452H3.559V9Z" />
                  </svg>
                  LinkedIn
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="mx-auto mt-10 flex max-w-7xl flex-col gap-3 border-t border-[var(--border)] pt-6 text-xs text-[var(--text3)] sm:flex-row sm:items-center sm:justify-between">
          <span>
            © {new Date().getFullYear()} Rentra. Made with care in Pakistan.
          </span>
          <span>Better renting starts here.</span>
        </div>
      </footer>
    </main>
  );
}
