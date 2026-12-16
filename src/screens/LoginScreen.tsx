import Brand from '../components/Brand';
import { heading } from '../theme';
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { useAuthStore } from '../store/useAuthStore';
import { UserRole } from '../types';

export default function LoginScreen({ navigation, route }: any) {
  const { colors } = useTheme();
  const { signIn, signUp, loginAsDemo, isLoading, error, clearError } = useAuthStore();

  const isSignUp = route.name === 'Register';
  const [selectedRole, setSelectedRole] = useState<UserRole>('boss');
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
        await signUp(username.trim(), password, selectedRole);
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

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.surface }]}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Brand />
          <View style={styles.card}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {isSignUp ? 'New staff account' : 'Sign in'}
            </Text>

            {/* Error Message */}
            {displayedError ? (
              <View style={[styles.errorBox, { backgroundColor: colors.errorLight + '20', borderColor: colors.error }]}>
                <MaterialCommunityIcons name="alert-circle" size={18} color={colors.error} />
                <Text style={[styles.errorText, { color: colors.error }]}>{displayedError}</Text>
              </View>
            ) : null}

            {/* Role Selection when creating staff */}
            {isSignUp && (
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Role</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                  <TouchableOpacity
                    style={[
                      styles.roleButton,
                      {
                        backgroundColor: selectedRole === 'boss' ? colors.primaryLight + '25' : colors.surfaceElevated,
                        borderColor: selectedRole === 'boss' ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setSelectedRole('boss')}
                  >
                    <MaterialCommunityIcons name="shield-crown" size={18} color={colors.primary} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.roleButtonTitle, { color: colors.text }]}>Boss</Text>
                      <Text style={[styles.roleButtonDesc, { color: colors.textTertiary }]}>All Access</Text>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.roleButton,
                      {
                        backgroundColor: selectedRole === 'manager' ? colors.accentLight + '25' : colors.surfaceElevated,
                        borderColor: selectedRole === 'manager' ? colors.accent : colors.border,
                      },
                    ]}
                    onPress={() => setSelectedRole('manager')}
                  >
                    <MaterialCommunityIcons name="account-tie" size={18} color={colors.accent} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.roleButtonTitle, { color: colors.text }]}>Manager</Text>
                      <Text style={[styles.roleButtonDesc, { color: colors.textTertiary }]}>Restricted</Text>
                    </View>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Name / Username Field */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Username</Text>
              <View
                style={[
                  styles.inputWrapper,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}
              >
                <MaterialCommunityIcons name="account-outline" size={20} color={colors.textTertiary} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { color: colors.text }]}
                  placeholder="Enter your username"
                  placeholderTextColor={colors.textTertiary}
                  value={username}
                  onChangeText={(text) => {
                    setUsername(text);
                    if (localError) setLocalError(null);
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
            </View>

            {/* Password Field */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Password</Text>
              <View
                style={[
                  styles.inputWrapper,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}
              >
                <MaterialCommunityIcons name="lock-outline" size={20} color={colors.textTertiary} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { color: colors.text }]}
                  placeholder="Enter password"
                  placeholderTextColor={colors.textTertiary}
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    if (localError) setLocalError(null);
                  }}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeIcon}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <MaterialCommunityIcons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.textTertiary}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              style={[
                styles.submitBtn,
                { backgroundColor: colors.primary, opacity: isLoading ? 0.7 : 1 },
              ]}
              onPress={handleSubmit}
              disabled={isLoading}
              activeOpacity={0.85}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Text style={styles.submitBtnText}>{isSignUp ? 'Create account' : 'Sign in'}</Text>
                  <MaterialCommunityIcons name="arrow-right" size={18} color="#FFFFFF" />
                </>
              )}
            </TouchableOpacity>

            {/* Toggle create staff credentials */}
            <TouchableOpacity
              disabled={isLoading} accessibilityRole="button"
              style={{ alignItems: 'center', paddingVertical: 16 }}
              onPress={() => {
                if (isSignUp) navigation.goBack();
                else navigation.navigate('Register');
                setLocalError(null);
                clearError();
              }}
              activeOpacity={0.7}
            >
              <Text style={{ fontSize: 13, color: colors.primary, fontWeight: '600' }}>
                {isSignUp ? 'Back to sign in' : 'Create a staff account'}
              </Text>
            </TouchableOpacity>

            {!isSignUp && <>
            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: colors.borderLight }]} />
              <Text style={[styles.dividerText, { color: colors.textTertiary }]}>Quick access</Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.borderLight }]} />
            </View>

            {/* Quick Role Login Buttons */}
            <View style={styles.quickLoginRow}>
              <TouchableOpacity
                style={[
                  styles.roleButton,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.primary,
                  },
                ]}
                disabled={isLoading} accessibilityRole="button"
                onPress={() => handleQuickLogin('boss')}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="shield-crown" size={20} color={colors.primary} />
                <View style={styles.roleButtonTextContainer}>
                  <Text style={[styles.roleButtonTitle, { color: colors.primary }]}>Boss</Text>
                  <Text style={[styles.roleButtonDesc, { color: colors.textTertiary }]}>Full access</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.roleButton,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.accent,
                  },
                ]}
                disabled={isLoading} accessibilityRole="button"
                onPress={() => handleQuickLogin('manager')}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="account-tie" size={20} color={colors.accent} />
                <View style={styles.roleButtonTextContainer}>
                  <Text style={[styles.roleButtonTitle, { color: colors.accent }]}>Manager</Text>
                  <Text style={[styles.roleButtonDesc, { color: colors.textTertiary }]}>Limited access</Text>
                </View>
              </TouchableOpacity>
            </View>

            </>}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24, width: '100%', maxWidth: 480, alignSelf: 'center',
  },
  card: { marginTop: 36 },
  cardTitle: { ...heading, fontSize: 28, marginBottom: 24 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 16,
    gap: 8,
  },
  errorText: {
    fontSize: 13,
    flex: 1,
    fontWeight: '500',
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    minHeight: 52,
    paddingHorizontal: 12,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
  },
  eyeIcon: {
    padding: 4,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    borderRadius: 10,
    marginTop: 8,
    gap: 8,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginHorizontal: 12,
  },
  quickLoginRow: {
    flexWrap: 'wrap',
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
  },
  roleButton: {
    flexGrow: 1, flexBasis: 125,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    gap: 8,
  },
  roleButtonTextContainer: {
    flex: 1,
  },
  roleButtonTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  roleButtonDesc: {
    fontSize: 12,
    marginTop: 1,
  },
});
