export interface TelegramResult {
  success: boolean;
  message?: string;
  error?: string;
}

export function normalizeBotToken(raw?: string): string {
  return String(raw || '')
    .trim()
    .replace(/^bot(?=\d+:)/i, '');
}

export function isValidTelegramBotToken(raw?: string): boolean {
  const token = normalizeBotToken(raw);
  return /^\d{5,}:[A-Za-z0-9_-]{20,}$/.test(token);
}

function normalizeChatId(raw?: string): string {
  return String(raw || '').trim();
}

function normalizeThreadId(raw?: string): string | undefined {
  const trimmed = String(raw || '').trim();
  return trimmed ? trimmed : undefined;
}

async function safeParseJson(res: Response): Promise<{ isJson: boolean; data: any; rawText: string }> {
  const rawText = await res.text();
  try {
    const data = JSON.parse(rawText);
    return { isJson: true, data, rawText };
  } catch {
    return { isJson: false, data: null, rawText };
  }
}

async function postBackendOrFallback(
  apiPath: string,
  body: Record<string, unknown>,
  directFallback: () => Promise<TelegramResult>
): Promise<TelegramResult> {
  try {
    const res = await fetch(apiPath, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const parsed = await safeParseJson(res);
    if (parsed.isJson && parsed.data && typeof parsed.data === 'object') {
      if (parsed.data.success) {
        return { success: true, message: parsed.data.message };
      }
      // If backend returned a genuine Telegram API / validation error JSON, surface it
      if (res.status !== 404 && res.status !== 405) {
        return { success: false, error: parsed.data.error || 'Telegram API error' };
      }
    }
    // Non-JSON (e.g. Vercel 404 "The page could not be found") or 404/405 -> call Telegram API directly
  } catch {
    // Network/route unreachable -> fall back to direct Telegram API
  }

  return directFallback();
}

function dataUriToBlob(dataUri: string, fallbackMime: string): Blob | null {
  const idx = dataUri.indexOf(';base64,');
  if (idx === -1) return null;
  const mime = dataUri.slice(5, idx) || fallbackMime;
  const b64 = dataUri.slice(idx + 8);
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function sendTelegramTest(params: {
  botToken?: string;
  chatId?: string;
  messageThreadId?: string;
}): Promise<TelegramResult> {
  const botToken = normalizeBotToken(params.botToken);
  const chatId = normalizeChatId(params.chatId);
  const messageThreadId = normalizeThreadId(params.messageThreadId);

  if (!botToken || !chatId) {
    return { success: false, error: 'Bot Token and Chat ID are required.' };
  }

  return postBackendOrFallback(
    '/api/telegram/test',
    { botToken, chatId, messageThreadId },
    async () => {
      const payload: Record<string, unknown> = {
        chat_id: chatId,
        text: '🟢 Test connection successful from Cassava Weighbridge & Invoice System!',
      };
      if (messageThreadId) payload.message_thread_id = messageThreadId;

      const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const parsed = await safeParseJson(res);
      if (parsed.isJson && parsed.data?.ok) {
        return { success: true, message: 'Connection successful!' };
      }
      return {
        success: false,
        error: parsed.data?.description || `HTTP ${res.status}: Failed to connect to Telegram`,
      };
    }
  );
}

export async function sendTelegramDailyAlert(params: {
  botToken?: string;
  chatId?: string;
  messageThreadId?: string;
  summary: {
    date: string;
    totalInvoices: number;
    totalTonnage: number;
    totalRevenue: number;
  };
}): Promise<TelegramResult> {
  const botToken = normalizeBotToken(params.botToken);
  const chatId = normalizeChatId(params.chatId);
  const messageThreadId = normalizeThreadId(params.messageThreadId);

  if (!botToken || !chatId) {
    return { success: false, error: 'Bot Token and Chat ID are required.' };
  }

  return postBackendOrFallback(
    '/api/telegram/daily-alert',
    { botToken, chatId, messageThreadId, summary: params.summary },
    async () => {
      const text =
        `📊 *DAILY SUMMARY ALERT / សេចក្តីសង្ខេបប្រចាំថ្ងៃ*\n` +
        `📅 កាលបរិច្ឆេទ: \`${params.summary.date}\`\n\n` +
        `• វិក្កយបត្រសរុបថ្ងៃនេះ: *${params.summary.totalInvoices} ប័ណ្ណ*\n` +
        `• បរិមាណទំនិញសរុប: *${params.summary.totalTonnage.toFixed(2)} តោន*\n` +
        `• ចរាចរទឹកប្រាក់សរុប: *${Number(params.summary.totalRevenue || 0).toLocaleString()} ៛*\n\n` +
        `🟢 ប្រព័ន្ធដំណើរការធម្មតា (System Normal)`;

      const payload: Record<string, unknown> = {
        chat_id: chatId,
        text,
        parse_mode: 'Markdown',
      };
      if (messageThreadId) payload.message_thread_id = messageThreadId;

      const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const parsed = await safeParseJson(res);
      if (parsed.isJson && parsed.data?.ok) {
        return { success: true, message: 'Daily alert sent to Telegram topic successfully!' };
      }
      return {
        success: false,
        error: parsed.data?.description || `HTTP ${res.status}: Telegram API error`,
      };
    }
  );
}

export async function sendTelegramBackup(params: {
  botToken?: string;
  chatId?: string;
  messageThreadId?: string;
  backupData: unknown;
  backupFileName: string;
}): Promise<TelegramResult> {
  const botToken = normalizeBotToken(params.botToken);
  const chatId = normalizeChatId(params.chatId);
  const messageThreadId = normalizeThreadId(params.messageThreadId);

  if (!botToken || !chatId) {
    return { success: false, error: 'Bot Token and Chat ID are required.' };
  }

  return postBackendOrFallback(
    '/api/telegram/backup-data',
    {
      botToken,
      chatId,
      messageThreadId,
      backupData: params.backupData,
      backupFileName: params.backupFileName,
    },
    async () => {
      const jsonStr = JSON.stringify(params.backupData, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const formData = new FormData();
      formData.append('chat_id', chatId);
      if (messageThreadId) formData.append('message_thread_id', messageThreadId);
      formData.append(
        'caption',
        `💾 *AUTOMATED DATA BACKUP / បម្រុងទុកទិន្នន័យប្រព័ន្ធ*\n` +
          `• ពេលវេលា: \`${new Date().toLocaleString()}\`\n` +
          `• ស្ថានភាព: ជោគជ័យ (Successful backup)`
      );
      formData.append('parse_mode', 'Markdown');
      formData.append('document', blob, params.backupFileName);

      const res = await fetch(`https://api.telegram.org/bot${botToken}/sendDocument`, {
        method: 'POST',
        body: formData,
      });
      const parsed = await safeParseJson(res);
      if (parsed.isJson && parsed.data?.ok) {
        return { success: true, message: 'Data backup sent to Telegram topic successfully!' };
      }
      return {
        success: false,
        error: parsed.data?.description || `HTTP ${res.status}: Telegram API error`,
      };
    }
  );
}

export async function sendTelegramInvoice(params: {
  botToken?: string;
  chatId?: string;
  messageThreadId?: string;
  invoiceNumber: string;
  customerName?: string;
  totalAmount: number;
  currency: 'KHR' | 'USD';
  imageBase64: string;
  pdfBase64?: string;
}): Promise<TelegramResult> {
  const botToken = normalizeBotToken(params.botToken);
  const chatId = normalizeChatId(params.chatId);
  const messageThreadId = normalizeThreadId(params.messageThreadId);

  if (!botToken || !chatId) {
    return { success: false, error: 'Telegram Bot Token and Chat ID not configured in settings.' };
  }

  return postBackendOrFallback(
    '/api/telegram/send-invoice',
    {
      botToken,
      chatId,
      messageThreadId,
      invoiceNumber: params.invoiceNumber,
      customerName: params.customerName,
      totalAmount: params.totalAmount,
      currency: params.currency,
      imageBase64: params.imageBase64,
      pdfBase64: params.pdfBase64,
    },
    async () => {
      const imgBlob = dataUriToBlob(params.imageBase64, 'image/png');
      if (!imgBlob) {
        return { success: false, error: 'Invalid invoice image format.' };
      }

      const photoForm = new FormData();
      photoForm.append('chat_id', chatId);
      if (messageThreadId) photoForm.append('message_thread_id', messageThreadId);
      photoForm.append(
        'caption',
        `📄 *វិក្កយបត្រ / INVOICE*\n` +
          `• លេខវិក្កយបត្រ: \`${params.invoiceNumber}\`\n` +
          `• អតិថិជន: ${params.customerName || 'អតិថិជនទូទៅ'}\n` +
          `• ទឹកប្រាក់សរុប: *${Number(params.totalAmount).toLocaleString()} ${params.currency === 'USD' ? '$' : '៛'}*`
      );
      photoForm.append('parse_mode', 'Markdown');
      photoForm.append('photo', imgBlob, `${params.invoiceNumber}.png`);

      const photoRes = await fetch(`https://api.telegram.org/bot${botToken}/sendPhoto`, {
        method: 'POST',
        body: photoForm,
      });
      const photoParsed = await safeParseJson(photoRes);
      if (!photoParsed.isJson || !photoParsed.data?.ok) {
        return {
          success: false,
          error: photoParsed.data?.description || `HTTP ${photoRes.status}: Failed to send photo to Telegram`,
        };
      }

      if (params.pdfBase64) {
        const pdfBlob = dataUriToBlob(params.pdfBase64, 'application/pdf');
        if (pdfBlob) {
          const docForm = new FormData();
          docForm.append('chat_id', chatId);
          if (messageThreadId) docForm.append('message_thread_id', messageThreadId);
          docForm.append('caption', `📁 ឯកសារ PDF វិក្កយបត្រ #${params.invoiceNumber}`);
          docForm.append('parse_mode', 'Markdown');
          docForm.append('document', pdfBlob, `${params.invoiceNumber}.pdf`);

          const docRes = await fetch(`https://api.telegram.org/bot${botToken}/sendDocument`, {
            method: 'POST',
            body: docForm,
          });
          const docParsed = await safeParseJson(docRes);
          if (!docParsed.isJson || !docParsed.data?.ok) {
            return {
              success: false,
              error: docParsed.data?.description || `HTTP ${docRes.status}: Failed to send PDF`,
            };
          }
        }
      }

      return { success: true, message: 'Invoice sent to Telegram successfully with PDF!' };
    }
  );
}
