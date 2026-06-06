window.ZAITPAY_CONFIG = {
  STATIC_LOCAL: true,
  APP_MODE: 'github-pages-localstorage',
  STORAGE_KEY: 'zaitpay_github_pages_db_v1',
  API_BASE_URL: '',
  TIMEOUT: 5000,
  ENDPOINTS: {
    login: '/auth/login',
    register: '/auth/register',
    clientes: '/users',
    extrato: '/accounts/statement',
    pix: '/pix/charges',
    boleto: '/boletos',
    paymentLink: '/payment-links',
    transfer: '/transfers/ted'
  }
};
