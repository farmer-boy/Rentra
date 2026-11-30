import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { useAuthStore } from '../store/authStore';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { AdminDashboardScreen } from '../screens/admin/AdminDashboardScreen';
import { AdminVerificationScreen } from '../screens/admin/AdminVerificationScreen';
import { BrowseListingsScreen } from '../screens/tenant/BrowseListingsScreen';
import { ListingDetailsScreen } from '../screens/tenant/ListingDetailsScreen';
import { TenantRequestsScreen } from '../screens/tenant/TenantRequestsScreen';
import { VerifyCodeScreen } from '../screens/auth/VerifyCodeScreen';
import { PasswordRecoveryScreen } from '../screens/auth/PasswordRecoveryScreen';
import { LandlordRequestsScreen } from '../screens/landlord/LandlordRequestsScreen';
import { TenantDashboardScreen } from '../screens/tenant/TenantDashboardScreen';
import { LandlordDashboardScreen } from '../screens/landlord/LandlordDashboardScreen';
import { AccountScreen } from '../screens/AccountScreen';
import { AdminUsersScreen } from '../screens/admin/AdminUsersScreen';
import { WorkspaceMenuScreen } from '../screens/WorkspaceMenuScreen';
import { WorkspaceResourceScreen } from '../screens/WorkspaceResourceScreen';
import { RentraToolsScreen } from '../screens/RentraToolsScreen';
import { MessagesScreen } from '../screens/MessagesScreen';
import { DiscoveryToolsScreen } from '../screens/DiscoveryToolsScreen';
import { ViewingsScreen } from '../screens/ViewingsScreen';
import { ReviewsScreen } from '../screens/ReviewsScreen';
import { MaintenanceScreen } from '../screens/MaintenanceScreen';
import { SupportScreen } from '../screens/SupportScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { LandlordPropertiesScreen } from '../screens/landlord/LandlordPropertiesScreen';
import { LandlordPropertyEditorScreen } from '../screens/landlord/LandlordPropertyEditorScreen';
import { AgreementsScreen } from '../screens/AgreementsScreen';
import { DisputesScreen } from '../screens/DisputesScreen';
import { PublicHomeScreen } from '../screens/PublicHomeScreen';
import { PublicContactScreen } from '../screens/PublicContactScreen';
import { AvailabilityScreen } from '../screens/landlord/AvailabilityScreen';
import { AdminSupportScreen } from '../screens/admin/AdminSupportScreen';
import { AdminReportsScreen } from '../screens/admin/AdminReportsScreen';
import { ActivityIndicator, View } from 'react-native';

const Stack = createStackNavigator();

const AuthStack = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        cardStyle: { backgroundColor: '#fff' },
      }}
    >
      <Stack.Screen name="PublicHome" component={PublicHomeScreen} />
      <Stack.Screen name="PublicContact" component={PublicContactScreen} options={{ title: 'Contact Rentra' }} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="VerifyCode" component={VerifyCodeScreen} options={{ title: 'Verify email' }} />
      <Stack.Screen name="PasswordRecovery" component={PasswordRecoveryScreen} options={{ title: 'Password recovery' }} />
      <Stack.Screen name="BrowseListings" component={BrowseListingsScreen} options={{ title: 'Browse homes' }} />
      <Stack.Screen name="ListingDetails" component={ListingDetailsScreen} options={{ title: 'Property details' }} />
      <Stack.Screen name="TenantRequests" component={TenantRequestsScreen} options={{ title: 'Rental requests' }} />
      <Stack.Screen name="PropertyEditor" component={LandlordPropertyEditorScreen} options={{ title: 'Add a property', headerShown: false }} />
      <Stack.Screen name="WorkspaceResource" component={WorkspaceResourceScreen} options={{ title: 'Rentra' }} />
      <Stack.Screen name="RentraTools" component={RentraToolsScreen} options={{ title: 'Rentra AI' }} />
      <Stack.Screen name="Messages" component={MessagesScreen} options={{ title: 'Messages' }} />
      <Stack.Screen name="DiscoveryTools" component={DiscoveryToolsScreen} options={{ title: 'Compare homes' }} />
      <Stack.Screen name="Viewings" component={ViewingsScreen} options={{ title: 'Viewings' }} />
      <Stack.Screen name="Reviews" component={ReviewsScreen} options={{ title: 'Reviews and trust' }} />
      <Stack.Screen name="Maintenance" component={MaintenanceScreen} options={{ title: 'Maintenance' }} />
      <Stack.Screen name="Support" component={SupportScreen} options={{ title: 'Support' }} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: 'Notifications' }} />
    </Stack.Navigator>
  );
};

const TenantStack = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: '#F2E8DA',
        },
        headerTintColor: '#3B2418',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
      }}
    >
      <Stack.Screen
        name="TenantHome"
        component={TenantDashboardScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen name="BrowseListings" component={BrowseListingsScreen} options={{ title: 'Browse homes' }} />
      <Stack.Screen name="ListingDetails" component={ListingDetailsScreen} options={{ title: 'Property details' }} />
      <Stack.Screen name="TenantRequests" component={TenantRequestsScreen} options={{ title: 'Rental requests' }} />
      <Stack.Screen name="WorkspaceMenu" component={WorkspaceMenuScreen} options={{ title: 'All services', headerShown: false }} />
      <Stack.Screen name="Account" component={AccountScreen} options={{ title: 'Profile and settings' }} />
      <Stack.Screen name="WorkspaceResource" component={WorkspaceResourceScreen} options={{ title: 'Rentra' }} />
      <Stack.Screen name="RentraTools" component={RentraToolsScreen} options={{ title: 'Rentra AI' }} />
      <Stack.Screen name="Messages" component={MessagesScreen} options={{ title: 'Messages', headerShown: false }} />
      <Stack.Screen name="DiscoveryTools" component={DiscoveryToolsScreen} options={{ title: 'Compare homes' }} />
      <Stack.Screen name="Viewings" component={ViewingsScreen} options={{ title: 'Viewings', headerShown: false }} />
      <Stack.Screen name="Reviews" component={ReviewsScreen} options={{ title: 'Reviews and trust', headerShown: false }} />
      <Stack.Screen name="Maintenance" component={MaintenanceScreen} options={{ title: 'Maintenance', headerShown: false }} />
      <Stack.Screen name="Support" component={SupportScreen} options={{ title: 'Support', headerShown: false }} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: 'Notifications', headerShown: false }} />
      <Stack.Screen name="Agreements" component={AgreementsScreen} options={{ title: 'Agreements', headerShown: false }} />
      <Stack.Screen name="Disputes" component={DisputesScreen} options={{ title: 'Rental disputes', headerShown: false }} />
    </Stack.Navigator>
  );
};

const LandlordStack = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: '#F2E8DA',
        },
        headerTintColor: '#3B2418',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
      }}
    >
      <Stack.Screen
        name="LandlordHome"
        component={LandlordDashboardScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen name="BrowseListings" component={BrowseListingsScreen} options={{ title: 'Browse homes' }} />
      <Stack.Screen name="ListingDetails" component={ListingDetailsScreen} options={{ title: 'Property details' }} />
      <Stack.Screen name="LandlordRequests" component={LandlordRequestsScreen} options={{ title: 'Rental requests' }} />
      <Stack.Screen name="WorkspaceMenu" component={WorkspaceMenuScreen} options={{ title: 'All services', headerShown: false }} />
      <Stack.Screen name="Account" component={AccountScreen} options={{ title: 'Profile and settings' }} />
      <Stack.Screen name="WorkspaceResource" component={WorkspaceResourceScreen} options={{ title: 'Rentra' }} />
      <Stack.Screen name="RentraTools" component={RentraToolsScreen} options={{ title: 'Rentra AI' }} />
      <Stack.Screen name="Messages" component={MessagesScreen} options={{ title: 'Messages', headerShown: false }} />
      <Stack.Screen name="DiscoveryTools" component={DiscoveryToolsScreen} options={{ title: 'Compare homes' }} />
      <Stack.Screen name="Viewings" component={ViewingsScreen} options={{ title: 'Viewings', headerShown: false }} />
      <Stack.Screen name="Reviews" component={ReviewsScreen} options={{ title: 'Reviews and trust', headerShown: false }} />
      <Stack.Screen name="Maintenance" component={MaintenanceScreen} options={{ title: 'Maintenance', headerShown: false }} />
      <Stack.Screen name="Support" component={SupportScreen} options={{ title: 'Support', headerShown: false }} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: 'Notifications', headerShown: false }} />
      <Stack.Screen name="LandlordProperties" component={LandlordPropertiesScreen} options={{ title: 'My properties', headerShown: false }} />
      <Stack.Screen name="Availability" component={AvailabilityScreen} options={{ title: 'Availability', headerShown: false }} />
      <Stack.Screen name="PropertyEditor" component={LandlordPropertyEditorScreen} options={{ title: 'Property details', headerShown: false }} />
      <Stack.Screen name="Agreements" component={AgreementsScreen} options={{ title: 'Agreements', headerShown: false }} />
      <Stack.Screen name="Disputes" component={DisputesScreen} options={{ title: 'Rental disputes', headerShown: false }} />
    </Stack.Navigator>
  );
};

const AdminStack = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: '#101D3B',
        },
        headerTintColor: '#fff',
        headerTitleStyle: {
          fontWeight: 'bold',
        },
      }}
    >
      <Stack.Screen
        name="AdminHome"
        component={AdminDashboardScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen name="AdminVerification" component={AdminVerificationScreen} options={{ title: 'Verification queue' }} />
      <Stack.Screen name="AdminUsers" component={AdminUsersScreen} options={{ title: 'Users' }} />
      <Stack.Screen name="AdminSupport" component={AdminSupportScreen} options={{ title: 'Support queue', headerShown: false }} />
      <Stack.Screen name="AdminReports" component={AdminReportsScreen} options={{ title: 'Reports', headerShown: false }} />
      <Stack.Screen name="WorkspaceMenu" component={WorkspaceMenuScreen} options={{ title: 'All services', headerShown: false }} />
      <Stack.Screen name="Account" component={AccountScreen} options={{ title: 'Profile and settings' }} />
      <Stack.Screen name="WorkspaceResource" component={WorkspaceResourceScreen} options={{ title: 'Rentra' }} />
      <Stack.Screen name="BrowseListings" component={BrowseListingsScreen} options={{ title: 'Browse homes' }} />
      <Stack.Screen name="ListingDetails" component={ListingDetailsScreen} options={{ title: 'Property details' }} />
      <Stack.Screen name="RentraTools" component={RentraToolsScreen} options={{ title: 'Rentra AI' }} />
      <Stack.Screen name="Messages" component={MessagesScreen} options={{ title: 'Messages', headerShown: false }} />
      <Stack.Screen name="DiscoveryTools" component={DiscoveryToolsScreen} options={{ title: 'Compare homes' }} />
      <Stack.Screen name="Viewings" component={ViewingsScreen} options={{ title: 'Viewings', headerShown: false }} />
      <Stack.Screen name="Reviews" component={ReviewsScreen} options={{ title: 'Reviews and trust', headerShown: false }} />
      <Stack.Screen name="Maintenance" component={MaintenanceScreen} options={{ title: 'Maintenance', headerShown: false }} />
      <Stack.Screen name="Support" component={SupportScreen} options={{ title: 'Support', headerShown: false }} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: 'Notifications', headerShown: false }} />
      <Stack.Screen name="Agreements" component={AgreementsScreen} options={{ title: 'Agreements', headerShown: false }} />
    </Stack.Navigator>
  );
};

export const RootNavigator = () => {
  const { isAuthenticated, user, isLoading, initializeAuth, activeWorkspace } = useAuthStore();
  const workspace = user?.roles?.includes('ADMIN') || user?.role === 'ADMIN' ? 'ADMIN' : activeWorkspace ?? user?.role;

  React.useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  if (isLoading) {
    return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F2E8DA' }}>
        <ActivityIndicator size="large" color="#667eea" />
      </View>
    );
  }

  return (
    <NavigationContainer
      linking={{
        prefixes: ['exp://', 'http://', 'https://'],
        config: {
          screens: {
            AuthStack: 'auth',
            TenantStack: 'tenant',
            LandlordStack: 'landlord',
            AdminStack: 'admin',
          },
        },
      }}
    >
      <Stack.Navigator 
        screenOptions={{ 
          headerShown: false,
          gestureEnabled: true,
        }}
      >
        {!isAuthenticated ? (
          <Stack.Screen
            name="AuthStack"
            component={AuthStack}
          />
        ) : user?.roles?.includes('ADMIN') || user?.role === 'ADMIN' ? (
          <Stack.Screen
            name="AdminStack"
            component={AdminStack}
          />
        ) : workspace === 'LANDLORD' ? (
          <Stack.Screen
            name="LandlordStack"
            component={LandlordStack}
          />
        ) : workspace === 'TENANT' || user?.roles?.includes('TENANT') ? (
          <Stack.Screen
            name="TenantStack"
            component={TenantStack}
          />
        ) : (
          <Stack.Screen
            name="AuthStack"
            component={AuthStack}
          />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
