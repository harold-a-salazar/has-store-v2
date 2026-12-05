/**
 * =====================================================================
 *  HAS Mailer  -  sends the new store's emails (Supabase -> Gmail)
 *
 *  Supabase cannot email your customers on the free plan, so the new store
 *  puts each email in the Supabase table "email_queue". Every minute this
 *  script picks up new ones and sends them from YOUR Gmail, with the same
 *  green design as today (emBuild_ is copied from your Code.gs).
 *
 *  It also posts the new store's Discord alerts (table "discord_queue").
 *
 *  Script Properties (Project Settings > Script Properties):
 *    SUPABASE_URL         https://ynydldtemtsrebgaajvi.supabase.co
 *    SUPABASE_SECRET_KEY  sb_secret_...   (never share this key)
 *    DISCORD_URL          your Discord webhook link (same one your store uses)
 *
 *  Run once, in this order:
 *    1. mailerTestConnection   -> checks the keys
 *    2. mailerSendTestToMe     -> emails YOU a sample PIN code email
 *    3. installMailerTrigger   -> checks the queue every minute
 * =====================================================================
 */

const MAILER = {
  STORE_URL: 'https://harold-a-salazar.github.io/has-store-v2/',   // the new store link used in email buttons
  BATCH: 20,        // emails per run
  MAX_TRIES: 3,     // after 3 failed tries the email is marked Failed
  // While testing, seller emails and Discord alerts from the NEW store start with this label,
  // so you can tell them apart from real orders. Set it to '' at the switch-over.
  TEST_LABEL: '[NEW STORE TEST] '
};

/* ---------------- the email designs (one per template name) ---------------- */
function mailerBuild_(template, data, to) {
  if (template === 'pin_code') {
    const code = String(data.code || '');
    const html = emBuild_({
      band: 'ACCOUNT SECURITY', kicker: 'Store log-in PIN', title: 'Your PIN setup code', pill: 'EXPIRES IN 10 MIN',
      intro: 'Good day!<br>Use the code below to set up the PIN for your HAS Store account.',
      section: 'YOUR CODE', cardKicker: 'One-time code', cardTitle: code, cardSize: 34, cardPill: '6 DIGITS',
      hl: [['Valid for', '10 minutes', 17], ['Used for', 'Store PIN setup', 15]],
      rows: [['Next step', 'Type this code on the log-in screen, then choose a PIN of 4 to 10 digits. You may use your employee number.']],
      reminders: [
        'Never share this code with anyone, even if they say they are from the store.',
        'If you did not ask for this code, you can ignore this email. Nothing will change.',
        'A new code can be requested after 1 minute.'
      ],
      cta: ['Open HAS Store', MAILER.STORE_URL]
    });
    const text = 'Good day!\n\n' +
      'Your code for setting up your HAS Store PIN is: ' + code + '\n\n' +
      'This code expires in 10 minutes. If you did not ask for it, you can ignore this email.\n\n' +
      'Thank you for using HAS Mini Sari-Sari Store.';
    return { subject: 'HAS Store - Your PIN setup code', html: html, text: text };
  }
  if (template === 'new_order') {
    // same plain email as flushOrderNotify_ in Code.gs (to you + OIC)
    const total = Number(data.total) || 0;
    const text =
      'A new order has been placed.\n\n' +
      'Order No: ' + data.orderNo + '\n' +
      'Email: ' + data.email + '\n' +
      'Alias: ' + (data.alias || '') + '\n' +
      'Payment Method: ' + data.payment + '\n\n' +
      'Items:\n\n' + (data.itemList || '') +
      '\nTotal Amount: \u20B1' + total.toFixed(2) + '\n' + (data.extra || '');
    return { subject: MAILER.TEST_LABEL + 'New Store Order - ' + data.orderNo, html: null, text: text };
  }
  if (template === 'ready_pickup') {
    // same as sendReadyForPickupEmail in Code.gs
    const alias = String(data.alias || '').trim();
    let total = 0, itemRows = '', itemText = '';
    (data.items || []).forEach(item => {
      total += Number(item.amount) || 0;
      itemRows += '<tr><td valign="top" style="padding:2px 0;font-size:14px;color:' + EM_C.ink + ';' + EM_FONT + '">' + emEsc_(item.productName) + '</td>' +
                  '<td align="right" width="56" nowrap="nowrap" valign="top" style="width:56px;min-width:56px;padding:2px 0 2px 14px;font-size:14px;font-weight:700;color:' + EM_C.ink + ';white-space:nowrap;' + EM_FONT + '"><span style="white-space:nowrap">&times;&nbsp;' + emEsc_(item.qty) + '</span></td></tr>';
      itemText += item.productName + ' x ' + item.qty + '\n';
    });
    const html = emBuild_({
      band: 'ORDER UPDATE', kicker: 'Order status', title: 'Your order is ready', pill: 'READY FOR PICK-UP',
      intro: 'Good day' + (alias ? ', <b>' + emEsc_(alias) + '</b>' : '') + '!<br>Your order is now ready. Please proceed to the workstation of Harold to claim it.',
      section: 'ORDER DETAILS', cardKicker: 'Order', cardTitle: 'HAS Store purchase', cardPill: 'READY',
      hl: [['Order number', data.orderNo, 15], ['Invoice number', data.invoiceNo, 15]],
      rows: [
        ['Items', '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + itemRows + '</table>'],
        ['Total amount', '<b style="font-size:17px;color:' + EM_C.pink + '">' + emPeso_(total) + '</b>'],
        ['Pick-up at', 'Workstation of Harold'],
        ['Status', '<b style="color:' + EM_C.pink + '">Ready for pick-up</b>']
      ],
      reminders: [
        'Unclaimed items stay at the workstation, so please pick them up soon.',
        'If you chose E-Lista, the amount is added to your balance on the E-Lista page.'
      ],
      cta: ['Open HAS Store', MAILER.STORE_URL]
    });
    const text =
      'Good day' + (alias ? ', ' + alias : '') + '!\n\n' +
      'Your order is now READY FOR PICK-UP.\n\n' +
      'Order Number: ' + data.orderNo + '\n' +
      'Invoice Number: ' + data.invoiceNo + '\n\n' +
      'Items:\n\n' + itemText +
      '\nTotal amount: ' + emPeso_(total) + '\n\n' +
      'Please proceed to workstation of Harold to claim your order.\n\n' +
      'Thank you for using HAS Mini Sari-Sari Store.';
    return { subject: '🛒 HAS Store Order Ready for Pick-up', html: html, text: text };
  }
  if (template === 'elista_reminder') {
    // same design as elistaEmail_ in Notify.gs
    const C = EM_C, T = EM_FONT, cell = 'border-top:1px solid ' + C.line + ';' + T;
    let it = '<div style="font-size:11px;letter-spacing:1px;font-weight:700;color:' + C.ink + ';padding-bottom:6px">PURCHASES</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0">';
    let text = '';
    (data.lines || []).forEach(l => {
      it += '<tr><td valign="top" nowrap="nowrap" style="padding:4px 12px 4px 0;font-size:12.5px;color:' + C.muted + ';' + cell + '">' + emEsc_(l.date) + '</td>' +
            '<td valign="top" style="padding:4px 0;font-size:13.5px;color:' + C.ink + ';' + cell + '">' + emEsc_(l.name) + (l.qty > 1 ? ' <span style="color:' + C.muted + '">&times; ' + l.qty + '</span>' : '') + '</td>' +
            '<td align="right" valign="top" nowrap="nowrap" style="padding:4px 0 4px 14px;font-size:13.5px;color:' + C.ink + ';' + cell + '">' + emPeso_(l.amount) + '</td></tr>';
      text += l.date + '  ' + l.name + (l.qty > 1 ? ' x ' + l.qty : '') + '  ' + emPeso_(l.amount) + '\n';
    });
    (data.pays || []).forEach(p => {
      it += '<tr><td valign="top" nowrap="nowrap" style="padding:4px 12px 4px 0;font-size:12.5px;color:' + C.pink + ';' + cell + '">' + emEsc_(p.date) + '</td>' +
            '<td valign="top" style="padding:4px 0;font-size:13.5px;color:' + C.pink + ';' + cell + '">Payment received</td>' +
            '<td align="right" valign="top" nowrap="nowrap" style="padding:4px 0 4px 14px;font-size:13.5px;color:' + C.pink + ';' + cell + '">-' + emPeso_(p.amount) + '</td></tr>';
      text += p.date + '  Payment received  -' + emPeso_(p.amount) + '\n';
    });
    it += '</table>';
    const name = String(data.alias || '').trim(), age = Number(data.ageDays) || 0, total = Number(data.total) || 0;
    const html = emBuild_({
      band: 'E-LISTA REMINDER', kicker: 'Account status', title: 'E-Lista balance', pill: 'PAYMENT DUE',
      intro: 'Good day' + (name ? ', <b>' + emEsc_(name) + '</b>' : '') + '!<br>This is a friendly reminder that you still have an unpaid <b>E-Lista</b> balance. Here is a summary of your account.',
      section: 'BALANCE DETAILS', cardKicker: 'E-Lista', cardTitle: 'Unpaid balance', cardPill: age + (age === 1 ? ' DAY' : ' DAYS'),
      hl: [['Total to pay', emPeso_(total), 20], ['Oldest purchase', data.oldest, 15]],
      rows: [
        [null, it],
        ['Balance', '<b style="font-size:17px;color:' + C.pink + '">' + emPeso_(total) + '</b>'],
        ['Pay via', 'Cash, GoTyme, UBP or Maya (QR)'],
        ['Status', '<b style="color:' + C.pink + '">Unpaid</b>']
      ],
      reminders: [
        'Please settle your balance and let Harold know, so it can be marked as paid.',
        'Partial payments are welcome. Every payment is deducted from your balance.',
        'If you already paid, please ignore this message.'
      ],
      cta: ['Open HAS Store', MAILER.STORE_URL]
    });
    const plain = 'Good day' + (name ? ', ' + name : '') + '!\n\nThis is a friendly reminder that you still have an unpaid E-Lista balance.\n\n' + text +
      '\nTotal to pay: ' + emPeso_(total) + '\nOldest purchase: ' + data.oldest + '\nPay via: Cash, GoTyme, UBP or Maya (QR). Please let Harold know so it can be marked as paid.\nIf you already paid, please ignore this message.\n\nHAS Mini Sari-Sari Store\n' + MAILER.STORE_URL;
    return { subject: 'Friendly reminder: your E-Lista balance of ' + emPeso_(total) + ' - HAS Mini Sari-Sari Store', html: html, text: plain };
  }
  throw new Error('Unknown email template: ' + template);
}

/* ---------------- runs every minute ---------------- */
function processEmailQueue() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;            // the previous run is still busy
  try {
    const cfg = mailerConfig_();
    const res = UrlFetchApp.fetch(cfg.url + '/rest/v1/email_queue?status=eq.New&order=id.asc&limit=' + MAILER.BATCH, {
      headers: mailerHeaders_(cfg.key), muteHttpExceptions: true
    });
    mailerCheck_(res, 'Reading the email queue');
    const list = JSON.parse(res.getContentText() || '[]');

    list.forEach(e => {
      // claim it first, so it can never be sent twice
      const claim = UrlFetchApp.fetch(cfg.url + '/rest/v1/email_queue?id=eq.' + e.id + '&status=eq.New', {
        method: 'patch', contentType: 'application/json',
        headers: Object.assign(mailerHeaders_(cfg.key), { Prefer: 'return=representation' }),
        payload: JSON.stringify({ status: 'Sending', tries: (e.tries || 0) + 1 }), muteHttpExceptions: true
      });
      mailerCheck_(claim, 'Claiming email ' + e.id);
      if (!JSON.parse(claim.getContentText() || '[]').length) return;   // someone else took it

      let update;
      try {
        const m = mailerBuild_(e.template, e.data || {}, e.to_email);
        const mail = { to: e.to_email, subject: m.subject, body: m.text, name: 'HAS Mini Sari-Sari Store' };
        // While testing, reminder emails go to YOU (not the customer), so customers never get two reminders
        if (MAILER.TEST_LABEL && e.template === 'elista_reminder') {
          mail.to = Session.getEffectiveUser().getEmail();
          mail.subject = MAILER.TEST_LABEL + m.subject + ' (would go to ' + e.to_email + ')';
        }
        if (m.html) mail.htmlBody = m.html;
        MailApp.sendEmail(mail);
        update = { status: 'Sent', sent_at: new Date().toISOString(), result: 'Sent' };
      } catch (err) {
        const tries = (e.tries || 0) + 1;
        update = { status: tries >= MAILER.MAX_TRIES ? 'Failed' : 'New', result: String(err).slice(0, 500) };
        console.log('Email ' + e.id + ' to ' + e.to_email + ' failed: ' + err);
      }
      UrlFetchApp.fetch(cfg.url + '/rest/v1/email_queue?id=eq.' + e.id, {
        method: 'patch', contentType: 'application/json',
        headers: Object.assign(mailerHeaders_(cfg.key), { Prefer: 'return=minimal' }),
        payload: JSON.stringify(update), muteHttpExceptions: true
      });
    });
    if (list.length) console.log('Processed ' + list.length + ' email(s).');

    processDiscordQueue_(cfg);
  } finally {
    lock.releaseLock();
  }
}

/* ---------------- Discord alerts (same look as pushSeller_ in your store) ---------------- */
var ALERT_ICONS_ = { order: '🛒', chat: '💬', request: '📝', voucher: '🎫', payment: '💰', cancel: '❌', advances: '💵', expiry: '⏳', alert: '⚠️', test: '✅', summary: '📊', lowstock: '📦' };

function processDiscordQueue_(cfg) {
  const url = PropertiesService.getScriptProperties().getProperty('DISCORD_URL');
  if (!url) return;                                   // no webhook saved yet: alerts wait in the queue
  const res = UrlFetchApp.fetch(cfg.url + '/rest/v1/discord_queue?status=eq.New&order=id.asc&limit=10', {
    headers: mailerHeaders_(cfg.key), muteHttpExceptions: true
  });
  mailerCheck_(res, 'Reading the Discord queue');
  const list = JSON.parse(res.getContentText() || '[]');
  list.forEach((a, i) => {
    if (i) Utilities.sleep(1200);                     // Discord does not like many messages at once
    let text = '**' + (ALERT_ICONS_[a.kind] || '🔔') + ' ' + MAILER.TEST_LABEL + String(a.title || 'HAS Store') + '**\n' + String(a.message || '');
    if (text.length > 1900) text = text.slice(0, 1890) + '\n...';
    let code = 0, info = '';
    try {
      const r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        payload: JSON.stringify({ username: 'HAS Store', content: text }) });
      code = r.getResponseCode(); info = r.getContentText().slice(0, 200);
    } catch (err) { info = String(err); }
    const tries = (a.tries || 0) + 1;
    const ok = code >= 200 && code < 300;
    const update = ok ? { status: 'Sent', tries: tries, sent_at: new Date().toISOString(), result: 'Sent' }
                      : { status: tries >= 5 ? 'Failed' : 'New', tries: tries, result: ('Code ' + code + ' ' + info).slice(0, 300) };
    UrlFetchApp.fetch(cfg.url + '/rest/v1/discord_queue?id=eq.' + a.id, {
      method: 'patch', contentType: 'application/json',
      headers: Object.assign(mailerHeaders_(cfg.key), { Prefer: 'return=minimal' }),
      payload: JSON.stringify(update), muteHttpExceptions: true
    });
  });
}

/* ---------------- run these once from the editor ---------------- */

// Sends one test message to your Discord (needs DISCORD_URL in Script Properties)
function mailerTestDiscord() {
  const url = PropertiesService.getScriptProperties().getProperty('DISCORD_URL');
  if (!url) throw new Error('Add DISCORD_URL in Project Settings > Script Properties first.');
  const r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ username: 'HAS Store', content: '**✅ New store alerts are ON**\nThis is a test from the HAS Mailer.' }) });
  console.log('Discord answered: ' + r.getResponseCode() + ' (200 or 204 = sent, check your channel)');
}

function mailerTestConnection() {
  const cfg = mailerConfig_();
  const res = UrlFetchApp.fetch(cfg.url + '/rest/v1/email_queue?select=id,status&order=id.desc&limit=3', {
    headers: mailerHeaders_(cfg.key), muteHttpExceptions: true
  });
  mailerCheck_(res, 'Connection test');
  console.log('Connection OK. Latest emails in the queue: ' + res.getContentText());
}

function mailerSendTestToMe() {
  const me = Session.getEffectiveUser().getEmail();
  const m = mailerBuild_('pin_code', { code: '482913' }, me);
  MailApp.sendEmail({ to: me, subject: '[TEST] ' + m.subject, body: m.text, htmlBody: m.html, name: 'HAS Mini Sari-Sari Store' });
  console.log('Sample email sent to ' + me + '. Check your inbox (and Spam).');
}

function installMailerTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'processEmailQueue')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('processEmailQueue').timeBased().everyMinutes(1).create();
  console.log('Mailer installed: checks the email queue every minute.');
}

/* ---------------- helpers ---------------- */
function mailerConfig_() {
  const p = PropertiesService.getScriptProperties();
  const url = (p.getProperty('SUPABASE_URL') || '').replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
  const key = p.getProperty('SUPABASE_SECRET_KEY') || '';
  if (!url || !key) throw new Error('Missing SUPABASE_URL or SUPABASE_SECRET_KEY in Project Settings > Script Properties.');
  return { url: url, key: key };
}
function mailerHeaders_(key) {
  const h = { apikey: key };
  if (key.indexOf('eyJ') === 0) h.Authorization = 'Bearer ' + key;
  return h;
}
function mailerCheck_(res, label) {
  const c = res.getResponseCode();
  if (c < 200 || c >= 300) throw new Error(label + ' failed (' + c + '): ' + res.getContentText());
}

/* ===== Email design: copied as-is from your Code.gs (emBuild_), so the emails look exactly the same ===== */
const EM_FONT = "font-family:'Segoe UI',Arial,Helvetica,sans-serif;";
const EM_C = { pink: '#00B14F', dark: '#009a44', soft: '#e8f7ee', edge: '#bfe6cd', ink: '#1f2a24', muted: '#66796e', line: '#e4ece7' };

function emEsc_(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function emPeso_(n) {
  return '₱' + (Math.round(Number(n || 0) * 100) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// Customer's alias from CustomerMaster (used for "Good day, Karina!")
function emAlias_(email) {
  try {
    const c = findCustomerCached_(email);
    return c ? String(c.alias || '').trim() : '';
  } catch (e) {}
  return '';
}

// o = { band, kicker, title, pill, intro (html), section, cardKicker, cardTitle, cardSize, cardPill,
//       hl: [[label, value, size], [label, value, size]], rows: [[label, html]], reminders: [html], cta: [label, url] }
function emBuild_(o) {
  const C = EM_C, F = EM_FONT;
  const hl = o.hl.map((h, i) =>
    '<td width="50%" style="padding:12px 18px;background:' + C.dark + ';' + (i === 0 ? 'border-right:1px solid rgba(255,255,255,.25);' : '') + F + '">' +
    '<div style="font-size:10px;letter-spacing:1.2px;color:#d3f1df;font-weight:700;text-transform:uppercase">' + emEsc_(h[0]) + '</div>' +
    '<div style="font-size:' + (h[2] || 17) + 'px;color:#fff;font-weight:800;margin-top:3px;word-break:break-word">' + emEsc_(h[1]) + '</div></td>').join('');
  const rows = o.rows.map(r => r[0] === null ?
    '<tr><td colspan="2" style="padding:12px 18px;border-top:1px solid ' + C.line + ';font-size:14px;color:' + C.ink + ';' + F + '">' + r[1] + '</td></tr>' :
    '<tr><td width="34%" style="padding:12px 18px;background:' + C.soft + ';border-top:1px solid ' + C.line + ';font-size:11px;letter-spacing:1px;font-weight:700;color:' + C.ink + ';text-transform:uppercase;vertical-align:top;' + F + '">' + emEsc_(r[0]) + '</td>' +
    '<td style="padding:12px 18px;border-top:1px solid ' + C.line + ';font-size:14px;color:' + C.ink + ';' + F + '">' + r[1] + '</td></tr>').join('');
  const rem = o.reminders.map(t =>
    '<tr><td valign="top" style="padding:3px 8px 3px 0;color:' + C.pink + ';font-size:14px;' + F + '">&bull;</td>' +
    '<td style="padding:3px 0;font-size:13.5px;line-height:1.55;color:' + C.ink + ';' + F + '">' + t + '</td></tr>').join('');

  return '' +
  '<div style="background:#f4f6f5;padding:18px 8px">' +
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#fff;border:1px solid ' + C.line + ';border-radius:14px;overflow:hidden;' + F + '">' +
  '<tr><td style="background:' + C.pink + ';padding:20px 24px;border-bottom:4px solid ' + C.edge + '">' +
    '<div style="font-size:19px;font-weight:800;letter-spacing:1.4px;color:#fff;' + F + '">HAS MINI SARI-SARI STORE</div>' +
    '<div style="font-size:11px;letter-spacing:1.4px;font-weight:700;color:#d3f1df;margin-top:4px;' + F + '">' + emEsc_(o.band) + '</div></td></tr>' +
  '<tr><td style="padding:22px 24px 0">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:' + C.soft + ';border:1px solid ' + C.edge + ';border-left:5px solid ' + C.pink + ';border-radius:10px"><tr>' +
    '<td style="padding:14px 16px;' + F + '"><div style="font-size:10px;letter-spacing:1.2px;font-weight:700;color:' + C.dark + ';text-transform:uppercase">' + emEsc_(o.kicker) + '</div>' +
    '<div style="font-size:20px;font-weight:800;color:' + C.ink + ';margin-top:3px">' + emEsc_(o.title) + '</div></td>' +
    '<td align="right" style="padding:14px 16px;' + F + '"><span style="display:inline-block;background:' + C.pink + ';color:#fff;font-size:11px;font-weight:800;letter-spacing:.8px;padding:6px 12px;border-radius:999px;white-space:nowrap">' + emEsc_(o.pill) + '</span></td></tr></table></td></tr>' +
  '<tr><td style="padding:20px 24px 4px;font-size:14.5px;line-height:1.6;color:' + C.ink + ';' + F + '">' + o.intro + '</td></tr>' +
  '<tr><td style="padding:14px 24px 0;' + F + '"><div style="font-size:11px;letter-spacing:1.4px;font-weight:800;color:' + C.ink + ';padding-bottom:7px;border-bottom:2px solid ' + C.edge + '">' + emEsc_(o.section) + '</div></td></tr>' +
  '<tr><td style="padding:14px 24px 0">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ' + C.line + ';border-radius:12px;overflow:hidden">' +
    '<tr><td colspan="2" style="padding:16px 18px;background:' + C.pink + ';' + F + '"><table role="presentation" width="100%"><tr>' +
      '<td><div style="font-size:10px;letter-spacing:1.2px;font-weight:700;color:#d3f1df;text-transform:uppercase">' + emEsc_(o.cardKicker) + '</div>' +
      '<div style="font-size:' + (o.cardSize || 18) + 'px;font-weight:800;color:#fff;margin-top:3px">' + emEsc_(o.cardTitle) + '</div></td>' +
      '<td align="right" valign="top"><span style="display:inline-block;background:#fff;color:' + C.pink + ';font-size:11px;font-weight:800;letter-spacing:.8px;padding:5px 11px;border-radius:999px;white-space:nowrap">' + emEsc_(o.cardPill) + '</span></td></tr></table></td></tr>' +
    '<tr>' + hl + '</tr>' + rows + '</table></td></tr>' +
  '<tr><td style="padding:20px 24px 0;' + F + '"><div style="font-size:11px;letter-spacing:1.4px;font-weight:800;color:' + C.ink + ';margin-bottom:8px">IMPORTANT REMINDERS</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:' + C.soft + ';border:1px solid ' + C.edge + ';border-left:5px solid ' + C.pink + ';border-radius:10px"><tr><td style="padding:12px 16px">' +
    '<table role="presentation" cellpadding="0" cellspacing="0">' + rem + '</table></td></tr></table></td></tr>' +
  '<tr><td align="center" style="padding:24px 24px 6px"><a href="' + o.cta[1] + '" style="display:inline-block;background:' + C.pink + ';color:#fff;text-decoration:none;font-weight:800;font-size:14px;padding:13px 30px;border-radius:10px;' + F + '">' + emEsc_(o.cta[0]) + '</a></td></tr>' +
  '<tr><td style="padding:24px 24px 22px;text-align:center;font-size:11.5px;line-height:1.6;color:' + C.muted + ';border-top:1px solid ' + C.line + ';' + F + '">' +
    'This is an automated message from <b>HAS Mini Sari-Sari Store</b>.<br>Questions? Please see Harold at his workstation.</td></tr>' +
  '</table></div>';
}

/* =====================================================================
   SCHEDULED JOBS (the same timetable as your current store)
     every 30 minutes  orders still Pending after 2 hours (7 AM - 8 PM)
     every day ~8 AM   expiring items, yesterday's sales, Monday restock check,
                       E-Lista reminders (15th / 30th), monthly log clean-up
     every Sunday ~2 AM  backup of ALL Supabase tables into a Google Sheet in your Drive
   Run installScheduledJobs ONCE (at the switch-over). removeScheduledJobs stops them.
   ===================================================================== */

function runPendingCheck() { console.log(mailerRpc_('job_pending_orders', {})); }
function runDailyJobs()    { console.log(mailerRpc_('job_daily', { p_force_elista: false })); }

function installScheduledJobs() {
  removeScheduledJobs();
  ScriptApp.newTrigger('runPendingCheck').timeBased().everyMinutes(30).create();
  ScriptApp.newTrigger('runDailyJobs').timeBased().everyDays(1).atHour(8).create();
  ScriptApp.newTrigger('backupSupabaseWeekly').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(2).create();
  console.log('Scheduled jobs are ON: pending check every 30 min, daily jobs ~8 AM, weekly backup Sunday ~2 AM. ' +
              '(Times follow this project\'s time zone: Project Settings > Time zone = (GMT+08:00) Manila.)');
}

function removeScheduledJobs() {
  ScriptApp.getProjectTriggers()
    .filter(t => ['runPendingCheck', 'runDailyJobs', 'backupSupabaseWeekly'].indexOf(t.getHandlerFunction()) > -1)
    .forEach(t => ScriptApp.deleteTrigger(t));
}

function mailerRpc_(fn, body) {
  const cfg = mailerConfig_();
  const res = UrlFetchApp.fetch(cfg.url + '/rest/v1/rpc/' + fn, {
    method: 'post', contentType: 'application/json', headers: mailerHeaders_(cfg.key),
    payload: JSON.stringify(body || {}), muteHttpExceptions: true
  });
  mailerCheck_(res, 'Job ' + fn);
  return res.getContentText();
}

/* ---------------- BACKUP: all Supabase tables -> one Google Sheet in Drive ---------------- */
const BACKUP = {
  FOLDER: 'HAS Store v2 Backups',
  PREFIX: 'HAS Store v2 Backup - ',
  KEEP_WEEKLY: 8,
  TABLES: ['inventory', 'stock_watch', 'placeholder', 'alert_queue', 'order_notify', 'advances_requests', 'payment_notices', 'chat_history', 'notifications', 'stock_holds', 'voucher_requests', 'email_log', 'sales', 'orders', 'advances_log', 'advances', 'voucher', 'migration_data', 'settings', 'customer_master', 'draw_record', 'raffle_entries', 'raffle_tickets', 'raffle_log', 'requests', 'form_responses_1', 'email_queue', 'discord_queue']
};

function backupSupabaseNow()    { backupSupabase_('manual'); }
function backupSupabaseWeekly() {
  try { backupSupabase_('weekly'); }
  catch (err) { mailerDiscordNow_('alert', 'Weekly backup FAILED', 'The weekly Supabase backup could not be saved: ' + err); throw err; }
}

function backupSupabase_(kind) {
  const cfg = mailerConfig_();
  const tz = 'Asia/Manila';
  const name = BACKUP.PREFIX + Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HHmm') + ' (' + kind + ')';
  const ss = SpreadsheetApp.create(name);
  const first = ss.getSheets()[0];
  let count = 0;
  BACKUP.TABLES.forEach(t => {
    const order = (t === 'email_queue' || t === 'discord_queue') ? 'id' : 'row_no';
    let rows = [], offset = 0;
    while (true) {
      const res = UrlFetchApp.fetch(cfg.url + '/rest/v1/' + t + '?select=*&order=' + order + '.asc&limit=1000&offset=' + offset, {
        headers: mailerHeaders_(cfg.key), muteHttpExceptions: true
      });
      mailerCheck_(res, 'Reading ' + t);
      const part = JSON.parse(res.getContentText() || '[]');
      rows = rows.concat(part);
      if (part.length < 1000) break;
      offset += 1000;
    }
    const sh = ss.insertSheet(t);
    if (!rows.length) { sh.getRange(1, 1).setValue('(empty)'); return; }
    const cols = Object.keys(rows[0]);
    const values = [cols].concat(rows.map(r => cols.map(c => {
      const v = r[c];
      if (v === null || v === undefined) return '';
      return typeof v === 'object' ? JSON.stringify(v) : v;
    })));
    sh.getRange(1, 1, values.length, cols.length).setValues(values);
    sh.setFrozenRows(1);
    count += rows.length;
  });
  ss.deleteSheet(first);

  // move it into the backup folder, and keep only the newest weekly copies
  const it = DriveApp.getFoldersByName(BACKUP.FOLDER);
  const folder = it.hasNext() ? it.next() : DriveApp.createFolder(BACKUP.FOLDER);
  DriveApp.getFileById(ss.getId()).moveTo(folder);
  if (kind === 'weekly') {
    const files = [], fi = folder.getFiles();
    while (fi.hasNext()) { const f = fi.next(); if (/\(weekly\)$/.test(f.getName())) files.push(f); }
    files.sort((a, b) => b.getDateCreated() - a.getDateCreated());
    files.slice(BACKUP.KEEP_WEEKLY).forEach(f => { try { f.setTrashed(true); } catch (e) {} });
  }
  console.log('Backup saved: ' + name + ' (' + count + ' rows) in Drive > ' + BACKUP.FOLDER);
}

function mailerDiscordNow_(kind, title, message) {
  try {
    const url = PropertiesService.getScriptProperties().getProperty('DISCORD_URL');
    if (!url) return;
    UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({ username: 'HAS Store', content: '**' + (ALERT_ICONS_[kind] || '🔔') + ' ' + MAILER.TEST_LABEL + title + '**\n' + message }) });
  } catch (e) {}
}
