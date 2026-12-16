export type ErrorCampo = {
  campo: string;
  mensaje: string;
  codigo?: string;
};

/** Error de negocio independiente de frameworks. La capa HTTP decide cómo serializarlo. */
export class ErrorNegocio extends Error {
  constructor(
    readonly estatus: number,
    readonly detalle: string,
    readonly slug: string,
    readonly errores?: ErrorCampo[],
  ) {
    super(detalle);
    this.name = new.target.name;
  }
}

export class ErrorNoAutenticado extends ErrorNegocio {
  constructor(detalle = 'Se requiere un token de acceso válido.') {
    super(401, detalle, 'no-autenticado');
  }
}

export class ErrorProhibido extends ErrorNegocio {
  constructor(detalle = 'No tiene permiso para realizar esta operación.') {
    super(403, detalle, 'prohibido');
  }
}

export class ErrorNoEncontrado extends ErrorNegocio {
  constructor(detalle = 'Recurso no encontrado.') {
    super(404, detalle, 'no-encontrado');
  }
}

export class ErrorConflicto extends ErrorNegocio {
  constructor(detalle: string) {
    super(409, detalle, 'conflicto');
  }
}

export class ErrorSolicitudInvalida extends ErrorNegocio {
  constructor(detalle = 'La solicitud es inválida.') {
    super(400, detalle, 'solicitud-invalida');
  }
}

export class ErrorValidacion extends ErrorNegocio {
  constructor(detalle: string, errores: ErrorCampo[]) {
    super(422, detalle, 'validacion-fallida', errores);
  }
}
