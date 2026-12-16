export const VERIFICADOR_JWT = Symbol('VerificadorJwt');

export type ClaimsAcceso = {
  readonly idUsuario: number;
};

export interface VerificadorJwt {
  verificar(token: string): Promise<ClaimsAcceso>;
}
