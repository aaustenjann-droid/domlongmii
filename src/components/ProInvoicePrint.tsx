import { useState, useRef } from 'react';
import { useReactToPrint } from 'react-to-print';
import { Printer, ArrowLeft, Edit, Trash2, Download, Droplets, Zap } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

interface ProInvoicePrintProps {
  invoice: any;
  settings: any;
  onBack: () => void;
  onEdit?: (id: string) => void;
  onDelete?: () => void;
}

export default function ProInvoicePrint({ invoice, settings, onBack, onEdit, onDelete }: ProInvoicePrintProps) {
  const [layoutFormat, setLayoutFormat] = useState<'single' | 'two-per-page'>('single');
  const [paperSize, setPaperSize] = useState<'A4' | 'A5' | '80mm' | 'Letter' | '2-per-page'>('A4');
  const [paperHeight, setPaperHeight] = useState<number>(297);
  const printableAreaRef = useRef<HTMLDivElement>(null);
  const [isPrinting, setIsPrinting] = useState(false);
  const [isDownloadingPng, setIsDownloadingPng] = useState(false);

  const getPageSizeCSS = () => {
    if (paperSize === '2-per-page' || layoutFormat === 'two-per-page') return 'A4 landscape';
    if (paperSize === 'A5') return 'A5 portrait';
    if (paperSize === '80mm') return '80mm auto';
    if (paperSize === 'Letter') return 'letter portrait';
    return 'A4 portrait';
  };

  const reactToPrintFn = useReactToPrint({
    contentRef: printableAreaRef,
    documentTitle: invoice ? `${invoice.invoiceNumber}-Invoice` : 'Invoice',
    pageStyle: `
      @page {
        size: ${getPageSizeCSS()};
        margin: 0;
      }
      @media print {
        * {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        body {
          background: white !important;
          margin: 0 !important;
          padding: 0 !important;
          overflow: hidden !important;
        }
        .print-container {
          width: ${layoutFormat === 'two-per-page' || paperSize === '2-per-page' ? '297mm' : '210mm'} !important;
          height: ${layoutFormat === 'two-per-page' || paperSize === '2-per-page' ? '210mm' : `${paperHeight}mm`} !important;
          min-height: ${layoutFormat === 'two-per-page' || paperSize === '2-per-page' ? '210mm' : `${paperHeight}mm`} !important;
          margin: 0 !important;
          padding: ${layoutFormat === 'two-per-page' || paperSize === '2-per-page' ? '8mm 12mm' : '36px'} !important;
          box-sizing: border-box !important;
          box-shadow: none !important;
          border: none !important;
          page-break-after: avoid !important;
          page-break-inside: avoid !important;
        }
      }
    `,
    onAfterPrint: () => setIsPrinting(false),
  });

  const handlePrint = () => {
    setIsPrinting(true);
    try {
      if (typeof reactToPrintFn === 'function') {
        reactToPrintFn();
      } else {
        window.print();
        setTimeout(() => setIsPrinting(false), 800);
      }
    } catch (err) {
      window.print();
      setTimeout(() => setIsPrinting(false), 800);
    }
  };

  const handleDownloadPng = async () => {
    if (!printableAreaRef.current) return;
    setIsDownloadingPng(true);
    try {
      const html2canvas = (await import('html2canvas-pro')).default;
      const el = printableAreaRef.current;
      const prevBorder = el.style.border;
      const prevBoxShadow = el.style.boxShadow;
      el.style.border = 'none';
      el.style.boxShadow = 'none';
      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
      });
      el.style.border = prevBorder;
      el.style.boxShadow = prevBoxShadow;
      const link = document.createElement('a');
      link.download = `${invoice.invoiceNumber || 'Invoice'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error('Download PNG failed:', err);
      alert('បរាជ័យក្នុងការទាញយក PNG');
    } finally {
      setIsDownloadingPng(false);
    }
  };

  const formatCurrency = (amount: number, curr: 'KHR' | 'USD' = invoice.currency) => {
    const num = Number(amount) || 0;
    if (curr === 'USD') {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(num);
    }
    return new Intl.NumberFormat('km-KH', { maximumFractionDigits: 0 }).format(num) + ' ៛';
  };

  const formatDateDDMMYYYY = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      if (!isNaN(d.getTime())) {
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = d.getFullYear();
        return `${day}/${month}/${year}`;
      }
    } catch (e) {}
    return dateStr;
  };

  const calcSubtotal = Number(invoice.totalAmount) || invoice.items?.reduce((sum: number, i: any) => sum + (Number(i.total) || (Number(i.quantity) * Number(i.unitPrice)) || 0), 0) || 0;
  const calcDeposit = Number(invoice.depositAmount) || 0;
  const calcRemaining = invoice.remainingAmount !== undefined ? Number(invoice.remainingAmount) : (calcSubtotal - calcDeposit);
  const finalAmount = !isNaN(calcRemaining) && calcRemaining > 0 ? calcRemaining : calcSubtotal;

  const qrPayload = settings.customQrPayload?.trim()
    ? settings.customQrPayload.trim()
    : `KHQR:${settings.bankName || 'ABA'}|ACC:${settings.bankAccountNumber || '001888999'}|AMT:${finalAmount || calcSubtotal}|CUR:${invoice.currency}|INV:${invoice.invoiceNumber}`;
  const bankDisplayName = settings.bankAccountName || settings.bankName || settings.companyNameEnglish || 'CHEY MAB DEPOT';

  const isTwoPerPage = layoutFormat === 'two-per-page' || paperSize === '2-per-page';

  return (
    <div className="max-w-6xl mx-auto pb-12 font-khmer text-slate-900" style={{ fontFamily: '"Battambang", "Khmer OS Battambang", system-ui, sans-serif' }}>
      {/* Top Action Toolbar - Hidden when Printing */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm mb-6">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-xl border border-slate-300 shadow-2xs text-xs cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>ត្រឡប់ក្រោយ</span>
          </button>
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(invoice.id)}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold rounded-xl border border-blue-200 text-xs cursor-pointer"
            >
              <Edit className="w-4 h-4" />
              <span>កែសម្រួល</span>
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold rounded-xl border border-rose-200 text-xs cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>លុប</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Paper Height Extension Control */}
          {!isTwoPerPage && (
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
              <span className="text-slate-500 px-2 font-bold">កម្ពស់ក្រដាស:</span>
              {[297, 330, 360, 400].map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setPaperHeight(h)}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                    paperHeight === h ? 'bg-black text-white shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {h}mm
                </button>
              ))}
            </div>
          )}

          {/* Layout Format Switcher */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => { setLayoutFormat('single'); setPaperSize('A4'); }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                !isTwoPerPage ? 'bg-black text-white shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              📄 ១ ក្នុង ១ (Single A4)
            </button>
            <button
              type="button"
              onClick={() => { setLayoutFormat('two-per-page'); setPaperSize('2-per-page'); }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                isTwoPerPage ? 'bg-black text-white shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              📑 ២ ក្នុង ១ (Side-by-Side)
            </button>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            disabled={isPrinting}
            className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl shadow-xs text-xs cursor-pointer"
          >
            <Printer className="w-4 h-4 text-emerald-400" />
            <span>បោះពុម្ព / PDF</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={isDownloadingPng}
            className="flex items-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow-xs text-xs cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{isDownloadingPng ? 'PNG...' : 'PNG'}</span>
          </button>
        </div>
      </div>

      {/* Printable Sheet Wrapper with horizontal scroll */}
      <div className="flex justify-center bg-slate-200 p-4 rounded-2xl overflow-x-auto w-full">
        <div className="w-full flex justify-center">
          <div
            ref={printableAreaRef}
            id="printable-area"
            className={`print-container bg-white text-black shadow-2xl overflow-hidden relative ${
              isTwoPerPage
                ? 'flex flex-row items-stretch justify-between'
                : 'flex flex-col justify-between bg-white text-black box-border'
            }`}
            style={
              isTwoPerPage
                ? { width: '297mm', height: '210mm', padding: '8mm 12mm', gap: '12mm', boxSizing: 'border-box', display: 'flex', flexDirection: 'row' }
                : { width: '210mm', minHeight: `${paperHeight}mm`, height: `${paperHeight}mm`, padding: '36px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }
            }
          >
            {isTwoPerPage ? (
              <>
                <div className="flex-1 flex flex-col justify-between h-full bg-white text-black box-border">
                  <CompactInvoiceItem
                    invoice={invoice}
                    formatCurrency={formatCurrency}
                    formatDateDDMMYYYY={formatDateDDMMYYYY}
                    finalAmount={finalAmount}
                    qrPayload={qrPayload}
                    bankDisplayName={bankDisplayName}
                    isSingle={false}
                  />
                </div>
                <div className="flex-1 flex flex-col justify-between h-full bg-white text-black box-border">
                  <CompactInvoiceItem
                    invoice={invoice}
                    formatCurrency={formatCurrency}
                    formatDateDDMMYYYY={formatDateDDMMYYYY}
                    finalAmount={finalAmount}
                    qrPayload={qrPayload}
                    bankDisplayName={bankDisplayName}
                    isSingle={false}
                  />
                </div>
              </>
            ) : (
              <CompactInvoiceItem
                invoice={invoice}
                formatCurrency={formatCurrency}
                formatDateDDMMYYYY={formatDateDDMMYYYY}
                finalAmount={finalAmount}
                qrPayload={qrPayload}
                bankDisplayName={bankDisplayName}
                isSingle={true}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// EXACT USER SPECIFICATION INVOICE COMPONENT WITH SEPARATE ROWS FOR WEIGHBRIDGE
// ============================================================================
interface CompactInvoiceItemProps {
  invoice: any;
  formatCurrency: (n: number, curr?: 'KHR' | 'USD') => string;
  formatDateDDMMYYYY?: (d: string) => string;
  finalAmount?: number;
  qrPayload: string;
  bankDisplayName: string;
  isSingle: boolean;
  language?: 'khmer' | 'english' | 'both';
}

export function CompactInvoiceItem({
  invoice,
  formatCurrency,
  formatDateDDMMYYYY,
  finalAmount: propFinalAmount,
  qrPayload,
  bankDisplayName,
  isSingle,
  language = 'both',
}: CompactInvoiceItemProps) {
  const roomNumber = invoice.truckPlateNumber || invoice.customerAddress || 'សៀមរាប 3B-2680';
  const tenantName = invoice.customerName || 'អតិថិជនទូទៅ (Customer)';
  
  const formatDate = formatDateDDMMYYYY || ((dateStr: string) => {
    try {
      const d = new Date(dateStr);
      if (!isNaN(d.getTime())) {
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = d.getFullYear();
        return `${day}/${month}/${year}`;
      }
    } catch (e) {}
    return dateStr;
  });

  const dateStr = formatDate(invoice.date);
  const invoiceId = invoice.invoiceNumber || `INV-${invoice.id?.slice(0, 6).toUpperCase()}`;

  const sub = Number(invoice.totalAmount) || invoice.items?.reduce((sum: number, i: any) => sum + (Number(i.total) || (Number(i.quantity) * Number(i.unitPrice)) || 0), 0) || 0;
  const dep = Number(invoice.depositAmount) || 0;
  const rem = invoice.remainingAmount !== undefined ? Number(invoice.remainingAmount) : (sub - dep);
  const resolvedFinalAmount = Number(propFinalAmount) || (!isNaN(rem) && rem > 0 ? rem : sub);

  const wb = invoice.weighbridge;
  const unitLabelStr = invoice.unit === 'ton' ? 'តោន' : 'គីឡូក្រាម';

  const items = invoice.items && invoice.items.length > 0 ? invoice.items.map((i: any) => {
    let cleanedName = i.productName || '';
    cleanedName = cleanedName.replace(/\s*\([^)]*\)/g, '').trim();
    return {
      ...i,
      productName: cleanedName,
    };
  }) : [
    { productName: 'ដំណាំស្រូវស្រស់', quantityText: `1,593 ${unitLabelStr}`, unitPrice: 320, total: 509760 },
    { productName: 'ថ្លៃសេវាលើកដាក់ & ថ្លឹងទម្ងន់', quantityText: `1 ${unitLabelStr}`, unitPrice: 15000, total: 15000 },
  ];

  // Separate weighbridge calculation lines into individual rows if present in description
  const expandedRows: any[] = [];
  items.forEach((item: any) => {
    if (item.description && typeof item.description === 'string' && (item.description.includes('ទម្ងន់សរុប') || item.description.includes('Gross'))) {
      const lines = item.description.split('\n');
      lines.forEach((line: string) => {
        if (!line.trim()) return;
        const parts = line.split(':');
        const label = parts[0] ? parts[0].trim() : line;
        const val = parts[1] ? parts[1].trim() : '-';
        expandedRows.push({
          isWbRow: true,
          label,
          val,
        });
      });
    }
    expandedRows.push({
      isWbRow: false,
      ...item,
    });
  });

  const qrSize = isSingle ? 190 : 150;

  const titleText = 'វិក្កយបត្របង់ប្រាក់';
  const roomLabel = 'លេខឡាន:';
  const customerLabel = 'ឈ្មោះអតិថិជន:';
  const dateLabel = 'កាលបរិច្ឆេទ:';
  const invNoLabel = 'លេខវិក្កយបត្រ:';

  const descHeader = 'បរិយាយ';
  const qtyHeader = 'បរិមាណ';
  const unitPriceHeader = 'តម្លៃឯកតា';
  const totalHeader = 'សរុប';
  const totalDueLabel = 'សរុបទឹកប្រាក់ត្រូវបង់:';

  return (
    <div className={`flex flex-col justify-between h-full bg-white text-black box-border w-full ${isSingle ? 'p-6' : 'p-4'}`} style={{ fontFamily: '"Battambang", "Khmer OS Battambang", system-ui, sans-serif' }}>
      {/* Header & Metadata Section */}
      <div>
        <div className="text-center">
          <h2 className={isSingle ? 'text-3xl font-bold text-center text-black' : 'text-2xl font-bold tracking-tight text-black'}>
            {titleText}
          </h2>
          <div className="w-full border-b-2 border-black mt-2 mb-3"></div>
        </div>

        {/* Two-Column Metadata Row */}
        <div className="flex justify-between text-sm mb-3 leading-normal">
          <div className="space-y-1.5">
            <div className="mb-1.5">
              <span className="font-semibold text-black">{roomLabel}</span>{' '}
              <span className="font-bold ml-2 text-black text-base">{roomNumber}</span>
            </div>
            <div>
              <span className="font-semibold text-black">{customerLabel}</span>{' '}
              <span className="text-black">{tenantName}</span>
            </div>
          </div>

          <div className="text-right space-y-1.5">
            <div className="mb-1.5">
              <span className="font-semibold text-black">{dateLabel}</span>{' '}
              <span className="text-black">{dateStr}</span>
            </div>
            <div>
              <span className="font-semibold text-black">{invNoLabel}</span>{' '}
              <span className="text-black">{invoiceId}</span>
            </div>
          </div>
        </div>

        {/* Invoice Table */}
        <table className={isSingle ? 'w-full border-collapse text-lg mb-4' : 'w-full border-collapse text-sm mb-3'} style={{ border: 'none' }}>
          <thead>
            <tr style={{ borderTop: '2px solid #000000', borderBottom: '2px solid #000000', backgroundColor: '#ffffff' }}>
              <th className="py-2 px-3 font-bold text-black text-left" style={{ borderRight: '1px solid #000000' }}>{descHeader}</th>
              <th className="py-2 px-3 font-bold text-black text-center" style={{ borderRight: '1px solid #000000' }}>{qtyHeader}</th>
              <th className="py-2 px-3 font-bold text-black text-right" style={{ borderRight: '1px solid #000000' }}>{unitPriceHeader}</th>
              <th className="py-2 px-3 font-bold text-black text-right">{totalHeader}</th>
            </tr>
          </thead>
          <tbody style={{ borderBottom: '2px solid #000000' }}>
            {wb && !expandedRows.some(r => r.isWbRow) && (
              <>
                <tr style={{ borderBottom: '1px solid #000000' }}>
                  <td className="py-2 px-3 text-black font-semibold" style={{ borderRight: '1px solid #000000' }}>ទម្ងន់សរុប (Gross)</td>
                  <td className="py-2 px-3 text-black text-center font-medium" style={{ borderRight: '1px solid #000000' }}>{wb.grossWeight?.toLocaleString()} {unitLabelStr}</td>
                  <td className="py-2 px-3 text-black text-right font-medium" style={{ borderRight: '1px solid #000000' }}>-</td>
                  <td className="py-2 px-3 text-black text-right font-bold">-</td>
                </tr>
                <tr style={{ borderBottom: '1px solid #000000' }}>
                  <td className="py-2 px-3 text-black font-semibold" style={{ borderRight: '1px solid #000000' }}>ឡានទទេ (Tare)</td>
                  <td className="py-2 px-3 text-black text-center font-medium" style={{ borderRight: '1px solid #000000' }}>-{wb.tareWeight?.toLocaleString()} {unitLabelStr}</td>
                  <td className="py-2 px-3 text-black text-right font-medium" style={{ borderRight: '1px solid #000000' }}>-</td>
                  <td className="py-2 px-3 text-black text-right font-bold">-</td>
                </tr>
                <tr style={{ borderBottom: '1px solid #000000' }}>
                  <td className="py-2 px-3 text-black font-semibold" style={{ borderRight: '1px solid #000000' }}>ទម្ងន់សុទ្ធ (Net)</td>
                  <td className="py-2 px-3 text-black text-center font-medium" style={{ borderRight: '1px solid #000000' }}>{wb.netWeight?.toLocaleString()} {unitLabelStr}</td>
                  <td className="py-2 px-3 text-black text-right font-medium" style={{ borderRight: '1px solid #000000' }}>-</td>
                  <td className="py-2 px-3 text-black text-right font-bold">-</td>
                </tr>
                <tr style={{ borderBottom: '1px solid #000000' }}>
                  <td className="py-2 px-3 text-black font-semibold" style={{ borderRight: '1px solid #000000' }}>មេគុណកាត់កង (Factor)</td>
                  <td className="py-2 px-3 text-black text-center font-medium" style={{ borderRight: '1px solid #000000' }}>× {wb.deductionFactor || 0.9}</td>
                  <td className="py-2 px-3 text-black text-right font-medium" style={{ borderRight: '1px solid #000000' }}>-</td>
                  <td className="py-2 px-3 text-black text-right font-bold">-</td>
                </tr>
              </>
            )}

            {expandedRows.map((row: any, idx: number) => {
              if (row.isWbRow) {
                return (
                  <tr key={idx} style={{ borderBottom: '1px solid #000000' }}>
                    <td className="py-2 px-3 text-black font-semibold" style={{ borderRight: '1px solid #000000' }}>
                      {row.label}
                    </td>
                    <td className="py-2 px-3 text-black text-center font-medium" style={{ borderRight: '1px solid #000000' }}>
                      {row.val}
                    </td>
                    <td className="py-2 px-3 text-black text-right font-medium" style={{ borderRight: '1px solid #000000' }}>-</td>
                    <td className="py-2 px-3 text-black text-right font-bold">-</td>
                  </tr>
                );
              }

              const isWater = row.productName?.includes('ទឹក') || row.type === 'water';
              const isElec = row.productName?.includes('ភ្លើង') || row.type === 'electricity';
              const subtext = row.oldNew || (row.description && row.description.includes('លេខចាស់') ? row.description : null);
              const qtyText = row.quantityText || (row.quantity !== undefined ? `${Number(row.quantity).toLocaleString()} ${unitLabelStr}` : '-');
              const unitPriceFormatted = row.unitPrice && row.unitPrice !== '-' ? formatCurrency(Number(row.unitPrice)) : '-';
              const itemTotalVal = Number(row.total) || (Number(row.quantity) * Number(row.unitPrice)) || 0;
              const totalFormatted = formatCurrency(itemTotalVal);

              return (
                <tr key={idx} style={{ borderBottom: '1px solid #000000' }}>
                  <td className="py-2 px-3 text-black font-semibold" style={{ borderRight: '1px solid #000000' }}>
                    {isWater ? (
                      <div>
                        <div className="flex items-center gap-1.5 font-bold text-black">
                          <Droplets size={16} className="text-blue-600 inline shrink-0" />
                          <span>{row.productName}</span>
                        </div>
                        {subtext && <div className="text-xs text-black font-normal mt-0.5">{subtext}</div>}
                      </div>
                    ) : isElec ? (
                      <div>
                        <div className="flex items-center gap-1.5 font-bold text-black">
                          <Zap size={16} className="text-amber-600 inline shrink-0" />
                          <span>{row.productName}</span>
                        </div>
                        {subtext && <div className="text-xs text-black font-normal mt-0.5">{subtext}</div>}
                      </div>
                    ) : (
                      <div>
                        <div>{row.productName}</div>
                        {row.description && !row.description.includes('ទម្ងន់សរុប') && (
                          <div className="text-xs text-black font-normal mt-0.5 whitespace-pre-line">{row.description}</div>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="py-2 px-3 text-black text-center font-medium" style={{ borderRight: '1px solid #000000' }}>
                    {qtyText}
                  </td>
                  <td className="py-2 px-3 text-black text-right font-medium" style={{ borderRight: '1px solid #000000' }}>
                    {unitPriceFormatted}
                  </td>
                  <td className="py-2 px-3 text-black text-right font-bold">
                    {totalFormatted}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3} className="py-3 px-3 text-right font-bold text-sm text-black" style={{ borderRight: '1px solid #000000' }}>
                {totalDueLabel}
              </td>
              <td className="py-3 px-3 text-right font-bold text-base text-black">
                {formatCurrency(resolvedFinalAmount)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Bottom Footer: QR Code Position & Alignment */}
      <div className="mt-auto pt-2 flex items-start gap-6">
        <div className="inline-flex flex-col items-center shrink-0">
          <div className="p-0 bg-white" style={{ width: 0, minWidth: '100%', aspectRatio: '1 / 1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <QRCodeSVG value={qrPayload} size={qrSize * 2} marginSize={0} style={{ width: '100%', height: '100%' }} />
          </div>
          <span className="mt-1.5 text-sm font-bold text-center text-black font-serif whitespace-nowrap">
            Bank Name: {bankDisplayName}
          </span>
        </div>

        <div className="flex-1 pt-1">
          <h4 className="font-bold text-sm mb-1.5 underline text-black">របៀបបង់ប្រាក់:</h4>
          <ol className="list-decimal list-inside space-y-1 text-xs text-black mb-2.5">
            <li>បើកកម្មវិធីធនាគាររបស់អ្នក</li>
            <li>ស្កែន QR Code នេះ</li>
            <li>បញ្ជាក់ការបង់ប្រាក់</li>
          </ol>
          <p className="text-[11px] text-black italic">
            * សូមរក្សាទុកវិក្កយបត្រនេះជាភស្តុតាង
          </p>
        </div>
      </div>
    </div>
  );
}

export function SingleWholesaleProContent(props: any) {
  const invoice = {
    ...props.invoice,
    weighbridge: props.invoice?.weighbridge || props.wb,
  };
  const formatCurrency = props.formatCurrency || ((n: number) => n + ' ៛');
  const qrPayload = props.qrPayload || '';
  const bankDisplayName = props.bankDisplayName || props.settings?.bankName || 'CHEY MAB DEPOT';

  return (
    <CompactInvoiceItem
      invoice={invoice}
      formatCurrency={formatCurrency}
      qrPayload={qrPayload}
      bankDisplayName={bankDisplayName}
      isSingle={true}
      language={props.language}
    />
  );
}
