import React, { createContext, useContext, useState } from 'react';
import { Alert, AlertButton, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

type ShowAlert = (title: string, message: string, buttons?: AlertButton[]) => void;

const AlertContext = createContext<ShowAlert>(Alert.alert);

export function useAppAlert() {
  return useContext(AlertContext);
}

export function AppAlertProvider({ children }: React.PropsWithChildren) {
  const { colors } = useTheme();
  const [dialog, setDialog] = useState<{ title: string; message: string; buttons: AlertButton[] } | null>(null);

  const showAlert: ShowAlert = (title, message, buttons = [{ text: 'OK' }]) => {
    if (Platform.OS !== 'web') {
      Alert.alert(title, message, buttons);
      return;
    }
    setDialog({ title, message, buttons });
  };

  const close = () => setDialog(null);

  return (
    <AlertContext.Provider value={showAlert}>
      {children}
      {dialog && (
        <Modal transparent visible onRequestClose={close}>
          <View style={styles.overlay}>
            <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: colors.surface }]}>
              <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{dialog.title}</Text>
              <Text style={[styles.message, { color: colors.textSecondary }]}>{dialog.message}</Text>
              {dialog.buttons.map((button) => (
                <Pressable
                  key={button.text}
                  accessibilityRole="button"
                  onPress={() => {
                    close();
                    button.onPress?.();
                  }}
                  style={[styles.button, {
                    borderColor: colors.border,
                    backgroundColor: button.style === 'cancel'
                      ? colors.surfaceElevated
                      : button.style === 'destructive' ? colors.error : colors.primary,
                  }]}
                >
                  <Text style={{ color: button.style === 'cancel' ? colors.text : '#FFF', fontWeight: '700' }}>
                    {button.text}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </Modal>
      )}
    </AlertContext.Provider>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.5)' },
  dialog: { width: '100%', maxWidth: 380, borderRadius: 20, padding: 24, gap: 10 },
  title: { fontSize: 20, fontWeight: '700' },
  message: { fontSize: 15, lineHeight: 22, marginBottom: 6 },
  button: { alignItems: 'center', padding: 12, borderWidth: 1, borderRadius: 10 },
});
