export type UserRole = 'admin' | 'supervisor' | 'technician' | 'viewer';

export type PermissionKey =
  | 'viewDashboard'
  | 'viewStores'
  | 'manageStores'
  | 'manageCategories'
  | 'viewAssets'
  | 'manageAssets'
  | 'viewServiceOrders'
  | 'createServiceOrders'
  | 'editServiceOrders'
  | 'viewPendencies'
  | 'managePendencies'
  | 'manageReplacements'
  | 'viewInventory'
  | 'manageInventory'
  | 'viewProcedures'
  | 'manageProcedures'
  | 'viewInternet'
  | 'manageInternet'
  | 'viewCredentials'
  | 'manageCredentials'
  | 'viewReports'
  | 'manageEmployees'
  | 'manageUsers'
  | 'viewAudit'
  | 'manageSettings';

export type PermissionsMap = Record<PermissionKey, boolean>;

export const PERMISSION_LABELS: { key: PermissionKey; label: string; group: string }[] = [
  { key: 'viewDashboard', label: 'Visualizar painel inicial', group: 'Geral' },
  { key: 'viewStores', label: 'Consultar lojas', group: 'Lojas' },
  { key: 'manageStores', label: 'Criar e editar lojas', group: 'Lojas' },
  { key: 'manageCategories', label: 'Gerenciar categorias e modelos', group: 'Estrutura' },
  { key: 'viewAssets', label: 'Consultar equipamentos e patrimônio', group: 'Equipamentos' },
  { key: 'manageAssets', label: 'Cadastrar e editar equipamentos', group: 'Equipamentos' },
  { key: 'viewServiceOrders', label: 'Consultar atendimentos (OS)', group: 'Atendimentos' },
  { key: 'createServiceOrders', label: 'Abrir novos atendimentos', group: 'Atendimentos' },
  { key: 'editServiceOrders', label: 'Atualizar e concluir atendimentos', group: 'Atendimentos' },
  { key: 'viewPendencies', label: 'Consultar pendências de TI (Kanban)', group: 'Pendências de TI' },
  { key: 'managePendencies', label: 'Criar, mover e concluir pendências de TI', group: 'Pendências de TI' },
  { key: 'manageReplacements', label: 'Registrar substituições patrimoniais', group: 'Patrimônio' },
  { key: 'viewInventory', label: 'Consultar estoque técnico', group: 'Estoque' },
  { key: 'manageInventory', label: 'Movimentar e editar estoque', group: 'Estoque' },
  { key: 'viewProcedures', label: 'Consultar procedimentos técnicos', group: 'Conhecimento' },
  { key: 'manageProcedures', label: 'Criar e versionar procedimentos', group: 'Conhecimento' },
  { key: 'viewInternet', label: 'Consultar conexões e chamados ISP', group: 'Infraestrutura' },
  { key: 'manageInternet', label: 'Gerenciar links e protocolos de operadoras', group: 'Infraestrutura' },
  { key: 'viewCredentials', label: 'Visualizar e revelar senhas/acessos', group: 'Segurança' },
  { key: 'manageCredentials', label: 'Cadastrar e editar credenciais', group: 'Segurança' },
  { key: 'viewReports', label: 'Consultar e exportar relatórios', group: 'Gestão' },
  { key: 'manageEmployees', label: 'Gerenciar funcionários', group: 'Administração' },
  { key: 'manageUsers', label: 'Gerenciar usuários e permissões', group: 'Administração' },
  { key: 'viewAudit', label: 'Consultar auditoria do sistema', group: 'Administração' },
  { key: 'manageSettings', label: 'Configurações globais', group: 'Administração' },
];

export function buildDefaultPermissions(role: UserRole): PermissionsMap {
  const allTrue = (val: boolean): PermissionsMap => ({
    viewDashboard: val,
    viewStores: val,
    manageStores: val,
    manageCategories: val,
    viewAssets: val,
    manageAssets: val,
    viewServiceOrders: val,
    createServiceOrders: val,
    editServiceOrders: val,
    viewPendencies: val,
    managePendencies: val,
    manageReplacements: val,
    viewInventory: val,
    manageInventory: val,
    viewProcedures: val,
    manageProcedures: val,
    viewInternet: val,
    manageInternet: val,
    viewCredentials: val,
    manageCredentials: val,
    viewReports: val,
    manageEmployees: val,
    manageUsers: val,
    viewAudit: val,
    manageSettings: val,
  });

  if (role === 'admin') return allTrue(true);
  if (role === 'supervisor') {
    return {
      ...allTrue(true),
      manageUsers: false,
      manageSettings: false,
    };
  }
  if (role === 'technician') {
    return {
      ...allTrue(false),
      viewDashboard: true,
      viewStores: true,
      viewAssets: true,
      manageAssets: true,
      viewServiceOrders: true,
      createServiceOrders: true,
      editServiceOrders: true,
      viewPendencies: true,
      managePendencies: true,
      manageReplacements: true,
      viewInventory: true,
      viewProcedures: true,
      manageProcedures: true,
      viewInternet: true,
      manageInternet: true,
      viewReports: true,
    };
  }
  return {
    ...allTrue(false),
    viewDashboard: true,
    viewStores: true,
    viewAssets: true,
    viewServiceOrders: true,
    viewPendencies: true,
    viewInventory: true,
    viewProcedures: true,
    viewInternet: true,
  };
}

export interface AppUser {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  employeeId?: string;
  active: boolean;
  permissions: PermissionsMap;
  createdAt: string;
  updatedAt: string;
}

export interface UserInvite {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  employeeId?: string;
  active: boolean;
  permissions: PermissionsMap;
  createdAt: string;
  updatedAt: string;
}

export interface Employee {
  id: string;
  name: string;
  roleTitle: string;
  phone?: string;
  email?: string;
  department?: string;
  notes?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Store {
  id: string;
  code: string;
  name: string;
  tradeName?: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  phone?: string;
  localManager?: string;
  notes?: string;
  status: 'active' | 'inactive';
  photoUrls?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  iconKey?: string;
  imageUrl?: string;
  order: number;
  active: boolean;
  applicableFields?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Subcategory {
  id: string;
  categoryId: string;
  name: string;
  order: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EquipmentModel {
  id: string;
  categoryId: string;
  subcategoryId?: string;
  brand: string;
  modelName: string;
  specs?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AssetStatus =
  | 'active'
  | 'maintenance'
  | 'awaiting_repair'
  | 'awaiting_replacement'
  | 'reserve'
  | 'in_stock'
  | 'decommissioned'
  | 'discarded';

export type PhysicalCondition = 'good' | 'fair' | 'damaged' | 'unusable';

export interface Asset {
  id: string;
  name: string;
  categoryId: string;
  subcategoryId?: string;
  modelId?: string;
  brand?: string;
  model?: string;
  serialNumber?: string;
  assetTag?: string;
  internalId: string;
  storeId?: string;
  location?: string;
  station?: string;
  ip?: string;
  installedAt?: string;
  acquiredAt?: string;
  status: AssetStatus;
  physicalCondition?: PhysicalCondition;
  photoUrl?: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ServiceType =
  | 'preventive'
  | 'corrective'
  | 'installation'
  | 'replacement'
  | 'inspection'
  | 'configuration'
  | 'network'
  | 'software'
  | 'other';

export type ServiceOrderStatus =
  | 'open'
  | 'in_progress'
  | 'awaiting_part'
  | 'awaiting_equipment'
  | 'awaiting_third_party'
  | 'completed'
  | 'cancelled';

export interface MaterialUsage {
  itemId: string;
  itemName: string;
  qty: number;
  unit: string;
}

export interface ServiceOrder {
  id: string;
  osNumber: string;
  storeId: string;
  assetId?: string;
  technicianId?: string;
  technicianName: string;
  openedDate?: string;
  openedTime?: string;
  serviceType: ServiceType;
  problem: string;
  diagnosis?: string;
  procedureApplied?: string;
  result?: string;
  materialsUsed?: MaterialUsage[];
  photoUrls?: string[];
  notes?: string;
  status: ServiceOrderStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AssetHistory {
  id: string;
  assetId: string;
  storeId?: string;
  serviceOrderId?: string;
  eventType:
    | 'service_order'
    | 'maintenance'
    | 'replacement_out'
    | 'replacement_in'
    | 'transfer'
    | 'status_change'
    | 'registration';
  summary: string;
  problem?: string;
  diagnosis?: string;
  solution?: string;
  technicianName: string;
  eventDate: string;
  photoUrls?: string[];
  createdBy: string;
  createdAt: string;
}

export type ReplacementReason =
  | 'irreparable_defect'
  | 'recurrence'
  | 'upgrade'
  | 'obsolescence'
  | 'preventive'
  | 'transfer'
  | 'other';

export type ReplacementDestination = 'maintenance' | 'stock' | 'discard' | 'repair';

export interface ReplacementRecord {
  id: string;
  serviceOrderId: string;
  storeId: string;
  removedAssetId: string;
  removedAssetLabel?: string;
  removedBrand?: string;
  removedModel?: string;
  removedSerial?: string;
  removedAssetTag?: string;
  removedLocation?: string;
  reason: ReplacementReason;
  removedCondition?: PhysicalCondition;
  destination: ReplacementDestination;
  installedAssetId?: string;
  installedAssetLabel?: string;
  installedBrand?: string;
  installedModel?: string;
  installedSerial?: string;
  installedAssetTag?: string;
  installedLocation?: string;
  replacementDate?: string;
  technicianId?: string;
  technicianName: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export type InventoryCategory =
  | 'equipment'
  | 'parts'
  | 'peripherals'
  | 'cables'
  | 'network_materials'
  | 'consumables'
  | 'other';

export interface InventoryItem {
  id: string;
  name: string;
  category: InventoryCategory;
  subcategory?: string;
  brand?: string;
  model?: string;
  serialNumber?: string;
  quantity: number;
  unit: string;
  storageLocation?: string;
  minStock: number;
  status: 'active' | 'inactive';
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type MovementType = 'in' | 'out' | 'service_use' | 'transfer' | 'return' | 'adjustment';

export interface InventoryMovement {
  id: string;
  itemId: string;
  itemName: string;
  movementType: MovementType;
  quantity: number;
  reason?: string;
  serviceOrderId?: string;
  origin?: string;
  destination?: string;
  responsibleName: string;
  movementDate: string;
  createdBy: string;
  createdAt: string;
}

export interface Procedure {
  id: string;
  categoryId: string;
  subcategoryId?: string;
  modelId?: string;
  title: string;
  description?: string;
  steps: string[];
  photoUrls?: string[];
  links?: string[];
  relatedAssetIds?: string[];
  relatedModel?: string;
  version: number;
  status: 'draft' | 'published' | 'archived';
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProcedureVersion {
  id: string;
  procedureId: string;
  version: number;
  title: string;
  description?: string;
  steps: string[];
  photoUrls?: string[];
  links?: string[];
  authorName: string;
  changeNotes?: string;
  createdAt: string;
}

export interface InternetConnection {
  id: string;
  name: string;
  storeId: string;
  provider: string;
  connectionType?: string;
  contractNumber?: string;
  modemId?: string;
  linkedAssetId?: string;
  ip?: string;
  notes?: string;
  status: 'active' | 'unstable' | 'down' | 'inactive';
  createdAt: string;
  updatedAt: string;
}

export type ProviderTicketStatus = 'open' | 'in_progress' | 'awaiting_provider' | 'resolved' | 'closed';

export interface ProviderTicket {
  id: string;
  storeId: string;
  connectionId: string;
  provider: string;
  protocol: string;
  openedDate?: string;
  openedTime?: string;
  reason: string;
  description?: string;
  attendantName?: string;
  estimatedResolution?: string;
  status: ProviderTicketStatus;
  technicianId?: string;
  technicianName: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProviderTicketUpdate {
  id: string;
  ticketId: string;
  updateDate: string;
  updateTime: string;
  responsibleName: string;
  note: string;
  newStatus: ProviderTicketStatus;
  createdBy: string;
  createdAt: string;
}

export interface Credential {
  id: string;
  name: string;
  category: string;
  subcategory?: string;
  storeId?: string;
  assetId?: string;
  systemName?: string;
  username?: string;
  encryptedPassword?: string;
  iv?: string;
  ip?: string;
  port?: string;
  url?: string;
  notes?: string;
  responsibleName: string;
  lastChangedAt: string;
  createdAt: string;
  updatedAt: string;
}

export type AuditChangeType =
  | 'create'
  | 'update'
  | 'status_change'
  | 'archive'
  | 'replacement'
  | 'movement'
  | 'credential_view'
  | 'permission_change';

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  userEmail?: string;
  employeeName?: string;
  actionDate: string;
  actionTime: string;
  action: string;
  module: string;
  recordId?: string;
  recordLabel?: string;
  changeType: AuditChangeType;
  previousValue?: string;
  newValue?: string;
  createdAt: string;
}

export interface AppSettings {
  id: string;
  appName: string;
  companyName?: string;
  recurrenceThresholdCount: number;
  recurrenceWindowDays: number;
  preventiveIntervalDays: number;
  osSequenceCounter: number;
  updatedAt: string;
}

export const ASSET_STATUS_LABELS: Record<AssetStatus, string> = {
  active: 'Ativo',
  maintenance: 'Em manutenção',
  awaiting_repair: 'Aguardando reparo',
  awaiting_replacement: 'Aguardando substituição',
  reserve: 'Reserva',
  in_stock: 'Em estoque',
  decommissioned: 'Retirado de operação',
  discarded: 'Descartado',
};

export const PHYSICAL_CONDITION_LABELS: Record<PhysicalCondition, string> = {
  good: 'Bom estado',
  fair: 'Regular',
  damaged: 'Danificado',
  unusable: 'Inutilizável',
};

export const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  preventive: 'Manutenção preventiva',
  corrective: 'Manutenção corretiva',
  installation: 'Instalação',
  replacement: 'Substituição',
  inspection: 'Inspeção',
  configuration: 'Configuração',
  network: 'Atendimento de rede',
  software: 'Atendimento de software',
  other: 'Outros',
};

export const SERVICE_STATUS_LABELS: Record<ServiceOrderStatus, string> = {
  open: 'Aberto',
  in_progress: 'Em andamento',
  awaiting_part: 'Aguardando peça',
  awaiting_equipment: 'Aguardando equipamento',
  awaiting_third_party: 'Aguardando terceiros',
  completed: 'Concluído',
  cancelled: 'Cancelado',
};

export const REPLACEMENT_REASON_LABELS: Record<ReplacementReason, string> = {
  irreparable_defect: 'Defeito irreparável',
  recurrence: 'Recorrência',
  upgrade: 'Upgrade',
  obsolescence: 'Obsolescência',
  preventive: 'Preventiva',
  transfer: 'Transferência',
  other: 'Outros',
};

export const REPLACEMENT_DESTINATION_LABELS: Record<ReplacementDestination, string> = {
  maintenance: 'Manutenção',
  stock: 'Estoque',
  discard: 'Descarte',
  repair: 'Reparo externo',
};

export const INVENTORY_CATEGORY_LABELS: Record<InventoryCategory, string> = {
  equipment: 'Equipamentos',
  parts: 'Peças',
  peripherals: 'Periféricos',
  cables: 'Cabos',
  network_materials: 'Materiais de rede',
  consumables: 'Consumíveis',
  other: 'Outros',
};

export const MOVEMENT_TYPE_LABELS: Record<MovementType, string> = {
  in: 'Entrada',
  out: 'Saída',
  service_use: 'Utilização em atendimento',
  transfer: 'Transferência',
  return: 'Devolução',
  adjustment: 'Ajuste',
};

export const CONNECTION_STATUS_LABELS: Record<InternetConnection['status'], string> = {
  active: 'Operacional',
  unstable: 'Instável',
  down: 'Sem conexão',
  inactive: 'Desativado',
};

export const PROVIDER_TICKET_STATUS_LABELS: Record<ProviderTicketStatus, string> = {
  open: 'Aberto',
  in_progress: 'Em andamento',
  awaiting_provider: 'Aguardando operadora',
  resolved: 'Resolvido',
  closed: 'Encerrado',
};

export const CREDENTIAL_CATEGORIES = [
  'Wi-Fi',
  'Modem',
  'Roteador',
  'Switch',
  'DVR',
  'Câmeras',
  'Balanças',
  'Computadores',
  'Windows',
  'Servidores',
  'Sistemas',
  'PDV',
  'Acesso remoto',
  'Outros',
];

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrador',
  supervisor: 'Supervisor',
  technician: 'Técnico de Campo',
  viewer: 'Consulta',
};

export type PendencyCategory =
  | 'pdv'
  | 'formatacao'
  | 'internet'
  | 'cameras'
  | 'impressoras'
  | 'balancas'
  | 'computadores'
  | 'rede'
  | 'sistemas'
  | 'outros';

export type PendencyPriority = 'low' | 'normal' | 'high' | 'urgent';

export type PendencyStatus = 'pending' | 'alert' | 'in_progress' | 'completed' | 'cancelled';

export interface PendingTask {
  id: string;
  storeId: string;
  category: PendencyCategory;
  title: string;
  description?: string;
  responsibleId?: string;
  responsibleName: string;
  priority: PendencyPriority;
  status: PendencyStatus;
  openedAt: string;
  dueDate?: string;
  photoUrls?: string[];
  completedAt?: string;
  completedByUid?: string;
  completedByName?: string;
  completionNotes?: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export type PendencyEventType =
  | 'created'
  | 'status_change'
  | 'updated'
  | 'completed'
  | 'cancelled'
  | 'assigned';

export interface PendencyEvent {
  id: string;
  taskId: string;
  storeId: string;
  eventType: PendencyEventType;
  fromStatus?: PendencyStatus;
  toStatus?: PendencyStatus;
  summary: string;
  note?: string;
  actorUid: string;
  actorName: string;
  createdAt: string;
}

export const PENDENCY_CATEGORY_LABELS: Record<PendencyCategory, string> = {
  pdv: 'PDV',
  formatacao: 'Formatação',
  internet: 'Internet',
  cameras: 'Câmeras',
  impressoras: 'Impressoras',
  balancas: 'Balanças',
  computadores: 'Computadores',
  rede: 'Rede',
  sistemas: 'Sistemas',
  outros: 'Outros',
};

export const PENDENCY_PRIORITY_LABELS: Record<PendencyPriority, string> = {
  low: 'Baixa',
  normal: 'Normal',
  high: 'Alta',
  urgent: 'Urgente',
};

export const PENDENCY_STATUS_LABELS: Record<PendencyStatus, string> = {
  pending: 'Pendentes',
  alert: 'Em alerta',
  in_progress: 'Em andamento',
  completed: 'Concluído',
  cancelled: 'Cancelado',
};

export type ActiveRoute =
  | 'dashboard'
  | 'pendencies'
  | 'serviceOrders'
  | 'stores'
  | 'assets'
  | 'menu'
  | 'inventory'
  | 'procedures'
  | 'internet'
  | 'credentials'
  | 'reports'
  | 'categories'
  | 'employees'
  | 'users'
  | 'audit'
  | 'settings';
