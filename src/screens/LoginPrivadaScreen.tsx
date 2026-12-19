import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuthPrivada } from '../hooks/useAuthPrivada';

export default function LoginPrivadaScreen() {
  const {
    user,
    membresias,
    membresiaActiva,
    seleccionarPrivada,
    refrescarMembresias,
    signIn,
    signOut,
    loading,
    error,
  } = useAuthPrivada();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Campos requeridos', 'Ingresa tu correo y contraseña.');
      return;
    }
    try {
      await signIn(email.trim(), password);
      setPassword('');
    } catch {
      // El hook ya guarda el mensaje en `error`
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#0f766e" />
        <Text style={styles.muted}>Cargando sesión...</Text>
      </SafeAreaView>
    );
  }

  // Vista 1: Login
  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.title}>Control de Privadas</Text>
          <Text style={styles.subtitle}>Inicia sesión con tu cuenta</Text>

          <Text style={styles.label}>Correo electrónico</Text>
          <TextInput
            style={styles.input}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="correo@ejemplo.com"
            value={email}
            onChangeText={setEmail}
          />

          <Text style={styles.label}>Contraseña</Text>
          <TextInput
            style={styles.input}
            secureTextEntry
            placeholder="••••••••"
            value={password}
            onChangeText={setPassword}
          />

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <TouchableOpacity style={styles.primaryBtn} onPress={handleLogin}>
            <Text style={styles.primaryBtnText}>Entrar</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Vista 2: Selector de Privada
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Tus Privadas</Text>
            <Text style={styles.subtitle}>{user.email}</Text>
          </View>
          <TouchableOpacity style={styles.outlineBtn} onPress={signOut}>
            <Text style={styles.outlineBtnText}>Salir</Text>
          </TouchableOpacity>
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        {membresias.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.emptyTitle}>Sin privadas asignadas</Text>
            <Text style={styles.muted}>
              Tu usuario existe en Supabase Auth, pero aún no tiene un registro activo en{' '}
              usuarios_privada.
            </Text>
            <TouchableOpacity style={styles.primaryBtn} onPress={refrescarMembresias}>
              <Text style={styles.primaryBtnText}>Reintentar</Text>
            </TouchableOpacity>
          </View>
        ) : (
          membresias.map((m) => {
            const seleccionada = membresiaActiva?.privada.id === m.privada.id;
            return (
              <TouchableOpacity
                key={`${m.privada.id}-${m.rol}`}
                style={[styles.privadaCard, seleccionada && styles.privadaCardActive]}
                onPress={() => seleccionarPrivada(m)}
              >
                <View style={styles.rowBetween}>
                  <Text style={styles.privadaName}>{m.privada.nombre}</Text>
                  <View style={[styles.badge, seleccionada && styles.badgeActive]}>
                    <Text style={[styles.badgeText, seleccionada && styles.badgeTextActive]}>
                      {m.rol}
                    </Text>
                  </View>
                </View>
                <Text style={styles.muted}>Slug: {m.privada.slug}</Text>
                <Text style={styles.muted}>
                  Tolerancia: {m.privada.dias_tolerancia} días
                </Text>
                {m.casa_id ? (
                  <Text style={styles.muted}>Casa vinculada: {m.casa_id}</Text>
                ) : null}
              </TouchableOpacity>
            );
          })
        )}

        {membresiaActiva ? (
          <View style={styles.activeSummary}>
            <Text style={styles.activeSummaryTitle}>Contexto activo</Text>
            <Text style={styles.activeSummaryText}>
              {membresiaActiva.privada.nombre} ({membresiaActiva.rol})
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f1f5f9',
    gap: 12,
  },
  scroll: {
    padding: 20,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  card: {
    margin: 20,
    padding: 20,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    gap: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0f172a',
  },
  subtitle: {
    fontSize: 14,
    color: '#475569',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginTop: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    backgroundColor: '#f8fafc',
  },
  primaryBtn: {
    marginTop: 12,
    backgroundColor: '#0f766e',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 15,
  },
  outlineBtn: {
    borderWidth: 1,
    borderColor: '#94a3b8',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  outlineBtnText: {
    color: '#334155',
    fontWeight: '600',
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 13,
    marginTop: 4,
  },
  privadaCard: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    gap: 4,
  },
  privadaCardActive: {
    borderColor: '#0f766e',
    backgroundColor: '#f0fdfa',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  privadaName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0f172a',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#e2e8f0',
  },
  badgeActive: {
    backgroundColor: '#0f766e',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  badgeTextActive: {
    color: '#ffffff',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  muted: {
    fontSize: 13,
    color: '#64748b',
  },
  activeSummary: {
    marginTop: 8,
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#0f172a',
  },
  activeSummaryTitle: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '600',
  },
  activeSummaryText: {
    fontSize: 15,
    color: '#ffffff',
    fontWeight: '700',
    marginTop: 2,
  },
});
