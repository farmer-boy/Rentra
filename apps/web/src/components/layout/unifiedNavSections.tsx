import {
  Bell,
  Bookmark,
  CalendarDays,
  ClipboardList,
  CreditCard,
  Eye,
  FileText,
  Heart,
  Home,
  LayoutDashboard,
  LifeBuoy,
  MessageCircle,
  Plus,
  Scale,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  User,
  Users,
  Zap,
} from 'lucide-react';
import type { NavSection } from './Sidebar';

export function getUnifiedNavSections(
  hasLandlordAccess: boolean,
  isAdmin = false,
  workspace: 'tenant' | 'landlord' = 'tenant',
): NavSection[] {
  const tenantWorkspace = workspace === 'tenant';
  const sections: NavSection[] = [
    {
      title: 'DASHBOARD',
      items: [
        {
          icon: <LayoutDashboard size={16} />,
          label: 'Dashboard',
          path: tenantWorkspace ? '/dashboard' : '/dashboard/landlord',
        },
        {
          icon: <Sparkles size={16} />,
          label: 'Rentra AI',
          path: '/dashboard/ai',
        },
      ],
    },
  ];

  if (tenantWorkspace) {
    sections.push({
      title: 'RENT A HOME',
      items: [
        {
          icon: <Home size={16} />,
          label: 'Browse properties',
          path: '/dashboard/listings',
        },
        {
          icon: <Heart size={16} />,
          label: 'Saved properties',
          path: '/dashboard/saved',
        },
        {
          icon: <Bookmark size={16} />,
          label: 'Saved searches',
          path: '/dashboard/saved-searches',
        },
        {
          icon: <ClipboardList size={16} />,
          label: 'Superior',
          path: '/dashboard/superior',
        },
        {
          icon: <ClipboardList size={16} />,
          label: 'Requests I sent',
          path: '/dashboard/my-requests',
        },
        {
          icon: <CalendarDays size={16} />,
          label: 'My bookings',
          path: '/dashboard/my-bookings',
        },
        {
          icon: <CalendarDays size={16} />,
          label: 'Viewings',
          path: '/dashboard/viewings',
        },
        {
          icon: <TrendingUp size={16} />,
          label: 'Area insights',
          path: '/dashboard/areas',
        },
        {
          icon: <FileText size={16} />,
          label: 'My agreements',
          path: '/dashboard/my-agreements',
        },
        {
          icon: <CreditCard size={16} />,
          label: 'My payments',
          path: '/dashboard/my-payments',
        },
        {
          icon: <Home size={16} />,
          label: 'Rental history',
          path: '/dashboard/rental-history',
        },
        {
          icon: <Scale size={16} />,
          label: 'Disputes',
          path: '/dashboard/disputes',
        },
        {
          icon: <Settings size={16} />,
          label: 'Maintenance requests',
          path: '/dashboard/my-maintenance',
        },
      ],
    });
    if (!hasLandlordAccess && !isAdmin) {
      sections.push({
        title: 'HOST A PROPERTY',
        items: [
          {
            icon: <Plus size={16} />,
            label: 'Become a landlord',
            path: '/dashboard/enable-hosting',
          },
        ],
      });
    }
  } else if (hasLandlordAccess && !isAdmin) {
    sections.push({
      title: 'LANDLORD WORKSPACE',
      items: [
        {
          icon: <Home size={16} />,
          label: 'My properties',
          path: '/dashboard/properties',
        },
        {
          icon: <Plus size={16} />,
          label: 'Post a property',
          path: '/dashboard/post-property',
        },
        {
          icon: <Zap size={16} />,
          label: 'Rentra Boost',
          path: '/dashboard/boost',
        },
        {
          icon: <ClipboardList size={16} />,
          label: 'Requests received',
          path: '/dashboard/received-requests',
        },
        {
          icon: <CalendarDays size={16} />,
          label: 'Bookings',
          path: '/dashboard/property-bookings',
        },
        {
          icon: <CalendarDays size={16} />,
          label: 'Viewings',
          path: '/dashboard/viewings',
        },
        {
          icon: <CalendarDays size={16} />,
          label: 'Availability',
          path: '/dashboard/availability',
        },
        {
          icon: <Users size={16} />,
          label: 'My tenants',
          path: '/dashboard/tenants',
        },
        {
          icon: <FileText size={16} />,
          label: 'Agreements',
          path: '/dashboard/property-agreements',
        },
        {
          icon: <Settings size={16} />,
          label: 'Maintenance',
          path: '/dashboard/property-maintenance',
        },
        {
          icon: <CreditCard size={16} />,
          label: 'Payments received',
          path: '/dashboard/received-payments',
        },
        {
          icon: <TrendingUp size={16} />,
          label: 'Income report',
          path: '/dashboard/income',
        },
        {
          icon: <ShieldCheck size={16} />,
          label: 'Host verification',
          path: '/dashboard/host-verification',
        },
        {
          icon: <Eye size={16} />,
          label: 'Listing detector',
          path: '/dashboard/host-detector',
        },
      ],
    });
  }

  sections.push({
    title: 'COMMUNICATION & ACCOUNT',
    items: [
      {
        icon: <MessageCircle size={16} />,
        label: 'Messages',
        path: '/dashboard/messages',
      },
      {
        icon: <LifeBuoy size={16} />,
        label: 'Help & Support',
        path: '/dashboard/support',
      },
      {
        icon: <Bell size={16} />,
        label: 'Notifications',
        path: '/dashboard/notifications',
      },
      {
        icon: <Star size={16} />,
        label: 'Reviews & trust',
        path: '/dashboard/reviews-trust',
      },
      {
        icon: <User size={16} />,
        label: 'Profile',
        path: tenantWorkspace
          ? '/dashboard/profile'
          : '/dashboard/host-profile',
      },
      ...(tenantWorkspace
        ? [
            {
              icon: <TrendingUp size={16} />,
              label: 'Rent estimator',
              path: '/dashboard/rent-estimator',
            },
            {
              icon: <Eye size={16} />,
              label: 'Fake listing detector',
              path: '/dashboard/fake-detector',
            },
          ]
        : []),
    ],
  });

  return sections;
}
