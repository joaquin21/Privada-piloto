import { supabase } from '../lib/supabase';
import type { Casa, Privada, RolPrivada } from '../types/database';

export interface MembresiaActiva {
  rol: RolPrivada;
  casa_id: string | null;
  privada: Privada;
}

export async function obtenerMembresiasUsuario(): Promise<MembresiaActiva[]> {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    throw new Error('No hay sesión activa en Supabase.');
  }

  const { data, error } = await supabase
    .from('usuarios_privada')
    .select('rol, casa_id, privadas!inner(*)')
    .eq('user_id', authData.user.id)
    .eq('activo', true);

  if (error) throw error;

  return (data ?? []).map((row: any) => ({
    rol: row.rol as RolPrivada,
    casa_id: row.casa_id as string | null,
    privada: row.privadas as Privada,
  }));
}

export async function listarCasasPrivada(privadaId: string): Promise<Casa[]> {
  const { data, error } = await supabase
    .from('casas')
    .select('*')
    .eq('privada_id', privadaId)
    .order('numero_casa', { ascending: true });

  if (error) throw error;
  return (data ?? []) as Casa[];
}
