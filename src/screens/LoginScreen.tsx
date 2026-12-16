import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Brand from '../components/Brand';
import { MobileField } from '../components/mobile-form';
import { demoEnabled } from '../services/supabase';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../theme/ThemeContext';
import { UserRole } from '../types';

export default function LoginScreen({ navigation, route }: any) {
  const { colors } = useTheme();
  const { signIn, signUp, loginAsDemo, isLoading, error, clearError } = useAuthStore();

  const isSignUp = route.name === 'Register';
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!username.trim()) {
      setLocalError('Please enter your name or username.');
      return;
    }
    if (!password.trim()) {
      setLocalError('Please enter your password.');
      return;
    }
    if (isSignUp && password.trim().length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    setLocalError(null);
    clearError();

    try {
      if (isSignUp) {
        await signUp(username.trim(), password, 'manager');
      } else {
        await signIn(username.trim(), password);
      }
    } catch (err: any) {
      // Error handled by store
    }
  };

  const handleQuickLogin = (role: UserRole) => {
    setLocalError(null);
    clearError();
    loginAsDemo(role);
  };

  const displayedError = localError || error;

  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ padding: 24, paddingTop: 32, paddingBottom: 36, gap: 28, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        <Brand />
        <View style={{ gap: 8 }}><Text accessibilityRole="header" style={{ color: colors.text, fontSize: 29, fontWeight: '700' }}>{isSignUp ? 'Create your account' : 'Welcome back'}</Text><Text style={{ color: colors.textSecondary, fontSize: 15, lineHeight: 23 }}>{isSignUp ? 'The owner will approve your staff access.' : 'Sign in to manage your inventory and production.'}</Text></View>
        <View style={{ padding: 20, gap: 18, backgroundColor: colors.card, borderRadius: 20 }}>
          {!!displayedError && <Text accessibilityRole="alert" style={{ color: colors.error, lineHeight: 22 }}>{displayedError}</Text>}
          <MobileField label="Email or username" value={username} onChangeText={value => { setUsername(value); setLocalError(null); clearError(); }} autoCapitalize="none" autoCorrect={false} autoComplete="username" editable={!isLoading} placeholder="Your staff login" />
          <MobileField label="Password" value={password} onChangeText={value => { setPassword(value); setLocalError(null); clearError(); }} secureTextEntry={!showPassword} autoCapitalize="none" autoCorrect={false} autoComplete={isSignUp ? 'new-password' : 'current-password'} editable={!isLoading} returnKeyType="go" onSubmitEditing={handleSubmit} placeholder="Enter password" />
          <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{ checked: showPassword }} onPress={() => setShowPassword(value => !value)} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 }}><MaterialCommunityIcons name={showPassword ? 'checkbox-marked' : 'checkbox-blank-outline'} size={22} color={colors.primary} /><Text style={{ color: colors.textSecondary }}>Show password</Text></TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" disabled={isLoading} onPress={handleSubmit} style={{ minHeight: 54, padding: 14, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', opacity: isLoading ? 0.6 : 1 }}>{isLoading ? <ActivityIndicator color="#FFF" /> : <Text style={{ color: '#FFF', fontSize: 16, fontWeight: '700' }}>{isSignUp ? 'Create account' : 'Sign in'}</Text>}</TouchableOpacity>
        </View>
        <TouchableOpacity accessibilityRole="button" disabled={isLoading} onPress={() => { clearError(); setLocalError(null); isSignUp ? navigation.goBack() : navigation.navigate('Register'); }} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.primary, fontWeight: '600' }}>{isSignUp ? 'Back to sign in' : 'New staff? Create an account'}</Text></TouchableOpacity>
        {!isSignUp && demoEnabled && <View style={{ gap: 14 }}><Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }}>Try the app instantly</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{(['boss', 'manager'] as const).map(role => <TouchableOpacity key={role} accessibilityRole="button" disabled={isLoading} onPress={() => handleQuickLogin(role)} style={{ flexGrow: 1, flexBasis: 120, minHeight: 54, padding: 12, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.primary, fontWeight: '700', fontSize: 15 }}>{role === 'boss' ? 'Owner demo' : 'Manager demo'}</Text></TouchableOpacity>)}</View><Text style={{ color: colors.textSecondary, fontSize: 12, lineHeight: 19 }}>Demo changes stay on this phone.</Text></View>}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
