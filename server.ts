import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { File } from 'buffer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  // Telegram test endpoint
  app.post('/api/telegram/test', async (req, res) => {
    try {
      const { botToken, chatId, messageThreadId } = req.body;
      if (!botToken || !chatId) {
        return res.status(400).json({ success: false, error: 'Bot Token and Chat ID are required.' });
      }

      const payload: any = {
        chat_id: chatId,
        text: '🟢 Test connection successful from Cassava Weighbridge & Invoice System!',
      };
      if (messageThreadId) {
        payload.message_thread_id = messageThreadId;
      }

      const telegramUrl = `https://api.telegram.org/bot${botToken}/sendMessage`;
      const response = await fetch(telegramUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (data.ok) {
        return res.json({ success: true, message: 'Connection successful!' });
      } else {
        return res.status(400).json({ success: false, error: data.description || 'Telegram API error' });
      }
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message || 'Internal server error' });
    }
  });

  // Telegram send invoice endpoint
  app.post('/api/telegram/send-invoice', async (req, res) => {
    try {
      const { botToken, chatId, messageThreadId, invoiceNumber, customerName, totalAmount, currency, imageBase64, pdfBase64, appUrl } = req.body;
      if (!botToken || !chatId) {
        return res.status(400).json({ success: false, error: 'Telegram Bot Token and Chat ID not configured in settings.' });
      }
      if (!imageBase64) {
        return res.status(400).json({ success: false, error: 'Invoice image data is missing.' });
      }

      const imgBase64Idx = imageBase64.indexOf(';base64,');
      if (imgBase64Idx === -1) {
        return res.status(400).json({ success: false, error: 'Invalid image data format.' });
      }
      const buffer = Buffer.from(imageBase64.substring(imgBase64Idx + 8), 'base64');

      const formData = new FormData();
      formData.append('chat_id', chatId);
      if (messageThreadId) {
        formData.append('message_thread_id', messageThreadId);
      }
      formData.append(
        'caption',
        `📄 *វិក្កយបត្រ / INVOICE*\n` +
        `• លេខវិក្កយបត្រ: \`${invoiceNumber}\`\n` +
        `• អតិថិជន: ${customerName || 'អតិថិជនទូទៅ'}\n` +
        `• ទឹកប្រាក់សរុប: *${Number(totalAmount).toLocaleString()} ${currency === 'USD' ? '$' : '៛'}*`
      );
      formData.append('parse_mode', 'Markdown');



      const photoFile = new File([buffer], `${invoiceNumber}.png`, { type: 'image/png' });
      formData.append('photo', photoFile);

      const telegramUrl = `https://api.telegram.org/bot${botToken}/sendPhoto`;
      const response = await fetch(telegramUrl, {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      // Also send PDF document if provided
      if (pdfBase64) {
        try {
          const pdfBase64Idx = pdfBase64.indexOf(';base64,');
          if (pdfBase64Idx !== -1) {
            const pdfBuffer = Buffer.from(pdfBase64.substring(pdfBase64Idx + 8), 'base64');
            const docFormData = new FormData();
            docFormData.append('chat_id', chatId);
            if (messageThreadId) {
              docFormData.append('message_thread_id', messageThreadId);
            }
            docFormData.append('caption', `📁 ឯកសារ PDF វិក្កយបត្រ #${invoiceNumber}`);
            docFormData.append('parse_mode', 'Markdown');
            const pdfFile = new File([pdfBuffer], `${invoiceNumber}.pdf`, { type: 'application/pdf' });
            docFormData.append('document', pdfFile);

            const docRes = await fetch(`https://api.telegram.org/bot${botToken}/sendDocument`, {
              method: 'POST',
              body: docFormData,
            });
            const docData = await docRes.json();
            console.log('sendDocument response:', docData);
            if (!docData.ok) {
              return res.status(400).json({ success: false, error: `PDF Error: ${docData.description || 'Failed to send PDF'}` });
            }
          }
        } catch (pdfErr: any) {
          console.error('Error sending PDF document to Telegram:', pdfErr);
          return res.status(500).json({ success: false, error: pdfErr.message || 'Error sending PDF' });
        }
      }

      if (data.ok) {
        return res.json({ success: true, message: 'Invoice sent to Telegram successfully with PDF!' });
      } else {
        return res.status(400).json({ success: false, error: data.description || 'Failed to send to Telegram' });
      }
    } catch (err: any) {
      console.error('Telegram send error:', err);
      return res.status(500).json({ success: false, error: err.message || 'Server error sending invoice to Telegram' });
    }
  });

  // Telegram backup data endpoint
  app.post('/api/telegram/backup-data', async (req, res) => {
    try {
      const { botToken, chatId, messageThreadId, backupData, backupFileName } = req.body;
      if (!botToken || !chatId) {
        return res.status(400).json({ success: false, error: 'Bot Token and Chat ID are required.' });
      }

      const jsonStr = JSON.stringify(backupData, null, 2);
      const buffer = Buffer.from(jsonStr, 'utf-8');
      const formData = new FormData();
      formData.append('chat_id', chatId);
      if (messageThreadId) {
        formData.append('message_thread_id', messageThreadId);
      }
      formData.append(
        'caption',
        `💾 *AUTOMATED DATA BACKUP / បម្រុងទុកទិន្នន័យប្រព័ន្ធ*\n` +
        `• ពេលវេលា: \`${new Date().toLocaleString()}\`\n` +
        `• ស្ថានភាព: ជោគជ័យ (Successful backup)`
      );
      formData.append('parse_mode', 'Markdown');

      const blob = new Blob([buffer], { type: 'application/json' });
      formData.append('document', blob, backupFileName || `cassava-backup-${new Date().toISOString().split('T')[0]}.json`);

      const telegramUrl = `https://api.telegram.org/bot${botToken}/sendDocument`;
      const response = await fetch(telegramUrl, {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      if (data.ok) {
        return res.json({ success: true, message: 'Data backup sent to Telegram topic successfully!' });
      } else {
        return res.status(400).json({ success: false, error: data.description || 'Telegram API error' });
      }
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message || 'Internal server error' });
    }
  });

  // Telegram daily alert endpoint
  app.post('/api/telegram/daily-alert', async (req, res) => {
    try {
      const { botToken, chatId, messageThreadId, summary } = req.body;
      if (!botToken || !chatId) {
        return res.status(400).json({ success: false, error: 'Bot Token and Chat ID are required.' });
      }

      const text =
        `📊 *DAILY SUMMARY ALERT / សេចក្តីសង្ខេបប្រចាំថ្ងៃ*\n` +
        `📅 កាលបរិច្ឆេទ: \`${summary?.date || new Date().toISOString().split('T')[0]}\`\n\n` +
        `• វិក្កយបត្រសរុបថ្ងៃនេះ: *${summary?.totalInvoices || 0} ប័ណ្ណ*\n` +
        `• បរិមាណទំនិញសរុប: *${(summary?.totalTonnage || 0).toFixed(2)} តោន*\n` +
        `• ចរាចរទឹកប្រាក់សរុប: *${Number(summary?.totalRevenue || 0).toLocaleString()} ៛*\n\n` +
        `🟢 ប្រព័ន្ធដំណើរការធម្មតា (System Normal)`;

      const payload: any = {
        chat_id: chatId,
        text,
        parse_mode: 'Markdown',
      };
      if (messageThreadId) {
        payload.message_thread_id = messageThreadId;
      }

      const telegramUrl = `https://api.telegram.org/bot${botToken}/sendMessage`;
      const response = await fetch(telegramUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (data.ok) {
        return res.json({ success: true, message: 'Daily alert sent to Telegram topic successfully!' });
      } else {
        return res.status(400).json({ success: false, error: data.description || 'Telegram API error' });
      }
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message || 'Internal server error' });
    }
  });

  const isProduction = process.env.NODE_ENV === 'production';
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

startServer();
