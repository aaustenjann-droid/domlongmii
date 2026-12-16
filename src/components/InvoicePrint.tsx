import { useState, useRef, useEffect, Fragment } from 'react';
import { useReactToPrint } from 'react-to-print';
import { useStore } from '../store';
import {
  Printer,
  ArrowLeft,
  CheckCircle2,
  QrCode,
  Stamp,
  Scale,
  Edit,
  Trash2,
  Truck,
  Languages,
  Sparkles,
  Receipt,
  Download,
  Send,
} from 'lucide-react';
import { numberToKhmerWords, numberToEnglishWords } from '../utils/khmerCurrency';
import { QRCodeSVG } from 'qrcode.react';
import { jsPDF } from 'jspdf';
import { SingleWholesaleProContent } from './ProInvoicePrint';
import { sendTelegramInvoice, isValidTelegramBotToken } from '../utils/telegram';

export type InvoiceVisualStyle = 'slip' | 'pro';

interface InvoicePrintProps {
  id: string;
  onBack: () => void;
  onEdit?: (id: string) => void;
  autoSendTelegram?: boolean;
  onAutoSendComplete?: () => void;
}

export default function InvoicePrint({
  id,
  onBack,
  onEdit,
  autoSendTelegram = false,
  onAutoSendComplete,
}: InvoicePrintProps) {
  const { invoices, settings, deleteInvoice } = useStore();
  const invoice = invoices.find((inv) => inv.id === id);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [isSendingTelegram, setIsSendingTelegram] = useState(false);
  const [telegramStatusMessage, setTelegramStatusMessage] = useState<{ success: boolean; message: string } | null>(null);
  const autoSentInvoiceIdRef = useRef<string | null>(null);

  const [activeStyle, setActiveStyle] = useState<InvoiceVisualStyle>(() => {
    const pref = (invoice?.templateStyle || settings.invoiceTemplate) as InvoiceVisualStyle;
    if (pref === 'slip' || pref === 'pro') {
      return pref;
    }
    return 'pro';
  });
  const [printLanguage, setPrintLanguage] = useState<'khmer' | 'english' | 'both'>(
    invoice?.invoiceLanguage || settings.invoiceLanguage || 'both'
  );
  const [showCustomerInfo, setShowCustomerInfo] = useState(
    Boolean(invoice?.customerName || invoice?.truckPlateNumber)
  );
  const [showStamp, setShowStamp] = useState(settings.showStamp ?? true);
  const [showQr, setShowQr] = useState(true);
  const [showWeighbridge, setShowWeighbridge] = useState(true);
  const [showSignatures, setShowSignatures] = useState(true);
  const [zoomMode, setZoomMode] = useState<'fit' | 'full'>('fit');
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const printableAreaRef = useRef<HTMLDivElement>(null);
  const [workspaceWidth, setWorkspaceWidth] = useState<number>(
    typeof window !== 'undefined' ? window.innerWidth - 32 : 760
  );
  const [contentHeight, setContentHeight] = useState<number>(1080);

  useEffect(() => {
    const updateDims = () => {
      if (workspaceRef.current) {
        setWorkspaceWidth(workspaceRef.current.clientWidth);
      } else if (typeof window !== 'undefined') {
        setWorkspaceWidth(window.innerWidth - 32);
      }
      if (printableAreaRef.current) {
        setContentHeight(printableAreaRef.current.scrollHeight || 1080);
      }
    };

    updateDims();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        updateDims();
      });
      if (workspaceRef.current) resizeObserver.observe(workspaceRef.current);
      if (printableAreaRef.current) resizeObserver.observe(printableAreaRef.current);
    }

    window.addEventListener('resize', updateDims);
    return () => {
      window.removeEventListener('resize', updateDims);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [activeStyle]);

  // For A4 Clean Template: base width is 760px.
  // If available workspace width is less than 760px, calculate exact scale:
  const availableWidth = workspaceWidth > 0 ? workspaceWidth - 16 : 760;
  const baseWidth = 760;
  const calculatedScale = availableWidth < baseWidth ? availableWidth / baseWidth : 1;
  const scaleFactor = zoomMode === 'fit' ? calculatedScale : 1;

  if (!invoice) {
    return (
      <div className="text-center p-12 bg-white rounded-xl shadow-sm border border-gray-100 max-w-lg mx-auto mt-10">
        <p className="text-red-500 font-medium text-lg mb-2">រកមិនឃើញវិក្កយបត្រ (Invoice not found)</p>
        <p className="text-gray-500 text-sm mb-6">
          វិក្កយបត្រដែលអ្នកស្វែងរកប្រហែលជាត្រូវបានលុប ឬមិនមាននៅក្នុងប្រព័ន្ធ។
        </p>
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary-600 text-white font-medium rounded-lg hover:bg-primary-700 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          ត្រឡប់ក្រោយ (Go Back)
        </button>
      </div>
    );
  }

  const captureInvoiceCanvasAndPdf = async () => {
    if (!printableAreaRef.current) return null;
    const html2canvas = (await import('html2canvas-pro')).default;

    const el = printableAreaRef.current;
    const prevTransform = el.style.transform;
    const prevTransformOrigin = el.style.transformOrigin;
    const prevMargin = el.style.margin;
    const prevBorder = el.style.border;
    const prevBoxShadow = el.style.boxShadow;

    el.style.transform = 'none';
    el.style.transformOrigin = 'initial';
    el.style.margin = '0 auto';
    el.style.border = 'none';
    el.style.boxShadow = 'none';

    const canvas = await html2canvas(el, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
      windowWidth: 800,
    });

    el.style.transform = prevTransform;
    el.style.transformOrigin = prevTransformOrigin;
    el.style.margin = prevMargin;
    el.style.border = prevBorder;
    el.style.boxShadow = prevBoxShadow;

    const imageBase64 = canvas.toDataURL('image/png');

    // Generate strictly 1-page A4 PDF scaled cleanly to fit without overflowing to page 2
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pageWidth = 210;
    const pageHeight = 297;
    const imgData = canvas.toDataURL('image/jpeg', 0.95);

    const ratio = Math.min(pageWidth / canvas.width, pageHeight / canvas.height);
    const renderWidth = canvas.width * ratio;
    const renderHeight = canvas.height * ratio;
    const offsetX = (pageWidth - renderWidth) / 2;
    const offsetY = 0;

    pdf.addImage(imgData, 'JPEG', offsetX, offsetY, renderWidth, renderHeight);

    return { imageBase64, pdf };
  };

  const handleDownloadPdf = async () => {
    if (!printableAreaRef.current || !invoice) return;
    setIsDownloadingPdf(true);
    try {
      const captured = await captureInvoiceCanvasAndPdf();
      if (captured) {
        captured.pdf.save(`${invoice.invoiceNumber || 'Invoice'}.pdf`);
      }
    } catch (err: any) {
      console.error('Download PDF error:', err);
      alert(`បរាជ័យក្នុងការទាញយក PDF: ${err.message || 'Unknown error'}`);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const sendInvoiceToTopic1 = async (isAuto = false) => {
    if (!invoice) return;
    if (!settings.telegramBotToken || !settings.telegramChatId) {
      if (!isAuto) {
        setTelegramStatusMessage({
          success: false,
          message: '⚠️ សូមកំណត់ Telegram Bot Token និង Chat ID នៅក្នុងការកំណត់ (Settings) ជាមុនសិន!',
        });
      }
      return;
    }
    if (!printableAreaRef.current) return;

    setIsSendingTelegram(true);
    setTelegramStatusMessage(null);
    try {
      const captured = await captureInvoiceCanvasAndPdf();
      if (!captured) return;

      const { imageBase64, pdf } = captured;
      const pdfBase64 = pdf.output('datauristring');

      const data = await sendTelegramInvoice({
        botToken: settings.telegramBotToken,
        chatId: settings.telegramChatId,
        invoiceNumber: invoice.invoiceNumber,
        customerName: invoice.customerName,
        totalAmount: invoice.totalAmount,
        currency: invoice.currency,
        imageBase64,
        pdfBase64,
      });

      if (data.success) {
        setTelegramStatusMessage({
          success: true,
          message: isAuto
            ? '🟢 បានផ្ញើវិក្កយបត្រនិងឯកសារ PDF ទៅ Telegram (Topic 1) ដោយស្វ័យប្រវត្តិជោគជ័យ!'
            : '🟢 បានផ្ញើវិក្កយបត្រនិងឯកសារ PDF ទៅ Telegram (Topic 1) ជោគជ័យ!',
        });
        setTimeout(() => setTelegramStatusMessage(null), 5000);
      } else {
        setTelegramStatusMessage({
          success: false,
          message: `🔴 បរាជ័យក្នុងការផ្ញើទៅ Telegram: ${data.error || 'Unknown error'}`,
        });
      }
    } catch (err: any) {
      setTelegramStatusMessage({
        success: false,
        message: `🔴 កំហុសបណ្តាញ: ${err.message || 'Network error'}`,
      });
    } finally {
      setIsSendingTelegram(false);
    }
  };

  const handleSendToTelegram = () => sendInvoiceToTopic1(false);

  useEffect(() => {
    if (
      !autoSendTelegram ||
      !invoice ||
      autoSentInvoiceIdRef.current === invoice.id ||
      !isValidTelegramBotToken(settings.telegramBotToken) ||
      !settings.telegramChatId?.trim()
    ) {
      return;
    }

    autoSentInvoiceIdRef.current = invoice.id;
    const timer = setTimeout(() => {
      sendInvoiceToTopic1(true).finally(() => {
        onAutoSendComplete?.();
      });
    }, 600);

    return () => clearTimeout(timer);
  }, [autoSendTelegram, invoice?.id, settings.telegramBotToken, settings.telegramChatId]);

  const reactToPrintFn = useReactToPrint({
    contentRef: printableAreaRef,
    documentTitle: invoice ? `${invoice.invoiceNumber}` : 'Invoice',
    pageStyle: `
      @page {
        size: ${activeStyle === 'pro' ? 'A4 portrait' : '80mm auto'};
        margin: 5mm;
      }
      @media print {
        * {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        body, html {
          width: 210mm;
          height: 297mm;
          margin: 0 !important;
          padding: 0 !important;
          background: white !important;
          overflow: hidden !important;
        }
        .clean-invoice-page {
          width: 200mm !important;
          height: 285mm !important;
          max-height: 285mm !important;
          overflow: hidden !important;
          margin: 0 auto !important;
          padding: 2mm !important;
          font-size: 10px !important;
          page-break-after: avoid !important;
          page-break-inside: avoid !important;
          break-after: avoid !important;
          break-inside: avoid !important;
        }
      }
    `,
    onAfterPrint: () => {
      setIsPrinting(false);
    },
    onPrintError: (errorLocation, error) => {
      console.warn('ReactToPrint failed:', errorLocation, error);
      setIsPrinting(false);
      try {
        window.print();
      } catch (e) {
        console.error('window.print() fallback failed:', e);
      }
    },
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
      console.warn('ReactToPrint trigger failed, attempting window.print():', err);
      try {
        window.print();
      } catch (err2) {
        console.error('window.print() also failed:', err2);
      }
      setTimeout(() => setIsPrinting(false), 800);
    }
  };

  const formatCurrency = (amount: number, curr: 'KHR' | 'USD' = invoice.currency) => {
    if (curr === 'USD') {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2,
      }).format(amount);
    }
    return (
      new Intl.NumberFormat('km-KH', {
        maximumFractionDigits: 0,
      }).format(amount) + ' ៛'
    );
  };

  const equivalentAmount =
    invoice.currency === 'KHR'
      ? invoice.totalAmount / (invoice.exchangeRate || settings.exchangeRate || 4100)
      : invoice.totalAmount * (invoice.exchangeRate || settings.exchangeRate || 4100);

  const amountInWords =
    printLanguage === 'english'
      ? numberToEnglishWords(invoice.totalAmount)
      : numberToKhmerWords(invoice.totalAmount);

  const unitLabelKh = invoice.unit === 'ton' ? 'តោន' : 'គីឡូក្រាម';
  const unitLabelEn = invoice.unit === 'ton' ? 'Tons' : 'Kg';

  const qrPaymentPayload = settings.customQrPayload?.trim()
    ? settings.customQrPayload.trim()
    : `KHQR:${settings.bankName || 'ABA'}|ACC:${
        settings.bankAccountNumber || '001888999'
      }|AMT:${invoice.totalAmount}|CUR:${invoice.currency}|INV:${invoice.invoiceNumber}`;


  return (
    <div className="max-w-5xl mx-auto pb-12">
      {/* Top Action & Style Controls - Hidden when Printing */}
      <div className="print:hidden space-y-3 mb-6">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3.5">
          {/* Row 1: Navigation & Options */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            {/* Navigation Buttons */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onBack}
                className="flex items-center gap-1.5 px-3 py-2 text-slate-700 hover:bg-slate-100 rounded-xl transition-colors font-medium text-xs cursor-pointer border border-slate-200 bg-slate-50"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>បញ្ជីវីក្កយបត្រ</span>
              </button>
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(invoice.id)}
                  className="flex items-center gap-1.5 px-3 py-2 text-blue-700 hover:bg-blue-50 rounded-xl transition-colors font-medium text-xs border border-blue-200 cursor-pointer"
                >
                  <Edit className="w-4 h-4" />
                  <span>កែសម្រួល</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                className="flex items-center gap-1.5 px-3 py-2 text-rose-600 hover:bg-rose-50 rounded-xl transition-colors font-medium text-xs border border-rose-200 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>លុប</span>
              </button>
            </div>

            {/* Template & Language Selectors */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Style Selector */}
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setActiveStyle('slip')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    activeStyle === 'slip'
                      ? 'bg-white text-slate-900 shadow-2xs font-bold ring-1 ring-slate-900/10'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5 text-amber-700" />
                  <span>Slip</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveStyle('pro')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    activeStyle === 'pro'
                      ? 'bg-white text-slate-900 shadow-2xs font-bold ring-1 ring-slate-900/10'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                  <span>Table Invoice</span>
                </button>
              </div>
            </div>
          </div>

          {/* Row 2: Prominent Action Buttons (Print, Download PDF, Telegram) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={handlePrint}
              disabled={isPrinting}
              className="flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-900 text-white font-bold rounded-xl hover:bg-slate-800 active:scale-98 transition-all shadow-xs cursor-pointer text-xs disabled:opacity-75"
              title="បោះពុម្ពវិក្កយបត្រ (Print Invoice)"
            >
              <Printer className={`w-4 h-4 text-emerald-400 ${isPrinting ? 'animate-pulse' : ''}`} />
              <span>{isPrinting ? 'កំពុងបោះពុម្ព...' : 'បោះពុម្ពវិក្កយបត្រ (Print)'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isDownloadingPdf}
              className="flex items-center justify-center gap-2 py-2.5 px-4 bg-emerald-700 text-white font-bold rounded-xl hover:bg-emerald-800 active:scale-98 transition-all shadow-xs cursor-pointer text-xs disabled:opacity-75"
              title="ទាញយកជា PDF (Download PDF)"
            >
              <Download className={`w-4 h-4 text-white ${isDownloadingPdf ? 'animate-pulse' : ''}`} />
              <span>{isDownloadingPdf ? 'កំពុងទាញយក PDF...' : 'ទាញយកជា PDF'}</span>
            </button>
            <button
              type="button"
              onClick={handleSendToTelegram}
              disabled={isSendingTelegram}
              className="flex items-center justify-center gap-2 py-2.5 px-4 bg-sky-600 text-white font-bold rounded-xl hover:bg-sky-700 active:scale-98 transition-all shadow-xs cursor-pointer text-xs disabled:opacity-75"
              title="ផ្ញើវិក្កយបត្រទៅ Telegram Bot (Send to Telegram)"
            >
              <Send className={`w-4 h-4 text-white ${isSendingTelegram ? 'animate-bounce' : ''}`} />
              <span>{isSendingTelegram ? 'កំពុងផ្ញើ...' : 'ផ្ញើទៅ Telegram'}</span>
            </button>
          </div>
        </div>
      </div>

      {telegramStatusMessage && (
        <div
          className={`p-3 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-between gap-3 shadow-xs border ${
            telegramStatusMessage.success
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{telegramStatusMessage.message}</span>
          <button
            type="button"
            onClick={() => setTelegramStatusMessage(null)}
            className={`font-bold text-xs cursor-pointer px-2 py-0.5 rounded-lg ${
              telegramStatusMessage.success
                ? 'text-emerald-700 hover:text-emerald-900 bg-emerald-100'
                : 'text-rose-700 hover:text-rose-900 bg-rose-100'
            }`}
          >
            បិទ
          </button>
        </div>
      )}

      {/* A4 Paper Sheet Workspace with horizontal scroll for exact desktop preview */}
      <div
        ref={workspaceRef}
        className={`p-2 sm:p-4 md:p-6 lg:p-8 rounded-2xl flex flex-col items-center overflow-x-auto w-full transition-all ${
          activeStyle === 'clean' ? 'bg-slate-200/80 shadow-inner' : 'bg-gray-100/80'
        }`}
      >
        {/* Viewport container */}
        <div className="w-full flex justify-center">
          {/* Scaled Wrapper for centering and sizing */}
          <div
            style={
              scaleFactor < 1 && zoomMode === 'fit'
                ? {
                    width: `${baseWidth * scaleFactor}px`,
                    height: `${contentHeight * scaleFactor}px`,
                    maxWidth: '100%',
                  }
                : {
                    width: activeStyle === 'pro' ? '760px' : '100%',
                    maxWidth: '100%',
                  }
            }
            className="relative mx-auto flex justify-center"
          >
            {/* PHYSICAL A4 PAPER SHEET CONTAINER (Maintains true A4 proportions: width 210mm / min 760px) */}
            <div
              ref={printableAreaRef}
              id="printable-area"
              style={{
                transform: `scale(${zoomLevel * (scaleFactor < 1 && zoomMode === 'fit' ? scaleFactor : 1)})`,
                transformOrigin: 'top center',
              }}
              className={
                activeStyle === 'pro'
                  ? 'w-[210mm] min-w-[760px] max-w-[210mm] min-h-[297mm] bg-white text-slate-900 shadow-[0_14px_50px_rgba(0,0,0,0.16)] rounded-none print:shadow-none print:border-none print:rounded-none print:w-[200mm] print:h-[285mm] print:max-h-[285mm] print:m-0 print:p-2 transition-all'
                  : 'w-full max-w-[130mm] bg-white text-slate-900 shadow-lg rounded-lg print:shadow-none print:border-none print:rounded-none'
              }
            >
          {activeStyle === 'slip' ? (
            <CompactScaleSlipTemplate
              invoice={invoice}
              settings={settings}
              formatCurrency={formatCurrency}
              equivalentAmount={equivalentAmount}
              amountInWords={amountInWords}
              unitLabelKh={unitLabelKh}
              unitLabelEn={unitLabelEn}
              showCustomerInfo={showCustomerInfo}
              showStamp={showStamp}
              showQr={showQr}
              showWeighbridge={showWeighbridge}
              showSignatures={showSignatures}
              qrPaymentPayload={qrPaymentPayload}
              language={printLanguage}
            />
          ) : activeStyle === 'clean' ? (
            <CleanInvoiceTemplate
              invoice={invoice}
              settings={settings}
              formatCurrency={formatCurrency}
              equivalentAmount={equivalentAmount}
              amountInWords={amountInWords}
              unitLabelKh={unitLabelKh}
              unitLabelEn={unitLabelEn}
              showCustomerInfo={showCustomerInfo}
              showStamp={showStamp}
              showQr={showQr}
              showWeighbridge={showWeighbridge}
              showSignatures={showSignatures}
              qrPaymentPayload={qrPaymentPayload}
              language={printLanguage}
            />
          ) : (
            <SingleWholesaleProContent
              invoice={invoice}
              settings={settings}
              formatCurrency={formatCurrency}
              wb={invoice.weighbridge}
              subtotal={invoice.totalAmount || 0}
              deposit={invoice.depositAmount || 0}
              remaining={invoice.remainingAmount ?? ((invoice.totalAmount || 0) - (invoice.depositAmount || 0))}
              qrPayload={qrPaymentPayload}
              bankDisplayName={settings.bankAccountName || settings.bankName || settings.companyNameEnglish || 'CASSAVA DEPOT'}
              isCompact={false}
            />
          )}
            </div>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal (Native In-App Dialog, no window.confirm) */}
      {showDeleteModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          onClick={() => setShowDeleteModal(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 font-khmer">
                  លុបវិក្កយបត្រ (Delete Invoice)
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  {invoice.invoiceNumber}
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-khmer">
              តើអ្នកពិតជាចង់លុបវិក្កយបត្រលេខ <strong>{invoice.invoiceNumber}</strong> របស់អតិថិជន{' '}
              <strong>{invoice.customerName || 'ទូទៅ'}</strong> នេះមែនទេ? សកម្មភាពនេះមិនអាចត្រឡប់វិញបានទេ។
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                បោះបង់ (Cancel)
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = invoice.id;
                  setShowDeleteModal(false);
                  deleteInvoice(targetId);
                  onBack();
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors shadow-xs cursor-pointer flex items-center gap-1.5"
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

// -------------------------------------------------------------
// Format Clean Date Helper
// -------------------------------------------------------------
function formatCleanDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      const day = d.getDate();
      const monthNames = [
        'January',
        'February',
        'March',
        'April',
        'May',
        'June',
        'July',
        'August',
        'September',
        'October',
        'November',
        'December',
      ];
      return `${day} ${monthNames[d.getMonth()]} ${d.getFullYear()}`;
    }
  } catch (e) {}
  return dateStr;
}

interface CommonTemplateProps {
  invoice: any;
  settings: any;
  formatCurrency: (amount: number, curr?: 'KHR' | 'USD') => string;
  equivalentAmount: number;
  amountInWords: string;
  unitLabelKh: string;
  unitLabelEn: string;
  showCustomerInfo: boolean;
  showStamp: boolean;
  showQr: boolean;
  showWeighbridge: boolean;
  showSignatures: boolean;
  qrPaymentPayload: string;
  language?: 'khmer' | 'english' | 'both';
}

// ============================================================================
// STYLE 1: CLEAN INVOICE ON A4 PAPER SHEET
// (Gross Weight, Tare Weight, Net Weight, Deduction Factor, and Payable Weight
// on DIFFERENT ROWS in table, sized perfectly for standard A4 paper 210mm × 297mm)
// ============================================================================
function CleanInvoiceTemplate({
  invoice,
  settings,
  formatCurrency,
  equivalentAmount,
  amountInWords,
  unitLabelKh,
  unitLabelEn,
  showCustomerInfo,
  showStamp,
  showQr,
  showWeighbridge,
  showSignatures,
  qrPaymentPayload,
  language = 'both',
}: CommonTemplateProps) {
  const wb = invoice.weighbridge;
  const companyNameEn = settings.companyNameEnglish || 'CHEY MAB PRODUCE DEPOT';
  const companyNameKh = settings.companyNameKhmer || 'ដេប៉ូ ចែម៉ាប់';

  const subtotal = invoice.totalAmount;
  const finalTotal =
    invoice.remainingAmount ?? invoice.totalAmount - (invoice.depositAmount || 0);
  const isPaid = invoice.paymentStatus === 'paid';
  const isPartial = invoice.paymentStatus === 'partial';

  return (
    <div className="clean-invoice-page w-full h-full min-h-[297mm] p-6 sm:p-8 text-slate-900 bg-white flex flex-col justify-between print:p-1 print:m-0 print:min-h-0 print:text-[10px]">
      <div>
        {/* Top Header: Unboxed Minimalist Brand & Editorial Title */}
        <div className="flex flex-col sm:flex-row justify-between items-start pb-6 mb-6 print:pb-2 print:mb-2 border-b border-slate-200 gap-6 print:gap-2">
          <div>
            <h2 className="font-serif-luxury text-3xl font-bold tracking-tight text-slate-950">
              {companyNameEn}
            </h2>
            {companyNameKh && (
              <p className="font-khmer text-sm text-slate-800 font-semibold mt-1">
                {companyNameKh}
              </p>
            )}
            {/* Clean inline unboxed metadata */}
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono mt-2">
              {settings.companyTagline && (
                <>
                  <span>{settings.companyTagline}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              {settings.companyPhone && (
                <>
                  <span>Tel: {settings.companyPhone}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>Weighbridge Scale Depot</span>
            </div>
            {settings.companyAddressKhmer && (
              <p className="text-xs text-slate-500 font-khmer mt-1 max-w-md">
                {settings.companyAddressKhmer}
              </p>
            )}
          </div>

          <div className="text-left sm:text-right shrink-0">
            <h1 className="text-4xl md:text-5xl font-serif-luxury font-normal text-slate-950 tracking-tight">
              Invoice
            </h1>
            <div className="flex items-center sm:justify-end gap-2 text-xs font-mono mt-2">
              <span className="text-slate-400 uppercase tracking-wider font-semibold">
                COMMERCIAL INVOICE
              </span>
              <span aria-hidden="true">·</span>
              {isPaid ? (
                <span className="text-emerald-700 font-bold uppercase tracking-wider">
                  ● PAID IN FULL
                </span>
              ) : isPartial ? (
                <span className="text-amber-700 font-bold uppercase tracking-wider">
                  ● PARTIAL DEPOSIT
                </span>
              ) : (
                <span className="text-rose-700 font-bold uppercase tracking-wider">
                  ○ DUE UPON RECEIPT
                </span>
              )}
            </div>

            <div className="mt-3 space-y-1 text-xs font-mono text-slate-600">
              <div className="flex sm:justify-end items-center gap-2">
                <span className="text-slate-400">Invoice Number:</span>
                <span className="font-bold text-slate-950">{invoice.invoiceNumber}</span>
              </div>
              <div className="flex sm:justify-end items-center gap-2">
                <span className="text-slate-400">Issue Date:</span>
                <span>{formatCleanDate(invoice.date)}</span>
              </div>
              {invoice.time && (
                <div className="flex sm:justify-end items-center gap-2">
                  <span className="text-slate-400">Time:</span>
                  <span>{invoice.time}</span>
                </div>
              )}
              <div className="flex sm:justify-end items-center gap-2">
                <span className="text-slate-400">Currency:</span>
                <span className="font-semibold text-slate-900">{invoice.currency}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Client & Transport Info (Clean 2-Column Unboxed) */}
        {showCustomerInfo && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pb-8 mb-8 print:pb-2 print:mb-2 border-b border-slate-100 text-xs">
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest font-mono mb-2 print:mb-1">
                BILLED TO / ចេញជូនអតិថិជន
              </p>
              <p className="text-base font-bold text-slate-950 font-khmer">
                {invoice.customerName || 'អតិថិជនទូទៅ (Customer)'}
              </p>
              {invoice.customerPhone && (
                <p className="text-slate-600 font-mono mt-1">Tel: {invoice.customerPhone}</p>
              )}
              {invoice.customerAddress && (
                <p className="text-slate-500 font-khmer mt-1 max-w-sm">
                  {invoice.customerAddress}
                </p>
              )}
            </div>

            <div className="space-y-1.5 md:text-right">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest font-mono mb-2 print:mb-1">
                TRANSPORT & WEIGHBRIDGE / ការដឹកជញ្ជូន
              </p>
              {invoice.truckPlateNumber ? (
                <p className="text-sm font-bold text-slate-900 font-mono">
                  Plate No: <span className="font-black text-slate-950">{invoice.truckPlateNumber}</span>
                </p>
              ) : (
                <p className="text-slate-400 italic">Plate No: Unspecified</p>
              )}
              {invoice.driverName && (
                <p className="text-slate-700 font-khmer">
                  Driver / អ្នកបើកបរ: <strong>{invoice.driverName}</strong>
                </p>
              )}
              <p className="text-slate-500 font-mono">
                Unit of Measure: {unitLabelKh} ({unitLabelEn})
              </p>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* WEIGHBRIDGE BREAKDOWN & ITEMS: Matching the exact slip style from image   */}
        {/* ========================================================================= */}
        <div className="mb-6 print:mb-2 w-full space-y-3.5 print:space-y-1 font-mono">
          {/* Metadata Bar (Slip No / Date) */}
          <div className="py-3 print:py-1 border-y border-dashed border-slate-300 flex flex-wrap justify-between items-center text-sm sm:text-base">
            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-medium">Invoice No:</span>
              <strong className="text-slate-950 font-bold text-sm sm:text-base">{invoice.invoiceNumber}</strong>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-medium">Date:</span>
              <span className="text-slate-900 font-semibold">{formatCleanDate(invoice.date)} {invoice.time || ''}</span>
            </div>
          </div>

          {/* Weighbridge Breakdown */}
          {wb && showWeighbridge && (
            <div className="py-3 sm:py-3.5 print:py-1 border-b border-dashed border-slate-300 space-y-2 sm:space-y-2.5 print:space-y-0.5">
              <div className="flex justify-between items-center">
                <span className="font-khmer text-slate-700 text-sm sm:text-base font-semibold">
                  ទម្ងន់សរុប:
                </span>
                <strong className="text-slate-950 font-bold text-base sm:text-lg font-mono">
                  {wb.grossWeight.toLocaleString()} {unitLabelKh}
                </strong>
              </div>
              <div className="flex justify-between items-center text-rose-700">
                <span className="font-khmer font-semibold text-sm sm:text-base">
                  ទម្ងន់រថយន្តទទេ:
                </span>
                <strong className="font-bold text-base sm:text-lg font-mono">
                  -{wb.tareWeight.toLocaleString()} {unitLabelKh}
                </strong>
              </div>
              <div className="flex justify-between items-center text-blue-900 font-bold">
                <span className="font-khmer text-sm sm:text-base">
                  ទម្ងន់ទំនិញសុទ្ធ:
                </span>
                <strong className="text-base sm:text-lg font-mono">
                  {wb.netWeight.toLocaleString()} {unitLabelKh}
                </strong>
              </div>
              {wb.deductionFactor && (
                <div className="flex justify-between items-center text-amber-800">
                  <span className="font-khmer font-semibold text-sm sm:text-base">
                    មេគុណកាត់កង:
                  </span>
                  <strong className="text-base sm:text-lg font-mono">
                    ×{wb.deductionFactor}
                  </strong>
                </div>
              )}
              <div className="flex justify-between items-center text-emerald-950 font-black border-t border-slate-300 pt-2.5 print:pt-1 mt-1 text-base sm:text-lg">
                <span className="font-khmer font-bold">
                  ទម្ងន់ទូទាត់:
                </span>
                <span className="text-lg sm:text-xl font-black font-mono">
                  {wb.payableWeight.toLocaleString()} {unitLabelKh}
                </span>
              </div>
            </div>
          )}

          {/* Items list */}
          <div className="py-3 sm:py-3.5 print:py-1 border-b-2 border-dashed border-slate-300 space-y-2.5 print:space-y-1">
            {invoice.items.map((item: any, idx: number) => {
              const isWbItem = idx === 0 && wb;
              const itemQty =
                isWbItem &&
                invoice.unit === 'kg' &&
                item.quantity > 50000 &&
                wb.payableWeight < 50000
                  ? wb.payableWeight
                  : item.quantity;

              return (
                <div key={item.id || idx} className="space-y-1 print:space-y-0.5">
                  <div className="font-khmer font-bold text-slate-950 text-base sm:text-lg">
                    {item.productName}
                  </div>
                  <div className="flex justify-between items-baseline text-slate-700 text-sm sm:text-base font-mono">
                    <span>
                      {itemQty.toLocaleString()} {unitLabelKh} × {formatCurrency(item.unitPrice)}
                    </span>
                    <strong className="text-slate-950 font-black text-lg sm:text-xl">
                      {formatCurrency(item.total)}
                    </strong>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Payment QR (Left) and Total Due (Right) side-by-side */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-end mb-8 pt-2 print:mb-2 print:gap-3 print:pt-0.5">
          {/* Left Side: Pure QR Code without outline boxes */}
          {showQr ? (
            <div className="flex items-end print:scale-80 print:origin-bottom-left">
              <QRCodeSVG value={qrPaymentPayload} size={180} />
            </div>
          ) : (
            <div></div>
          )}

          {/* Right Side: Payment Info (on top of Total, align start) & Total Due */}
          <div className="space-y-3 print:space-y-1">
            {/* Bank Payment Info moved on top of Total Due, aligned start */}
            {showQr && (
              <div className="text-left space-y-1 pb-3 print:pb-1 border-b border-slate-200/90">
                <p className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-widest font-mono">
                  SCAN TO PAY / ស្កេនទូទាត់
                </p>
                <p className="font-black text-slate-950 text-base">{settings.bankName || 'ABA Bank'}</p>
                <div className="text-xs text-slate-600 font-mono space-y-0.5">
                  <p>
                    Name: <strong className="text-slate-900 font-semibold">{settings.bankAccountName || companyNameEn}</strong>
                  </p>
                  <p className="text-slate-900">
                    Account:{' '}
                    <strong className="text-sm sm:text-base font-black text-slate-950 tracking-wider">
                      {settings.bankAccountNumber || '001 888 999'}
                    </strong>
                  </p>
                </div>
              </div>
            )}

            {invoice.depositAmount && invoice.depositAmount > 0 ? (
              <div className="flex justify-between items-center py-1 print:py-0.5 text-rose-700 font-mono text-xs sm:text-sm">
                <span className="uppercase tracking-wider">Advance Deposit / ប្រាក់កក់:</span>
                <span className="font-bold">
                  -{formatCurrency(invoice.depositAmount)}
                </span>
              </div>
            ) : null}

            {/* Grand Total - Matching screenshot */}
            <div className="border-t-2 border-b-2 border-slate-950 py-3 print:py-1 flex justify-between items-baseline font-black font-mono">
              <span className="text-sm sm:text-base tracking-wider text-slate-900">TOTAL:</span>
              <span className="text-2xl sm:text-3xl text-slate-950">
                {formatCurrency(finalTotal)}
              </span>
            </div>

            {/* Amount In Words Quote */}
            <p className="text-right text-xs sm:text-sm font-khmer text-slate-600 pt-0.5 italic">
              « {amountInWords} »
            </p>
          </div>
        </div>
      </div>

      {/* Signatures & Clean Footer: Bigger & more prominent per user request */}
      <div className="pt-8 border-t border-slate-200 print:pt-2">
        {showSignatures && (
          <div className="grid grid-cols-2 gap-10 text-xs sm:text-sm pb-6 print:pb-1">
            <div>
              <p className="font-bold text-slate-950 font-mono text-xs sm:text-sm uppercase tracking-wider">
                Receiver Signature
              </p>
              <p className="text-xs sm:text-sm text-slate-500 font-khmer mt-0.5">ហត្ថលេខាអ្នកទទួលទំនិញ</p>
              <div className="mt-16 sm:mt-20 border-b-2 border-slate-400 w-52 sm:w-64 print:mt-6 print:w-40"></div>
              <p className="text-xs sm:text-sm font-bold text-slate-800 font-mono mt-2 print:mt-1">
                {invoice.customerName || 'Customer / Receiver'}
              </p>
            </div>

            <div className="text-right">
              <p className="font-bold text-slate-950 font-mono text-xs sm:text-sm uppercase tracking-wider">
                Authorized Signatory
              </p>
              <p className="text-xs sm:text-sm text-slate-500 font-khmer mt-0.5">ហត្ថលេខាអ្នកមានសិទ្ធិ</p>
              <div className="mt-16 sm:mt-20 border-b-2 border-slate-400 w-52 sm:w-64 ml-auto print:mt-6 print:w-40"></div>
              <p className="text-xs sm:text-sm font-bold text-slate-800 font-mono mt-2 print:mt-1">
                {invoice.driverName || settings.sellerName || 'Authorized Signatory'}
              </p>
            </div>
          </div>
        )}

        <p className="text-center text-xs text-slate-400 font-mono pt-4">
          Commercial Weighbridge Invoice • វិក្កយបត្រថ្លឹងទំនិញស្របច្បាប់
        </p>
      </div>
    </div>
  );
}

// ============================================================================
// STYLE 2: COMPACT SCALE SLIP (80mm Scale Receipt Ticket)
// Dotted dividers, compact receipt typography, optimized for scale vouchers.
// ============================================================================
function CompactScaleSlipTemplate(props: CommonTemplateProps) {
  const {
    invoice,
    settings,
    formatCurrency,
    amountInWords,
    unitLabelKh,
    showStamp,
    showQr,
    showWeighbridge,
    qrPaymentPayload,
  } = props;

  const wb = invoice.weighbridge;
  const companyNameEn = settings.companyNameEnglish || 'CHEY MAB PRODUCE DEPOT';
  const companyNameKh = settings.companyNameKhmer || 'ដេប៉ូ ចែម៉ាប់';
  const finalTotal =
    invoice.remainingAmount ?? invoice.totalAmount - (invoice.depositAmount || 0);

  return (
    <div className="w-full max-w-[130mm] mx-auto p-6 text-slate-900 bg-white font-mono text-xs print:p-2 print:w-full print:max-w-full">
      <div className="text-center pb-3 border-b-2 border-dashed border-slate-300">
        <h2 className="font-kontomruy text-base text-slate-950">{companyNameKh}</h2>
        <p className="text-[11px] text-slate-600">{companyNameEn}</p>
        <p className="text-[10px] text-slate-400 mt-0.5">
          {settings.companyPhone && `Tel: ${settings.companyPhone}`}
        </p>
        <p className="text-xs font-bold text-slate-900 mt-2 uppercase tracking-wider">
          *** បង្កាន់ដៃថ្លឹងទំនិញ (SCALE TICKET) ***
        </p>
      </div>

      <div className="py-2.5 border-b border-dashed border-slate-300 space-y-1 text-[11px]">
        <div className="flex justify-between">
          <span className="text-slate-500">Slip No:</span>
          <strong>{invoice.invoiceNumber}</strong>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Date:</span>
          <span>{formatCleanDate(invoice.date)} {invoice.time || ''}</span>
        </div>
        {invoice.customerName && (
          <div className="flex justify-between">
            <span className="text-slate-500">Customer:</span>
            <span className="font-khmer font-bold">{invoice.customerName}</span>
          </div>
        )}
        {invoice.truckPlateNumber && (
          <div className="flex justify-between">
            <span className="text-slate-500">Truck Plate:</span>
            <strong>{invoice.truckPlateNumber}</strong>
          </div>
        )}
      </div>

      {wb && showWeighbridge && (
        <div className="py-2.5 border-b border-dashed border-slate-300 space-y-1 text-xs">
          <div className="flex justify-between">
            <span>ទម្ងន់សរុប:</span>
            <strong>{wb.grossWeight.toLocaleString()} {unitLabelKh}</strong>
          </div>
          <div className="flex justify-between text-rose-700">
            <span>ទម្ងន់រថយន្តទទេ:</span>
            <strong>-{wb.tareWeight.toLocaleString()} {unitLabelKh}</strong>
          </div>
          <div className="flex justify-between text-blue-900 font-bold">
            <span>ទម្ងន់ទំនិញសុទ្ធ:</span>
            <strong>{wb.netWeight.toLocaleString()} {unitLabelKh}</strong>
          </div>
          {wb.deductionFactor && (
            <div className="flex justify-between text-amber-800">
              <span>មេគុណកាត់កង:</span>
              <strong>×{wb.deductionFactor}</strong>
            </div>
          )}
          <div className="flex justify-between text-emerald-950 font-black border-t border-slate-200 pt-1">
            <span>ទម្ងន់ទូទាត់:</span>
            <span>{wb.payableWeight.toLocaleString()} {unitLabelKh}</span>
          </div>
        </div>
      )}

      {/* Items list */}
      <div className="py-2.5 border-b-2 border-dashed border-slate-300 space-y-2">
        {invoice.items.map((item: any, idx: number) => (
          <div key={idx} className="space-y-0.5">
            <div className="font-khmer font-bold text-slate-950">{item.productName}</div>
            <div className="flex justify-between text-slate-600 text-[11px]">
              <span>{item.quantity.toLocaleString()} {unitLabelKh} × {formatCurrency(item.unitPrice)}</span>
              <strong className="text-slate-900">{formatCurrency(item.total)}</strong>
            </div>
          </div>
        ))}
      </div>

      {/* Total */}
      <div className="py-3 border-b-2 border-dashed border-slate-300 space-y-1 text-sm">
        <div className="flex justify-between items-baseline font-black">
          <span className="text-xs">TOTAL:</span>
          <span className="text-lg">{formatCurrency(finalTotal)}</span>
        </div>
        <p className="text-[10px] font-khmer text-slate-500 italic text-right">
          « {amountInWords} »
        </p>
      </div>

      {showQr && (
        <div className="py-3 text-center border-b border-dashed border-slate-300">
          <div className="inline-block p-1 bg-white">
            <QRCodeSVG value={qrPaymentPayload} size={80} />
          </div>
          <span className="text-[9px] text-slate-500 block mt-1">KHQR PAYMENT</span>
        </div>
      )}

      {showStamp && (
        <div className="py-2 text-center text-red-600 font-bold text-xs uppercase tracking-widest">
          ★ PAID IN FULL / បានទូទាត់ប្រាក់រួច ★
        </div>
      )}

      <div className="text-center pt-3 text-[10px] text-slate-400">
        *** សូមអរគុណ! THANK YOU! ***
      </div>
    </div>
  );
}
