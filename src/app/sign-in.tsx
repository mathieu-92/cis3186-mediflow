import { useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { AnimatedButton, Surface } from '../components/medi-flow-ui';
import { colors } from '../components/medi-flow-theme';

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);

  const handleAuth = async () => {
    try {
      if (isSignUp) {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (error) {
      Alert.alert('Unable to sign in', error instanceof Error ? error.message : 'Please try again.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.content}>
              <View style={styles.brand}>
                <View style={styles.brandMark}>
                  <Ionicons name="medical" size={28} color={colors.primary} />
                </View>
                <Text style={styles.eyebrow}>MEDIFLOW</Text>
                <Text style={styles.title}>{isSignUp ? 'Create your account' : 'Care, made simpler.'}</Text>
                <Text style={styles.subtitle}>Your everyday health, thoughtfully in one place.</Text>
              </View>

              <Surface style={styles.form}>
                <Text style={styles.formTitle}>{isSignUp ? 'Get started' : 'Welcome back'}</Text>
                <View style={styles.field}>
                  <Text style={styles.label}>Email address</Text>
                  <TextInput
                    accessibilityLabel="Email address"
                    style={styles.input}
                    placeholder="you@example.com"
                    placeholderTextColor={colors.muted}
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    autoComplete="email"
                    keyboardType="email-address"
                    textContentType="emailAddress"
                  />
                </View>
                <View style={styles.field}>
                  <Text style={styles.label}>Password</Text>
                  <TextInput
                    accessibilityLabel="Password"
                    style={styles.input}
                    placeholder="Enter your password"
                    placeholderTextColor={colors.muted}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoComplete={isSignUp ? 'new-password' : 'current-password'}
                    textContentType={isSignUp ? 'newPassword' : 'password'}
                  />
                </View>
                <AnimatedButton
                  title={isSignUp ? 'Create account' : 'Sign in'}
                  onPress={handleAuth}
                />
                <AnimatedButton
                  title={isSignUp ? 'Already have an account? Sign in' : 'New to MediFlow? Create an account'}
                  onPress={() => setIsSignUp(!isSignUp)}
                  variant="plain"
                  textStyle={styles.switchText}
                />
              </Surface>
            </View>
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  content: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: 30, paddingVertical: 28 },
  brand: { alignItems: 'center', gap: 10 },
  brandMark: {
    width: 58,
    height: 58,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryTint,
    marginBottom: 4,
  },
  eyebrow: { color: colors.primaryDark, fontSize: 11, fontWeight: '700', letterSpacing: 1.4 },
  title: { color: colors.text, fontSize: 28, fontWeight: '600', letterSpacing: -0.6, textAlign: 'center' },
  subtitle: { color: colors.muted, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  form: { gap: 16 },
  formTitle: { color: colors.text, fontSize: 18, fontWeight: '600', marginBottom: 2 },
  field: { gap: 7 },
  label: { color: colors.text, fontSize: 13, fontWeight: '600' },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 15,
    fontSize: 16,
    color: colors.text,
    backgroundColor: '#F9FBFC',
  },
  switchText: { color: colors.primaryDark, fontSize: 13 },
});
