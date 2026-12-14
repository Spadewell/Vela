// Sign in or create an account. New accounts choose "client" or "artist".
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, Chip, ErrorText, Field, Row, Screen } from '@/components/ui';
import { errorMessage, supabase } from '@/lib/supabase';

export default function SignInScreen() {
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [role, setRole] = useState<'client' | 'provider'>('client');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      if (mode === 'sign-in') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        router.back();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: fullName.trim(), role } },
        });
        if (error) throw error;
        if (!data.session) {
          Alert.alert('Check your email', 'Tap the link we sent you, then sign in.');
          setMode('sign-in');
        } else {
          router.back();
        }
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Row>
        <Chip label="Sign in" selected={mode === 'sign-in'} onPress={() => setMode('sign-in')} />
        <Chip label="Create account" selected={mode === 'sign-up'} onPress={() => setMode('sign-up')} />
      </Row>

      {mode === 'sign-up' && (
        <>
          <Field label="Your name" value={fullName} onChangeText={setFullName} autoComplete="name" />
          <ThemedText type="small" themeColor="textSecondary">I am...</ThemedText>
          <Row>
            <Chip label="Booking appointments" selected={role === 'client'} onPress={() => setRole('client')} />
            <Chip label="An artist at the salon" selected={role === 'provider'} onPress={() => setRole('provider')} />
          </Row>
          {role === 'provider' && (
            <ThemedText type="small" themeColor="textSecondary">
              The salon approves new artist profiles before clients can see them.
            </ThemedText>
          )}
        </>
      )}

      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} />
      <ErrorText>{error}</ErrorText>
      <Button title={mode === 'sign-in' ? 'Sign in' : 'Create account'} onPress={submit} loading={busy} disabled={!email || password.length < 6} />
    </Screen>
  );
}
