/* =====================================================================
   has-bridge.js  -  HAS Mini Sari-Sari Store, new version (Supabase)

   Your pages were written for Google Apps Script, where they call the
   server like this:
       google.script.run.withSuccessHandler(fn).withFailureHandler(err).getProducts();

   This file makes that SAME code work on GitHub Pages: every call is sent
   to a Supabase function instead. So the pages need almost no changes,
   and each phase only adds lines to the FUNCTIONS list below.

   The publishable key is safe to be here: it can only call the functions
   that Supabase allows (your tables stay private).
   ===================================================================== */
(function () {
  'use strict';

  const SUPABASE_URL = 'https://ynydldtemtsrebgaajvi.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_4Sh8uA8zBPm49M6kCU6Y6A_ZSYM9pyD';

  /* Apps Script name  ->  [Supabase function name, [names of its inputs, in order]]
     More are added in each phase. */
  const FUNCTIONS = {
    // Phase 1: products
    getProducts:      ['get_products', []],
    appVersion:       ['app_version',  []],

    // Phase 2: log-in
    login:            ['login',               ['p_email', 'p_pin', 'p_remember']],
    whoAmI:           ['who_am_i',            ['p_token']],
    createHandoff:    ['create_handoff',      ['p_token']],
    exchangeHandoff:  ['exchange_handoff',    ['p_handoff']],
    registerCustomer: ['register_customer',   ['p_email', 'p_alias', 'p_pin', 'p_remember']],
    sendPinSetupCode: ['send_pin_setup_code', ['p_email']],
    setupPin:         ['setup_pin',           ['p_email', 'p_code', 'p_new_pin', 'p_remember']],

    // Phase 3: cart and orders
    submitOrder:             ['submit_order',              ['p_data']],
    getMyOrders:             ['get_my_orders',             ['p_token', 'p_customer_email']],
    cancelMyOrder:           ['cancel_my_order',           ['p_order_no', 'p_token', 'p_customer_email']],
    validateVoucher:         ['validate_voucher',          ['p_code', 'p_email', 'p_token']],
    hasAdvances:             ['has_advances',              ['p_email', 'p_token']],
    unlockAdvances:          ['unlock_advances',           ['p_email', 'p_token']],
    notifyVoucherDifference: ['notify_voucher_difference', ['p_data']],
    notifyAdvancesShortfall: ['notify_advances_shortfall', ['p_data']],
    getCustomerEmails:       ['get_customer_emails',       ['p_token']],
    getMyStockWatch:         ['get_my_stock_watch',        ['p_token']],
    toggleStockWatch:        ['toggle_stock_watch',        ['p_token', 'p_product_id']],
    getMyNotifications:      ['get_my_notifications',      ['p_token']],
    markNotificationsSeen:   ['mark_notifications_seen',   ['p_token', 'p_rows']],

    // Phase 4: Seller Portal (the page adds the log-in key as the first input)
    sellerSummary:                ['seller_summary',                 ['p_token']],
    sellerGetOrders:              ['seller_get_orders',              ['p_token', 'p_mode']],
    sellerMarkReady:              ['seller_mark_ready',              ['p_token', 'p_order_no']],
    sellerCancelOrder:            ['seller_cancel_order',            ['p_token', 'p_order_no']],
    sellerGetInventory:           ['seller_get_inventory',           ['p_token']],
    sellerSaveProduct:            ['seller_save_product',            ['p_token', 'p']],
    sellerAddProduct:             ['seller_add_product',             ['p_token', 'p']],
    sellerQuickStock:             ['seller_quick_stock',             ['p_token', 'p_id', 'p_qty_text', 'p_mode']],
    sellerGetAdvances:            ['seller_get_advances',            ['p_token']],
    sellerAddAdvance:             ['seller_add_advance',             ['p_token', 'p_email', 'p_amount']],
    sellerSetAdvance:             ['seller_set_advance',             ['p_token', 'p_email', 'p_new_balance']],
    sellerResolveAdvancesRequest: ['seller_resolve_advances_request', ['p_token', 'p_row', 'p_action']],
    sellerGetVouchers:            ['seller_get_vouchers',            ['p_token']],
    sellerSaveVoucher:            ['seller_save_voucher',            ['p_token', 'p_number', 'f']],
    sellerAddVouchers:            ['seller_add_vouchers',            ['p_token', 'p_count_text', 'p_amount_text', 'p_expires']],
    sellerResolveVoucherRequest:  ['seller_resolve_voucher_request', ['p_token', 'p_row', 'p_action']],
    sellerGetRequests:            ['seller_get_requests',            ['p_token']],
    sellerSetRequestStatus:       ['seller_set_request_status',      ['p_token', 'p_row', 'p_email', 'p_status']],
    sellerGetUnpaid:              ['seller_get_unpaid',              ['p_token']],
    sellerSettle:                 ['seller_settle',                  ['p_token', 'p_email', 'p_rows']],
    sellerPartialPay:             ['seller_partial_pay',             ['p_token', 'p_email', 'p_amount']],
    sellerDismissNotice:          ['seller_dismiss_notice',          ['p_token', 'p_row']],
    sellerGetAccess:              ['seller_get_access',              ['p_token']],
    sellerResetPin:               ['seller_reset_pin',               ['p_token', 'p_email']],
    sellerSetAccess:              ['seller_set_access',              ['p_token', 'p_email', 'p_make_seller']],
    sellerGetPlaceholder:         ['seller_get_placeholder',         ['p_token']],
    sellerSavePlaceholder:        ['seller_save_placeholder',        ['p_token', 'p_list']],
    sellerEditPlaceholderQty:     ['seller_edit_placeholder_qty',    ['p_token', 'p_row', 'p_name', 'p_qty_text']],
    sellerRemovePlaceholder:      ['seller_remove_placeholder',      ['p_token', 'p_row', 'p_name']],
    sellerTransferPlaceholder:    ['seller_transfer_placeholder',    ['p_token', 'p_expected']],

    // Phase 4: E-Lista page
    getEListaCustomers:           ['get_elista_customers',           ['p_token']],
    getEListaBalanceData:         ['get_elista_balance_data',        ['p_customer_email', 'p_start', 'p_end', 'p_token']],
    notifyPayment:                ['notify_payment',                 ['p_customer_email', 'p_method', 'p_start', 'p_end', 'p_token']],

    // Phase 5: chat and item requests
    chatLoad:            ['chat_load',             ['p_token']],
    chatPoll:            ['chat_poll',             ['p_token', 'p_open']],
    chatSend:            ['chat_send',             ['p_token', 'p_text']],
    chatEnd:             ['chat_end',              ['p_token']],
    sellerChatList:      ['seller_chat_list',      ['p_token']],
    sellerChatOpen:      ['seller_chat_open',      ['p_token', 'p_email']],
    sellerChatPoll:      ['seller_chat_poll',      ['p_token', 'p_email']],
    sellerChatSend:      ['seller_chat_send',      ['p_token', 'p_email', 'p_text']],
    sellerChatEnd:       ['seller_chat_end',       ['p_token', 'p_email']],
    sellerChatCustomers: ['seller_chat_customers', ['p_token']],
    submitItemRequest:   ['submit_item_request',   ['p_email', 'p_message', 'p_token']]
  };

  /* Answered right here in the browser (no server call needed in the new store) */
  const LOCAL = {
    // the HAS Mailer sends the new-order email + Discord alert by itself within a minute
    flushOrderNotify:     function () { return 0; },
    // the Dec 2026 raffle stays on the current store; the new store shows no raffle data
    getRaffleWinners:     function () { return []; },
    getRaffleMeeting:     function () { return { open: false }; },
    getMyRaffleEntries:   function () { return { active: false }; },
    getRaffleLeaderboard: function () { return { people: [], totalEntries: 0, updated: '' }; }
  };

  // Sends one call to Supabase and gives back the answer (or an Error with a readable message)
  function callSupabase(name, args) {
    if (LOCAL[name]) {
      try { return Promise.resolve(LOCAL[name].apply(null, args)); } catch (e) { return Promise.reject(e); }
    }
    const map = FUNCTIONS[name];
    if (!map) {
      return Promise.reject(new Error('"' + name + '" is not available in the new store yet.'));
    }
    const body = {};
    map[1].forEach(function (param, i) { if (args[i] !== undefined) body[param] = args[i]; });
    return fetch(SUPABASE_URL + '/rest/v1/rpc/' + map[0], {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (res) {
      return res.text().then(function (text) {
        let data = null;
        try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
        if (!res.ok) {
          const msg = (data && (data.message || data.hint)) || ('Server error ' + res.status);
          throw new Error(msg);
        }
        // A Supabase function can also answer {"__error": "..."} (used where a saved counter must not be undone)
        if (data && typeof data === 'object' && !Array.isArray(data) && data.__error) throw new Error(data.__error);
        return data;
      });
    });
  }

  // Builds an object that behaves like google.script.run
  function makeRunner(onSuccess, onFailure, userObject) {
    const base = {
      withSuccessHandler: function (fn) { return makeRunner(fn, onFailure, userObject); },
      withFailureHandler: function (fn) { return makeRunner(onSuccess, fn, userObject); },
      withUserObject:     function (obj) { return makeRunner(onSuccess, onFailure, obj); }
    };
    return new Proxy(base, {
      get: function (target, prop) {
        if (prop in target) return target[prop];
        if (typeof prop !== 'string') return undefined;
        return function () {
          const args = Array.prototype.slice.call(arguments);
          callSupabase(prop, args).then(
            function (result) { if (onSuccess) onSuccess(result, userObject); },
            function (err) {
              if (onFailure) onFailure(err, userObject);
              else if (window.console) console.warn('[HAS] ' + prop + ': ' + err.message);
            }
          );
        };
      }
    });
  }

  window.google = window.google || {};
  window.google.script = window.google.script || {};
  window.google.script.run = makeRunner(null, null, undefined);
  window.google.script.host = window.google.script.host || { close: function () {} };

  // For testing in the browser console:  HASBridge.call('getProducts').then(console.log)
  window.HASBridge = { call: function (name) { return callSupabase(name, Array.prototype.slice.call(arguments, 1)); }, functions: FUNCTIONS };
})();
