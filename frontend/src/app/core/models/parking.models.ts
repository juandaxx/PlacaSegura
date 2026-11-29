// Contratos provisionales: confirmar nombres y valores con el backend Laravel.
export type VehicleType = 'carro' | 'moto';
export type UserRole = 'operador' | 'administrador';
export type ChargeStatus = 'pendiente' | 'pagado' | 'vencido' | 'anulado';
export type AppliedRate = 'diurna' | 'nocturna';

export interface Vehiculo { readonly placa: string; readonly tipo: VehicleType; }
export interface LecturaPlaca { readonly placa: string; readonly confianza: number; readonly lecturaManual: boolean; }
export interface EventoCarril {
  readonly id: string;
  readonly tipo: 'entrada' | 'salida';
  readonly fecha: string;
  readonly placa: string;
  readonly tipoVehiculo?: VehicleType;
  readonly confianza?: number;
  readonly lecturaManual?: boolean;
  readonly sedeNombre?: string;
  readonly carrilNombre?: string;
}
export interface EstadoBarrera { readonly abierta: boolean; readonly motivo?: string; }
export interface Cobro {
  readonly id: string | number;
  readonly placa: string;
  readonly estado: ChargeStatus;
  readonly tarifaAplicada: AppliedRate;
  readonly valor: number;
  readonly diaOperativo?: string;
  readonly tipoVehiculo?: string;
  readonly sede?: string;
}
export interface Cupo { readonly tipo: string; readonly ocupados?: number; readonly disponibles: number | null; readonly total: number | null; }
export interface Usuario { readonly id: string | number; readonly nombre: string; readonly email?: string; readonly rol: UserRole; }
