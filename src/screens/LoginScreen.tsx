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

export default function LoginScreen() {
  const { colors, isDark } = useTheme();
  const { signIn, signUp, loginAsDemo, isLoading, error, clearError } = useAuthStore();

  const [isSignUp, setIsSignUp] = useState(false);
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
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Brand Header */}
          <View style={styles.brandContainer}>
            <View style={[styles.iconCircle, { backgroundColor: colors.primaryLight + '25', borderColor: colors.primary }]}>
              <MaterialCommunityIcons name="factory" size={42} color={colors.primary} />
            </View>
            <Text style={[styles.appTitle, { color: colors.text }]}>PREFORM TRACKER</Text>
            <Text style={[styles.appSubtitle, { color: colors.textSecondary }]}>
              Inventory & Production Management
            </Text>
          </View>

          {/* Card Container */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {isSignUp ? 'Add New Staff' : 'Sign In'}
            </Text>
            <Text style={[styles.cardSubtitle, { color: colors.textTertiary }]}>
              {isSignUp
                ? 'Create credentials for a worker or manager'
                : 'Enter your name and password to access'}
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
                <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>SELECT ROLE</Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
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
                    <View>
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
                    <View>
                      <Text style={[styles.roleButtonTitle, { color: colors.text }]}>Manager</Text>
                      <Text style={[styles.roleButtonDesc, { color: colors.textTertiary }]}>Restricted</Text>
                    </View>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Name / Username Field */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>NAME / USERNAME</Text>
              <View
                style={[
                  styles.inputWrapper,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}
              >
                <MaterialCommunityIcons name="account-outline" size={20} color={colors.textTertiary} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { color: colors.text }]}
                  placeholder="e.g. boss, manager, or worker1"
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
              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>PASSWORD</Text>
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
                  <Text style={styles.submitBtnText}>{isSignUp ? 'CREATE CREDENTIALS' : 'SIGN IN'}</Text>
                  <MaterialCommunityIcons name="arrow-right" size={18} color="#FFFFFF" />
                </>
              )}
            </TouchableOpacity>

            {/* Toggle create staff credentials */}
            <TouchableOpacity
              style={{ alignItems: 'center', marginTop: 14 }}
              onPress={() => {
                setIsSignUp(!isSignUp);
                setLocalError(null);
                clearError();
              }}
              activeOpacity={0.7}
            >
              <Text style={{ fontSize: 13, color: colors.primary, fontWeight: '600' }}>
                {isSignUp ? '← Back to Sign In' : '+ Register new staff credentials'}
              </Text>
            </TouchableOpacity>

            {/* Divider */}
            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: colors.borderLight }]} />
              <Text style={[styles.dividerText, { color: colors.textTertiary }]}>OR QUICK ACCESS</Text>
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
                onPress={() => handleQuickLogin('boss')}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="shield-crown" size={20} color={colors.primary} />
                <View style={styles.roleButtonTextContainer}>
                  <Text style={[styles.roleButtonTitle, { color: colors.primary }]}>Boss Mode</Text>
                  <Text style={[styles.roleButtonDesc, { color: colors.textTertiary }]}>Full Access</Text>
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
                onPress={() => handleQuickLogin('manager')}
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="account-tie" size={20} color={colors.accent} />
                <View style={styles.roleButtonTextContainer}>
                  <Text style={[styles.roleButtonTitle, { color: colors.accent }]}>Manager Mode</Text>
                  <Text style={[styles.roleButtonDesc, { color: colors.textTertiary }]}>Restricted Access</Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* Role Info Box */}
            <View style={[styles.infoBox, { backgroundColor: colors.surfaceElevated, borderColor: colors.borderLight }]}>
              <Text style={[styles.infoTitle, { color: colors.textSecondary }]}>Access Rules:</Text>
              <Text style={[styles.infoItem, { color: colors.textTertiary }]}>
                • <Text style={{ fontWeight: '700', color: colors.text }}>Boss:</Text> Purchases, Sales, Stock Adjustments, Reports & Full Settings.
              </Text>
              <Text style={[styles.infoItem, { color: colors.textTertiary }]}>
                • <Text style={{ fontWeight: '700', color: colors.text }}>Manager:</Text> Sales and Stock Updates only.
              </Text>
              <Text style={[styles.infoItem, { color: colors.primary, marginTop: 6, fontWeight: '600' }]}>
                Default Accounts: boss / boss123 • manager / manager123
              </Text>
            </View>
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
    padding: 24,
  },
  brandContainer: {
    alignItems: 'center',
    marginBottom: 28,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  appTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  appSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 4,
    letterSpacing: 0.2,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 13,
    marginBottom: 20,
  },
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
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    height: 48,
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
    height: 48,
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
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
  },
  roleButton: {
    flex: 1,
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
    fontSize: 10,
    marginTop: 1,
  },
  infoBox: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    gap: 4,
  },
  infoTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  infoItem: {
    fontSize: 11,
    lineHeight: 16,
  },
});
