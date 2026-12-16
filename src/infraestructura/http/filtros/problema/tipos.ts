export type Problema = {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  errores?: Array<{ campo: string; mensaje: string; codigo?: string }>;
};

const TITULOS: Record<number, string> = {
  400: 'Solicitud inválida',
  401: 'No autenticado',
  403: 'Prohibido',
  404: 'No encontrado',
  409: 'Conflicto de negocio',
  422: 'Validación fallida',
  500: 'Error interno del servidor',
};

export function tituloPorEstado(status: number): string {
  return TITULOS[status] ?? 'Error';
}
