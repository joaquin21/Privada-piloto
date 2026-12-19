import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { obtenerMembresiasUsuario, type MembresiaActiva } from '../services/privadaService';

export function useAuthPrivada() {
  const [session, setSession] = useState<Session | null>(null);
  const [membresias, setMembresias] = useState<MembresiaActiva[]>([]);
  const [membresiaActiva, setMembresiaActiva] = useState<MembresiaActiva | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargarMembresias = useCallback(async () => {
    setError(null);
    try {
      const lista = await obtenerMembresiasUsuario();
      setMembresias(lista);
      setMembresiaActiva((prev) => {
        if (!lista.length) return null;
        if (!prev) return lista[0];
        return lista.find((m) => m.privada.id === prev.privada.id) ?? lista[0];
      });
    } catch (err: any) {
      setMembresias([]);
      setMembresiaActiva(null);
      setError(err?.message ?? 'No se pudieron cargar las membresías.');
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session) {
        await cargarMembresias();
      }
      if (mounted) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession) {
        setLoading(true);
        await cargarMembresias();
        setLoading(false);
      } else {
        setMembresias([]);
        setMembresiaActiva(null);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [cargarMembresias]);

  const signIn = useCallback(async (email: string, password: string) => {
    setLoading(true);
    setError(null);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) throw authError;
    } catch (err: any) {
      setError(err?.message ?? 'Error al iniciar sesión.');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { error: authError } = await supabase.auth.signOut();
      if (authError) throw authError;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    session,
    user: session?.user ?? null,
    membresias,
    membresiaActiva,
    seleccionarPrivada: setMembresiaActiva,
    refrescarMembresias: cargarMembresias,
    signIn,
    signOut,
    loading,
    error,
  };
}
