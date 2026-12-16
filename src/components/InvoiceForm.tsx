import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../store';
import { InvoiceItem, WeighbridgeRecord } from '../types';
import { Plus, Trash2, Save, Scale, Truck, ChevronDown, ChevronUp, UserCheck, X, Clock, ChevronsUpDown } from 'lucide-react';

interface PastCustomer {
  name: string;
  phone: string;
  address: string;
  plate: string;
  driver: string;
}

interface InvoiceFormProps {
  onSave: (id: string, isNew?: boolean) => void;
  onDelete?: () => void;
  initialInvoiceId?: string | null;
}

export default function InvoiceForm({ onSave, onDelete, initialInvoiceId }: InvoiceFormProps) {
  const { products, addInvoice, updateInvoice, deleteInvoice, invoices, settings } = useStore();

  const existingInvoice = initialInvoiceId ? invoices.find((inv) => inv.id === initialInvoiceId) : null;
  const [formError, setFormError] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Header Details (Can be blank)
  const [customerName, setCustomerName] = useState(existingInvoice?.customerName || '');
  const [customerPhone, setCustomerPhone] = useState(existingInvoice?.customerPhone || '');
  const [customerAddress, setCustomerAddress] = useState(existingInvoice?.customerAddress || '');
  const [truckPlateNumber, setTruckPlateNumber] = useState(existingInvoice?.truckPlateNumber || '');
  const [driverName, setDriverName] = useState(existingInvoice?.driverName || '');

  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(
    Boolean(existingInvoice?.customerName || existingInvoice?.truckPlateNumber)
  );

  const [date, setDate] = useState(existingInvoice?.date || new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState(
    existingInvoice?.time ||
      new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
  );
  const [currency, setCurrency] = useState<'KHR' | 'USD'>(
    existingInvoice?.currency || settings.defaultCurrency
  );
  const [unit, setUnit] = useState<'ton' | 'kg'>(existingInvoice?.unit || settings.defaultUnit);
  const [templateStyle, setTemplateStyle] = useState<'depot' | 'modern' | 'slip' | 'pro' | string>(
    existingInvoice?.templateStyle === 'slip' || existingInvoice?.templateStyle === 'pro'
      ? existingInvoice.templateStyle
      : settings.invoiceTemplate === 'slip'
        ? 'slip'
        : 'pro'
  );

  // Items
  const [items, setItems] = useState<Omit<InvoiceItem, 'id'>[]>(
    existingInvoice?.items.map((it) => ({
      productId: it.productId,
      productName: it.productName,
      description: it.description,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      total: it.total,
    })) || []
  );

  // Weighbridge Scale Ticket State
  const [isWeighbridgeModalOpen, setIsWeighbridgeModalOpen] = useState(false);
  const [isModalAnimating, setIsModalAnimating] = useState(false);

  const openWeighbridgeModal = () => {
    setIsWeighbridgeModalOpen(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setIsModalAnimating(true);
      });
    });
  };

  const closeWeighbridgeModal = () => {
    setIsModalAnimating(false);
    setTimeout(() => {
      setIsWeighbridgeModalOpen(false);
    }, 300);
  };

  // Customer & Vehicle Modal State
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [isCustomerModalAnimating, setIsCustomerModalAnimating] = useState(false);

  const openCustomerModal = () => {
    setIsCustomerModalOpen(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setIsCustomerModalAnimating(true);
      });
    });
  };

  const closeCustomerModal = () => {
    setIsCustomerModalAnimating(false);
    setTimeout(() => {
      setIsCustomerModalOpen(false);
    }, 300);
  };
  const [isWeighbridgeApplied, setIsWeighbridgeApplied] = useState(Boolean(existingInvoice?.weighbridge));
  const [grossWeight, setGrossWeight] = useState<number | ''>(existingInvoice?.weighbridge?.grossWeight || '');
  const [tareWeight, setTareWeight] = useState<number | ''>(existingInvoice?.weighbridge?.tareWeight || '');
  const [deductionPercent, setDeductionPercent] = useState<number>(
    existingInvoice?.weighbridge?.deductionFactor !== undefined
      ? Number(((1 - existingInvoice.weighbridge.deductionFactor) * 100).toFixed(1))
      : 10
  );
  const [scaleProductPriceKg, setScaleProductPriceKg] = useState<number | ''>('');
  const [scaleProductPriceTon, setScaleProductPriceTon] = useState<number | ''>('');
  const [scaleProductId, setScaleProductId] = useState<string>('1');

  // Manual Item Add State
  const [selectedProductId, setSelectedProductId] = useState('');
  const [quantity, setQuantity] = useState<number | ''>('');
  const [customPricePerTon, setCustomPricePerTon] = useState<number | ''>('');
  const [customPricePerKg, setCustomPricePerKg] = useState<number | ''>('');

  // Payment Settlement
  const [depositAmount, setDepositAmount] = useState<number | ''>(existingInvoice?.depositAmount || '');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'transfer' | 'credit'>(
    existingInvoice?.paymentMethod || 'cash'
  );
  const [notes, setNotes] = useState(existingInvoice?.notes || '');

  const pastCustomers: PastCustomer[] = Array.from(
    new Map<string, PastCustomer>(
      invoices
        .filter((inv) => inv.customerName && inv.customerName.trim() !== '')
        .map((inv) => [
          inv.customerName,
          {
            name: inv.customerName,
            phone: inv.customerPhone || '',
            address: inv.customerAddress || '',
            plate: inv.truckPlateNumber || '',
            driver: inv.driverName || '',
          },
        ])
    ).values()
  );

  const grossNum = Number(grossWeight) || 0;
  const tareNum = Number(tareWeight) || 0;
  const netWeightCalc = Math.max(0, grossNum - tareNum);
  const deductionAmtCalc = Number((netWeightCalc * (deductionPercent / 100)).toFixed(3));
  const payableWeightCalc = Number((netWeightCalc - deductionAmtCalc).toFixed(3));
  const deductionWeightCalc = deductionAmtCalc;
  const factorNum = Number((1 - deductionPercent / 100).toFixed(3));

  useEffect(() => {
    const prod = products.find((p) => p.id === scaleProductId) || products[0];
    if (prod) {
      const priceKg = currency === 'USD' ? prod.unitPrice / settings.exchangeRate : prod.unitPrice;
      setScaleProductPriceKg(Number(priceKg.toFixed(4)));
      setScaleProductPriceTon(Number((priceKg * 1000).toFixed(2)));
    }
  }, [scaleProductId, currency, settings.exchangeRate, products]);

  const handleProductSelect = (productId: string) => {
    setSelectedProductId(productId);
    const product = products.find((p) => p.id === productId);
    if (product) {
      const priceKg = currency === 'USD' ? product.unitPrice / settings.exchangeRate : product.unitPrice;
      setCustomPricePerKg(Number(priceKg.toFixed(4)));
      setCustomPricePerTon(Number((priceKg * 1000).toFixed(2)));
    } else {
      setCustomPricePerTon('');
      setCustomPricePerKg('');
    }
  };

  const handleCustomPricePerTonChange = (val: string) => {
    const num = val ? Number(val) : '';
    setCustomPricePerTon(num);
    if (num !== '') {
      setCustomPricePerKg(Number((num / 1000).toFixed(4)));
    } else {
      setCustomPricePerKg('');
    }
  };

  const handleCustomPricePerKgChange = (val: string) => {
    const num = val ? Number(val) : '';
    setCustomPricePerKg(num);
    if (num !== '') {
      setCustomPricePerTon(Number((num * 1000).toFixed(2)));
    } else {
      setCustomPricePerTon('');
    }
  };

  const handleScalePricePerTonChange = (val: string) => {
    const num = val ? Number(val) : '';
    setScaleProductPriceTon(num);
    if (num !== '') {
      setScaleProductPriceKg(Number((num / 1000).toFixed(4)));
    } else {
      setScaleProductPriceKg('');
    }
  };

  const handleScalePricePerKgChange = (val: string) => {
    const num = val ? Number(val) : '';
    setScaleProductPriceKg(num);
    if (num !== '') {
      setScaleProductPriceTon(Number((num * 1000).toFixed(2)));
    } else {
      setScaleProductPriceTon('');
    }
  };

  const handleSelectPastCustomer = (custName: string) => {
    if (!custName) {
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAddress('');
      setTruckPlateNumber('');
      setDriverName('');
      return;
    }
    const found = pastCustomers.find((c) => c.name === custName);
    if (found) {
      setCustomerName(found.name);
      setCustomerPhone(found.phone);
      setCustomerAddress(found.address);
      setTruckPlateNumber(found.plate);
      setDriverName(found.driver);
    }
  };

  const handleClearCustomerFields = () => {
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    setTruckPlateNumber('');
    setDriverName('');
  };

  const handleApplyWeighbridgeModal = () => {
    if (payableWeightCalc <= 0) {
      alert('សូមបញ្ចូលទម្ងន់សរុប និងទម្ងន់ឡានទទេឱ្យបានត្រឹមត្រូវ');
      return;
    }
    setFormError(null);

    const prod = products.find((p) => p.id === scaleProductId) || products[0];
    const priceKg = Number(scaleProductPriceKg) || 0;
    const finalUnitPrice = unit === 'ton' ? Number(scaleProductPriceTon) : priceKg;
    const finalQuantity = payableWeightCalc;
    
    const payableWeightInKg = unit === 'ton' ? payableWeightCalc * 1000 : payableWeightCalc;
    const finalTotal = Math.round(payableWeightInKg * priceKg);

    const unitStr = unit === 'ton' ? 'តោន' : 'គីឡូក្រាម';
    const calcLines = [
      `ទម្ងន់សរុប (Gross): ${grossNum.toLocaleString()} ${unitStr}`,
      `ឡានទទេ (Tare): ${tareNum.toLocaleString()} ${unitStr}`,
      `ទម្ងន់សុទ្ធ (Net): ${netWeightCalc.toLocaleString()} ${unitStr}`,
      `កាត់ដី/សំណើម (${deductionPercent}%): ${deductionAmtCalc.toLocaleString()} ${unitStr}`,
      `ទម្ងន់ទូទាត់ជាក់ស្តែង (Payable): ${payableWeightCalc.toLocaleString()} ${unitStr}`,
    ].join('\n');

    const newItem = {
      productId: prod?.id || '1',
      productName: `${prod?.name || 'ដំឡូងមីស្រស់'} (កាត់ដី ${deductionPercent}%)`,
      description: calcLines,
      quantity: Number(finalQuantity.toFixed(3)),
      unitPrice: finalUnitPrice,
      total: finalTotal,
    };

    setItems([newItem, ...items]);
    setIsWeighbridgeApplied(true);
    closeWeighbridgeModal();
    setTimeout(() => {
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    }, 150);
  };

  const handleClearWeighbridge = () => {
    setGrossWeight('');
    setTareWeight('');
    setDeductionPercent(10);
    setIsWeighbridgeApplied(false);
  };

  const handleAddManualItem = () => {
    if (!selectedProductId || quantity === '' || customPricePerTon === '' || customPricePerKg === '') return;

    const product = products.find((p) => p.id === selectedProductId);
    if (!product) return;

    const finalUnitPrice = unit === 'ton' ? Number(customPricePerTon) : Number(customPricePerKg);
    const qty = Number(quantity);

    const newItem = {
      productId: product.id,
      productName: product.name,
      quantity: qty,
      unitPrice: finalUnitPrice,
      total: Math.round(qty * finalUnitPrice),
    };

    setItems([...items, newItem]);
    setSelectedProductId('');
    setQuantity('');
    setCustomPricePerTon('');
    setCustomPricePerKg('');
    setTimeout(() => {
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    }, 150);
  };

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const totalAmount = items.reduce((sum, item) => sum + item.total, 0);
  const depositNum = Number(depositAmount) || 0;
  const remainingAmount = Math.max(0, totalAmount - depositNum);

  const formatCurrency = (amount: number) => {
    if (currency === 'USD') {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
    }
    return new Intl.NumberFormat('km-KH', { style: 'currency', currency: 'KHR' }).format(amount);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (items.length === 0) {
      setFormError('សូមបន្ថែមមុខទំនិញយ៉ាងហោចណាស់មួយ (Please add at least one item)');
      return;
    }
    setFormError(null);

    const finalCustomerName = customerName.trim();

    const weighbridgeData: WeighbridgeRecord | undefined =
      isWeighbridgeApplied && grossNum > 0
        ? {
            grossWeight: grossNum,
            tareWeight: tareNum,
            netWeight: netWeightCalc,
            deductionFactor: factorNum,
            deductionWeight: deductionWeightCalc,
            payableWeight: payableWeightCalc,
            pricePerKg: Number(scaleProductPriceKg) || 0,
          }
        : undefined;

    if (existingInvoice) {
      const updated = {
        ...existingInvoice,
        customerName: finalCustomerName,
        customerPhone: customerPhone.trim(),
        customerAddress: customerAddress.trim(),
        truckPlateNumber: truckPlateNumber.trim(),
        driverName: driverName.trim(),
        date,
        time,
        items: items.map((it, idx) => ({ ...it, id: `item-${Date.now()}-${idx}` })),
        totalAmount,
        depositAmount: depositNum > 0 ? depositNum : undefined,
        remainingAmount: depositNum > 0 ? remainingAmount : undefined,
        paymentMethod,
        paymentStatus: depositNum >= totalAmount ? ('paid' as const) : ('partial' as const),
        notes,
        currency,
        unit,
        templateStyle,
        weighbridge: weighbridgeData,
      };
      updateInvoice(updated);
      onSave(updated.id, false);
    } else {
      const newInvoice = addInvoice({
        customerName: finalCustomerName,
        customerPhone: customerPhone.trim(),
        customerAddress: customerAddress.trim(),
        truckPlateNumber: truckPlateNumber.trim(),
        driverName: driverName.trim(),
        date,
        time,
        items: items.map((it, idx) => ({ ...it, id: `item-${Date.now()}-${idx}` })),
        totalAmount,
        depositAmount: depositNum > 0 ? depositNum : undefined,
        remainingAmount: depositNum > 0 ? remainingAmount : undefined,
        paymentMethod,
        paymentStatus: depositNum >= totalAmount ? 'paid' : 'partial',
        notes,
        currency,
        unit,
        exchangeRate: settings.exchangeRate,
        templateStyle,
        weighbridge: weighbridgeData,
      });
      onSave(newInvoice.id, true);
    }
  };

  const hasCustomerInfoFilled = Boolean(
    customerName || customerPhone || customerAddress || truckPlateNumber || driverName
  );

  return (
    <div className="max-w-5xl mx-auto pb-16 font-khmer text-slate-900">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 font-kontomruy">
            {existingInvoice ? 'កែសម្រួលវិក្កយបត្រ' : 'បង្កើតវិក្កយបត្រថ្មី'}
          </h2>
          <p className="text-sm text-slate-500 mt-1 font-medium">
            កត់ត្រាការទិញ-លក់ដំឡូងមី ថ្លឹងរថយន្ត និងគណនាតម្លៃដោយស្វ័យប្រវត្តិ
          </p>
        </div>

        <div className="flex items-center gap-3">
          {existingInvoice && (
            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-xl border border-rose-200 shadow-2xs transition-all cursor-pointer"
              title="Delete Invoice"
            >
              <Trash2 className="w-4 h-4" />
              <span>លុបវិក្កយបត្រ (Delete)</span>
            </button>
          )}

        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {formError && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl shadow-xs text-rose-800 text-xs sm:text-sm font-semibold flex items-center justify-between gap-3">
            <span>⚠️ {formError}</span>
            <button
              type="button"
              onClick={() => setFormError(null)}
              className="text-rose-700 font-semibold text-xs cursor-pointer px-3 py-1 bg-rose-100 rounded-lg hover:bg-rose-200"
            >
              បិទ (Close)
            </button>
          </div>
        )}

        {/* SECTION 1: Date, Time & Settings Card (2x2 Grid) */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 md:p-5">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 text-xs">
            {/* Date */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">កាលបរិច្ឆេទ</label>
              <div className="relative">
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs border border-slate-300 rounded-xl outline-none font-medium bg-white shadow-2xs focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
                />
              </div>
            </div>

            {/* Time */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">ម៉ោង</label>
              <div className="relative flex items-center">
                <input
                  type="text"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  placeholder="09:51 AM"
                  className="w-full px-3.5 py-2.5 text-xs border border-slate-300 rounded-xl outline-none font-medium bg-white shadow-2xs focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 pr-9"
                />
                <Clock className="w-4 h-4 text-slate-400 absolute right-3 pointer-events-none" />
              </div>
            </div>

            {/* Currency */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">រូបិយប័ណ្ណ</label>
              <div className="w-full px-3.5 py-2.5 text-xs border border-slate-300 rounded-xl bg-white font-bold text-slate-900 shadow-2xs flex items-center justify-between" title="Change in Settings">
                <span>{currency === 'USD' ? 'USD ($)' : 'KHR (៛)'}</span>
                <div className="flex items-center gap-1 text-slate-400 font-normal">
                  <span>ប្ដូរ</span>
                  <ChevronsUpDown className="w-4 h-4" />
                </div>
              </div>
            </div>

            {/* Weight Unit */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">ខ្នាតទម្ងន់</label>
              <div className="w-full px-3.5 py-2.5 text-xs border border-slate-300 rounded-xl bg-white font-bold text-slate-900 shadow-2xs flex items-center justify-between" title="Change in Settings">
                <span>{unit === 'ton' ? 'តោន (Ton)' : 'គីឡូ (Kg)'}</span>
                <div className="flex items-center gap-1 text-slate-400 font-normal">
                  <span>ប្ដូរ</span>
                  <ChevronsUpDown className="w-4 h-4" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 3: WEIGHBRIDGE SCALE CALCULATOR (Trigger Card & Bottom-Sheet Modal) */}
        <div 
          onClick={openWeighbridgeModal}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden cursor-pointer hover:border-emerald-300 transition-all relative"
        >
          {isWeighbridgeApplied && (
            <div className="absolute top-3 right-3 px-2.5 py-1 bg-emerald-100 border border-emerald-300 text-emerald-800 rounded-lg text-[11px] font-bold flex items-center gap-1 shadow-2xs">
              <span>បានបញ្ចូលទិន្នន័យ</span>
              <span>✓</span>
            </div>
          )}

          <div className="bg-slate-50 text-slate-900 p-4 md:p-5 flex flex-wrap justify-between items-center gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0">
                <Scale className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm md:text-base font-khmer text-slate-900">
                  ម៉ាស៊ីនគណនាថ្លឹងជញ្ជីងរថយន្ត (Weighbridge Scale Calculator)
                </h3>
                {isWeighbridgeApplied ? (
                  <div className="grid grid-cols-3 gap-4 mt-2 text-xs font-mono">
                    <div>
                      <span className="text-[10px] text-slate-500 font-sans block">សរុប (Gross)</span>
                      <strong className="text-slate-900 font-bold">{grossNum.toLocaleString()} {unit === 'ton' ? 'តោន' : 'Kg'}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 font-sans block">ទទេ (Tare)</span>
                      <strong className="text-slate-900 font-bold">{tareNum.toLocaleString()} {unit === 'ton' ? 'តោន' : 'Kg'}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-emerald-700 font-sans block">ទូទាត់ (Payable)</span>
                      <strong className="text-emerald-700 font-bold">{payableWeightCalc.toLocaleString()} {unit === 'ton' ? 'តោន' : 'Kg'}</strong>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 font-medium">
                    គណនាទម្ងន់សុទ្ធ កាត់ដី/សំណើម % និងទម្ងន់ទូទាត់ជាក់ស្តែងដោយស្វ័យប្រវត្តិ
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
              {isWeighbridgeApplied ? (
                <>
                  <button
                    type="button"
                    onClick={openWeighbridgeModal}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white border border-emerald-700 hover:bg-emerald-700 transition-all cursor-pointer shadow-2xs"
                  >
                    កែប្រែទិន្នន័យថ្លឹង
                  </button>
                  <button
                    type="button"
                    onClick={handleClearWeighbridge}
                    className="px-3 py-2 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-all cursor-pointer shadow-2xs"
                  >
                    លុប
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={openWeighbridgeModal}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 transition-all cursor-pointer shadow-2xs"
                >
                  + បើកមុខងារថ្លឹង
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Weighbridge Bottom-Sheet Modal */}
        {isWeighbridgeModalOpen &&
          createPortal(
            <div
              className={`fixed inset-0 z-[999] flex flex-col justify-end sm:justify-center sm:items-center p-0 sm:p-4 bg-slate-900/50 backdrop-blur-xs transition-opacity duration-300 ease-out ${
                isModalAnimating ? 'opacity-100' : 'opacity-0'
              }`}
              onClick={closeWeighbridgeModal}
            >
              <div
                className={`w-full max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[86vh] mt-12 sm:mt-0 transform transition-transform duration-300 ease-out ${
                  isModalAnimating ? 'translate-y-0 sm:scale-100' : 'translate-y-full sm:translate-y-6 sm:scale-95'
                }`}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Drag Handle Bar for Mobile */}
                <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto my-3 sm:hidden"></div>

                {/* Header */}
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-white">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0">
                      <Scale className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-base font-khmer text-slate-900">
                        ម៉ាស៊ីនគណនាថ្លឹងជញ្ជីងរថយន្ត
                      </h3>
                      <p className="text-xs text-slate-500 font-medium font-mono">
                        Weighbridge Scale Calculator
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={closeWeighbridgeModal}
                    className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center text-sm font-bold cursor-pointer transition-colors"
                  >
                    ✕
                  </button>
                </div>

                {/* Modal Body */}
                <div className="p-5 md:p-6 overflow-y-auto space-y-5">
                  {/* Live Result Banner */}
                  <div className="bg-gradient-to-br from-emerald-50 to-teal-50/70 border border-emerald-200/80 rounded-2xl p-4 flex items-center justify-between gap-4 shadow-2xs">
                    <div>
                      <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block font-khmer">
                        ទម្ងន់ទូទាត់ជាក់ស្តែង (Net Payable)
                      </span>
                      <div className="text-3xl font-extrabold text-emerald-700 font-mono mt-0.5">
                        {payableWeightCalc.toLocaleString()} <span className="text-base font-semibold">{unit === 'ton' ? 'តោន' : 'Kg'}</span>
                      </div>
                    </div>

                    <div className="text-right space-y-0.5 text-xs font-mono">
                      <div className="text-slate-600">
                        សុទ្ធ (Net): <strong className="text-slate-900">{netWeightCalc.toLocaleString()}</strong>
                      </div>
                      <div className="text-rose-700">
                        កាត់កង (-): <strong>{deductionAmtCalc.toLocaleString()}</strong>
                      </div>
                    </div>
                  </div>

                  {/* Input Fields: Gross & Tare Side-by-Side */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1 text-xs">
                        ទម្ងន់សរុប (Gross)
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        value={grossWeight}
                        onChange={(e) => setGrossWeight(e.target.value ? Number(e.target.value) : '')}
                        placeholder={unit === 'ton' ? '34.50' : '34500'}
                        className="w-full px-3.5 py-3 text-base font-mono font-bold border border-slate-300 rounded-xl outline-none bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1 text-xs">
                        ទម្ងន់ឡានទទេ (Tare)
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        value={tareWeight}
                        onChange={(e) => setTareWeight(e.target.value ? Number(e.target.value) : '')}
                        placeholder={unit === 'ton' ? '11.20' : '11200'}
                        className="w-full px-3.5 py-3 text-base font-mono font-bold border border-slate-300 rounded-xl outline-none bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  {/* Dirt / Moisture Deduction (%) */}
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-xs">
                      <label className="font-semibold text-slate-700">
                        កាត់ដី / សំណើម (%)
                      </label>
                      <span className="font-mono font-bold text-emerald-700">{deductionPercent}%</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {[0, 1, 2, 3, 5, 10].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setDeductionPercent(pct)}
                          className={`flex-1 py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                            deductionPercent === pct
                              ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {pct}%
                        </button>
                      ))}
                    </div>

                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.1"
                      value={deductionPercent}
                      onChange={(e) => setDeductionPercent(e.target.value !== '' ? Number(e.target.value) : 0)}
                      placeholder="វាយបញ្ជូលភាគរយកាត់កង (%)"
                      className="w-full px-3.5 py-2 text-xs font-mono border border-slate-300 rounded-xl outline-none bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>

                  {/* Price / Kg */}
                  <div className="space-y-1">
                    <label className="block font-semibold text-slate-700 text-xs">
                      តម្លៃ/គីឡូ (Price/Kg - {currency})
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      value={scaleProductPriceKg}
                      onChange={(e) => handleScalePricePerKgChange(e.target.value)}
                      placeholder="260"
                      className="w-full px-3.5 py-2 text-sm font-mono font-bold border border-slate-300 rounded-xl outline-none bg-white focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Sticky Footer Buttons */}
                <div className="p-4 pb-8 sm:pb-4 border-t border-slate-200 bg-slate-50 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setGrossWeight('');
                      setTareWeight('');
                      setDeductionPercent(0);
                    }}
                    className="w-1/3 py-3 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                  >
                    សម្អាត (Reset)
                  </button>

                  <button
                    type="button"
                    onClick={handleApplyWeighbridgeModal}
                    className="w-2/3 py-3 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md shadow-emerald-200 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <span>បញ្ចូលទៅក្នុងវិក្កយបត្រ ✓</span>
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )}

        {/* SECTION 2: CUSTOMER & VEHICLE INFO (Trigger Card & Bottom-Sheet Modal) */}
        <div 
          onClick={openCustomerModal}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden cursor-pointer hover:border-blue-300 transition-all relative"
        >
          {hasCustomerInfoFilled && (
            <div className="absolute top-3 right-3 px-2.5 py-1 bg-blue-100 border border-blue-300 text-blue-800 rounded-lg text-[11px] font-bold flex items-center gap-1 shadow-2xs">
              <span>បានបញ្ចូលទិន្នន័យ</span>
              <span>✓</span>
            </div>
          )}

          <div className="bg-slate-50 text-slate-900 p-4 md:p-5 flex flex-wrap justify-between items-center gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm md:text-base font-khmer text-slate-900">
                  ព័ត៌មានអតិថិជន & រថយន្តដឹកជញ្ជូន (Customer & Vehicle Info)
                </h3>
                {hasCustomerInfoFilled ? (
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-xs font-mono text-slate-700">
                    {customerName && <span>ឈ្មោះ: <strong className="text-slate-900">{customerName}</strong></span>}
                    {truckPlateNumber && <span>• ផ្លាកលេខ: <strong className="text-slate-900">{truckPlateNumber}</strong></span>}
                    {driverName && <span>• អ្នកបើកបរ: <strong className="text-slate-900">{driverName}</strong></span>}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 font-medium">
                    កត់ត្រាឈ្មោះអតិថិជន លេខទូរស័ព្ទ ផ្លាកលេខរថយន្ត និងអ្នកបើកបរ
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
              {hasCustomerInfoFilled ? (
                <>
                  <button
                    type="button"
                    onClick={openCustomerModal}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-blue-600 text-white border border-blue-700 hover:bg-blue-700 transition-all cursor-pointer shadow-2xs"
                  >
                    កែប្រែទិន្នន័យអតិថិជន
                  </button>
                  <button
                    type="button"
                    onClick={handleClearCustomerFields}
                    className="px-3 py-2 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-all cursor-pointer shadow-2xs"
                  >
                    លុប
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={openCustomerModal}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 transition-all cursor-pointer shadow-2xs"
                >
                  + បើកមុខងារអតិថិជន
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Customer & Vehicle Bottom-Sheet Modal */}
        {isCustomerModalOpen &&
          createPortal(
            <div
              className={`fixed inset-0 z-[999] flex flex-col justify-end sm:justify-center sm:items-center p-0 sm:p-4 bg-slate-900/50 backdrop-blur-xs transition-opacity duration-300 ease-out ${
                isCustomerModalAnimating ? 'opacity-100' : 'opacity-0'
              }`}
              onClick={closeCustomerModal}
            >
              <div
                className={`w-full max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[86vh] mt-12 sm:mt-0 transform transition-transform duration-300 ease-out ${
                  isCustomerModalAnimating ? 'translate-y-0 sm:scale-100' : 'translate-y-full sm:translate-y-6 sm:scale-95'
                }`}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Drag Handle Bar for Mobile */}
                <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto my-3 sm:hidden"></div>

                {/* Header */}
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-white">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
                      <Truck className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-base font-khmer text-slate-900">
                        ព័ត៌មានអតិថិជន & រថយន្តដឹកជញ្ជូន
                      </h3>
                      <p className="text-xs text-slate-500 font-medium font-mono">
                        Customer & Vehicle Information
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={closeCustomerModal}
                    className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center text-sm font-bold cursor-pointer transition-colors"
                  >
                    ✕
                  </button>
                </div>

                {/* Modal Body */}
                <div className="p-5 md:p-6 overflow-y-auto space-y-4">
                  {pastCustomers.length > 0 && (
                    <div className="flex items-center gap-3 p-3 bg-blue-50/60 rounded-xl border border-blue-200/70 text-xs">
                      <UserCheck className="w-4 h-4 text-blue-600 shrink-0" />
                      <div className="flex-1">
                        <label className="block text-[11px] font-semibold text-blue-900 mb-1">
                          ជ្រើសរើសពីអតិថិជនធ្លាប់កត់ត្រា (Select from previous customers):
                        </label>
                        <select
                          onChange={(e) => {
                            handleSelectPastCustomer(e.target.value);
                          }}
                          defaultValue=""
                          className="w-full px-3 py-2 text-xs bg-white border border-blue-300 rounded-lg outline-none font-medium text-slate-800"
                        >
                          <option value="">-- ជ្រើសរើសពីបញ្ជីចាស់ ឬវាយបញ្ចូលថ្មីខាងក្រោម --</option>
                          {pastCustomers.map((c, i) => (
                            <option key={i} value={c.name}>
                              {c.name} {c.plate ? `(ឡាន: ${c.plate})` : ''} {c.phone ? `- ${c.phone}` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  <div className="space-y-4 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        ឈ្មោះអតិថិជន / ម្ចាស់ទំនិញ
                        <span className="text-slate-400 font-normal ml-1">(ស្រេចចិត្ត / Optional)</span>
                      </label>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="ឧ. សុខ ចាន់ដារ៉ា"
                        className="w-full px-3.5 py-3 text-sm border border-slate-300 rounded-xl bg-white shadow-2xs outline-none font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        លេខទូរស័ព្ទ (Phone Number)
                        <span className="text-slate-400 font-normal ml-1">(Optional)</span>
                      </label>
                      <input
                        type="tel"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="012 876 543"
                        className="w-full px-3.5 py-3 text-sm border border-slate-300 rounded-xl bg-white shadow-2xs outline-none font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        អាសយដ្ឋាន (Address / Depot Location)
                        <span className="text-slate-400 font-normal ml-1">(Optional)</span>
                      </label>
                      <input
                        type="text"
                        value={customerAddress}
                        onChange={(e) => setCustomerAddress(e.target.value)}
                        placeholder="ឧ. ស្រុកសង្កែ ខេត្តបាត់ដំបង"
                        className="w-full px-3.5 py-3 text-sm border border-slate-300 rounded-xl bg-white shadow-2xs outline-none font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        ផ្លាកលេខរថយន្ត (Truck Plate #)
                        <span className="text-slate-400 font-normal ml-1">(Optional)</span>
                      </label>
                      <input
                        type="text"
                        value={truckPlateNumber}
                        onChange={(e) => setTruckPlateNumber(e.target.value)}
                        placeholder="ឧ. បាត់ដំបង 3B-8899"
                        className="w-full px-3.5 py-3 text-sm font-mono border border-slate-300 rounded-xl bg-white shadow-2xs outline-none uppercase font-bold focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        ឈ្មោះអ្នកបើកបរ (Driver Name)
                        <span className="text-slate-400 font-normal ml-1">(Optional)</span>
                      </label>
                      <input
                        type="text"
                        value={driverName}
                        onChange={(e) => setDriverName(e.target.value)}
                        placeholder="ឧ. ម៉ៅ វិបុល"
                        className="w-full px-3.5 py-3 text-sm border border-slate-300 rounded-xl bg-white shadow-2xs outline-none font-medium focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Sticky Footer Buttons */}
                <div className="p-4 pb-8 sm:pb-4 border-t border-slate-200 bg-slate-50 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleClearCustomerFields}
                    className="w-1/3 py-3 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                  >
                    សម្អាត (Reset)
                  </button>

                  <button
                    type="button"
                    onClick={closeCustomerModal}
                    className="w-2/3 py-3 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md shadow-blue-200 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <span>រក្សាទុកទិន្នន័យអតិថិជន ✓</span>
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )}

        {/* SECTION 4: Direct Add Additional Item */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 md:p-6">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
            <Plus className="w-4 h-4 text-blue-600" />
            <span>បន្ថែមទំនិញដោយផ្ទាល់ (Add Item Manually)</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end text-xs">
            <div className="sm:col-span-2 lg:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">មុខទំនិញ (Product)</label>
              <select
                value={selectedProductId}
                onChange={(e) => handleProductSelect(e.target.value)}
                className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl bg-white outline-none font-semibold shadow-2xs focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              >
                <option value="" disabled>-- ជ្រើសរើសមុខទំនិញ --</option>
                {products.map((p) => {
                  const priceKg = currency === 'USD' ? p.unitPrice / settings.exchangeRate : p.unitPrice;
                  const displayPrice = unit === 'ton' ? priceKg * 1000 : priceKg;
                  return (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatCurrency(displayPrice)}/{unit === 'ton' ? 'តោន' : 'គីឡូ'})
                    </option>
                  );
                })}
              </select>
            </div>

            {selectedProductId && (
              <>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1 whitespace-nowrap">
                    តម្លៃ/គីឡូ ({currency})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={customPricePerKg}
                    onChange={(e) => handleCustomPricePerKgChange(e.target.value)}
                    placeholder="260"
                    className="w-full px-3.5 py-2 text-xs font-mono font-medium border border-slate-300 rounded-xl shadow-2xs outline-none bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1 whitespace-nowrap">
                    តម្លៃ/តោន ({currency})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={customPricePerTon}
                    onChange={(e) => handleCustomPricePerTonChange(e.target.value)}
                    placeholder="260000"
                    className="w-full px-3.5 py-2 text-xs font-mono font-medium border border-slate-300 rounded-xl shadow-2xs outline-none bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block font-semibold text-slate-700 mb-1 whitespace-nowrap">
                បរិមាណ ({unit === 'ton' ? 'Tons' : 'Kg'})
              </label>
              <input
                type="number"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value ? Number(e.target.value) : '')}
                placeholder={unit === 'ton' ? '15.5' : '15500'}
                className="w-full px-3.5 py-2 text-xs font-mono font-medium border border-slate-300 rounded-xl shadow-2xs outline-none bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>

            <div>
              <button
                type="button"
                onClick={handleAddManualItem}
                className="w-full h-9 px-4 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer text-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>បន្ថែម (Add)</span>
              </button>
            </div>
          </div>
        </div>

        {/* SECTION 5: Items Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
            <h3 className="font-semibold text-xs sm:text-sm text-slate-900">
              បញ្ជីមុខទំនិញក្នុងវិក្កយបត្រ (Items in Invoice) — ({items.length} មុខ)
            </h3>
          </div>

          <div className="block sm:hidden divide-y divide-slate-100">
            {items.map((item, index) => (
              <div key={index} className="p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-mono text-slate-400 block">#{index + 1}</span>
                    <h4 className="text-xs font-bold text-slate-900">{item.productName}</h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(index)}
                    className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 bg-slate-50 p-2 rounded-lg text-[11px] font-mono">
                  <div>
                    <span className="text-[9px] text-slate-400 block font-sans">បរិមាណ</span>
                    <span className="font-bold text-slate-800">
                      {item.quantity} {unit === 'ton' ? 'តោន' : 'Kg'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] text-slate-400 block font-sans">តម្លៃឯកតា</span>
                    <span className="text-slate-700">{formatCurrency(item.unitPrice)}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[9px] text-slate-400 block font-sans">សរុប</span>
                    <span className="font-bold text-blue-700">{formatCurrency(item.total)}</span>
                  </div>
                </div>
              </div>
            ))}

            {items.length === 0 && (
              <div className="p-6 text-center text-slate-400 text-xs">
                មិនទាន់មានទំនិញនៅឡើយទេ សូមប្រើម៉ាស៊ីនថ្លឹង ឬបន្ថែមទំនិញខាងលើ
              </div>
            )}
          </div>

          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase tracking-wider">
                  <th className="p-3 text-center w-12">#</th>
                  <th className="p-3">មុខទំនិញ (Description)</th>
                  <th className="p-3 text-right">បរិមាណ (Qty)</th>
                  <th className="p-3 text-right">តម្លៃឯកតា (Unit Price)</th>
                  <th className="p-3 text-right">សរុប (Total)</th>
                  <th className="p-3 text-center w-14">លុប</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item, index) => (
                  <tr key={index} className="hover:bg-slate-50/70 font-medium">
                    <td className="p-3 text-center text-slate-400 font-mono">{index + 1}</td>
                    <td className="p-3 font-semibold text-slate-900">{item.productName}</td>
                    <td className="p-3 text-right font-mono">
                      {item.quantity} {unit === 'ton' ? 'តោន' : 'គីឡូ'}
                    </td>
                    <td className="p-3 text-right font-mono text-slate-700">
                      {formatCurrency(item.unitPrice)}
                    </td>
                    <td className="p-3 text-right font-mono font-bold text-slate-900">
                      {formatCurrency(item.total)}
                    </td>
                    <td className="p-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(index)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors inline-block cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}

                {items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400 font-medium">
                      មិនទាន់មានទំនិញនៅឡើយទេ សូមប្រើម៉ាស៊ីនថ្លឹង ឬបន្ថែមទំនិញខាងលើ
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* SECTION 6: Payment Settlement & Deposit */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 md:p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                វិធីសាស្ត្រទូទាត់ប្រាក់ (Payment Method)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'cash', label: '💵 សាច់ប្រាក់' },
                  { id: 'transfer', label: '📱 KHQR ផ្ទេរ' },
                  { id: 'credit', label: '📝 ជំពាក់' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id as any)}
                    className={`py-2.5 px-2 rounded-xl border text-[11px] sm:text-xs font-semibold transition-all text-center cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 ${
                      paymentMethod === m.id
                        ? 'border-blue-600 bg-blue-50 text-blue-900 font-bold shadow-2xs ring-1 ring-blue-500/20'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-sm">{m.label.split(' ')[0]}</span>
                    <span className="truncate font-khmer">{m.label.split(' ').slice(1).join(' ')}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ចំណាំបន្ថែម (Notes / Special Conditions)
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="ព័ត៌មានបន្ថែម គុណភាពដំឡូង ឬលក្ខខណ្ឌនៃការទូទាត់..."
                className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none resize-none bg-white"
              />
            </div>
          </div>

          {/* Totals & Deposit Box */}
          <div className="bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-3.5 text-xs">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1 sm:gap-0 text-sm font-semibold text-slate-700">
              <span className="text-slate-600">សរុបទឹកប្រាក់ទំនិញ (Subtotal):</span>
              <span className="font-mono text-base font-bold text-slate-950">{formatCurrency(totalAmount)}</span>
            </div>

            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1.5 sm:gap-0">
              <span className="font-medium text-slate-600">ប្រាក់កក់ / បើកមុន (Advance Deposit):</span>
              <div className="w-full sm:w-40">
                <input
                  type="number"
                  step="any"
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value ? Number(e.target.value) : '')}
                  placeholder="0"
                  className="w-full px-3 py-2 text-sm font-mono text-right border border-slate-300 rounded-xl bg-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 sm:gap-0">
              <div>
                <span className="text-sm font-bold text-slate-900 block font-khmer">
                  ទឹកប្រាក់ត្រូវទូទាត់ជាក់ស្តែង:
                </span>
                <span className="text-[10px] text-slate-400">Net Payable Balance</span>
              </div>
              <span className="font-mono text-lg sm:text-xl font-black text-blue-600">
                {formatCurrency(remainingAmount)}
              </span>
            </div>
          </div>
        </div>

        {/* Submit Bar */}
        <div className="flex flex-col-reverse sm:flex-row justify-between items-stretch sm:items-center gap-3 pt-4 pb-12 sm:pb-4">
          {existingInvoice ? (
            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className="w-full sm:w-auto px-5 py-3.5 bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer text-xs sm:text-sm font-semibold shadow-xs"
            >
              <Trash2 className="w-4 h-4 text-rose-600" />
              <span>លុបវិក្កយបត្រនេះ (Delete Invoice)</span>
            </button>
          ) : <div />}

          <button
            type="submit"
            className="w-full sm:w-auto px-8 py-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-md cursor-pointer text-sm sm:text-base"
          >
            <Save className="w-5 h-5" />
            <span>រក្សាទុក & មើលវិក្កយបត្រ (Save & Preview)</span>
          </button>
        </div>
      </form>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && existingInvoice && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-2xs"
          onClick={() => setShowDeleteModal(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <Trash2 className="w-6 h-6 text-rose-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 font-khmer">
                  លុបវិក្កយបត្រ (Delete Invoice)
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  {existingInvoice.invoiceNumber}
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-khmer bg-slate-50 p-3 rounded-xl border border-slate-200">
              តើអ្នកពិតជាចង់លុបវិក្កយបត្រលេខ <strong>{existingInvoice.invoiceNumber}</strong> របស់អតិថិជន{' '}
              <strong>{existingInvoice.customerName || 'ទូទៅ'}</strong> នេះមែនទេ? សកម្មភាពនេះមិនអាចត្រឡប់វិញបានទេ។
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-xl border border-slate-300 transition-colors cursor-pointer"
              >
                បោះបង់ (Cancel)
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = existingInvoice.id;
                  setShowDeleteModal(false);
                  deleteInvoice(targetId);
                  if (onDelete) {
                    onDelete();
                  }
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors shadow-xs cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>លុបចេញ (Delete)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
