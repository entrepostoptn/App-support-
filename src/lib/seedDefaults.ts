import { doc, getDoc, getDocs, collection, writeBatch } from 'firebase/firestore';
import { db } from './firebase';

const IMG_COMPUTADORES = '/src/assets/images/cat_computadores_1796131140966.jpg';
const IMG_IMPRESSORAS = '/src/assets/images/cat_impressoras_1796131141685.jpg';
const IMG_REDE = '/src/assets/images/cat_rede_1796131143110.jpg';
const IMG_CFTV = '/src/assets/images/cat_cftv_1796131141838.jpg';
const IMG_BALANCAS = '/src/assets/images/cat_balancas_1796131143165.jpg';
const IMG_NOBREAKS = '/src/assets/images/cat_nobreaks_1796131143462.jpg';

interface InitialCategorySeed {
  id: string;
  name: string;
  slug: string;
  iconKey: string;
  imageUrl?: string;
  order: number;
  applicableFields: string[];
  subcategories: string[];
}

export const INITIAL_CATEGORIES_SEED: InitialCategorySeed[] = [
  {
    id: 'cat-computadores',
    name: 'Computadores',
    slug: 'computadores',
    iconKey: 'monitor-cpu',
    imageUrl: IMG_COMPUTADORES,
    order: 1,
    applicableFields: ['serialNumber', 'assetTag', 'station', 'ip', 'acquiredAt'],
    subcategories: ['Gabinete', 'Computador completo', 'Servidor', 'Mini PC'],
  },
  {
    id: 'cat-monitores',
    name: 'Monitores',
    slug: 'monitores',
    iconKey: 'monitor',
    imageUrl: IMG_NOBREAKS,
    order: 2,
    applicableFields: ['serialNumber', 'assetTag', 'station', 'acquiredAt'],
    subcategories: ['Monitor de caixa', 'Monitor administrativo', 'Outros'],
  },
  {
    id: 'cat-impressoras',
    name: 'Impressoras',
    slug: 'impressoras',
    iconKey: 'printer',
    imageUrl: IMG_IMPRESSORAS,
    order: 3,
    applicableFields: ['serialNumber', 'assetTag', 'station', 'ip', 'acquiredAt'],
    subcategories: ['Epson TM-T20X', 'Impressora térmica de cupom', 'L42 Pro', 'Impressora administrativa', 'Outras impressoras'],
  },
  {
    id: 'cat-leitores',
    name: 'Leitores',
    slug: 'leitores',
    iconKey: 'scan-barcode',
    imageUrl: IMG_BALANCAS,
    order: 4,
    applicableFields: ['serialNumber', 'assetTag', 'station'],
    subcategories: ['Leitor de mesa', 'Leitor portátil', 'Outros'],
  },
  {
    id: 'cat-balancas',
    name: 'Balanças',
    slug: 'balancas',
    iconKey: 'scale',
    imageUrl: IMG_BALANCAS,
    order: 5,
    applicableFields: ['serialNumber', 'assetTag', 'ip', 'acquiredAt'],
    subcategories: ['Prix 5 Plus', 'Outros modelos'],
  },
  {
    id: 'cat-rede',
    name: 'Rede',
    slug: 'rede',
    iconKey: 'network',
    imageUrl: IMG_REDE,
    order: 6,
    applicableFields: ['serialNumber', 'assetTag', 'ip', 'acquiredAt'],
    subcategories: ['Modem', 'Roteador', 'Switch', 'Access Point', 'Outros'],
  },
  {
    id: 'cat-cftv',
    name: 'CFTV',
    slug: 'cftv',
    iconKey: 'cctv',
    imageUrl: IMG_CFTV,
    order: 7,
    applicableFields: ['serialNumber', 'assetTag', 'ip', 'acquiredAt'],
    subcategories: ['Câmera', 'DVR', 'NVR', 'Outros'],
  },
  {
    id: 'cat-nobreaks',
    name: 'Nobreaks',
    slug: 'nobreaks',
    iconKey: 'battery-charging',
    imageUrl: IMG_NOBREAKS,
    order: 8,
    applicableFields: ['serialNumber', 'assetTag', 'station', 'acquiredAt'],
    subcategories: ['Nobreak de caixa', 'Nobreak de servidor', 'Outros'],
  },
  {
    id: 'cat-perifericos',
    name: 'Periféricos',
    slug: 'perifericos',
    iconKey: 'keyboard',
    order: 9,
    applicableFields: ['station'],
    subcategories: ['Teclado', 'Mouse', 'Outros'],
  },
];

export async function ensureSystemDefaultsSeeded(isAdminUser: boolean): Promise<void> {
  if (!isAdminUser) return;
  const now = new Date().toISOString();

  // 1. Ensure settings/app exists
  const settingsRef = doc(db, 'settings', 'app');
  const settingsSnap = await getDoc(settingsRef);
  if (!settingsSnap.exists()) {
    const batch = writeBatch(db);
    batch.set(settingsRef, {
      appName: 'TechField – Gestão Técnica',
      companyName: '',
      recurrenceThresholdCount: 3,
      recurrenceWindowDays: 90,
      preventiveIntervalDays: 90,
      osSequenceCounter: 0,
      updatedAt: now,
    });
    await batch.commit();
  }

  // 2. Seed default structural equipment categories/subcategories only if categories collection is empty
  const catSnap = await getDocs(collection(db, 'categories'));
  if (catSnap.empty) {
    const batch = writeBatch(db);
    for (const cat of INITIAL_CATEGORIES_SEED) {
      const catDocRef = doc(db, 'categories', cat.id);
      batch.set(catDocRef, {
        name: cat.name,
        slug: cat.slug,
        iconKey: cat.iconKey,
        ...(cat.imageUrl ? { imageUrl: cat.imageUrl } : {}),
        order: cat.order,
        active: true,
        applicableFields: cat.applicableFields,
        createdAt: now,
        updatedAt: now,
      });

      cat.subcategories.forEach((subName, idx) => {
        const subId = `${cat.id}-sub-${idx + 1}`;
        const subRef = doc(db, 'subcategories', subId);
        batch.set(subRef, {
          categoryId: cat.id,
          name: subName,
          order: idx + 1,
          active: true,
          createdAt: now,
          updatedAt: now,
        });
      });
    }
    await batch.commit();
  }
}
