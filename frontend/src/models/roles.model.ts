export const systemRoles = {
  PLATFORM_ADMIN: {
    label: 'Administrador de plataforma',
    permissions: ['Administrar plataforma', 'Planes', 'Usuarios', 'Soporte global'],
  },
  RANCH_OWNER: {
    label: 'Propietario de rancho',
    permissions: ['Administrar rancho', 'Invitar usuarios', 'Asignar roles', 'Todos los módulos'],
  },
  CO_OWNER: {
    label: 'Co-Propietario',
    permissions: ['Todos los módulos del rancho excepto invitaciones y asignación de roles'],
  },
  VETERINARIAN: {
    label: 'Veterinario',
    permissions: ['Consultar ganado', 'Registrar vacunas y controles sanitarios'],
  },
  FIELD_COLLABORATOR: {
    label: 'Colaborador de campo',
    permissions: ['Consultar ganado', 'Informar ubicación y novedades del ganado'],
  },
  PARTNER: {
    label: 'Socio',
    permissions: ['Consultar y administrar finanzas autorizadas'],
  },
} as const;
