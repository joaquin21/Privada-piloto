export type EstatusPago = 'AL_CORRIENTE' | 'EN_TOLERANCIA' | 'ADEUDO';
export type RolPrivada = 'ADMIN' | 'COMITE' | 'GUARDIA' | 'RESIDENTE';
export type TipoAcceso = 'BIOMETRICO' | 'TAG';
export type TipoRecurso = 'PALAPA' | 'ESCALERA_CHICA' | 'ESCALERA_GRANDE' | 'OTRO';
export type EstadoReserva = 'RESERVADO' | 'ENTREGADO' | 'DEVUELTO' | 'CANCELADO';
export type EstadoPago = 'PENDIENTE' | 'VALIDADO' | 'RECHAZADO';

export interface Privada {
  id: string;
  nombre: string;
  slug: string;
  dias_tolerancia: number;
  activa: boolean;
  created_at: string;
}

export interface Casa {
  id: string;
  privada_id: string;
  numero_casa: string;
  calle: string | null;
  estatus_pago: EstatusPago;
  ultimo_pago_at: string | null;
  created_at: string;
}

export interface UsuarioPrivada {
  id: string;
  privada_id: string;
  user_id: string;
  casa_id: string | null;
  rol: RolPrivada;
  activo: boolean;
  created_at: string;
}

export interface AccesoFisico {
  id: string;
  privada_id: string;
  casa_id: string;
  tipo: TipoAcceso;
  identificador_externo: string;
  activo: boolean;
  motivo_baja: string | null;
  updated_at: string;
}

export interface Recurso {
  id: string;
  privada_id: string;
  nombre: string;
  tipo: TipoRecurso;
  cantidad_total: number;
  requiere_al_corriente: boolean;
  activo: boolean;
}

export interface ReservaPrestamo {
  id: string;
  privada_id: string;
  recurso_id: string;
  casa_id: string;
  estado: EstadoReserva;
  fecha_inicio: string;
  fecha_fin: string;
  devuelto_at: string | null;
  notas: string | null;
  created_by: string | null;
  created_at: string;
}

export interface PagoMovimiento {
  id: string;
  privada_id: string;
  casa_id: string;
  periodo: string;
  monto: number;
  estado: EstadoPago;
  comprobante_url: string | null;
  validado_por: string | null;
  validado_at: string | null;
  created_at: string;
}
