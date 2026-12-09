import { useEffect, useState } from 'react';
import {
  ChevronRight,
  Monitor,
  Moon,
  Sun,
  UserRound,
  LockKeyhole,
  Shield,
  Bell,
  Menu,
  X,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useTheme } from '../../context/useTheme';
import { usersAPI } from '../../api/users';
import { getApiErrorMessage } from '../../api/api-error';

type MenuSection =
  | 'account-preferences'
  | 'sign-in-security'
  | 'data-privacy'
  | 'notifications';
type AccountSubMenu =
  | 'profile-info'
  | 'display'
  | 'general'
  | 'syncing'
  | 'account-management';
type LanguagePreference = 'en' | 'ur';

export default function SettingsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, updateUser } = useAuthStore();
  const { themeMode, setThemeMode } = useTheme();
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);
  const handleBackToHome = () => {
    const roles = user?.roles ?? (user?.role ? [user.role] : []);
    navigate(roles.includes('ADMIN') ? '/admin' : '/dashboard');
  };

  const [activeSection, setActiveSection] = useState<MenuSection>(() => {
    const section = searchParams.get('section');
    return section === 'sign-in-security' ||
      section === 'data-privacy' ||
      section === 'notifications'
      ? section
      : 'account-preferences';
  });
  const [activeSubMenu, setActiveSubMenu] =
    useState<AccountSubMenu>('profile-info');
  const [themeDisplayMode, setThemeDisplayMode] = useState<
    'device' | 'dark' | 'light'
  >(themeMode);
  const [languagePreference, setLanguagePreference] =
    useState<LanguagePreference>(() => {
      try {
        return localStorage.getItem('rentra.language') === 'ur' ? 'ur' : 'en';
      } catch {
        return 'en';
      }
    });

  // Profile form state
  const [profileData, setProfileData] = useState({
    fullName: user?.fullName || '',
    email: user?.email || '',
    phone: user?.phone || '',
  });
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileMessage, setProfileMessage] = useState('');

  useEffect(() => {
    const section = searchParams.get('section');
    setActiveSection(
      section === 'sign-in-security' ||
        section === 'data-privacy' ||
        section === 'notifications'
        ? section
        : 'account-preferences',
    );
  }, [searchParams]);

  useEffect(() => setThemeDisplayMode(themeMode), [themeMode]);

  useEffect(() => {
    usersAPI
      .getMe()
      .then((data) => {
        setProfileData({
          fullName: data.fullName ?? '',
          email: data.email ?? '',
          phone: data.phone ?? '',
        });
      })
      .catch((requestError: unknown) =>
        setProfileError(
          getApiErrorMessage(
            requestError,
            'Your account information could not be loaded.',
          ),
        ),
      )
      .finally(() => setProfileLoading(false));
  }, []);

  const saveProfile = async () => {
    setProfileSaving(true);
    setProfileError('');
    setProfileMessage('');
    try {
      const data = await usersAPI.updateMe(profileData);
      if (user) updateUser(data);
      setProfileMessage('Profile updated.');
    } catch (requestError: unknown) {
      setProfileError(
        getApiErrorMessage(requestError, 'Your profile could not be saved.'),
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const handleThemeChange = (mode: 'device' | 'dark' | 'light') => {
    setThemeDisplayMode(mode);
    setThemeMode(mode);
  };

  const handleLanguageChange = (language: LanguagePreference) => {
    setLanguagePreference(language);
    try {
      localStorage.setItem('rentra.language', language);
    } catch (error) {
      console.warn('Unable to save the language preference.', error);
    }
  };

  const renderAccountPreferencesContent = () => {
    switch (activeSubMenu) {
      case 'profile-info':
        return (
          <div className="space-y-4 md:space-y-6">
            <div>
              <h3
                className={`text-xs md:text-sm font-semibold text-text mb-3 md:mb-4`}
              >
                Profile Information
              </h3>
              <div className="space-y-3 md:space-y-4">
                <div>
                  <label
                    className={`text-[11px] md:text-[12px] text-text-muted mb-1 md:mb-2 block`}
                  >
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={profileData.fullName}
                    onChange={(e) =>
                      setProfileData({
                        ...profileData,
                        fullName: e.target.value,
                      })
                    }
                    placeholder="Enter your full name"
                    aria-label="Full Name"
                    className={`w-full px-2 md:px-3 py-1.5 md:py-2 bg-surface border-border text-text placeholder:text-muted border rounded-lg text-[11px] md:text-[12px] focus:outline-none focus:border-primary`}
                  />
                </div>
                <div>
                  <label
                    className={`text-[11px] md:text-[12px] text-text-muted mb-1 md:mb-2 block`}
                  >
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={profileData.email}
                    onChange={(e) =>
                      setProfileData({ ...profileData, email: e.target.value })
                    }
                    placeholder="your@email.com"
                    aria-label="Email Address"
                    className={`w-full px-2 md:px-3 py-1.5 md:py-2 bg-surface border-border text-text placeholder:text-muted border rounded-lg text-[11px] md:text-[12px] focus:outline-none focus:border-primary`}
                  />
                </div>
                <div>
                  <label
                    className={`text-[11px] md:text-[12px] text-text-muted mb-1 md:mb-2 block`}
                  >
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={profileData.phone}
                    onChange={(e) =>
                      setProfileData({ ...profileData, phone: e.target.value })
                    }
                    placeholder="+92 300 0000000"
                    aria-label="Phone Number"
                    className={`w-full px-2 md:px-3 py-1.5 md:py-2 bg-surface border-border text-text placeholder:text-muted border rounded-lg text-[11px] md:text-[12px] focus:outline-none focus:border-primary`}
                  />
                </div>
              </div>
            </div>
            {profileLoading && (
              <p className="text-xs text-gray-500">
                Loading account information...
              </p>
            )}
            <button
              onClick={() => void saveProfile()}
              disabled={profileSaving || profileLoading}
              className="px-3 md:px-4 py-1.5 md:py-2 bg-primary hover:bg-primary-hover text-primary-contrast text-[11px] md:text-[12px] font-semibold rounded-lg transition-colors disabled:opacity-50"
            >
              {profileSaving ? 'Saving...' : 'Save Changes'}
            </button>
            {profileError && (
              <p role="alert" className="text-xs text-red-600">
                {profileError}
              </p>
            )}
            {profileMessage && (
              <p role="status" className="text-xs text-green-600">
                {profileMessage}
              </p>
            )}
          </div>
        );

      case 'display':
        return (
          <div className="space-y-4 md:space-y-6">
            <div>
              <h3
                className={`text-xs md:text-sm font-semibold text-text mb-2 md:mb-4`}
              >
                Display Settings
              </h3>
              <p
                className={`text-[10px] md:text-[12px] text-text-muted mb-3 md:mb-4`}
              >
                Choose how your Rentra experience looks on this device
              </p>

              <div className="space-y-2 md:space-y-3">
                <label
                  className={`flex items-center p-2 md:p-3 border-border hover:bg-surface border rounded-lg cursor-pointer transition-colors group`}
                >
                  <input
                    type="radio"
                    name="theme"
                    value="device"
                    checked={themeDisplayMode === 'device'}
                    onChange={(e) =>
                      handleThemeChange(
                        e.target.value as 'device' | 'dark' | 'light',
                      )
                    }
                    className="w-4 h-4 cursor-pointer"
                  />
                  <div className="ml-2 md:ml-3 flex-1">
                    <div className="flex items-center gap-2">
                      <Monitor
                        size={14}
                        className={'text-text-muted group-hover:text-text'}
                      />
                      <span
                        className={`text-[10px] md:text-[12px] font-medium text-text`}
                      >
                        Device Settings
                      </span>
                    </div>
                    <p
                      className={`text-[9px] md:text-[11px] text-text-muted mt-1`}
                    >
                      Use the mode that's already selected in this device's
                      settings
                    </p>
                  </div>
                </label>

                <label
                  className={`flex items-center p-2 md:p-3 border-border hover:bg-surface border rounded-lg cursor-pointer transition-colors group`}
                >
                  <input
                    type="radio"
                    name="theme"
                    value="dark"
                    checked={themeDisplayMode === 'dark'}
                    onChange={(e) =>
                      handleThemeChange(
                        e.target.value as 'device' | 'dark' | 'light',
                      )
                    }
                    className="w-4 h-4 cursor-pointer"
                  />
                  <div className="ml-2 md:ml-3 flex-1">
                    <div className="flex items-center gap-2">
                      <Moon
                        size={14}
                        className={'text-text-muted group-hover:text-text'}
                      />
                      <span
                        className={`text-[10px] md:text-[12px] font-medium text-text`}
                      >
                        Dark Mode
                      </span>
                    </div>
                  </div>
                </label>

                <label
                  className={`flex items-center p-2 md:p-3 border-border hover:bg-surface border rounded-lg cursor-pointer transition-colors group`}
                >
                  <input
                    type="radio"
                    name="theme"
                    value="light"
                    checked={themeDisplayMode === 'light'}
                    onChange={(e) =>
                      handleThemeChange(
                        e.target.value as 'device' | 'dark' | 'light',
                      )
                    }
                    className="w-4 h-4 cursor-pointer"
                  />
                  <div className="ml-2 md:ml-3 flex-1">
                    <div className="flex items-center gap-2">
                      <Sun
                        size={14}
                        className={'text-text-muted group-hover:text-text'}
                      />
                      <span
                        className={`text-[10px] md:text-[12px] font-medium text-text`}
                      >
                        Light Mode
                      </span>
                    </div>
                  </div>
                </label>
              </div>
            </div>
          </div>
        );

      case 'general':
        return (
          <div className="space-y-4 md:space-y-6">
            <div>
              <h3
                className={`text-xs md:text-sm font-semibold text-text mb-3 md:mb-4`}
              >
                General Preferences
              </h3>
              <label htmlFor="language-preference" className="block max-w-md">
                <span className="block text-xs font-medium text-text">
                  Language
                </span>
                <span className="mt-1 block text-xs text-text-muted">
                  Choose your preferred language. This preference is saved in
                  this browser; most Rentra screens currently remain in English.
                </span>
                <select
                  id="language-preference"
                  value={languagePreference}
                  onChange={(event) =>
                    handleLanguageChange(
                      event.target.value as LanguagePreference,
                    )
                  }
                  className="mt-3 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text"
                >
                  <option value="en">English</option>
                  <option value="ur">اردو</option>
                </select>
              </label>
            </div>
          </div>
        );

      case 'syncing':
        return (
          <div className="space-y-4 md:space-y-6">
            <div>
              <h3
                className={`text-xs md:text-sm font-semibold text-text mb-3 md:mb-4`}
              >
                Syncing Options
              </h3>
              <p className={`text-xs text-text-muted`}>
                Cross-device syncing and preference backup are not currently
                supported by the settings API.
              </p>
            </div>
          </div>
        );

      case 'account-management':
        return (
          <div className="space-y-4 md:space-y-6">
            <div>
              <h3
                className={`text-xs md:text-sm font-semibold text-text mb-3 md:mb-4`}
              >
                Account Management
              </h3>
              <p className={`text-xs text-text-muted`}>
                Data export and account deactivation/deletion are not currently
                supported by the available account APIs.
              </p>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-bg text-text">
      <header className="fixed inset-x-0 top-0 z-50 flex h-16 items-center justify-between border-b border-border bg-surface px-4 md:px-7">
        <button
          type="button"
          onClick={handleBackToHome}
          className="flex items-center gap-2.5"
          aria-label="Back to dashboard"
        >
          <span className="grid h-9 w-9 place-items-center">
            <img
              src="/logo.svg"
              alt=""
              className="h-full w-full rounded-lg object-contain"
            />
          </span>
          <span className="text-lg font-bold text-text">Rentra</span>
        </button>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSettingsMenuOpen((open) => !open)}
            className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-surface2 text-text transition hover:bg-surface3 md:hidden"
            aria-label={
              settingsMenuOpen ? 'Close settings menu' : 'Open settings menu'
            }
            aria-expanded={settingsMenuOpen}
            aria-controls="settings-navigation"
          >
            {settingsMenuOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
          <div className="grid h-9 w-9 place-items-center overflow-hidden rounded-full border border-border bg-[rgb(var(--rentra-admin-sidebar-active))] text-xs font-bold text-[rgb(var(--rentra-admin-sidebar-active-foreground))]">
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt="Profile"
                className="h-full w-full object-cover"
              />
            ) : (
              user?.fullName
                ?.split(' ')
                .map((part) => part[0])
                .join('')
                .toUpperCase() || 'U'
            )}
          </div>
          <span className="hidden text-sm font-semibold text-text sm:inline">
            {user?.fullName}
          </span>
        </div>
      </header>
      {/* Main Content */}
      <div className="min-h-screen pt-20 md:ml-64">
        <div className="max-w-6xl mx-auto px-3 md:px-6">
          <div className="mb-6 md:mb-8">
            <h1
              className={`text-xl md:text-3xl font-bold text-text mb-1 md:mb-2`}
            >
              Settings
            </h1>
            <p className={`text-[11px] md:text-sm text-text-muted`}>
              Manage your account preferences and security settings
            </p>
          </div>

          <div className="flex flex-col md:flex-row gap-3 md:gap-6">
            {/* Left Sidebar */}
            {settingsMenuOpen && (
              <button
                type="button"
                className="fixed inset-x-0 bottom-0 top-16 z-30 bg-black/55 md:hidden"
                onClick={() => setSettingsMenuOpen(false)}
                aria-label="Close settings menu"
              />
            )}
            <div
              id="settings-navigation"
              className={`fixed inset-y-16 left-0 z-40 w-[min(17rem,85vw)] flex-shrink-0 md:block md:w-64 ${settingsMenuOpen ? 'block' : 'hidden'}`}
            >
              <div className="settings-sidebar-shell h-full overflow-y-auto border-r text-[11px] md:text-[12px]">
                <div
                  className="flex items-center gap-3 border-b px-4 py-5"
                  style={{
                    borderColor: 'rgb(var(--rentra-admin-sidebar-border))',
                  }}
                >
                  <img
                    src="/logo.svg"
                    alt=""
                    className="h-9 w-9 rounded-lg object-contain"
                  />
                  <span className="text-lg font-bold text-[#f3f4f1]">
                    Settings
                  </span>
                </div>
                {[
                  {
                    id: 'profile-info',
                    label: 'Profile information',
                    icon: <UserRound size={17} />,
                  },
                  {
                    id: 'display',
                    label: 'Display',
                    icon: <Monitor size={17} />,
                  },
                  {
                    id: 'general',
                    label: 'General preferences',
                    icon: <Sun size={17} />,
                  },
                  {
                    id: 'syncing',
                    label: 'Syncing options',
                    icon: <ChevronRight size={17} />,
                  },
                  {
                    id: 'account-management',
                    label: 'Account management',
                    icon: <UserRound size={17} />,
                  },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveSection('account-preferences');
                      setActiveSubMenu(item.id as AccountSubMenu);
                      setSettingsMenuOpen(false);
                    }}
                    className={`settings-sidebar-item ${activeSection === 'account-preferences' && activeSubMenu === item.id ? 'settings-sidebar-item-current' : ''}`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}

                <button
                  onClick={() => {
                    setActiveSection('sign-in-security');
                    setSettingsMenuOpen(false);
                  }}
                  className={`settings-sidebar-item ${activeSection === 'sign-in-security' ? 'settings-sidebar-item-current' : ''}`}
                >
                  <LockKeyhole size={17} />
                  SIGN IN & SECURITY
                </button>

                <button
                  onClick={() => {
                    setActiveSection('data-privacy');
                    setSettingsMenuOpen(false);
                  }}
                  className={`settings-sidebar-item ${activeSection === 'data-privacy' ? 'settings-sidebar-item-current' : ''}`}
                >
                  <Shield size={17} />
                  DATA PRIVACY
                </button>

                <button
                  onClick={() => {
                    setActiveSection('notifications');
                    setSettingsMenuOpen(false);
                  }}
                  className={`settings-sidebar-item ${activeSection === 'notifications' ? 'settings-sidebar-item-current' : ''}`}
                >
                  <Bell size={17} />
                  NOTIFICATIONS
                </button>
              </div>
            </div>

            {/* Right Content */}
            <div className="flex-1 w-full">
              {activeSection === 'account-preferences' && (
                <div className="rounded-xl border border-border bg-surface p-5 md:p-8">
                  {renderAccountPreferencesContent()}
                </div>
              )}
              {activeSection === 'sign-in-security' && (
                <div className="bg-surface border-border rounded-lg border p-3 md:p-8">
                  <h3
                    className={`text-sm md:text-lg font-semibold text-text mb-3 md:mb-4`}
                  >
                    Sign In & Security
                  </h3>
                  <p className={`text-xs text-text-muted`}>
                    Password changes and two-factor authentication are not
                    available through the current account APIs.
                  </p>
                </div>
              )}

              {activeSection === 'data-privacy' && (
                <div className="bg-surface border-border rounded-lg border p-3 md:p-8">
                  <h3
                    className={`text-sm md:text-lg font-semibold text-text mb-3 md:mb-4`}
                  >
                    Data Privacy
                  </h3>
                  <p className={`text-xs text-text-muted`}>
                    Usage analytics and privacy preference controls are not
                    currently supported by the settings API.
                  </p>
                </div>
              )}

              {activeSection === 'notifications' && (
                <div className="bg-surface border-border rounded-lg border p-3 md:p-8">
                  <h3
                    className={`text-sm md:text-lg font-semibold text-text mb-3 md:mb-4`}
                  >
                    Notifications
                  </h3>
                  <p className={`text-xs text-text-muted`}>
                    Notification preferences are not currently supported by the
                    settings API.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
