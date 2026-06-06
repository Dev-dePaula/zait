(function () {
  const cfg = window.ZAITPAY_CONFIG || {};
  const STORAGE_KEY = cfg.STORAGE_KEY || 'zaitpay_github_pages_db_v1';

  function nowBR() {
    return new Date().toLocaleString('pt-BR');
  }

  function uid(prefix = 'ID') {
    return `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  }

  function calcDigit(num) {
    const sum = String(num).split('').reduce((acc, n, i) => acc + Number(n || 0) * (i + 2), 0);
    return String(sum % 10);
  }

  function makeAccount(userId, core, seed = '') {
    const branch = core === 'VOLTZ' ? '0002' : '0001';
    let base = 0;
    String(`${userId}-${core}-${seed}`).split('').forEach(ch => { base = (base * 31 + ch.charCodeAt(0)) % 90000000; });
    const accountNumber = String(10000000 + base).slice(0, 8);
    const accountDigit = calcDigit(accountNumber);
    return {
      accountId: `ACC-${core}-${userId}`.replace(/[^A-Z0-9-]/gi, '').toUpperCase(),
      agency: branch,
      accountNumber,
      accountDigit,
      accountDisplay: `${branch} / ${accountNumber}-${accountDigit}`
    };
  }

  function seedDB() {
    const admin = { id: 'USR-ADMIN', name: 'Anderson Admin', email: 'admin@pay.com', password: '123456', role: 'master', active: true, type: 'PF', doc: '000.000.000-00', allowedMode: 'all' };
    const client = { id: 'USR-CLI1', name: 'Tech Store SP', email: 'loja@tech.com', password: '123456', role: 'client', active: true, type: 'PJ', doc: '12.345.678/0001-99', allowedMode: 'all', apiAtiva: true };
    const zaitAcc = makeAccount(client.id, 'ZAIT', client.email);
    const voltzAcc = makeAccount(client.id, 'VOLTZ', client.email);
    const adminZait = makeAccount(admin.id, 'ZAIT', admin.email);
    const adminVoltz = makeAccount(admin.id, 'VOLTZ', admin.email);
    return {
      users: [admin, client],
      ledgers: {
        [admin.id]: {
          zait: { ...adminZait, balance: 0, transactions: [], boletos: [], links: [] },
          voltz: { ...adminVoltz, balance: 0, transactions: [], boletos: [], links: [] }
        },
        [client.id]: {
          zait: {
            ...zaitAcc,
            balance: 15200,
            transactions: [
              { id: 'PIX-E55291', method: 'PIX', type: 'Entrada', value: 500, description: 'PIX Recebido: Carlos Silva', date: '20/05/2026 10:14' },
              { id: 'CART-C11920', method: 'CARTAO', type: 'Entrada', cardType: 'Crédito', installments: 3, merchant: 'Tech Store SP', value: 1200, description: 'Venda via Checkout Link', date: '19/05/2026 14:22' }
            ],
            boletos: [{ id: 'BOL-9921A', value: 450, desc: 'Fatura Consultoria', status: 'Pago' }],
            links: [{ id: 'LNK-402', desc: 'Monitor Gamer 4K', value: 2500, parc: 12, emailDestino: 'comprador@gmail.com' }]
          },
          voltz: { ...voltzAcc, balance: 300, transactions: [], boletos: [], links: [] }
        }
      },
      kycPending: [],
      voltzPools: [
        { id: 'POOL-001', code: '001', name: 'Bolsão Marketplace', status: 'ACTIVE', balance: 0, totalBalance: 0, clients: [] }
      ],
      voltzPoolsSummary: { totalBalance: 0, totalClients: 0, pools: [] }
    };
  }

  function loadDB() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return normalizeDB(JSON.parse(raw));
    } catch (err) {
      console.warn('Falha ao ler base local:', err);
    }
    const db = normalizeDB(seedDB());
    saveDB(db);
    return db;
  }

  function saveDB(db) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeDB(db)));
  }

  function normalizeDB(db) {
    db = db || seedDB();
    db.users = Array.isArray(db.users) ? db.users : [];
    db.ledgers = db.ledgers || {};
    db.users.forEach(user => {
      if (!db.ledgers[user.id]) db.ledgers[user.id] = {};
      ['zait', 'voltz'].forEach(core => {
        const upper = core.toUpperCase();
        if (!db.ledgers[user.id][core]) db.ledgers[user.id][core] = { balance: 0, transactions: [], boletos: [], links: [] };
        const ledger = db.ledgers[user.id][core];
        const acc = makeAccount(user.id, upper, user.email);
        ledger.accountId = ledger.accountId || acc.accountId;
        ledger.agency = ledger.agency || acc.agency;
        ledger.accountNumber = ledger.accountNumber || acc.accountNumber;
        ledger.accountDigit = ledger.accountDigit || acc.accountDigit;
        ledger.accountDisplay = ledger.accountDisplay || `${ledger.agency} / ${ledger.accountNumber}-${ledger.accountDigit}`;
        ledger.balance = Number(ledger.balance || 0);
        ledger.transactions = Array.isArray(ledger.transactions) ? ledger.transactions : [];
        ledger.boletos = Array.isArray(ledger.boletos) ? ledger.boletos : [];
        ledger.links = Array.isArray(ledger.links) ? ledger.links : [];
      });
      user.active = user.active !== false;
      user.password = user.password || '123456';
      user.allowedMode = user.allowedMode || 'all';
    });
    db.kycPending = Array.isArray(db.kycPending) ? db.kycPending : [];
    db.voltzPools = Array.isArray(db.voltzPools) ? db.voltzPools : [];
    return db;
  }

  function publicUser(user) {
    const { password, ...safe } = user;
    return safe;
  }

  function currentUserId() {
    try { return JSON.parse(localStorage.getItem('currentUser') || '{}').id; } catch { return null; }
  }

  function parseBody(options = {}) {
    if (!options.body) return {};
    if (options.body instanceof FormData) {
      const out = {};
      options.body.forEach((v, k) => { out[k] = v && v.name ? v.name : v; });
      return out;
    }
    try { return JSON.parse(options.body); } catch { return {}; }
  }

  function coreFromPayload(payload = {}) {
    const raw = payload.core || payload.account_core || payload.bandeira || payload.conta || payload.account || 'ZAIT';
    return String(raw).toLowerCase().includes('voltz') ? 'voltz' : 'zait';
  }

  function findLedgerByAccountId(db, accountId) {
    for (const user of db.users) {
      for (const core of ['zait', 'voltz']) {
        const ledger = db.ledgers[user.id]?.[core];
        if (ledger?.accountId === accountId) return { user, core, ledger };
      }
    }
    return null;
  }

  function resolveLedger(db, payload = {}) {
    if (payload.account_id || payload.conta_id) {
      const found = findLedgerByAccountId(db, payload.account_id || payload.conta_id);
      if (found) return found;
    }
    const userId = payload.userId || payload.user_id || currentUserId() || db.users[0]?.id;
    const user = db.users.find(u => u.id === userId) || db.users[0];
    const core = coreFromPayload(payload);
    return { user, core, ledger: db.ledgers[user.id][core] };
  }

  function accountRows(db) {
    const rows = [];
    db.users.forEach(user => {
      ['zait', 'voltz'].forEach(core => {
        const ledger = db.ledgers[user.id]?.[core];
        if (!ledger?.accountId) return;
        rows.push({
          id: ledger.accountId,
          user_id: user.id,
          userId: user.id,
          core: core.toUpperCase(),
          type: user.type || 'PF',
          status: 'ACTIVE',
          agency: ledger.agency,
          branch_number: ledger.agency,
          account_number: ledger.accountNumber,
          account_digit: ledger.accountDigit,
          account_display: ledger.accountDisplay,
          balance: Number(ledger.balance || 0),
          saldo_disponivel: Number(ledger.balance || 0),
          ledger: ledger.transactions || []
        });
      });
    });
    return rows;
  }

  function addTransaction(ledger, tx) {
    ledger.transactions = ledger.transactions || [];
    ledger.transactions.push({ id: tx.id || uid('TX'), date: nowBR(), ...tx });
  }

  async function request(path, options = {}) {
    const db = loadDB();
    const method = String(options.method || 'GET').toUpperCase();
    const payload = parseBody(options);
    const cleanPath = String(path || '').replace(/^https?:\/\/[^/]+/, '');

    if (cleanPath === '/users' && method === 'GET') return db.users.map(publicUser);
    if (cleanPath === '/financial-accounts' && method === 'GET') return accountRows(db);
    if (cleanPath === '/kyc/pending' && method === 'GET') return db.kycPending || [];
    if (cleanPath === '/accounts/statement' && method === 'GET') return [];
    if (cleanPath === '/voltz-pools' && method === 'GET') return db.voltzPools || [];
    if (cleanPath === '/voltz-pools/admin/summary' && method === 'GET') return db.voltzPoolsSummary || { totalBalance: 0, pools: [] };

    if (cleanPath === '/auth/admin/create-user' && method === 'POST') {
      const id = uid('USR');
      const user = { id, name: payload.name, email: payload.email, password: payload.password || '123456', role: payload.role || 'client', active: true, type: payload.type || 'PF', doc: payload.doc || '', allowedMode: payload.mode || payload.allowedMode || 'all', apiAtiva: false };
      db.users.push(user);
      db.ledgers[id] = { zait: { ...makeAccount(id, 'ZAIT', user.email), balance: 0, transactions: [], boletos: [], links: [] }, voltz: { ...makeAccount(id, 'VOLTZ', user.email), balance: 0, transactions: [], boletos: [], links: [] } };
      saveDB(db);
      return { user: publicUser(user) };
    }

    const operatingMatch = cleanPath.match(/^\/accounts\/admin\/users\/([^/]+)\/operating-mode$/);
    if (operatingMatch && method === 'POST') {
      const user = db.users.find(u => u.id === operatingMatch[1]);
      if (!user) throw new Error('Usuário não encontrado');
      user.allowedMode = payload.mode || payload.allowedMode || 'all';
      saveDB(db);
      return { ok: true, user: publicUser(user) };
    }

    if ((cleanPath === '/accounts/cash-in' || cleanPath === '/accounts/cash-out') && method === 'POST') {
      const { ledger } = resolveLedger(db, payload);
      const amount = Number(payload.valor || payload.amount || 0);
      const isIn = cleanPath.endsWith('cash-in');
      if (!isIn && ledger.balance < amount) throw new Error('Saldo insuficiente');
      ledger.balance += isIn ? amount : -amount;
      addTransaction(ledger, { method: 'ADMIN', type: isIn ? 'Entrada' : 'Saída', value: amount, description: payload.description || (isIn ? 'Depósito administrativo' : 'Retirada administrativa') });
      saveDB(db);
      return { ok: true, balance: ledger.balance };
    }

    if ((cleanPath === '/pix/charges' || cleanPath === '/pix/send') && method === 'POST') {
      const { ledger } = resolveLedger(db, payload);
      const amount = Number(payload.valor || payload.value || payload.amount || 0);
      const isOut = cleanPath === '/pix/send' || payload.type === 'Saída';
      if (isOut && ledger.balance < amount) throw new Error('Saldo insuficiente');
      ledger.balance += isOut ? -amount : amount;
      addTransaction(ledger, { method: 'PIX', type: isOut ? 'Saída' : 'Entrada', value: amount, description: payload.description || payload.chave || payload.key || (isOut ? 'PIX Enviado' : 'PIX Recebido') });
      saveDB(db);
      const code = `ZAITPAY-PIX-${uid('LOCAL')}-${amount.toFixed(2)}`;
      return { id: uid('PIX'), paymentCode: code, qrCode: code, copyPaste: code, balance: ledger.balance };
    }

    if (cleanPath === '/boletos' && method === 'POST') {
      const { ledger } = resolveLedger(db, payload);
      const amount = Number(payload.valor || payload.value || 0);
      const boleto = { id: uid('BOL'), value: amount, desc: payload.sacado || payload.description || 'Boleto local', status: 'Pendente', digitableLine: `23790.00000 ${uid('LOCAL')} ${String(Math.round(amount * 100)).padStart(10, '0')}` };
      ledger.boletos.push(boleto);
      saveDB(db);
      return { ...boleto, pdfUrl: '#' };
    }

    if (cleanPath === '/payment-links' && method === 'POST') {
      const { ledger } = resolveLedger(db, payload);
      const link = { id: uid('LNK'), desc: payload.descricao || payload.description || 'Checkout local', value: Number(payload.valor || payload.value || 0), parc: payload.parcelas || payload.installments || 1, emailDestino: payload.emailDestino || payload.email || '' };
      ledger.links.push(link);
      saveDB(db);
      return { ...link, checkoutUrl: `${location.origin}${location.pathname}#checkout-${link.id}` };
    }

    if ((cleanPath === '/transfers/ted' || cleanPath === '/transfers/doc') && method === 'POST') {
      const { ledger } = resolveLedger(db, payload);
      const amount = Number(payload.valor || payload.amount || 0);
      if (ledger.balance < amount) throw new Error('Saldo insuficiente');
      ledger.balance -= amount;
      addTransaction(ledger, { method: cleanPath.endsWith('doc') ? 'DOC' : 'TED', type: 'Saída', value: amount, description: `Transferência para ${payload.name || 'favorecido'}` });
      saveDB(db);
      return { ok: true, id: uid('TRF') };
    }

    throw new Error(`Endpoint local não implementado: ${method} ${cleanPath}`);
  }

  function saveAuth(payload) {
    const data = payload?.data || payload || {};
    if (data.token) {
      localStorage.setItem('zait_token', data.token);
      localStorage.setItem('token', data.token);
    }
    if (data.user) {
      localStorage.setItem('currentUser', JSON.stringify(data.user));
      localStorage.setItem('activeUser', JSON.stringify(data.user));
    }
  }

  window.ZaitPayApi = {
    request,
    saveAuth,
    resetLocalDatabase() {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('currentUser');
      localStorage.removeItem('token');
      localStorage.removeItem('zait_token');
      loadDB();
      location.reload();
    },
    async login(email, password) {
      const db = loadDB();
      const user = db.users.find(u => String(u.email).toLowerCase() === String(email).toLowerCase() && String(u.password || '') === String(password || ''));
      if (!user) throw new Error('E-mail ou senha inválidos na base local. Use admin@pay.com / 123456 ou loja@tech.com / 123456.');
      const payload = { token: `LOCAL-${user.id}`, user: publicUser(user) };
      saveAuth(payload);
      return payload;
    },
    async register(payload) {
      const db = loadDB();
      const body = payload instanceof FormData ? parseBody({ body: payload }) : payload;
      if (db.users.some(u => String(u.email).toLowerCase() === String(body.email).toLowerCase())) throw new Error('E-mail já cadastrado localmente');
      const id = uid('USR');
      const user = { id, name: body.name || body.nome || 'Novo Cliente', email: body.email, password: body.password || '123456', role: 'client', active: true, type: body.type || body.accountType || 'PF', doc: body.document || body.doc || '', allowedMode: 'all', apiAtiva: false };
      db.users.push(user);
      db.ledgers[id] = { zait: { ...makeAccount(id, 'ZAIT', user.email), balance: 0, transactions: [], boletos: [], links: [] }, voltz: { ...makeAccount(id, 'VOLTZ', user.email), balance: 0, transactions: [], boletos: [], links: [] } };
      saveDB(db);
      return { user: publicUser(user), message: 'Cadastro local criado. Faça login com o e-mail e senha informados.' };
    },
    async verifyOtp() { return { ok: true }; },
    async resendOtp() { return { ok: true }; },
    async getKycPending() { return request('/kyc/pending'); },
    async approveKyc() { return { ok: true }; },
    async rejectKyc() { return { ok: true }; },
    async downloadKycDocument() { alert('Na versão GitHub Pages os documentos são apenas simulados localmente.'); },
    async createPix(payload) { return request('/pix/charges', { method: 'POST', body: JSON.stringify(payload) }); },
    async createBoleto(payload) { return request('/boletos', { method: 'POST', body: JSON.stringify(payload) }); },
    async createPaymentLink(payload) { return request('/payment-links', { method: 'POST', body: JSON.stringify(payload) }); },
    async setClientOperatingMode(userId, mode) { return request(`/accounts/admin/users/${userId}/operating-mode`, { method: 'POST', body: JSON.stringify({ mode, allowedMode: mode }) }); },
    async getVoltzPools() { return request('/voltz-pools'); },
    async getVoltzPoolsSummary() { return request('/voltz-pools/admin/summary'); },
    async createVoltzPool(payload = {}) {
      const db = loadDB();
      const pool = { id: uid('POOL'), code: String((db.voltzPools.length || 0) + 1).padStart(3, '0'), name: payload.name || 'Nova Conta Bolsão', status: 'ACTIVE', balance: 0, totalBalance: 0, clients: [] };
      db.voltzPools.push(pool);
      saveDB(db);
      return pool;
    },
    async updateVoltzPoolConfig() { return { ok: true }; },
    async addVoltzPoolClient() { return { ok: true }; },
    async updateVoltzPoolClientStatus() { return { ok: true }; },
    async removeVoltzPoolClient() { return { ok: true }; },
    async addVoltzPoolLedger() { return { ok: true }; },
    async chargeVoltzPoolMonthly() { return { ok: true }; },
    async applyVoltzPoolTransactionFee() { return { ok: true }; },
    async getClientes() { return request('/users'); },
    async getExtrato() { return request('/accounts/statement'); }
  };

  loadDB();
})();
