import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { encryptSecret } from '../lib/cryptoVault';
import { formatOsNumber, nowTime24, todayInputDate } from '../lib/formatters';
import { useAuth } from './AuthContext';
import type {
  AppSettings,
  AppUser,
  Asset,
  AssetHistory,
  AuditChangeType,
  AuditLog,
  Category,
  Credential,
  Employee,
  EquipmentModel,
  InternetConnection,
  InventoryItem,
  InventoryMovement,
  MovementType,
  PendencyCategory,
  PendencyEvent,
  PendencyPriority,
  PendencyStatus,
  PendingTask,
  PermissionsMap,
  Procedure,
  ProcedureVersion,
  ProviderTicket,
  ProviderTicketStatus,
  ProviderTicketUpdate,
  ReplacementRecord,
  ServiceOrder,
  Store,
  Subcategory,
  UserInvite,
  UserRole,
} from '../types';
import { PENDENCY_PRIORITY_LABELS, PENDENCY_STATUS_LABELS } from '../types';
import { normalizeTargetStatusForMove, type KanbanColumnId } from '../lib/pendencyHelpers';

interface DataContextValue {
  loadingData: boolean;
  hasPendingSync: boolean;
  settings: AppSettings;
  stores: Store[];
  categories: Category[];
  subcategories: Subcategory[];
  equipmentModels: EquipmentModel[];
  assets: Asset[];
  serviceOrders: ServiceOrder[];
  assetHistory: AssetHistory[];
  replacements: ReplacementRecord[];
  inventoryItems: InventoryItem[];
  inventoryMovements: InventoryMovement[];
  procedures: Procedure[];
  procedureVersions: ProcedureVersion[];
  internetConnections: InternetConnection[];
  providerTickets: ProviderTicket[];
  providerTicketUpdates: ProviderTicketUpdate[];
  credentials: Credential[];
  employees: Employee[];
  users: AppUser[];
  userInvites: UserInvite[];
  auditLogs: AuditLog[];
  pendingTasks: PendingTask[];
  pendencyEvents: PendencyEvent[];

  // Actions
  saveStore: (input: Partial<Store> & { id?: string }) => Promise<string>;
  saveCategory: (input: Partial<Category> & { id?: string }) => Promise<string>;
  saveSubcategory: (input: Partial<Subcategory> & { id?: string }) => Promise<string>;
  saveEquipmentModel: (input: Partial<EquipmentModel> & { id?: string }) => Promise<string>;
  saveAsset: (input: Partial<Asset> & { id?: string }) => Promise<string>;
  createServiceOrder: (input: Omit<ServiceOrder, 'id' | 'osNumber' | 'createdBy' | 'createdAt' | 'updatedAt'>) => Promise<{ id: string; osNumber: string }>;
  updateServiceOrder: (id: string, input: Partial<ServiceOrder>, previous?: ServiceOrder) => Promise<void>;
  registerReplacement: (input: Omit<ReplacementRecord, 'id' | 'createdBy' | 'createdAt'>) => Promise<string>;
  saveInventoryItem: (input: Partial<InventoryItem> & { id?: string }) => Promise<string>;
  recordInventoryMovement: (input: {
    itemId: string;
    movementType: MovementType;
    quantity: number;
    reason?: string;
    serviceOrderId?: string;
    origin?: string;
    destination?: string;
  }) => Promise<void>;
  saveProcedure: (input: Partial<Procedure> & { id?: string; changeNotes?: string }) => Promise<string>;
  saveInternetConnection: (input: Partial<InternetConnection> & { id?: string }) => Promise<string>;
  createProviderTicket: (input: Omit<ProviderTicket, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  addProviderTicketUpdate: (ticketId: string, note: string, newStatus: ProviderTicketStatus) => Promise<void>;
  saveCredential: (input: Partial<Credential> & { id?: string; plainPassword?: string }) => Promise<string>;
  logCredentialView: (cred: Credential) => Promise<void>;
  saveEmployee: (input: Partial<Employee> & { id?: string }) => Promise<string>;
  saveUserInvite: (input: { email: string; displayName: string; role: UserRole; employeeId?: string; active: boolean; permissions: PermissionsMap }) => Promise<void>;
  deleteUserInvite: (email: string) => Promise<void>;
  updateAppUser: (id: string, input: { displayName: string; role: UserRole; employeeId?: string; active: boolean; permissions: PermissionsMap }, previous: AppUser) => Promise<void>;
  updateSettings: (input: Partial<AppSettings>) => Promise<void>;
  createPendingTask: (input: {
    storeId: string;
    category: PendencyCategory;
    title: string;
    description?: string;
    responsibleId?: string;
    responsibleName: string;
    priority: PendencyPriority;
    dueDate?: string;
    photoUrls?: string[];
  }) => Promise<string>;
  updatePendingTask: (
    task: PendingTask,
    updates: {
      storeId?: string;
      category?: PendencyCategory;
      title?: string;
      description?: string;
      responsibleId?: string;
      responsibleName?: string;
      priority?: PendencyPriority;
      dueDate?: string;
      photoUrls?: string[];
    }
  ) => Promise<void>;
  movePendingTaskColumn: (task: PendingTask, targetColumn: KanbanColumnId, note?: string) => Promise<void>;
  completePendingTask: (
    task: PendingTask,
    params?: { completionNotes?: string; outcome?: 'completed' | 'cancelled' }
  ) => Promise<void>;
}

const DEFAULT_SETTINGS: AppSettings = {
  id: 'app',
  appName: 'Gestão Técnica',
  companyName: '',
  recurrenceThresholdCount: 3,
  recurrenceWindowDays: 90,
  preventiveIntervalDays: 90,
  osSequenceCounter: 0,
  updatedAt: new Date().toISOString(),
};

const DataContext = createContext<DataContextValue | undefined>(undefined);

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as T;
}

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, firebaseUser, hasPermission, isAdmin } = useAuth();

  const [loadingData, setLoadingData] = useState(true);
  const [pendingFlags, setPendingFlags] = useState<Record<string, boolean>>({});
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [stores, setStores] = useState<Store[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [equipmentModels, setEquipmentModels] = useState<EquipmentModel[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [serviceOrders, setServiceOrders] = useState<ServiceOrder[]>([]);
  const [assetHistory, setAssetHistory] = useState<AssetHistory[]>([]);
  const [replacements, setReplacements] = useState<ReplacementRecord[]>([]);
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [inventoryMovements, setInventoryMovements] = useState<InventoryMovement[]>([]);
  const [procedures, setProcedures] = useState<Procedure[]>([]);
  const [procedureVersions, setProcedureVersions] = useState<ProcedureVersion[]>([]);
  const [internetConnections, setInternetConnections] = useState<InternetConnection[]>([]);
  const [providerTickets, setProviderTickets] = useState<ProviderTicket[]>([]);
  const [providerTicketUpdates, setProviderTicketUpdates] = useState<ProviderTicketUpdate[]>([]);
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [userInvites, setUserInvites] = useState<UserInvite[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [pendingTasks, setPendingTasks] = useState<PendingTask[]>([]);
  const [pendencyEvents, setPendencyEvents] = useState<PendencyEvent[]>([]);

  const isReady = Boolean(currentUser && currentUser.active && firebaseUser?.emailVerified);

  useEffect(() => {
    if (!isReady) {
      setLoadingData(false);
      return;
    }

    setLoadingData(true);
    const unsubs: Unsubscribe[] = [];

    const markPending = (key: string, hasPending: boolean) => {
      setPendingFlags((prev) => (prev[key] === hasPending ? prev : { ...prev, [key]: hasPending }));
    };

    const subscribeCol = <T extends { id: string }>(
      colName: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      orderField?: string,
      orderDir: 'asc' | 'desc' = 'desc'
    ) => {
      const ref = orderField
        ? query(collection(db, colName), orderBy(orderField, orderDir))
        : collection(db, colName);

      const unsub = onSnapshot(
        ref,
        { includeMetadataChanges: true },
        (snap) => {
          markPending(colName, snap.metadata.hasPendingWrites);
          setter(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, colName)
      );
      unsubs.push(unsub);
    };

    // Core settings & shared directories
    unsubs.push(
      onSnapshot(
        doc(db, 'settings', 'app'),
        (snap) => {
          if (snap.exists()) {
            setSettings({ id: snap.id, ...(snap.data() as Omit<AppSettings, 'id'>) });
          }
          setLoadingData(false);
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'settings/app')
      )
    );

    subscribeCol<Category>('categories', setCategories, 'order', 'asc');
    subscribeCol<Subcategory>('subcategories', setSubcategories, 'order', 'asc');
    subscribeCol<EquipmentModel>('equipmentModels', setEquipmentModels, 'brand', 'asc');
    subscribeCol<Employee>('employees', setEmployees, 'name', 'asc');

    if (hasPermission('viewStores') || hasPermission('manageStores')) {
      subscribeCol<Store>('stores', setStores, 'name', 'asc');
    }
    if (hasPermission('viewAssets') || hasPermission('manageAssets')) {
      subscribeCol<Asset>('assets', setAssets, 'internalId', 'asc');
    }
    if (hasPermission('viewServiceOrders') || hasPermission('createServiceOrders') || hasPermission('editServiceOrders')) {
      subscribeCol<ServiceOrder>('serviceOrders', setServiceOrders, 'createdAt', 'desc');
    }
    if (hasPermission('viewAssets') || hasPermission('viewServiceOrders')) {
      subscribeCol<AssetHistory>('assetHistory', setAssetHistory, 'createdAt', 'desc');
    }
    if (hasPermission('viewAssets') || hasPermission('manageReplacements')) {
      subscribeCol<ReplacementRecord>('replacements', setReplacements, 'createdAt', 'desc');
    }
    if (hasPermission('viewInventory') || hasPermission('manageInventory')) {
      subscribeCol<InventoryItem>('inventoryItems', setInventoryItems, 'name', 'asc');
      subscribeCol<InventoryMovement>('inventoryMovements', setInventoryMovements, 'createdAt', 'desc');
    }
    if (hasPermission('viewProcedures') || hasPermission('manageProcedures')) {
      subscribeCol<Procedure>('procedures', setProcedures, 'updatedAt', 'desc');
      subscribeCol<ProcedureVersion>('procedureVersions', setProcedureVersions, 'createdAt', 'desc');
    }
    if (hasPermission('viewInternet') || hasPermission('manageInternet')) {
      subscribeCol<InternetConnection>('internetConnections', setInternetConnections, 'name', 'asc');
      subscribeCol<ProviderTicket>('providerTickets', setProviderTickets, 'createdAt', 'desc');
      subscribeCol<ProviderTicketUpdate>('providerTicketUpdates', setProviderTicketUpdates, 'createdAt', 'desc');
    }
    if (hasPermission('viewCredentials') || hasPermission('manageCredentials')) {
      subscribeCol<Credential>('credentials', setCredentials, 'name', 'asc');
    }
    if (isAdmin || hasPermission('manageUsers')) {
      subscribeCol<AppUser>('users', setUsers, 'displayName', 'asc');
      subscribeCol<UserInvite>('userInvites', setUserInvites, 'email', 'asc');
    }
    if (isAdmin || hasPermission('viewAudit')) {
      subscribeCol<AuditLog>('auditLogs', setAuditLogs, 'createdAt', 'desc');
    }
    if (hasPermission('viewPendencies') || hasPermission('managePendencies')) {
      subscribeCol<PendingTask>('pendingTasks', setPendingTasks, 'openedAt', 'desc');
      subscribeCol<PendencyEvent>('pendencyEvents', setPendencyEvents, 'createdAt', 'desc');
    }

    return () => {
      unsubs.forEach((u) => u());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, currentUser?.role, JSON.stringify(currentUser?.permissions)]);

  const hasPendingSync = Object.values(pendingFlags).some(Boolean);

  const getActorMeta = () => {
    const uid = firebaseUser?.uid || currentUser?.uid || '';
    const linkedEmployee = employees.find((e) => e.id === currentUser?.employeeId);
    return {
      uid,
      userName: currentUser?.displayName || firebaseUser?.displayName || currentUser?.email || 'Técnico',
      userEmail: currentUser?.email || firebaseUser?.email || '',
      employeeName: linkedEmployee?.name || currentUser?.displayName || 'Técnico',
    };
  };

  const writeAudit = async (params: {
    action: string;
    module: string;
    recordId?: string;
    recordLabel?: string;
    changeType: AuditChangeType;
    previousValue?: string;
    newValue?: string;
  }) => {
    const actor = getActorMeta();
    const now = new Date().toISOString();
    try {
      await addDoc(
        collection(db, 'auditLogs'),
        stripUndefined({
          userId: actor.uid,
          userName: actor.userName,
          userEmail: actor.userEmail,
          employeeName: actor.employeeName,
          actionDate: todayInputDate(),
          actionTime: nowTime24(),
          action: params.action,
          module: params.module,
          recordId: params.recordId,
          recordLabel: params.recordLabel,
          changeType: params.changeType,
          previousValue: params.previousValue?.slice(0, 1900),
          newValue: params.newValue?.slice(0, 1900),
          createdAt: now,
        })
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'auditLogs');
    }
  };

  // ---------------- STORES ----------------
  const saveStore: DataContextValue['saveStore'] = async (input) => {
    const now = new Date().toISOString();
    const isUpdate = Boolean(input.id);
    const payload = stripUndefined({
      code: (input.code || '').trim(),
      name: (input.name || '').trim(),
      tradeName: input.tradeName?.trim() || undefined,
      address: input.address?.trim() || undefined,
      city: input.city?.trim() || undefined,
      state: input.state?.trim() || undefined,
      zipCode: input.zipCode?.trim() || undefined,
      phone: input.phone?.trim() || undefined,
      localManager: input.localManager?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
      status: input.status || 'active',
      photoUrls: input.photoUrls,
      updatedAt: now,
    });

    try {
      if (isUpdate && input.id) {
        const ref = doc(db, 'stores', input.id);
        await updateDoc(ref, payload);
        await writeAudit({
          action: 'Loja atualizada',
          module: 'Lojas',
          recordId: input.id,
          recordLabel: `${payload.code} - ${payload.name}`,
          changeType: 'update',
          newValue: JSON.stringify({ name: payload.name, status: payload.status }),
        });
        return input.id;
      } else {
        const ref = await addDoc(collection(db, 'stores'), { ...payload, createdAt: now });
        await writeAudit({
          action: 'Loja cadastrada',
          module: 'Lojas',
          recordId: ref.id,
          recordLabel: `${payload.code} - ${payload.name}`,
          changeType: 'create',
        });
        return ref.id;
      }
    } catch (err) {
      handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, 'stores');
    }
  };

  // ---------------- CATEGORIES / SUBCATEGORIES / MODELS ----------------
  const saveCategory: DataContextValue['saveCategory'] = async (input) => {
    const now = new Date().toISOString();
    const isUpdate = Boolean(input.id);
    const payload = stripUndefined({
      name: (input.name || '').trim(),
      slug: (input.slug || '').trim(),
      iconKey: input.iconKey || 'box',
      imageUrl: input.imageUrl?.trim() || undefined,
      order: Number(input.order ?? 99),
      active: input.active ?? true,
      applicableFields: input.applicableFields || ['serialNumber', 'assetTag', 'station'],
      updatedAt: now,
    });
    try {
      if (isUpdate && input.id) {
        await updateDoc(doc(db, 'categories', input.id), payload);
        await writeAudit({ action: 'Categoria atualizada', module: 'Categorias', recordId: input.id, recordLabel: payload.name, changeType: 'update' });
        return input.id;
      }
      const ref = await addDoc(collection(db, 'categories'), { ...payload, createdAt: now });
      await writeAudit({ action: 'Categoria criada', module: 'Categorias', recordId: ref.id, recordLabel: payload.name, changeType: 'create' });
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, 'categories');
    }
  };

  const saveSubcategory: DataContextValue['saveSubcategory'] = async (input) => {
    const now = new Date().toISOString();
    const isUpdate = Boolean(input.id);
    const payload = {
      categoryId: input.categoryId || '',
      name: (input.name || '').trim(),
      order: Number(input.order ?? 1),
      active: input.active ?? true,
      updatedAt: now,
    };
    try {
      if (isUpdate && input.id) {
        await updateDoc(doc(db, 'subcategories', input.id), payload);
        await writeAudit({ action: 'Subcategoria atualizada', module: 'Categorias', recordId: input.id, recordLabel: payload.name, changeType: 'update' });
        return input.id;
      }
      const ref = await addDoc(collection(db, 'subcategories'), { ...payload, createdAt: now });
      await writeAudit({ action: 'Subcategoria criada', module: 'Categorias', recordId: ref.id, recordLabel: payload.name, changeType: 'create' });
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, 'subcategories');
    }
  };

  const saveEquipmentModel: DataContextValue['saveEquipmentModel'] = async (input) => {
    const now = new Date().toISOString();
    const isUpdate = Boolean(input.id);
    const payload = stripUndefined({
      categoryId: input.categoryId || '',
      subcategoryId: input.subcategoryId || undefined,
      brand: (input.brand || '').trim(),
      modelName: (input.modelName || '').trim(),
      specs: input.specs?.trim() || undefined,
      active: input.active ?? true,
      updatedAt: now,
    });
    try {
      if (isUpdate && input.id) {
        await updateDoc(doc(db, 'equipmentModels', input.id), payload);
        return input.id;
      }
      const ref = await addDoc(collection(db, 'equipmentModels'), { ...payload, createdAt: now });
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, 'equipmentModels');
    }
  };

  // ---------------- ASSETS ----------------
  const saveAsset: DataContextValue['saveAsset'] = async (input) => {
    const now = new Date().toISOString();
    const actor = getActorMeta();
    const isUpdate = Boolean(input.id);
    const prev = isUpdate ? assets.find((a) => a.id === input.id) : undefined;

    const payload = stripUndefined({
      name: (input.name || '').trim(),
      categoryId: input.categoryId || '',
      subcategoryId: input.subcategoryId ?? '',
      modelId: input.modelId || undefined,
      brand: input.brand?.trim() || undefined,
      model: input.model?.trim() || undefined,
      serialNumber: input.serialNumber?.trim() || undefined,
      assetTag: input.assetTag?.trim() || undefined,
      internalId: (input.internalId || '').trim(),
      storeId: input.storeId ?? '',
      location: input.location?.trim() || undefined,
      station: input.station?.trim() || undefined,
      ip: input.ip?.trim() || undefined,
      installedAt: input.installedAt || undefined,
      acquiredAt: input.acquiredAt || undefined,
      status: input.status || 'active',
      physicalCondition: input.physicalCondition || 'good',
      photoUrl: input.photoUrl || undefined,
      notes: input.notes?.trim() || undefined,
      updatedAt: now,
    });

    try {
      if (isUpdate && input.id) {
        await updateDoc(doc(db, 'assets', input.id), payload);
        if (prev && (prev.status !== payload.status || prev.storeId !== payload.storeId)) {
          await addDoc(collection(db, 'assetHistory'), stripUndefined({
            assetId: input.id,
            storeId: payload.storeId || prev.storeId,
            eventType: prev.storeId !== payload.storeId ? 'transfer' : 'status_change',
            summary:
              prev.storeId !== payload.storeId
                ? `Equipamento movimentado (${prev.location || 'Anterior'} → ${payload.location || 'Nova unidade'})`
                : `Status alterado de "${prev.status}" para "${payload.status}"`,
            technicianName: actor.employeeName,
            eventDate: todayInputDate(),
            createdBy: actor.uid,
            createdAt: now,
          }));
        }
        await writeAudit({
          action: 'Equipamento atualizado',
          module: 'Equipamentos',
          recordId: input.id,
          recordLabel: `${payload.internalId} - ${payload.name}`,
          changeType: prev && prev.status !== payload.status ? 'status_change' : 'update',
          previousValue: prev ? JSON.stringify({ status: prev.status, storeId: prev.storeId, location: prev.location }) : undefined,
          newValue: JSON.stringify({ status: payload.status, storeId: payload.storeId, location: payload.location }),
        });
        return input.id;
      } else {
        const ref = await addDoc(collection(db, 'assets'), {
          ...payload,
          createdBy: actor.uid,
          createdAt: now,
        });
        await addDoc(collection(db, 'assetHistory'), stripUndefined({
          assetId: ref.id,
          storeId: payload.storeId,
          eventType: 'registration',
          summary: `Equipamento cadastrado no sistema (${payload.internalId})`,
          technicianName: actor.employeeName,
          eventDate: todayInputDate(),
          createdBy: actor.uid,
          createdAt: now,
        }));
        await writeAudit({
          action: 'Equipamento cadastrado',
          module: 'Equipamentos',
          recordId: ref.id,
          recordLabel: `${payload.internalId} - ${payload.name}`,
          changeType: 'create',
        });
        return ref.id;
      }
    } catch (err) {
      handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, 'assets');
    }
  };

  // ---------------- SERVICE ORDERS ----------------
  const createServiceOrder: DataContextValue['createServiceOrder'] = async (input) => {
    const now = new Date().toISOString();
    const actor = getActorMeta();
    const settingsRef = doc(db, 'settings', 'app');

    let nextSeq = (settings.osSequenceCounter || 0) + 1;
    try {
      if (navigator.onLine) {
        nextSeq = await runTransaction(db, async (tx) => {
          const snap = await tx.get(settingsRef);
          const current = snap.exists() ? Number(snap.data().osSequenceCounter || 0) : 0;
          const updated = current + 1;
          if (snap.exists()) {
            tx.update(settingsRef, { osSequenceCounter: updated, updatedAt: now });
          } else {
            tx.set(settingsRef, { ...DEFAULT_SETTINGS, osSequenceCounter: updated, updatedAt: now });
          }
          return updated;
        });
      } else {
        // Offline-safe unique fallback sequence using epoch seconds suffix
        nextSeq = Number(`${settings.osSequenceCounter || 0}${String(Date.now()).slice(-4)}`);
      }
    } catch (err) {
      console.warn('Transação de OS usou fallback sequencial:', err);
      nextSeq = Math.max(nextSeq, serviceOrders.length + 1);
    }

    const osNumber = formatOsNumber(nextSeq);
    const payload = stripUndefined({
      ...input,
      osNumber,
      createdBy: actor.uid,
      createdAt: now,
      updatedAt: now,
    });

    try {
      const ref = await addDoc(collection(db, 'serviceOrders'), payload);

      if (input.assetId) {
        await addDoc(collection(db, 'assetHistory'), stripUndefined({
          assetId: input.assetId,
          storeId: input.storeId,
          serviceOrderId: ref.id,
          eventType: 'service_order',
          summary: `${osNumber} · ${input.problem.slice(0, 120)}`,
          problem: input.problem,
          diagnosis: input.diagnosis,
          solution: input.procedureApplied || input.result,
          technicianName: input.technicianName,
          eventDate: input.openedDate || todayInputDate(),
          photoUrls: input.photoUrls,
          createdBy: actor.uid,
          createdAt: now,
        }));
      }

      // Deduct materials if provided on creation
      if (input.materialsUsed && input.materialsUsed.length > 0) {
        for (const mat of input.materialsUsed) {
          await recordInventoryMovement({
            itemId: mat.itemId,
            movementType: 'service_use',
            quantity: mat.qty,
            reason: `Utilizado na ${osNumber}`,
            serviceOrderId: ref.id,
            origin: 'Estoque Técnico',
            destination: stores.find((s) => s.id === input.storeId)?.name || input.storeId,
          });
        }
      }

      await writeAudit({
        action: `OS aberta (${osNumber})`,
        module: 'Atendimentos',
        recordId: ref.id,
        recordLabel: osNumber,
        changeType: 'create',
        newValue: input.problem,
      });

      return { id: ref.id, osNumber };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'serviceOrders');
    }
  };

  const updateServiceOrder: DataContextValue['updateServiceOrder'] = async (id, input, previous) => {
    const now = new Date().toISOString();
    const actor = getActorMeta();
    const payload = stripUndefined({
      ...input,
      updatedAt: now,
    });
    delete (payload as Record<string, unknown>).id;
    delete (payload as Record<string, unknown>).osNumber;
    delete (payload as Record<string, unknown>).createdBy;
    delete (payload as Record<string, unknown>).createdAt;

    try {
      await updateDoc(doc(db, 'serviceOrders', id), payload);

      const osNum = previous?.osNumber || id;
      if ((input.assetId || previous?.assetId) && (input.status === 'completed' || input.diagnosis || input.procedureApplied)) {
        const assetId = input.assetId || previous?.assetId || '';
        if (assetId) {
          await addDoc(collection(db, 'assetHistory'), stripUndefined({
            assetId,
            storeId: input.storeId || previous?.storeId,
            serviceOrderId: id,
            eventType: 'maintenance',
            summary: `${osNum} atualizada (${input.status || previous?.status})`,
            problem: input.problem || previous?.problem,
            diagnosis: input.diagnosis || previous?.diagnosis,
            solution: input.procedureApplied || input.result || previous?.procedureApplied,
            technicianName: input.technicianName || previous?.technicianName || actor.employeeName,
            eventDate: todayInputDate(),
            createdBy: actor.uid,
            createdAt: now,
          }));
        }
      }

      await writeAudit({
        action: `OS atualizada (${osNum})`,
        module: 'Atendimentos',
        recordId: id,
        recordLabel: osNum,
        changeType: previous && input.status && previous.status !== input.status ? 'status_change' : 'update',
        previousValue: previous ? JSON.stringify({ status: previous.status }) : undefined,
        newValue: JSON.stringify({ status: input.status || previous?.status }),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `serviceOrders/${id}`);
    }
  };

  // ---------------- REPLACEMENTS ----------------
  const registerReplacement: DataContextValue['registerReplacement'] = async (input) => {
    const now = new Date().toISOString();
    const actor = getActorMeta();
    const batch = writeBatch(db);

    try {
      const repRef = doc(collection(db, 'replacements'));
      batch.set(
        repRef,
        stripUndefined({
          ...input,
          createdBy: actor.uid,
          createdAt: now,
        })
      );

      // Update removed asset status & location (never delete!)
      const removedStatus =
        input.destination === 'discard'
          ? 'discarded'
          : input.destination === 'stock'
          ? 'in_stock'
          : input.destination === 'repair'
          ? 'awaiting_repair'
          : 'maintenance';

      const removedAssetRef = doc(db, 'assets', input.removedAssetId);
      batch.update(removedAssetRef, {
        status: removedStatus,
        physicalCondition: input.removedCondition || 'damaged',
        storeId: input.destination === 'stock' ? '' : input.storeId,
        location: input.destination === 'stock' ? 'Estoque Técnico' : `Retirado (${input.destination})`,
        updatedAt: now,
      });

      const histOutRef = doc(collection(db, 'assetHistory'));
      batch.set(
        histOutRef,
        stripUndefined({
          assetId: input.removedAssetId,
          storeId: input.storeId,
          serviceOrderId: input.serviceOrderId,
          eventType: 'replacement_out',
          summary: `Equipamento substituído e retirado (${input.reason})`,
          solution: `Destino: ${input.destination}`,
          technicianName: input.technicianName,
          eventDate: input.replacementDate || todayInputDate(),
          createdBy: actor.uid,
          createdAt: now,
        })
      );

      // Update installed asset if selected
      if (input.installedAssetId) {
        const installedAssetRef = doc(db, 'assets', input.installedAssetId);
        batch.update(installedAssetRef, {
          status: 'active',
          storeId: input.storeId,
          location: input.installedLocation || input.removedLocation || 'Operação',
          installedAt: input.replacementDate || todayInputDate(),
          updatedAt: now,
        });

        const histInRef = doc(collection(db, 'assetHistory'));
        batch.set(
          histInRef,
          stripUndefined({
            assetId: input.installedAssetId,
            storeId: input.storeId,
            serviceOrderId: input.serviceOrderId,
            eventType: 'replacement_in',
            summary: `Instalado em substituição a ${input.removedAssetLabel || input.removedAssetId}`,
            technicianName: input.technicianName,
            eventDate: input.replacementDate || todayInputDate(),
            createdBy: actor.uid,
            createdAt: now,
          })
        );
      }

      await batch.commit();

      await writeAudit({
        action: 'Substituição de equipamento registrada',
        module: 'Patrimônio',
        recordId: repRef.id,
        recordLabel: `${input.removedAssetLabel || input.removedAssetId} → ${input.installedAssetLabel || 'Sem substituto imediato'}`,
        changeType: 'replacement',
        newValue: JSON.stringify({ reason: input.reason, destination: input.destination }),
      });

      return repRef.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'replacements');
    }
  };

  // ---------------- INVENTORY ----------------
  const saveInventoryItem: DataContextValue['saveInventoryItem'] = async (input) => {
    const now = new Date().toISOString();
    const isUpdate = Boolean(input.id);
    const payload = stripUndefined({
      name: (input.name || '').trim(),
      category: input.category || 'parts',
      subcategory: input.subcategory?.trim() || undefined,
      brand: input.brand?.trim() || undefined,
      model: input.model?.trim() || undefined,
      serialNumber: input.serialNumber?.trim() || undefined,
      quantity: Number(input.quantity ?? 0),
      unit: (input.unit || 'un').trim(),
      storageLocation: input.storageLocation?.trim() || undefined,
      minStock: Number(input.minStock ?? 0),
      status: input.status || 'active',
      notes: input.notes?.trim() || undefined,
      updatedAt: now,
    });
    try {
      if (isUpdate && input.id) {
        await updateDoc(doc(db, 'inventoryItems', input.id), payload);
        await writeAudit({ action: 'Item de estoque atualizado', module: 'Estoque', recordId: input.id, recordLabel: payload.name, changeType: 'update' });
        return input.id;
      }
      const ref = await addDoc(collection(db, 'inventoryItems'), { ...payload, createdAt: now });
      await writeAudit({ action: 'Item cadastrado no estoque', module: 'Estoque', recordId: ref.id, recordLabel: payload.name, changeType: 'create' });
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, 'inventoryItems');
    }
  };

  const recordInventoryMovement: DataContextValue['recordInventoryMovement'] = async (input) => {
    const now = new Date().toISOString();
    const actor = getActorMeta();
    const item = inventoryItems.find((i) => i.id === input.itemId);
    if (!item) throw new Error('Item de estoque não encontrado.');

    const delta =
      input.movementType === 'in' || input.movementType === 'return'
        ? input.quantity
        : input.movementType === 'adjustment'
        ? input.quantity - item.quantity
        : -input.quantity;

    const newQty = Math.max(0, item.quantity + delta);

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'inventoryItems', item.id), {
        quantity: newQty,
        updatedAt: now,
      });
      const movRef = doc(collection(db, 'inventoryMovements'));
      batch.set(
        movRef,
        stripUndefined({
          itemId: item.id,
          itemName: item.name,
          movementType: input.movementType,
          quantity: input.quantity,
          reason: input.reason?.trim() || undefined,
          serviceOrderId: input.serviceOrderId || undefined,
          origin: input.origin?.trim() || undefined,
          destination: input.destination?.trim() || undefined,
          responsibleName: actor.employeeName,
          movementDate: todayInputDate(),
          createdBy: actor.uid,
          createdAt: now,
        })
      );
      await batch.commit();

      await writeAudit({
        action: `Movimentação de estoque (${input.movementType})`,
        module: 'Estoque',
        recordId: item.id,
        recordLabel: item.name,
        changeType: 'movement',
        previousValue: String(item.quantity),
        newValue: String(newQty),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'inventoryMovements');
    }
  };

  // ---------------- PROCEDURES ----------------
  const saveProcedure: DataContextValue['saveProcedure'] = async (input) => {
    const now = new Date().toISOString();
    const actor = getActorMeta();
    const isUpdate = Boolean(input.id);
    const existing = isUpdate ? procedures.find((p) => p.id === input.id) : undefined;
    const nextVersion = existing ? existing.version + 1 : 1;

    const payload = stripUndefined({
      categoryId: input.categoryId || '',
      subcategoryId: input.subcategoryId || undefined,
      modelId: input.modelId || undefined,
      title: (input.title || '').trim(),
      description: input.description?.trim() || undefined,
      steps: (input.steps || []).filter((s) => s.trim().length > 0),
      photoUrls: input.photoUrls,
      links: input.links?.filter((l) => l.trim().length > 0),
      relatedAssetIds: input.relatedAssetIds,
      relatedModel: input.relatedModel?.trim() || undefined,
      version: nextVersion,
      status: input.status || 'published',
      authorName: actor.employeeName,
      updatedAt: now,
    });

    try {
      let procId = input.id || '';
      if (isUpdate && input.id) {
        await updateDoc(doc(db, 'procedures', input.id), payload);
      } else {
        const ref = await addDoc(collection(db, 'procedures'), { ...payload, createdAt: now });
        procId = ref.id;
      }

      // Always store immutable version snapshot
      await addDoc(
        collection(db, 'procedureVersions'),
        stripUndefined({
          procedureId: procId,
          version: nextVersion,
          title: payload.title,
          description: payload.description,
          steps: payload.steps,
          photoUrls: payload.photoUrls,
          links: payload.links,
          authorName: actor.employeeName,
          changeNotes: input.changeNotes?.trim() || (isUpdate ? `Atualização v${nextVersion}` : 'Versão inicial'),
          createdAt: now,
        })
      );

      await writeAudit({
        action: isUpdate ? `Procedimento atualizado (v${nextVersion})` : 'Procedimento criado (v1)',
        module: 'Procedimentos',
        recordId: procId,
        recordLabel: payload.title,
        changeType: isUpdate ? 'update' : 'create',
      });
      return procId;
    } catch (err) {
      handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, 'procedures');
    }
  };

  // ---------------- INTERNET & PROVIDER TICKETS ----------------
  const saveInternetConnection: DataContextValue['saveInternetConnection'] = async (input) => {
    const now = new Date().toISOString();
    const isUpdate = Boolean(input.id);
    const payload = stripUndefined({
      name: (input.name || '').trim(),
      storeId: input.storeId || '',
      provider: (input.provider || '').trim(),
      connectionType: input.connectionType?.trim() || undefined,
      contractNumber: input.contractNumber?.trim() || undefined,
      modemId: input.modemId?.trim() || undefined,
      linkedAssetId: input.linkedAssetId || undefined,
      ip: input.ip?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
      status: input.status || 'active',
      updatedAt: now,
    });
    try {
      if (isUpdate && input.id) {
        await updateDoc(doc(db, 'internetConnections', input.id), payload);
        await writeAudit({ action: 'Conexão atualizada', module: 'Internet', recordId: input.id, recordLabel: payload.name, changeType: 'update' });
        return input.id;
      }
      const ref = await addDoc(collection(db, 'internetConnections'), { ...payload, createdAt: now });
      await writeAudit({ action: 'Conexão cadastrada', module: 'Internet', recordId: ref.id, recordLabel: payload.name, changeType: 'create' });
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, 'internetConnections');
    }
  };

  const createProviderTicket: DataContextValue['createProviderTicket'] = async (input) => {
    const now = new Date().toISOString();
    const actor = getActorMeta();
    const payload = stripUndefined({
      ...input,
      createdBy: actor.uid,
      createdAt: now,
      updatedAt: now,
    });
    try {
      const ref = await addDoc(collection(db, 'providerTickets'), payload);
      await addDoc(collection(db, 'providerTicketUpdates'), {
        ticketId: ref.id,
        updateDate: input.openedDate || todayInputDate(),
        updateTime: input.openedTime || nowTime24(),
        responsibleName: input.technicianName || actor.employeeName,
        note: `Protocolo aberto: ${input.reason}`,
        newStatus: input.status,
        createdBy: actor.uid,
        createdAt: now,
      });
      await writeAudit({
        action: `Chamado operadora (${input.protocol})`,
        module: 'Operadoras',
        recordId: ref.id,
        recordLabel: `${input.provider} · ${input.protocol}`,
        changeType: 'create',
      });
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'providerTickets');
    }
  };

  const addProviderTicketUpdate: DataContextValue['addProviderTicketUpdate'] = async (ticketId, note, newStatus) => {
    const now = new Date().toISOString();
    const actor = getActorMeta();
    const ticket = providerTickets.find((t) => t.id === ticketId);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'providerTickets', ticketId), {
        status: newStatus,
        updatedAt: now,
      });
      const updRef = doc(collection(db, 'providerTicketUpdates'));
      batch.set(updRef, {
        ticketId,
        updateDate: todayInputDate(),
        updateTime: nowTime24(),
        responsibleName: actor.employeeName,
        note: note.trim(),
        newStatus,
        createdBy: actor.uid,
        createdAt: now,
      });
      await batch.commit();

      await writeAudit({
        action: `Protocolo atualizado (${ticket?.protocol || ticketId})`,
        module: 'Operadoras',
        recordId: ticketId,
        recordLabel: ticket?.protocol || ticketId,
        changeType: 'status_change',
        previousValue: ticket?.status,
        newValue: newStatus,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'providerTicketUpdates');
    }
  };

  // ---------------- CREDENTIALS (ENCRYPTED) ----------------
  const saveCredential: DataContextValue['saveCredential'] = async (input) => {
    const now = new Date().toISOString();
    const actor = getActorMeta();
    const isUpdate = Boolean(input.id);

    let encryptedPassword = input.encryptedPassword;
    let iv = input.iv;
    if (typeof input.plainPassword === 'string' && input.plainPassword.length > 0) {
      const enc = await encryptSecret(input.plainPassword);
      encryptedPassword = enc.encryptedPassword;
      iv = enc.iv;
    }

    const payload = stripUndefined({
      name: (input.name || '').trim(),
      category: (input.category || 'Outros').trim(),
      subcategory: input.subcategory?.trim() || undefined,
      storeId: input.storeId || undefined,
      assetId: input.assetId || undefined,
      systemName: input.systemName?.trim() || undefined,
      username: input.username?.trim() || undefined,
      encryptedPassword,
      iv,
      ip: input.ip?.trim() || undefined,
      port: input.port?.trim() || undefined,
      url: input.url?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
      responsibleName: actor.employeeName,
      lastChangedAt: now,
      updatedAt: now,
    });

    try {
      if (isUpdate && input.id) {
        await updateDoc(doc(db, 'credentials', input.id), payload);
        await writeAudit({ action: 'Credencial atualizada', module: 'Senhas e Acessos', recordId: input.id, recordLabel: payload.name, changeType: 'update' });
        return input.id;
      }
      const ref = await addDoc(collection(db, 'credentials'), { ...payload, createdAt: now });
      await writeAudit({ action: 'Credencial cadastrada', module: 'Senhas e Acessos', recordId: ref.id, recordLabel: payload.name, changeType: 'create' });
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, 'credentials');
    }
  };

  const logCredentialView: DataContextValue['logCredentialView'] = async (cred) => {
    await writeAudit({
      action: 'Senha revelada/copiada',
      module: 'Senhas e Acessos',
      recordId: cred.id,
      recordLabel: cred.name,
      changeType: 'credential_view',
    });
  };

  // ---------------- EMPLOYEES & USERS ----------------
  const saveEmployee: DataContextValue['saveEmployee'] = async (input) => {
    const now = new Date().toISOString();
    const isUpdate = Boolean(input.id);
    const payload = stripUndefined({
      name: (input.name || '').trim(),
      roleTitle: (input.roleTitle || 'Técnico de Campo').trim(),
      phone: input.phone?.trim() || undefined,
      email: input.email?.trim() || undefined,
      department: input.department?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
      active: input.active ?? true,
      updatedAt: now,
    });
    try {
      if (isUpdate && input.id) {
        await updateDoc(doc(db, 'employees', input.id), payload);
        await writeAudit({ action: 'Funcionário atualizado', module: 'Funcionários', recordId: input.id, recordLabel: payload.name, changeType: 'update' });
        return input.id;
      }
      const ref = await addDoc(collection(db, 'employees'), { ...payload, createdAt: now });
      await writeAudit({ action: 'Funcionário cadastrado', module: 'Funcionários', recordId: ref.id, recordLabel: payload.name, changeType: 'create' });
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, 'employees');
    }
  };

  const saveUserInvite: DataContextValue['saveUserInvite'] = async (input) => {
    const now = new Date().toISOString();
    const emailKey = input.email.trim().toLowerCase();
    try {
      await setDoc(
        doc(db, 'userInvites', emailKey),
        stripUndefined({
          email: emailKey,
          displayName: input.displayName.trim(),
          role: input.role,
          employeeId: input.employeeId || undefined,
          active: input.active,
          permissions: input.permissions,
          createdAt: now,
          updatedAt: now,
        })
      );
      await writeAudit({
        action: 'Convite/Pré-cadastro de usuário salvo',
        module: 'Usuários',
        recordId: emailKey,
        recordLabel: `${input.displayName} (${emailKey})`,
        changeType: 'permission_change',
        newValue: JSON.stringify({ role: input.role, active: input.active }),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `userInvites/${emailKey}`);
    }
  };

  const deleteUserInvite: DataContextValue['deleteUserInvite'] = async (email) => {
    const emailKey = email.trim().toLowerCase();
    try {
      await deleteDoc(doc(db, 'userInvites', emailKey));
      await writeAudit({
        action: 'Convite de usuário removido',
        module: 'Usuários',
        recordId: emailKey,
        recordLabel: emailKey,
        changeType: 'archive',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `userInvites/${emailKey}`);
    }
  };

  const updateAppUser: DataContextValue['updateAppUser'] = async (id, input, previous) => {
    const now = new Date().toISOString();
    try {
      await updateDoc(
        doc(db, 'users', id),
        stripUndefined({
          uid: previous.uid,
          email: previous.email,
          displayName: input.displayName.trim(),
          role: input.role,
          employeeId: input.employeeId || undefined,
          active: input.active,
          permissions: input.permissions,
          createdAt: previous.createdAt,
          updatedAt: now,
        })
      );
      await writeAudit({
        action: 'Permissões de usuário atualizadas',
        module: 'Usuários',
        recordId: id,
        recordLabel: `${input.displayName} (${previous.email})`,
        changeType: 'permission_change',
        previousValue: JSON.stringify({ role: previous.role, active: previous.active }),
        newValue: JSON.stringify({ role: input.role, active: input.active }),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${id}`);
    }
  };

  const updateSettings: DataContextValue['updateSettings'] = async (input) => {
    const now = new Date().toISOString();
    const next = {
      appName: (input.appName || settings.appName).trim(),
      companyName: input.companyName !== undefined ? input.companyName.trim() : settings.companyName || '',
      recurrenceThresholdCount: Number(input.recurrenceThresholdCount ?? settings.recurrenceThresholdCount),
      recurrenceWindowDays: Number(input.recurrenceWindowDays ?? settings.recurrenceWindowDays),
      preventiveIntervalDays: Number(input.preventiveIntervalDays ?? settings.preventiveIntervalDays),
      osSequenceCounter: Number(input.osSequenceCounter ?? settings.osSequenceCounter),
      updatedAt: now,
    };
    try {
      await setDoc(doc(db, 'settings', 'app'), next);
      await writeAudit({
        action: 'Configurações do sistema atualizadas',
        module: 'Configurações',
        recordId: 'app',
        recordLabel: next.appName,
        changeType: 'update',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/app');
    }
  };

  // ---------------- IT PENDENCIES (KANBAN & HISTORY) ----------------
  const createPendingTask: DataContextValue['createPendingTask'] = async (input) => {
    const actor = getActorMeta();
    const now = new Date().toISOString();
    const payload = stripUndefined({
      storeId: input.storeId,
      category: input.category,
      title: input.title.trim(),
      description: input.description?.trim() || undefined,
      responsibleId: input.responsibleId || undefined,
      responsibleName: input.responsibleName.trim(),
      priority: input.priority,
      status: 'pending' as PendencyStatus,
      openedAt: now,
      dueDate: input.dueDate?.trim() || undefined,
      photoUrls: input.photoUrls && input.photoUrls.length > 0 ? input.photoUrls : undefined,
      createdBy: actor.uid,
      createdByName: actor.employeeName,
      createdAt: now,
      updatedAt: now,
    });

    try {
      const ref = await addDoc(collection(db, 'pendingTasks'), payload);
      await addDoc(
        collection(db, 'pendencyEvents'),
        stripUndefined({
          taskId: ref.id,
          storeId: input.storeId,
          eventType: 'created',
          toStatus: 'pending' as PendencyStatus,
          summary: `Pendência aberta por ${actor.employeeName} · Responsável: ${payload.responsibleName}`,
          note: payload.description?.slice(0, 300),
          actorUid: actor.uid,
          actorName: actor.employeeName,
          createdAt: now,
        })
      );
      await writeAudit({
        action: 'Pendência de TI aberta',
        module: 'Pendências de TI',
        recordId: ref.id,
        recordLabel: payload.title,
        changeType: 'create',
        newValue: JSON.stringify({
          storeId: payload.storeId,
          category: payload.category,
          priority: payload.priority,
          responsibleName: payload.responsibleName,
        }),
      });
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'pendingTasks');
    }
  };

  const updatePendingTask: DataContextValue['updatePendingTask'] = async (task, updates) => {
    const actor = getActorMeta();
    const now = new Date().toISOString();
    const nextResponsible = (updates.responsibleName ?? task.responsibleName).trim();
    const nextTitle = (updates.title ?? task.title).trim();
    const nextCategory = updates.category ?? task.category;
    const nextPriority = updates.priority ?? task.priority;
    const nextStoreId = updates.storeId ?? task.storeId;
    const nextDescription =
      updates.description !== undefined ? updates.description.trim() || undefined : task.description;
    const nextDueDate =
      updates.dueDate !== undefined ? updates.dueDate.trim() || undefined : task.dueDate;
    const nextPhotos =
      updates.photoUrls !== undefined
        ? updates.photoUrls.length > 0
          ? updates.photoUrls
          : undefined
        : task.photoUrls;

    const payload = stripUndefined({
      storeId: nextStoreId,
      category: nextCategory,
      title: nextTitle,
      description: nextDescription,
      responsibleId: updates.responsibleId !== undefined ? updates.responsibleId || undefined : task.responsibleId,
      responsibleName: nextResponsible,
      priority: nextPriority,
      status: task.status,
      openedAt: task.openedAt,
      dueDate: nextDueDate,
      photoUrls: nextPhotos,
      completedAt: task.completedAt,
      completedByUid: task.completedByUid,
      completedByName: task.completedByName,
      completionNotes: task.completionNotes,
      createdBy: task.createdBy,
      createdByName: task.createdByName,
      createdAt: task.createdAt,
      updatedAt: now,
    });

    try {
      await updateDoc(doc(db, 'pendingTasks', task.id), payload);
      const changedResponsible = nextResponsible !== task.responsibleName;
      const summaryParts: string[] = [];
      if (changedResponsible) summaryParts.push(`Responsável alterado para ${nextResponsible}`);
      if (nextPriority !== task.priority) {
        summaryParts.push(`Prioridade: ${PENDENCY_PRIORITY_LABELS[nextPriority]}`);
      }
      if (nextTitle !== task.title) summaryParts.push(`Título atualizado`);
      if (summaryParts.length === 0) summaryParts.push('Dados da pendência atualizados');

      await addDoc(
        collection(db, 'pendencyEvents'),
        stripUndefined({
          taskId: task.id,
          storeId: nextStoreId,
          eventType: changedResponsible ? 'assigned' : 'updated',
          summary: summaryParts.join(' · '),
          actorUid: actor.uid,
          actorName: actor.employeeName,
          createdAt: now,
        })
      );
      await writeAudit({
        action: 'Pendência de TI atualizada',
        module: 'Pendências de TI',
        recordId: task.id,
        recordLabel: nextTitle,
        changeType: 'update',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `pendingTasks/${task.id}`);
    }
  };

  const movePendingTaskColumn: DataContextValue['movePendingTaskColumn'] = async (task, targetColumn, note) => {
    const actor = getActorMeta();
    const now = new Date().toISOString();
    const nextStatus = normalizeTargetStatusForMove(task, targetColumn, Date.now());
    if (nextStatus === task.status && !note) return;

    try {
      await updateDoc(doc(db, 'pendingTasks', task.id), {
        status: nextStatus,
        updatedAt: now,
      });
      await addDoc(
        collection(db, 'pendencyEvents'),
        stripUndefined({
          taskId: task.id,
          storeId: task.storeId,
          eventType: 'status_change',
          fromStatus: task.status,
          toStatus: nextStatus,
          summary: `Movida de ${PENDENCY_STATUS_LABELS[task.status]} para ${PENDENCY_STATUS_LABELS[nextStatus]}`,
          note: note?.trim() || undefined,
          actorUid: actor.uid,
          actorName: actor.employeeName,
          createdAt: now,
        })
      );
      await writeAudit({
        action: `Pendência movida para ${PENDENCY_STATUS_LABELS[nextStatus]}`,
        module: 'Pendências de TI',
        recordId: task.id,
        recordLabel: task.title,
        changeType: 'status_change',
        previousValue: task.status,
        newValue: nextStatus,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `pendingTasks/${task.id}`);
    }
  };

  const completePendingTask: DataContextValue['completePendingTask'] = async (task, params) => {
    const actor = getActorMeta();
    const now = new Date().toISOString();
    const outcome = params?.outcome === 'cancelled' ? 'cancelled' : 'completed';
    const notes = params?.completionNotes?.trim() || undefined;

    try {
      await updateDoc(
        doc(db, 'pendingTasks', task.id),
        stripUndefined({
          status: outcome,
          completedAt: now,
          completedByUid: actor.uid,
          completedByName: actor.employeeName,
          completionNotes: notes,
          updatedAt: now,
        })
      );
      await addDoc(
        collection(db, 'pendencyEvents'),
        stripUndefined({
          taskId: task.id,
          storeId: task.storeId,
          eventType: outcome,
          fromStatus: task.status,
          toStatus: outcome,
          summary:
            outcome === 'completed'
              ? `Concluída por ${actor.employeeName}`
              : `Cancelada por ${actor.employeeName}`,
          note: notes,
          actorUid: actor.uid,
          actorName: actor.employeeName,
          createdAt: now,
        })
      );
      await writeAudit({
        action: outcome === 'completed' ? 'Pendência de TI concluída' : 'Pendência de TI cancelada',
        module: 'Pendências de TI',
        recordId: task.id,
        recordLabel: task.title,
        changeType: 'status_change',
        previousValue: task.status,
        newValue: outcome,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `pendingTasks/${task.id}`);
    }
  };

  return (
    <DataContext.Provider
      value={{
        loadingData,
        hasPendingSync,
        settings,
        stores,
        categories,
        subcategories,
        equipmentModels,
        assets,
        serviceOrders,
        assetHistory,
        replacements,
        inventoryItems,
        inventoryMovements,
        procedures,
        procedureVersions,
        internetConnections,
        providerTickets,
        providerTicketUpdates,
        credentials,
        employees,
        users,
        userInvites,
        auditLogs,
        pendingTasks,
        pendencyEvents,
        saveStore,
        saveCategory,
        saveSubcategory,
        saveEquipmentModel,
        saveAsset,
        createServiceOrder,
        updateServiceOrder,
        registerReplacement,
        saveInventoryItem,
        recordInventoryMovement,
        saveProcedure,
        saveInternetConnection,
        createProviderTicket,
        addProviderTicketUpdate,
        saveCredential,
        logCredentialView,
        saveEmployee,
        saveUserInvite,
        deleteUserInvite,
        updateAppUser,
        updateSettings,
        createPendingTask,
        updatePendingTask,
        movePendingTaskColumn,
        completePendingTask,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData deve ser utilizado dentro de DataProvider');
  return ctx;
}
