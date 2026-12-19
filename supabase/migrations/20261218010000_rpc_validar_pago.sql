create or replace function public.validar_pago_y_sincronizar_accesos(
  p_pago_id uuid,
  p_aprobar boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as push
declare
  v_pago public.pagos_movimientos%rowtype;
  v_nuevo_estado public.estado_pago_enum;
  v_accesos_reactivados integer := 0;
begin
  select *
    into v_pago
    from public.pagos_movimientos
   where id = p_pago_id
     for update;

  if not found then
    raise exception 'Pago % no encontrado', p_pago_id;
  end if;

  if not public.tiene_rol_privada(
    v_pago.privada_id,
    array['ADMIN', 'COMITE']::public.rol_privada_enum[]
  ) then
    raise exception 'Sin permisos para validar pagos en esta privada';
  end if;

  v_nuevo_estado := case when p_aprobar then 'VALIDADO'::public.estado_pago_enum else 'RECHAZADO'::public.estado_pago_enum end;

  update public.pagos_movimientos
     set estado = v_nuevo_estado,
         validado_por = auth.uid(),
         validado_at = now()
   where id = p_pago_id;

  if p_aprobar then
    update public.casas
       set estatus_pago = 'AL_CORRIENTE'::public.estatus_pago_enum,
           ultimo_pago_at = now()
     where id = v_pago.casa_id
       and privada_id = v_pago.privada_id;

    update public.accesos_fisicos
       set activo = true,
           motivo_baja = null,
           updated_at = now()
     where casa_id = v_pago.casa_id
       and privada_id = v_pago.privada_id
       and activo = false
       and motivo_baja = 'MOROSIDAD';

    get diagnostics v_accesos_reactivados = row_count;
  end if;

  return jsonb_build_object(
    'pago_id', v_pago.id,
    'casa_id', v_pago.casa_id,
    'estado', v_nuevo_estado,
    'accesos_reactivados', v_accesos_reactivados
  );
end;
push;

revoke all on function public.validar_pago_y_sincronizar_accesos(uuid, boolean) from public;
grant execute on function public.validar_pago_y_sincronizar_accesos(uuid, boolean) to authenticated;
