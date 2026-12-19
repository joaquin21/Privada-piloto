import { supabase } from '../lib/supabase';

export interface ResultadoValidacionPago {
  pago_id: string;
  casa_id: string;
  estado: 'VALIDADO' | 'RECHAZADO';
  accesos_reactivados: number;
}

export async function validarPagoPrivada(
  pagoId: string,
  aprobar: boolean
): Promise<ResultadoValidacionPago> {
  const { data, error } = await supabase.rpc('validar_pago_y_sincronizar_accesos', {
    p_pago_id: pagoId,
    p_aprobar: aprobar,
  });

  if (error) throw error;
  return data as ResultadoValidacionPago;
}
