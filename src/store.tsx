import { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  query,
  where,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import { Product, Invoice, AppSettings } from './types';
import {
  auth,
  db,
  OperationType,
  handleFirestoreError,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import {
  isValidTelegramBotToken,
  sendTelegramBackup,
  sendTelegramDailyAlert,
} from './utils/telegram';

const PRODUCTS_KEY = 'cassava_products';
const INVOICES_KEY = 'cassava_invoices';
const SETTINGS_KEY = 'cassava_settings';

export const defaultProducts: Product[] = [
  { id: '1', name: 'ដំឡូងមីស្រស់ (Fresh Cassava)', unitPrice: 260 },
  { id: '2', name: 'ចំណិតដំឡូងមីក្រៀម (Dried Cassava Chips)', unitPrice: 580 },
  { id: '3', name: 'ម្សៅដំឡូងមីកែច្នៃ (Processed Cassava Flour)', unitPrice: 1850 },
  { id: '4', name: 'ដើមពូជដំឡូងមី KU50 / 81 (Cassava Stems)', unitPrice: 80 },
];

export const defaultSettings: AppSettings = {
  themeColor: 'emerald',
  defaultCurrency: 'KHR',
  exchangeRate: 4100,
  defaultUnit: 'kg',
  companyNameKhmer: 'ដេប៉ូ ចែម៉ាប់',
  companyNameEnglish: 'CHEY MAB PRODUCE WEIGHBRIDGE DEPOT',
  companyTagline: 'មានទទួលទិញ: ស្រូវ ដំឡូងមីស្រស់ និងស្ងួត',
  companyAddressKhmer: 'ភូមិព្រៃក្រឡាញ់ ឃុំស្រែណូយ ស្រុកវ៉ារិន ខេត្តសៀមរាប',
  companyPhone: '097 28 32 796',
  companyPhoneSecondary: '066 551 286',
  sellerName: 'តុលា (Tola)',
  weighMasterName: 'តុលា (Tola)',
  cashierName: 'ចែម៉ាប់ (Chey Mab)',
  bankName: 'ABA Bank',
  bankAccountName: 'CHEY MAB DEPOT',
  bankAccountNumber: '001 888 999',
  showStamp: true,
  stampText: 'Paid.',
  invoiceTemplate: 'pro',
  tableStyle: 'modern-inline',
  invoiceLanguage: 'both',
  telegramBotToken: '',
  telegramChatId: '',
  telegramBackupTopicId: '',
  telegramDailyAlertTopicId: '',
  dailyAlertEnabled: true,
  dailyAlertTime: '19:00',
  customQrPayload: '',
};

export const sampleInvoices: Invoice[] = [
  {
    id: 'demo-inv-001',
    invoiceNumber: 'INV-2026-0920',
    customerName: 'អតិថិជនទូទៅ (Customer)',
    customerPhone: '012 876 543',
    customerAddress: 'ស្រុកវ៉ារិន ខេត្តសៀមរាប',
    truckPlateNumber: 'សៀមរាប 3B-2680',
    driverName: 'តុលា (Tola)',
    date: '2026-09-20',
    time: '09:45 AM',
    items: [
      {
        id: 'item-1',
        productId: '1',
        productName: 'ដំឡូងមីស្រស់ (Fresh Cassava Root)',
        description: 'ដំឡូងមីស្រស់កាត់កងសំណើម និងដីតាមរូបមន្តស្ដង់ដារ',
        quantity: 1593,
        unitPrice: 320,
        total: 509760,
      },
      {
        id: 'item-2',
        productId: '3',
        productName: 'ថ្លៃសេវាលើកដាក់ & ថ្លឹងរថយន្ត (Weighbridge & Handling Fee)',
        description: 'សេវាជញ្ជីងអេឡិចត្រូនិច និងពលកម្មលើកដាក់',
        quantity: 1,
        unitPrice: 15000,
        total: 15000,
      }
    ],
    weighbridge: {
      grossWeight: 2680,
      tareWeight: 910,
      netWeight: 1770,
      deductionFactor: 0.90,
      deductionWeight: 177,
      payableWeight: 1593,
      pricePerKg: 320,
    },
    totalAmount: 524760,
    depositAmount: 0,
    remainingAmount: 524760,
    paymentMethod: 'cash',
    paymentStatus: 'paid',
    notes: 'ទម្ងន់ទូទាត់ជាក់ស្តែង = (2680 - 910) x 0.90 = 1593 Kg x 320៛ = 509,760៛ + សេវា 15,000៛',
    currency: 'KHR',
    unit: 'kg',
    exchangeRate: 4100,
    templateStyle: 'pro',
  },
  {
    id: 'demo-inv-002',
    invoiceNumber: 'INV-2025-0002',
    customerName: 'រោងចក្រម្សៅដំឡូងមី ខេត្តត្បូងឃ្មុំ (Tbong Khmum Flour Mill)',
    customerPhone: '088 998 776',
    customerAddress: 'ស្រុកមេមត់ ខេត្តត្បូងឃ្មុំ',
    truckPlateNumber: 'ភ្នំពេញ 3E-2244',
    driverName: 'កែវ សម្បត្តិ (Keo Sambath)',
    date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
    time: '02:15 PM',
    items: [
      {
        id: 'item-2',
        productId: '2',
        productName: 'ចំណិតដំឡូងមីក្រៀម (Dried Cassava Chips)',
        quantity: 35.0,
        unitPrice: 580000,
        total: 20300000,
      }
    ],
    totalAmount: 20300000,
    depositAmount: 5000000,
    remainingAmount: 15300000,
    paymentMethod: 'transfer',
    paymentStatus: 'paid',
    notes: 'ទំនិញដឹកជញ្ជូនចូលរោងចក្រ ផ្ទេរប្រាក់តាមគណនី ABA Bank។',
    currency: 'KHR',
    unit: 'ton',
    exchangeRate: 4100,
    templateStyle: 'pro',
  }
];

interface StoreContextType {
  products: Product[];
  invoices: Invoice[];
  settings: AppSettings;
  user: User | null;
  authReady: boolean;
  profileReady: boolean;
  cloudSyncing: boolean;
  authLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  syncLocalToCloud: () => Promise<void>;
  addProduct: (product: Omit<Product, 'id'>) => void;
  updateProduct: (product: Product) => void;
  deleteProduct: (id: string) => void;
  addInvoice: (invoice: Omit<Invoice, 'id' | 'invoiceNumber'>) => Invoice;
  updateInvoice: (invoice: Invoice) => void;
  deleteInvoice: (id: string) => void;
  updateSettings: (newSettings: Partial<AppSettings>) => void;
  resetToSampleData: () => void;
  restoreFromBackup: (data: { invoices?: Invoice[]; products?: Product[]; settings?: Partial<AppSettings> }) => void;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

function safeGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    console.warn('localStorage getItem failed', e);
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    console.warn('localStorage setItem failed', e);
  }
}

function sanitizeId(raw: string): string {
  const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_\-]/g, '-');
  return (cleaned || Date.now().toString()).slice(0, 128);
}

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').slice(0, maxLen);
}

function buildProductPayload(product: Product, ownerId: string) {
  return {
    id: sanitizeId(product.id),
    ownerId,
    name: clampStr(product.name || 'Product', 200),
    unitPrice: Math.max(0, Number(product.unitPrice) || 0),
  };
}

function buildInvoicePayload(inv: Invoice, ownerId: string) {
  const safeItems = (Array.isArray(inv.items) && inv.items.length > 0
    ? inv.items
    : [{ id: 'item-1', productId: '1', productName: 'Item', quantity: 1, unitPrice: 0, total: 0 }]
  )
    .slice(0, 50)
    .map((it, idx) => {
      const itemObj: Record<string, unknown> = {
        id: sanitizeId(it.id || `item-${idx + 1}`),
        productId: clampStr(it.productId || '1', 128),
        productName: clampStr(it.productName || 'Item', 200),
        quantity: Number(it.quantity) || 0,
        unitPrice: Number(it.unitPrice) || 0,
        total: Number(it.total) || 0,
      };
      if (it.description !== undefined && it.description !== null && it.description !== '') {
        itemObj.description = clampStr(it.description, 500);
      }
      return itemObj;
    });

  const payload: Record<string, unknown> = {
    id: sanitizeId(inv.id),
    ownerId,
    invoiceNumber: clampStr(inv.invoiceNumber || 'INV-0001', 64),
    customerName: clampStr(inv.customerName || '', 200),
    date: clampStr(inv.date || new Date().toISOString().split('T')[0], 32),
    items: safeItems,
    totalAmount: Math.max(0, Number(inv.totalAmount) || 0),
    currency: inv.currency === 'USD' ? 'USD' : 'KHR',
    unit: inv.unit === 'ton' ? 'ton' : 'kg',
    exchangeRate: Math.max(0, Number(inv.exchangeRate) || 4100),
  };

  if (inv.customerPhone) payload.customerPhone = clampStr(inv.customerPhone, 64);
  if (inv.customerAddress) payload.customerAddress = clampStr(inv.customerAddress, 300);
  if (inv.truckPlateNumber) payload.truckPlateNumber = clampStr(inv.truckPlateNumber, 64);
  if (inv.driverName) payload.driverName = clampStr(inv.driverName, 120);
  if (inv.time) payload.time = clampStr(inv.time, 32);
  if (typeof inv.depositAmount === 'number' && !isNaN(inv.depositAmount)) {
    payload.depositAmount = inv.depositAmount;
  }
  if (typeof inv.remainingAmount === 'number' && !isNaN(inv.remainingAmount)) {
    payload.remainingAmount = inv.remainingAmount;
  }
  if (inv.paymentMethod && ['cash', 'transfer', 'credit'].includes(inv.paymentMethod)) {
    payload.paymentMethod = inv.paymentMethod;
  }
  if (inv.paymentStatus && ['paid', 'partial', 'pending'].includes(inv.paymentStatus)) {
    payload.paymentStatus = inv.paymentStatus;
  }
  if (inv.notes) payload.notes = clampStr(inv.notes, 1000);
  if (inv.templateStyle) payload.templateStyle = clampStr(inv.templateStyle, 32);
  if (inv.tableStyle) payload.tableStyle = clampStr(inv.tableStyle, 32);
  if (inv.invoiceLanguage && ['khmer', 'english', 'both'].includes(inv.invoiceLanguage)) {
    payload.invoiceLanguage = inv.invoiceLanguage;
  }
  if (inv.weighbridge && typeof inv.weighbridge === 'object') {
    payload.weighbridge = {
      grossWeight: Number(inv.weighbridge.grossWeight) || 0,
      tareWeight: Number(inv.weighbridge.tareWeight) || 0,
      netWeight: Number(inv.weighbridge.netWeight) || 0,
      deductionFactor: Number(inv.weighbridge.deductionFactor) || 0,
      deductionWeight: Number(inv.weighbridge.deductionWeight) || 0,
      payableWeight: Number(inv.weighbridge.payableWeight) || 0,
      ...(typeof inv.weighbridge.deductionPercent === 'number'
        ? { deductionPercent: inv.weighbridge.deductionPercent }
        : {}),
      ...(typeof inv.weighbridge.pricePerKg === 'number'
        ? { pricePerKg: inv.weighbridge.pricePerKg }
        : {}),
    };
  }

  return payload;
}

function buildSettingsPayload(s: AppSettings, ownerId: string) {
  const payload: Record<string, unknown> = {
    ownerId,
    themeColor: clampStr(s.themeColor || 'emerald', 32),
    defaultCurrency: s.defaultCurrency === 'USD' ? 'USD' : 'KHR',
    exchangeRate: Math.max(0, Number(s.exchangeRate) || 0),
    defaultUnit: s.defaultUnit === 'ton' ? 'ton' : 'kg',
    companyNameKhmer: clampStr(s.companyNameKhmer ?? '', 200),
    companyNameEnglish: clampStr(s.companyNameEnglish ?? '', 200),
    sellerName: clampStr(s.sellerName ?? '', 120),
  };

  if (s.companyTagline !== undefined) payload.companyTagline = clampStr(s.companyTagline, 300);
  if (s.companyAddressKhmer !== undefined) payload.companyAddressKhmer = clampStr(s.companyAddressKhmer, 300);
  if (s.companyPhone !== undefined) payload.companyPhone = clampStr(s.companyPhone, 64);
  if (s.companyPhoneSecondary !== undefined) payload.companyPhoneSecondary = clampStr(s.companyPhoneSecondary, 64);
  if (s.weighMasterName !== undefined) payload.weighMasterName = clampStr(s.weighMasterName, 120);
  if (s.cashierName !== undefined) payload.cashierName = clampStr(s.cashierName, 120);
  if (s.bankName !== undefined) payload.bankName = clampStr(s.bankName, 120);
  if (s.bankAccountName !== undefined) payload.bankAccountName = clampStr(s.bankAccountName, 120);
  if (s.bankAccountNumber !== undefined) payload.bankAccountNumber = clampStr(s.bankAccountNumber, 64);
  if (typeof s.showStamp === 'boolean') payload.showStamp = s.showStamp;
  if (s.stampText !== undefined) payload.stampText = clampStr(s.stampText, 120);
  if (s.invoiceTemplate !== undefined) payload.invoiceTemplate = clampStr(s.invoiceTemplate, 32);
  if (s.tableStyle !== undefined) payload.tableStyle = clampStr(s.tableStyle, 32);
  if (s.invoiceLanguage && ['khmer', 'english', 'both'].includes(s.invoiceLanguage)) {
    payload.invoiceLanguage = s.invoiceLanguage;
  }
  if (s.telegramBotToken !== undefined) payload.telegramBotToken = clampStr(s.telegramBotToken, 256);
  if (s.telegramChatId !== undefined) payload.telegramChatId = clampStr(s.telegramChatId, 128);
  if (s.telegramBackupTopicId !== undefined) payload.telegramBackupTopicId = clampStr(s.telegramBackupTopicId, 64);
  if (s.telegramDailyAlertTopicId !== undefined) payload.telegramDailyAlertTopicId = clampStr(s.telegramDailyAlertTopicId, 64);
  if (typeof s.dailyAlertEnabled === 'boolean') payload.dailyAlertEnabled = s.dailyAlertEnabled;
  if (s.dailyAlertTime !== undefined) payload.dailyAlertTime = clampStr(s.dailyAlertTime, 16);
  if (s.customQrPayload !== undefined) payload.customQrPayload = clampStr(s.customQrPayload, 1000);

  return payload;
}

function loadLocalProducts(): Product[] {
  const saved = safeGetItem(PRODUCTS_KEY);
  if (!saved) return defaultProducts;
  try {
    return JSON.parse(saved);
  } catch {
    return defaultProducts;
  }
}

function loadLocalInvoices(): Invoice[] {
  const saved = safeGetItem(INVOICES_KEY);
  if (!saved) return sampleInvoices;
  try {
    const parsed: Invoice[] = JSON.parse(saved);
    if (Array.isArray(parsed)) {
      return parsed.map((inv) => {
        if (inv.id === 'demo-inv-001') {
          const sample = sampleInvoices.find((s) => s.id === 'demo-inv-001');
          return sample || inv;
        }
        return inv;
      });
    }
    return sampleInvoices;
  } catch {
    return sampleInvoices;
  }
}

function loadLocalSettings(): AppSettings {
  const saved = safeGetItem(SETTINGS_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      return {
        ...defaultSettings,
        ...parsed,
        invoiceTemplate: parsed.invoiceTemplate === 'slip' ? 'slip' : 'pro',
        companyTagline: parsed.companyTagline || defaultSettings.companyTagline,
        companyPhoneSecondary: parsed.companyPhoneSecondary || defaultSettings.companyPhoneSecondary,
      };
    } catch {
      return defaultSettings;
    }
  }
  return defaultSettings;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileReadyUid, setProfileReadyUid] = useState<string | null>(null);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const reportFirestoreError = (
    error: unknown,
    operationType: OperationType,
    path: string | null
  ) => {
    try {
      handleFirestoreError(error, operationType, path);
    } catch (wrapped) {
      setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
    }
  };

  const [products, setProducts] = useState<Product[]>(loadLocalProducts);
  const [invoices, setInvoices] = useState<Invoice[]>(loadLocalInvoices);
  const [settings, setSettings] = useState<AppSettings>(loadLocalSettings);

  const settingsSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setProfileReadyUid(null);
        // Restore local storage state when signed out
        setProducts(loadLocalProducts());
        setInvoices(loadLocalInvoices());
        setSettings(loadLocalSettings());
        return;
      }

      const uid = firebaseUser.uid;
      setCloudSyncing(true);
      const userPath = `users/${uid}`;
      const userRef = doc(db, 'users', uid);

      try {
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          // First-time sign-in for this individual user: atomically initialize profile, settings, and default products
          const batch = writeBatch(db);
          const profilePayload: Record<string, unknown> = {
            uid,
            displayName: clampStr(firebaseUser.displayName || firebaseUser.email || 'User', 120),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (firebaseUser.photoURL) {
            profilePayload.photoURL = clampStr(firebaseUser.photoURL, 500);
          }
          batch.set(userRef, profilePayload);

          const settingsRef = doc(db, 'users', uid, 'settings', 'app');
          batch.set(settingsRef, {
            ...buildSettingsPayload(defaultSettings, uid),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          defaultProducts.forEach((prod) => {
            const prodRef = doc(db, 'users', uid, 'products', sanitizeId(prod.id));
            batch.set(prodRef, {
              ...buildProductPayload(prod, uid),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          });

          await batch.commit();
        } else {
          // Update profile metadata cleanly if needed
          const updatePayload: Record<string, unknown> = {
            displayName: clampStr(firebaseUser.displayName || firebaseUser.email || 'User', 120),
            updatedAt: serverTimestamp(),
          };
          if (firebaseUser.photoURL) {
            updatePayload.photoURL = clampStr(firebaseUser.photoURL, 500);
          }
          await updateDoc(userRef, updatePayload);
        }

        setProfileReadyUid(uid);
      } catch (error) {
        reportFirestoreError(error, OperationType.WRITE, userPath);
      } finally {
        setCloudSyncing(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Real-time Firestore listeners scoped strictly to the signed-in individual user
  useEffect(() => {
    if (!authReady || !user || profileReadyUid !== user.uid) return;
    const uid = user.uid;

    // 1. Settings listener
    const settingsPath = `users/${uid}/settings/app`;
    const unsubSettings = onSnapshot(
      doc(db, 'users', uid, 'settings', 'app'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<AppSettings>;
          setSettings({
            ...defaultSettings,
            ...data,
            invoiceTemplate: data.invoiceTemplate === 'slip' ? 'slip' : 'pro',
          });
        }
      },
      (error) => {
        reportFirestoreError(error, OperationType.GET, settingsPath);
      }
    );

    // 2. Products listener
    const productsPath = `users/${uid}/products`;
    const productsQuery = query(
      collection(db, 'users', uid, 'products'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubProducts = onSnapshot(
      productsQuery,
      (snap) => {
        const list: Product[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || ''),
            unitPrice: Number(data.unitPrice) || 0,
          };
        });
        setProducts(list);
      },
      (error) => {
        reportFirestoreError(error, OperationType.LIST, productsPath);
      }
    );

    // 3. Invoices listener
    const invoicesPath = `users/${uid}/invoices`;
    const invoicesQuery = query(
      collection(db, 'users', uid, 'invoices'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const unsubInvoices = onSnapshot(
      invoicesQuery,
      (snap) => {
        const list: Invoice[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            invoiceNumber: String(data.invoiceNumber || ''),
            customerName: String(data.customerName || ''),
            customerPhone: data.customerPhone,
            customerAddress: data.customerAddress,
            truckPlateNumber: data.truckPlateNumber,
            driverName: data.driverName,
            date: String(data.date || ''),
            time: data.time,
            items: Array.isArray(data.items) ? data.items : [],
            totalAmount: Number(data.totalAmount) || 0,
            depositAmount: data.depositAmount,
            remainingAmount: data.remainingAmount,
            paymentMethod: data.paymentMethod,
            paymentStatus: data.paymentStatus,
            notes: data.notes,
            currency: data.currency === 'USD' ? 'USD' : 'KHR',
            unit: data.unit === 'ton' ? 'ton' : 'kg',
            exchangeRate: Number(data.exchangeRate) || 4100,
            templateStyle: data.templateStyle,
            tableStyle: data.tableStyle,
            invoiceLanguage: data.invoiceLanguage,
            weighbridge: data.weighbridge,
          };
        });
        list.sort((a, b) => (b.id > a.id ? 1 : -1));
        setInvoices(list);
      },
      (error) => {
        reportFirestoreError(error, OperationType.LIST, invoicesPath);
      }
    );

    return () => {
      unsubSettings();
      unsubProducts();
      unsubInvoices();
    };
  }, [authReady, user, profileReadyUid]);

  // Persist to localStorage only when signed out, and always keep theme attribute updated
  useEffect(() => {
    if (!user) {
      safeSetItem(PRODUCTS_KEY, JSON.stringify(products));
    }
  }, [products, user]);

  useEffect(() => {
    if (!user) {
      safeSetItem(INVOICES_KEY, JSON.stringify(invoices));
    }
  }, [invoices, user]);

  useEffect(() => {
    if (!user) {
      safeSetItem(SETTINGS_KEY, JSON.stringify(settings));
    }
    document.documentElement.setAttribute('data-theme', settings.themeColor || 'emerald');
  }, [settings, user]);

  // Automated Daily Alert Scheduler
  useEffect(() => {
    if (
      !isValidTelegramBotToken(settings.telegramBotToken) ||
      !settings.telegramChatId?.trim() ||
      !settings.dailyAlertEnabled
    ) {
      return;
    }

    const checkAndSendDailyAlert = async () => {
      const targetTime = settings.dailyAlertTime || '19:00';
      const now = new Date();
      const currentHours = String(now.getHours()).padStart(2, '0');
      const currentMinutes = String(now.getMinutes()).padStart(2, '0');
      const currentTimeStr = `${currentHours}:${currentMinutes}`;

      if (currentTimeStr === targetTime) {
        const todayStr = now.toISOString().split('T')[0];
        const lastSentKey = `daily_alert_sent_${todayStr}`;
        const alreadySent = safeGetItem(lastSentKey);

        if (!alreadySent) {
          try {
            const todayInvoices = invoices.filter((inv) => inv.date === todayStr);
            const totalInvoices = todayInvoices.length;
            let totalTonnage = 0;
            let totalRevenue = 0;
            todayInvoices.forEach((inv) => {
              totalRevenue += inv.totalAmount || 0;
              inv.items.forEach((item) => {
                const qty = Number(item.quantity) || 0;
                totalTonnage += inv.unit === 'ton' ? qty : qty / 1000;
              });
            });

            const data = await sendTelegramDailyAlert({
              botToken: settings.telegramBotToken,
              chatId: settings.telegramChatId,
              messageThreadId: settings.telegramDailyAlertTopicId || settings.telegramBackupTopicId,
              summary: {
                date: todayStr,
                totalInvoices,
                totalTonnage,
                totalRevenue,
              },
            });
            if (data.success) {
              safeSetItem(lastSentKey, 'true');
            } else if (data.error) {
              console.warn('Automated Daily Alert notice:', data.error);
            }
          } catch (err) {
            console.warn('Automated Daily Alert notice:', err);
          }
        }
      }
    };

    const interval = setInterval(checkAndSendDailyAlert, 30000);
    return () => clearInterval(interval);
  }, [
    settings.telegramBotToken,
    settings.telegramChatId,
    settings.dailyAlertEnabled,
    settings.dailyAlertTime,
    settings.telegramDailyAlertTopicId,
    settings.telegramBackupTopicId,
    invoices,
  ]);

  // Automated Daily Backup Scheduler
  useEffect(() => {
    if (
      !user ||
      profileReadyUid !== user.uid ||
      !isValidTelegramBotToken(settings.telegramBotToken) ||
      !settings.telegramChatId?.trim()
    ) {
      return;
    }

    const checkAndRunAutoBackup = async () => {
      const now = new Date();
      const todayStr = now.toISOString().split('T')[0];
      const lastBackupKey = `auto_backup_sent_${todayStr}`;
      const alreadyBackedUp = safeGetItem(lastBackupKey);

      if (!alreadyBackedUp && now.getHours() >= 0) {
        try {
          const backupData = {
            invoices,
            products,
            settings,
            exportedAt: now.toISOString(),
          };
          const backupFileName = `cassava-depot-backup-${todayStr}.json`;

          const data = await sendTelegramBackup({
            botToken: settings.telegramBotToken,
            chatId: settings.telegramChatId,
            messageThreadId: settings.telegramBackupTopicId,
            backupData,
            backupFileName,
          });
          if (data.success) {
            safeSetItem(lastBackupKey, 'true');
          } else if (data.error) {
            console.warn('Automated Daily Backup notice:', data.error);
          }
        } catch (err) {
          console.warn('Automated Daily Backup notice:', err);
        }
      }
    };

    // Debounce 5s so typing in Settings does not fire mid-edit
    const initialTimer = setTimeout(checkAndRunAutoBackup, 5000);
    const interval = setInterval(checkAndRunAutoBackup, 3600000);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [
    user,
    profileReadyUid,
    settings.telegramBotToken,
    settings.telegramChatId,
    settings.telegramBackupTopicId,
    invoices,
    products,
    settings,
  ]);

  const clearAuthError = () => setAuthError(null);

  const loginWithGoogle = async () => {
    if (authLoading) return;
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('ការចូលគណនីត្រូវបានបោះបង់ (Sign-in popup was closed). សូមចុចចូលម្តងទៀតដើម្បីបន្ត។');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('កម្មវិធីរុករកបានបិទផ្ទាំង Popup (Popup blocked). សូមអនុញ្ញាត Popup រួចសាកល្បងម្តងទៀត។');
      } else if (code === 'auth/network-request-failed') {
        setAuthError('មានបញ្ហាការតភ្ជាប់អ៊ីនធឺណិត (Network error). សូមពិនិត្យអ៊ីនធឺណិតរបស់អ្នក។');
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setAuthError(
          `Domain (${host}) មិនទាន់ត្រូវបានអនុញ្ញាតនៅក្នុង Firebase Console ទេ។ សូមបន្ថែម "${host}" ទៅក្នុង Firebase Authentication → Settings → Authorized domains។`
        );
      } else {
        setAuthError(err?.message || 'Google sign-in failed. Please try again.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const logout = async () => {
    setAuthError(null);
    if (settingsSyncTimerRef.current) {
      clearTimeout(settingsSyncTimerRef.current);
    }
    await signOutUser();
  };

  const upsertCloudData = async (
    uid: string,
    nextInvoices?: Invoice[],
    nextProducts?: Product[],
    nextSettings?: AppSettings
  ) => {
    const existingProdIds = new Set(products.map((p) => sanitizeId(p.id)));
    const existingInvIds = new Set(invoices.map((i) => sanitizeId(i.id)));
    const batch = writeBatch(db);

    if (nextSettings) {
      const settingsRef = doc(db, 'users', uid, 'settings', 'app');
      const settingsSnap = await getDoc(settingsRef);
      const settPayload = buildSettingsPayload(nextSettings, uid);
      if (settingsSnap.exists()) {
        delete settPayload.ownerId;
        batch.update(settingsRef, {
          ...settPayload,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(settingsRef, {
          ...settPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    if (nextProducts) {
      nextProducts.slice(0, 50).forEach((prod) => {
        const pid = sanitizeId(prod.id);
        const prodRef = doc(db, 'users', uid, 'products', pid);
        if (existingProdIds.has(pid)) {
          batch.update(prodRef, {
            name: clampStr(prod.name || 'Product', 200),
            unitPrice: Math.max(0, Number(prod.unitPrice) || 0),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(prodRef, {
            ...buildProductPayload({ ...prod, id: pid }, uid),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      });
    }

    if (nextInvoices) {
      nextInvoices.slice(0, 100).forEach((inv) => {
        const invId = sanitizeId(inv.id);
        const invRef = doc(db, 'users', uid, 'invoices', invId);
        const payload = buildInvoicePayload({ ...inv, id: invId }, uid);
        if (existingInvIds.has(invId)) {
          delete payload.id;
          delete payload.ownerId;
          batch.update(invRef, {
            ...payload,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(invRef, {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      });
    }

    await batch.commit();
  };

  const syncLocalToCloud = async () => {
    if (!user) return;
    const uid = user.uid;
    const localInvs = loadLocalInvoices();
    const localProds = loadLocalProducts();
    const localSett = loadLocalSettings();

    setCloudSyncing(true);
    try {
      await upsertCloudData(uid, localInvs, localProds, localSett);
    } catch (error) {
      reportFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    } finally {
      setCloudSyncing(false);
    }
  };

  const updateSettings = (newSettings: Partial<AppSettings>) => {
    setSettings((prev) => {
      const nextSettings = { ...prev, ...newSettings };
      if (!user) {
        safeSetItem(SETTINGS_KEY, JSON.stringify(nextSettings));
      } else {
        const uid = user.uid;
        if (settingsSyncTimerRef.current) {
          clearTimeout(settingsSyncTimerRef.current);
        }
        settingsSyncTimerRef.current = setTimeout(async () => {
          const settingsPath = `users/${uid}/settings/app`;
          try {
            const payload = buildSettingsPayload(nextSettings, uid);
            delete payload.ownerId;
            await updateDoc(doc(db, 'users', uid, 'settings', 'app'), {
              ...payload,
              updatedAt: serverTimestamp(),
            });
          } catch (error) {
            reportFirestoreError(error, OperationType.UPDATE, settingsPath);
          }
        }, 800);
      }
      return nextSettings;
    });
  };

  const addProduct = (product: Omit<Product, 'id'>) => {
    const newId = sanitizeId(Date.now().toString());
    const newProduct = { ...product, id: newId };
    setProducts((prev) => {
      const nextProducts = [...prev, newProduct];
      if (!user) safeSetItem(PRODUCTS_KEY, JSON.stringify(nextProducts));
      return nextProducts;
    });

    if (user) {
      const uid = user.uid;
      const path = `users/${uid}/products/${newId}`;
      setDoc(doc(db, 'users', uid, 'products', newId), {
        ...buildProductPayload(newProduct, uid),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch((error) => reportFirestoreError(error, OperationType.CREATE, path));
    }
  };

  const updateProduct = (updatedProduct: Product) => {
    setProducts((prev) => {
      const nextProducts = prev.map((p) => (p.id === updatedProduct.id ? updatedProduct : p));
      if (!user) safeSetItem(PRODUCTS_KEY, JSON.stringify(nextProducts));
      return nextProducts;
    });

    if (user) {
      const uid = user.uid;
      const pid = sanitizeId(updatedProduct.id);
      const path = `users/${uid}/products/${pid}`;
      updateDoc(doc(db, 'users', uid, 'products', pid), {
        name: clampStr(updatedProduct.name || 'Product', 200),
        unitPrice: Math.max(0, Number(updatedProduct.unitPrice) || 0),
        updatedAt: serverTimestamp(),
      }).catch((error) => reportFirestoreError(error, OperationType.UPDATE, path));
    }
  };

  const deleteProduct = (id: string) => {
    setProducts((prev) => {
      const nextProducts = prev.filter((p) => p.id !== id);
      if (!user) safeSetItem(PRODUCTS_KEY, JSON.stringify(nextProducts));
      return nextProducts;
    });

    if (user) {
      const uid = user.uid;
      const pid = sanitizeId(id);
      const path = `users/${uid}/products/${pid}`;
      deleteDoc(doc(db, 'users', uid, 'products', pid)).catch((error) =>
        reportFirestoreError(error, OperationType.DELETE, path)
      );
    }
  };

  const addInvoice = (invoice: Omit<Invoice, 'id' | 'invoiceNumber'>) => {
    const newId = sanitizeId(Date.now().toString());
    const newInvoice: Invoice = {
      ...invoice,
      id: newId,
      invoiceNumber: `INV-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(4, '0')}`,
    };
    setInvoices((prev) => {
      const nextInvoices = [newInvoice, ...prev];
      if (!user) safeSetItem(INVOICES_KEY, JSON.stringify(nextInvoices));
      return nextInvoices;
    });

    if (user) {
      const uid = user.uid;
      const path = `users/${uid}/invoices/${newId}`;
      setDoc(doc(db, 'users', uid, 'invoices', newId), {
        ...buildInvoicePayload(newInvoice, uid),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch((error) => reportFirestoreError(error, OperationType.CREATE, path));
    }

    return newInvoice;
  };

  const updateInvoice = (updatedInvoice: Invoice) => {
    setInvoices((prev) => {
      const nextInvoices = prev.map((inv) => (inv.id === updatedInvoice.id ? updatedInvoice : inv));
      if (!user) safeSetItem(INVOICES_KEY, JSON.stringify(nextInvoices));
      return nextInvoices;
    });

    if (user) {
      const uid = user.uid;
      const invId = sanitizeId(updatedInvoice.id);
      const path = `users/${uid}/invoices/${invId}`;
      const payload = buildInvoicePayload(updatedInvoice, uid);
      delete payload.id;
      delete payload.ownerId;
      updateDoc(doc(db, 'users', uid, 'invoices', invId), {
        ...payload,
        updatedAt: serverTimestamp(),
      }).catch((error) => reportFirestoreError(error, OperationType.UPDATE, path));
    }
  };

  const deleteInvoice = (id: string) => {
    setInvoices((prev) => {
      const nextInvoices = prev.filter((inv) => inv.id !== id);
      if (!user) safeSetItem(INVOICES_KEY, JSON.stringify(nextInvoices));
      return nextInvoices;
    });

    if (user) {
      const uid = user.uid;
      const invId = sanitizeId(id);
      const path = `users/${uid}/invoices/${invId}`;
      deleteDoc(doc(db, 'users', uid, 'invoices', invId)).catch((error) =>
        reportFirestoreError(error, OperationType.DELETE, path)
      );
    }
  };

  const resetToSampleData = () => {
    setInvoices(sampleInvoices);
    setProducts(defaultProducts);
    setSettings(defaultSettings);

    if (!user) {
      safeSetItem(INVOICES_KEY, JSON.stringify(sampleInvoices));
      safeSetItem(PRODUCTS_KEY, JSON.stringify(defaultProducts));
      safeSetItem(SETTINGS_KEY, JSON.stringify(defaultSettings));
    } else {
      const uid = user.uid;
      upsertCloudData(uid, sampleInvoices, defaultProducts, defaultSettings).catch((error) =>
        reportFirestoreError(error, OperationType.WRITE, `users/${uid}`)
      );
    }
  };

  const restoreFromBackup = (data: { invoices?: Invoice[]; products?: Product[]; settings?: Partial<AppSettings> }) => {
    if (data.invoices && Array.isArray(data.invoices)) {
      setInvoices(data.invoices);
      if (!user) safeSetItem(INVOICES_KEY, JSON.stringify(data.invoices));
    }
    if (data.products && Array.isArray(data.products)) {
      setProducts(data.products);
      if (!user) safeSetItem(PRODUCTS_KEY, JSON.stringify(data.products));
    }
    const mergedSettings =
      data.settings && typeof data.settings === 'object'
        ? { ...defaultSettings, ...data.settings }
        : undefined;
    if (mergedSettings) {
      setSettings(mergedSettings);
      if (!user) safeSetItem(SETTINGS_KEY, JSON.stringify(mergedSettings));
    }

    if (user) {
      const uid = user.uid;
      upsertCloudData(
        uid,
        Array.isArray(data.invoices) ? data.invoices : undefined,
        Array.isArray(data.products) ? data.products : undefined,
        mergedSettings
      ).catch((error) => reportFirestoreError(error, OperationType.WRITE, `users/${uid}`));
    }
  };

  if (fatalError) {
    throw fatalError;
  }

  return (
    <StoreContext.Provider
      value={{
        products,
        invoices,
        settings,
        user,
        authReady,
        profileReady: Boolean(user && profileReadyUid === user.uid),
        cloudSyncing,
        authLoading,
        authError,
        clearAuthError,
        loginWithGoogle,
        logout,
        syncLocalToCloud,
        addProduct,
        updateProduct,
        deleteProduct,
        addInvoice,
        updateInvoice,
        deleteInvoice,
        updateSettings,
        resetToSampleData,
        restoreFromBackup,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const context = useContext(StoreContext);
  if (context === undefined) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
}
