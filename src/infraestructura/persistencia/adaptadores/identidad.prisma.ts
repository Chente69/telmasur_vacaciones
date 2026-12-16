import { Injectable } from '@nestjs/common';
import type { RegistroIdentidad, RepositorioIdentidad } from '../../../aplicacion/puertos/identidad.port.js';
import { ROLES, type Rol } from '../../../dominio/seguridad/principal.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class IdentidadPrisma implements RepositorioIdentidad {
  constructor(private readonly prisma: PrismaService) {}

  async buscarPorId(id: number): Promise<RegistroIdentidad | null> {
    const usuario = await this.prisma.usuarios.findUnique({
      where: { id },
      include: { roles: { include: { role: true } } },
    });
    if (usuario === null) return null;

    const roles = usuario.roles
      .map((vinculo) => vinculo.role.nombre)
      .filter((nombre): nombre is Rol => (ROLES as readonly string[]).includes(nombre));

    return {
      id: usuario.id,
      estaActivo: usuario.esta_activo,
      debeCambiarContrasena: usuario.debe_cambiar_contrasena,
      roles,
    };
  }
}
