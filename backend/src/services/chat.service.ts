import { AppError } from '../errors/app-error.js';
import { chatRepository, type ChatAccess, type ChatRole } from '../models/chat.model.js';
import { ownerDashboardRepository } from '../models/owner-dashboard.model.js';
import { geminiService, type AiTurn } from './gemini.service.js';

const topics = [
  'SALUD',
  'ALIMENTACION',
  'INVENTARIO',
  'UBICACION',
  'PESAJES',
  'FINANZAS',
  'GENERAL',
] as const;
type Topic = (typeof topics)[number];

interface AiReply {
  answer: string;
  canAnswer: boolean;
  topic: Topic;
  reportIds?: number[];
}

const replySchema = {
  type: 'OBJECT',
  properties: {
    answer: { type: 'STRING' },
    canAnswer: { type: 'BOOLEAN' },
    topic: { type: 'STRING', enum: [...topics] },
    reportIds: { type: 'ARRAY', items: { type: 'INTEGER' } },
  },
  required: ['answer', 'canAnswer', 'topic'],
  propertyOrdering: ['answer', 'canAnswer', 'topic', 'reportIds'],
};

// Quién responde cuando la IA no encuentra el dato. Si no hay nadie con ese rol, responde el propietario.
const responsibleRoles: Record<Topic, ChatRole[]> = {
  SALUD: ['Veterinario'],
  ALIMENTACION: ['Colaborador'],
  INVENTARIO: ['Colaborador'],
  UBICACION: ['Colaborador'],
  PESAJES: ['Colaborador'],
  FINANZAS: ['Propietario', 'Co-Propietario'],
  GENERAL: ['Propietario', 'Co-Propietario'],
};
const roleLabels: Record<string, string> = {
  Veterinario: 'veterinario',
  Colaborador: 'colaborador de campo',
  Propietario: 'propietario',
};
const financeRoles: ChatRole[] = ['Propietario', 'Co-Propietario', 'Socio'];

type Row = Record<string, unknown>;
const MAX_CONTEXT_REPORTS = 30;
const MAX_ATTACHED_REPORTS = 6;
const day = (value: unknown) =>
  value instanceof Date
    ? value.toISOString().slice(0, 10)
    : value
      ? String(value).slice(0, 10)
      : null;
const amount = (value: unknown) => (value === null || value === undefined ? null : Number(value));
const countBy = (items: Row[], key: string) =>
  items.reduce<Record<string, number>>((totals, item) => {
    const label = String(item[key] ?? 'Sin dato');
    totals[label] = (totals[label] ?? 0) + 1;
    return totals;
  }, {});
const sexLabel = (value: unknown) =>
  value === 'MALE' ? 'Macho' : value === 'FEMALE' ? 'Hembra' : value;

// Resume los mismos datos que ve el usuario en su panel, sin imágenes y con topes por lista.
async function ranchContext(userId: number, access: ChatAccess) {
  const data = await ownerDashboardRepository.data(userId, access.ranchId);
  if (Number(data.context?.ranchId) !== access.ranchId) throw new AppError(403, 'El acceso al rancho cambió.');
  const animals = (data.animals as Row[]).map((animal) => ({
    codigo: animal.code,
    caravana: animal.earTag,
    sexo: sexLabel(animal.sex),
    raza: animal.breed,
    nacimiento: day(animal.birthDate),
    zona: animal.zone ?? 'Sin zona',
    salud: animal.healthStatus,
    pesoKg: amount(animal.weight),
    planAlimentacion: animal.feedingPlan,
    ...(financeRoles.includes(access.role) ? { valorEstimado: amount(animal.estimatedValue) } : {}),
  }));
  const weighed = animals.filter((animal) => animal.pesoKg !== null);
  const finances = data.finances as Row[];
  return {
    rancho: data.context
      ? {
          nombre: data.context.ranchName,
          organizacion: data.context.organizationName,
          propietario: data.context.ownerName,
          pais: data.context.country,
          departamento: data.context.department,
          ciudad: data.context.city,
          superficieHa: amount(data.context.surface),
          produccion: data.context.productionType,
        }
      : null,
    resumenGanado: {
      totalActivos: animals.length,
      porSexo: countBy(animals, 'sexo'),
      porEstadoSalud: countBy(animals, 'salud'),
      porZona: countBy(animals, 'zona'),
      porRaza: countBy(animals, 'raza'),
      pesoPromedioKg: weighed.length
        ? Number(
            (weighed.reduce((sum, a) => sum + Number(a.pesoKg), 0) / weighed.length).toFixed(1),
          )
        : null,
    },
    animales: animals.slice(0, 400),
    zonas: (data.zones as Row[]).map((zone) => ({
      nombre: zone.name,
      tipo: zone.zoneType,
      capacidad: zone.capacity,
      ocupacion: Number(zone.occupancy),
      planAlimentacion: zone.feedingPlan,
    })),
    pesajes: (data.weights as Row[]).slice(0, 150).map((weight) => ({
      codigo: weight.code,
      pesoKg: amount(weight.weight),
      fecha: day(weight.weighingDate),
      metodo: weight.method,
      responsable: weight.responsible,
    })),
    movimientos: (data.movements as Row[]).slice(0, 50).map((movement) => ({
      codigo: movement.code,
      origen: movement.origin,
      destino: movement.destination,
      fecha: day(movement.movementDate),
      motivo: movement.reason,
    })),
    vacunaciones: (data.vaccinations as Row[]).slice(0, 150).map((vaccination) => ({
      codigo: vaccination.code,
      vacuna: vaccination.vaccine,
      aplicacion: day(vaccination.applicationDate),
      proximaDosis: day(vaccination.nextDoseDate),
      dosis: vaccination.dose,
      unidad: vaccination.doseUnit,
      via: vaccination.route,
    })),
    tratamientos: (data.treatments as Row[]).slice(0, 100).map((treatment) => ({
      codigo: treatment.code,
      tratamiento: treatment.name,
      descripcion: treatment.description,
      inicio: day(treatment.startDate),
      finEstimado: day(treatment.expectedEndDate),
      estado: treatment.status,
    })),
    inventario: (data.inventory as Row[]).map((item) => ({
      codigo: item.code,
      producto: item.name,
      categoria: item.category,
      cantidad: amount(item.quantity),
      unidad: item.unit,
      stockMinimo: amount(item.minimumStock),
      stockBajo: Number(item.quantity) <= Number(item.minimumStock ?? 0),
      vencimiento: day(item.expirationDate),
      ...(financeRoles.includes(access.role) ? { costoUnitario: amount(item.unitCost) } : {}),
    })),
    planesAlimentacion: (data.feedingPlans as Row[]).map((plan) => ({
      nombre: plan.name,
      objetivo: plan.objective,
      estado: plan.status,
      inicio: day(plan.startDate),
      fin: day(plan.endDate),
      productos: (typeof plan.items === 'string' ? JSON.parse(plan.items) : plan.items ?? []).map(
        (item: Row) => ({
          nombre: item.name, unidad: item.unit, cantidadDiaria: item.dailyQuantity,
          ...(financeRoles.includes(access.role) ? { costoUnitario: item.unitCost } : {}),
        }),
      ),
      zonas: plan.zones,
    })),
    consumoAlimentacion: (data.feedingRecords as Row[]).slice(0, 60).map((record) => ({
      fecha: record.recordDate,
      plan: record.plan,
      zona: record.zone,
      producto: record.item,
      cantidad: amount(record.quantity),
      unidad: record.unit,
      ...(financeRoles.includes(access.role) ? { costo: amount(record.cost) } : {}),
    })),
    reportesCampo: (data.fieldReports as Row[]).slice(0, MAX_CONTEXT_REPORTS).map((report) => ({
      id: Number(report.id),
      fecha: day(report.createdAt),
      autor: report.author,
      descripcion: String(report.description ?? '').slice(0, 1500),
      tieneFoto: Boolean(report.imageData),
    })),
    equipo: (data.collaborators as Row[]).map((member) => ({
      nombre: member.name,
      rol: member.role,
      estado: member.status,
    })),
    suscripcion: data.subscription
      ? {
          plan: data.subscription.plan,
          estado: data.subscription.status,
          vence: day(data.subscription.endDate),
        }
      : null,
    ...(financeRoles.includes(access.role)
      ? {
          finanzas: {
            totalIngresos: finances
              .filter((f) => f.type === 'INCOME')
              .reduce((sum, f) => sum + Number(f.amount), 0),
            totalGastos: finances
              .filter((f) => f.type === 'EXPENSE')
              .reduce((sum, f) => sum + Number(f.amount), 0),
            movimientos: finances.slice(0, 60).map((finance) => ({
              tipo: finance.type === 'INCOME' ? 'Ingreso' : 'Gasto',
              categoria: finance.category,
              monto: amount(finance.amount),
              moneda: finance.currency,
              fecha: day(finance.transactionDate),
              descripcion: finance.description,
            })),
          },
        }
      : {}),
  };
}

function systemInstruction(access: ChatAccess, userName: string, context: unknown) {
  const today = new Intl.DateTimeFormat('es-BO', { dateStyle: 'full' }).format(new Date());
  return [
    'Eres "GanadoIA", el asistente del Sistema de Registro de Ganado.',
    `Atiendes a ${userName}, con rol ${access.role}, en el rancho "${access.ranchName}". Hoy es ${today}.`,
    'Responde siempre en español, claro y breve (pocas líneas o una lista corta), usando únicamente los DATOS DEL RANCHO de abajo.',
    'Puedes contar, sumar, promediar, filtrar y comparar esos datos. Menciona códigos o caravanas cuando ayuden.',
    'Si la respuesta no está en los datos, no la inventes: dilo con naturalidad y marca canAnswer=false.',
    'No hagas diagnósticos veterinarios ni recetes medicamentos o dosis: explica que eso lo decide el veterinario y marca canAnswer=false con topic SALUD.',
    'Solo haces consultas: si piden registrar, editar o borrar algo, explica en qué sección del sistema hacerlo.',
    financeRoles.includes(access.role)
      ? ''
      : 'Este usuario no tiene acceso a datos financieros: si pregunta por dinero, costos o finanzas, dile que lo consulte con el propietario y marca canAnswer=false con topic FINANZAS.',
    'Saludos y preguntas sobre cómo usar el asistente se responden normalmente con canAnswer=true y topic GENERAL.',
    'topic clasifica la pregunta: SALUD (vacunas, tratamientos, enfermedades), ALIMENTACION, INVENTARIO, UBICACION (zonas, corrales, movimientos), PESAJES, FINANZAS o GENERAL.',
    'Escribe en texto plano; para listas usa guiones. No uses tablas ni asteriscos.',
    'Reportes de campo: si tu respuesta habla de uno o más reportes, pon sus id en reportIds. La app mostrará automáticamente cada reporte completo con su foto debajo de tu respuesta, así que puedes decir que se adjuntan. Si tieneFoto es true el reporte sí tiene imagen: nunca digas que no hay fotos en ese caso. Tú no ves las fotos, solo sabes si existen.',
    'DATOS DEL RANCHO (JSON):',
    JSON.stringify(context),
  ]
    .filter(Boolean)
    .join('\n');
}

// Gemini espera turnos alternados que empiecen con el usuario.
function toTurns(history: Array<Record<string, unknown>>, question: string): AiTurn[] {
  const turns: AiTurn[] = [];
  const messages: Array<Record<string, unknown>> = [
    ...history.slice(-8),
    { sender: 'USER', content: question },
  ];
  for (const message of messages) {
    const role = message.sender === 'USER' ? 'user' : 'model';
    const text =
      message.sender === 'RESPONSIBLE'
        ? `Respuesta de ${String(message.responderName ?? 'un responsable')}: ${String(message.content)}`
        : String(message.content);
    const last = turns[turns.length - 1];
    if (!last && role === 'model') continue;
    if (last?.role === role) last.text += `\n${text}`;
    else turns.push({ role, text });
  }
  return turns;
}

async function usageOrThrow(organizationId: number) {
  const usage = await chatRepository.usage(organizationId);
  if (!usage.plan)
    throw new AppError(403, 'No tienes un plan activo con consultas al asistente IA.');
  if (usage.limit === 0)
    throw new AppError(403, `Tu plan ${usage.plan} no incluye consultas al asistente IA.`);
  if (usage.limit > 0 && usage.used >= usage.limit)
    throw new AppError(
      429,
      `Usaste las ${usage.limit} consultas de tu plan ${usage.plan} este mes. Puedes mejorar tu plan para seguir consultando.`,
    );
  return usage;
}

export const chatService = {
  async conversation(userId: number, ranchId: number) {
    const access = await chatRepository.access(userId, ranchId);
    const [messages, usage] = await Promise.all([
      chatRepository.history(userId, ranchId),
      chatRepository.usage(access.organizationId),
    ]);
    return {
      ranchName: access.ranchName,
      role: access.role,
      configured: geminiService.isConfigured(),
      usage,
      messages,
    };
  },

  async ask(userId: number, ranchId: number, question: string) {
    const access = await chatRepository.access(userId, ranchId);
    await usageOrThrow(access.organizationId);
    const [history, userName, context] = await Promise.all([
      chatRepository.history(userId, ranchId, 8),
      chatRepository.userName(userId),
      ranchContext(userId, access),
    ]);
    const reply = await geminiService.generateJson<AiReply>({
      systemInstruction: systemInstruction(access, userName, context),
      turns: toTurns(history, question),
      responseSchema: replySchema,
    });
    const answer = String(reply.answer ?? '').trim();
    if (!answer) throw new AppError(502, 'El asistente IA no pudo responder esta consulta.');
    // Solo se adjuntan reportes que existen en este rancho. Si piden fotos o reportes y la IA no
    // indicó cuáles, se adjuntan los más recientes con foto.
    const known = context.reportesCampo;
    let fieldReportIds = (reply.reportIds ?? [])
      .map(Number)
      .filter((id) => known.some((report) => report.id === id));
    if (!fieldReportIds.length && /report|foto|imagen|imágen/i.test(question))
      fieldReportIds = known.filter((report) => report.tieneFoto).map((report) => report.id);
    fieldReportIds = [...new Set(fieldReportIds)].slice(0, MAX_ATTACHED_REPORTS);
    await chatRepository.saveExchange(access, userId, question, {
      answer,
      canAnswer: reply.canAnswer !== false,
      topic: topics.includes(reply.topic) ? reply.topic : 'GENERAL',
      model: geminiService.model(),
      fieldReportIds,
    });
    return this.conversation(userId, ranchId);
  },

  async derive(userId: number, ranchId: number, assistantMessageId: number) {
    const access = await chatRepository.access(userId, ranchId);
    const question = await chatRepository.questionFor(userId, ranchId, assistantMessageId);
    const topic = (topics as readonly string[]).includes(question.topic)
      ? (question.topic as Topic)
      : 'GENERAL';
    let roles = responsibleRoles[topic];
    let candidates = await chatRepository.candidates(access, roles, userId);
    if (!candidates.length && !roles.includes('Propietario')) {
      roles = responsibleRoles.GENERAL;
      candidates = await chatRepository.candidates(access, roles, userId);
    }
    const assignee = candidates[0];
    if (!assignee)
      throw new AppError(
        409,
        'No hay otra persona en este rancho que pueda responder la consulta.',
      );
    await chatRepository.escalate(access, {
      conversationId: question.conversationId,
      questionId: question.questionId,
      question: question.question,
      assignedUserId: assignee.userId,
      askerName: await chatRepository.userName(userId),
    });
    return {
      message: `Tu pregunta fue enviada a ${assignee.name} (${roleLabels[roles[0]!] ?? 'responsable'}). Verás la respuesta aquí.`,
      conversation: await this.conversation(userId, ranchId),
    };
  },

  async inbox(userId: number, ranchId: number) {
    const access = await chatRepository.access(userId, ranchId);
    return chatRepository.inbox(access, userId);
  },

  async answer(userId: number, ranchId: number, escalationId: number, answer: string) {
    const access = await chatRepository.access(userId, ranchId);
    await chatRepository.answer(access, userId, escalationId, answer);
    return { message: 'Respuesta enviada. La persona la verá en su chat.' };
  },

  async clear(userId: number, ranchId: number) {
    await chatRepository.access(userId, ranchId);
    await chatRepository.close(userId, ranchId);
    return { message: 'Conversación reiniciada.' };
  },
};
