import React, { useEffect, useState } from 'react';
import * as Linking from 'expo-linking';
import { SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { apiRequest } from '../api/client';
import { useAuthStore } from '../store/authStore';
import { colors, spacing, typography } from '../theme/designSystem';
import {
  LoginScreen,
  OnboardingScreen,
  OtpVerificationScreen,
  RegisterScreen,
  SplashScreen,
} from '../screens/AuthScreens';
import { HomeScreen, OccasionCardItem } from '../screens/HomeScreen';
import {
  CreateOccasionScreen,
  EditOccasionScreen,
  OccasionDetailsScreen,
} from '../screens/OccasionScreens';
import {
  ElectronicReceiptScreen,
  PaymentConfirmScreen,
  SendGiftScreen,
} from '../screens/GiftPaymentScreens';
import {
  FriendRequestsScreen,
  FriendsScreen,
  GroupsScreen,
} from '../screens/SocialScreens';
import {
  HelpSupportScreen,
  NotebookScreen,
  NotificationsScreen,
  PrivacyScreen,
  ProfileScreen,
  ReportProblemScreen,
  SettingsScreen,
} from '../screens/NotebookAndProfileScreens';

type RouteState =
  | { name: 'Splash' }
  | { name: 'Onboarding' }
  | { name: 'Login' }
  | { name: 'Register' }
  | {
      name: 'Otp';
      phone: string;
      purpose: 'LOGIN' | 'REGISTER';
      devCode?: string;
      extra?: { fullName: string; username?: string };
    }
  | { name: 'Home' }
  | { name: 'OccasionDetails'; idOrSlug: string; isSlug?: boolean }
  | { name: 'CreateOccasion' }
  | { name: 'EditOccasion'; occasionId: string }
  | { name: 'SendGift'; occasionId: string; occasionTitle: string }
  | { name: 'PaymentConfirm'; checkout: any }
  | { name: 'Receipt'; receiptNumber: string }
  | { name: 'Friends' }
  | { name: 'FriendRequests' }
  | { name: 'Groups' }
  | { name: 'Notifications' }
  | { name: 'Notebook' }
  | { name: 'Profile' }
  | { name: 'Settings' }
  | { name: 'Privacy' }
  | { name: 'Help' }
  | { name: 'Report' };

export function AppNavigator() {
  const user = useAuthStore((s) => s.user);
  const [route, setRoute] = useState<RouteState>({ name: 'Splash' });
  const [occasions, setOccasions] = useState<OccasionCardItem[]>([]);

  useEffect(() => {
    const sub = Linking.addEventListener('url', ({ url }) => {
      const parsed = Linking.parse(url);
      if (parsed.path?.startsWith('occasion/')) {
        const slug = parsed.path.replace('occasion/', '');
        setRoute({ name: 'OccasionDetails', idOrSlug: slug, isSlug: true });
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (user && route.name === 'Home') {
      apiRequest<OccasionCardItem[]>('/api/v1/occasions/feed')
        .then(setOccasions)
        .catch(() => {});
    }
  }, [user, route.name]);

  return (
    <SafeAreaView style={styles.root}>
      {route.name === 'Splash' && (
        <SplashScreen onFinish={() => setRoute(user ? { name: 'Home' } : { name: 'Onboarding' })} />
      )}
      {route.name === 'Onboarding' && (
        <OnboardingScreen
          onGoLogin={() => setRoute({ name: 'Login' })}
          onGoRegister={() => setRoute({ name: 'Register' })}
        />
      )}
      {route.name === 'Login' && (
        <LoginScreen
          onOtpSent={(phone, purpose, devCode) =>
            setRoute({ name: 'Otp', phone, purpose, devCode })
          }
          onGoRegister={() => setRoute({ name: 'Register' })}
        />
      )}
      {route.name === 'Register' && (
        <RegisterScreen
          onOtpSent={(phone, purpose, devCode, extra) =>
            setRoute({ name: 'Otp', phone, purpose, devCode, extra })
          }
          onGoLogin={() => setRoute({ name: 'Login' })}
        />
      )}
      {route.name === 'Otp' && (
        <OtpVerificationScreen
          phoneNumber={route.phone}
          purpose={route.purpose}
          devCodeHint={route.devCode}
          registrationExtra={route.extra}
          onSuccess={() => setRoute({ name: 'Home' })}
          onBack={() => setRoute({ name: 'Login' })}
        />
      )}
      {route.name === 'Home' && (
        <View style={{ flex: 1 }}>
          <HomeScreen
            userName={user?.fullName || 'صديقي'}
            occasions={occasions}
            onCreateOccasion={() => setRoute({ name: 'CreateOccasion' })}
            onOpenNotebook={() => setRoute({ name: 'Notebook' })}
            onOpenFriends={() => setRoute({ name: 'Friends' })}
            onOpenOccasion={(id) => setRoute({ name: 'OccasionDetails', idOrSlug: id })}
            onSendGift={(id) =>
              setRoute({ name: 'SendGift', occasionId: id, occasionTitle: 'مناسبة' })
            }
          />
          <View style={styles.bottomBar}>
            <TouchableOpacity onPress={() => setRoute({ name: 'Profile' })}>
              <Text style={styles.navItem}>👤 حسابي</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setRoute({ name: 'Notifications' })}>
              <Text style={styles.navItem}>🔔 الإشعارات</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setRoute({ name: 'Notebook' })}>
              <Text style={styles.navItem}>📒 كراستي</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setRoute({ name: 'Home' })}>
              <Text style={styles.navItem}>🏠 الرئيسية</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
      {route.name === 'OccasionDetails' && (
        <OccasionDetailsScreen
          occasionIdOrSlug={route.idOrSlug}
          isSlug={route.isSlug}
          onSendGift={(occasionId, occasionTitle) =>
            setRoute({ name: 'SendGift', occasionId, occasionTitle })
          }
          onEdit={(occasionId) => setRoute({ name: 'EditOccasion', occasionId })}
          onBack={() => setRoute({ name: 'Home' })}
        />
      )}
      {route.name === 'CreateOccasion' && (
        <CreateOccasionScreen
          onCreated={() => setRoute({ name: 'Home' })}
          onBack={() => setRoute({ name: 'Home' })}
        />
      )}
      {route.name === 'EditOccasion' && (
        <EditOccasionScreen
          occasionId={route.occasionId}
          onSaved={() => setRoute({ name: 'Home' })}
          onBack={() => setRoute({ name: 'Home' })}
        />
      )}
      {route.name === 'SendGift' && (
        <SendGiftScreen
          occasionId={route.occasionId}
          occasionTitle={route.occasionTitle}
          onCheckoutReady={(checkout) => setRoute({ name: 'PaymentConfirm', checkout })}
          onBack={() => setRoute({ name: 'Home' })}
        />
      )}
      {route.name === 'PaymentConfirm' && (
        <PaymentConfirmScreen
          checkoutData={route.checkout}
          onViewReceipt={(receiptNumber) => setRoute({ name: 'Receipt', receiptNumber })}
          onBack={() => setRoute({ name: 'Home' })}
        />
      )}
      {route.name === 'Receipt' && (
        <ElectronicReceiptScreen
          receiptNumber={route.receiptNumber}
          onBack={() => setRoute({ name: 'Notebook' })}
        />
      )}
      {route.name === 'Friends' && (
        <FriendsScreen
          onOpenRequests={() => setRoute({ name: 'FriendRequests' })}
          onOpenGroups={() => setRoute({ name: 'Groups' })}
          onBack={() => setRoute({ name: 'Home' })}
        />
      )}
      {route.name === 'FriendRequests' && (
        <FriendRequestsScreen onBack={() => setRoute({ name: 'Friends' })} />
      )}
      {route.name === 'Groups' && (
        <GroupsScreen onBack={() => setRoute({ name: 'Friends' })} />
      )}
      {route.name === 'Notifications' && (
        <NotificationsScreen onBack={() => setRoute({ name: 'Home' })} />
      )}
      {route.name === 'Notebook' && (
        <NotebookScreen
          onOpenReceipt={(receiptNumber) => setRoute({ name: 'Receipt', receiptNumber })}
          onBack={() => setRoute({ name: 'Home' })}
        />
      )}
      {route.name === 'Profile' && (
        <ProfileScreen
          onOpenSettings={() => setRoute({ name: 'Settings' })}
          onBack={() => setRoute({ name: 'Home' })}
        />
      )}
      {route.name === 'Settings' && (
        <SettingsScreen
          onOpenPrivacy={() => setRoute({ name: 'Privacy' })}
          onOpenHelp={() => setRoute({ name: 'Help' })}
          onOpenReport={() => setRoute({ name: 'Report' })}
          onLoggedOut={() => setRoute({ name: 'Login' })}
          onBack={() => setRoute({ name: 'Profile' })}
        />
      )}
      {route.name === 'Privacy' && (
        <PrivacyScreen
          onDeleted={() => setRoute({ name: 'Onboarding' })}
          onBack={() => setRoute({ name: 'Settings' })}
        />
      )}
      {route.name === 'Help' && (
        <HelpSupportScreen onBack={() => setRoute({ name: 'Settings' })} />
      )}
      {route.name === 'Report' && (
        <ReportProblemScreen onBack={() => setRoute({ name: 'Settings' })} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  navItem: { ...typography.caption, fontWeight: '700', color: colors.textPrimary },
});
