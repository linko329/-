import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');
export const SANDBOX_CONFIG_PATH = path.join(ROOT_DIR, '.alipay-sandbox.json');
export const DEFAULT_SANDBOX_GATEWAY = 'https://openapi-sandbox.dl.alipaydev.com/gateway.do';
export const DEFAULT_PROD_GATEWAY = 'https://openapi.alipay.com/gateway.do';

export function loadEnvFile() {
  const envPath = path.join(ROOT_DIR, '.env');
  if (!fs.existsSync(envPath)) return;

  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let val = trimmed.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    val = val.replace(/\\n/g, '\n');
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile();

/**
 * 从项目根固定路径加载官方匿名沙箱配置（.alipay-sandbox.json）
 * Node.js 统一读取 PKCS#1 字段 appPrivatePkcsKey，绝不改写或补加 PEM 头尾。
 */
export function loadSandboxFileConfig() {
  if (!fs.existsSync(SANDBOX_CONFIG_PATH)) return null;
  try {
    const raw = fs.readFileSync(SANDBOX_CONFIG_PATH, 'utf8');
    const data = JSON.parse(raw);
    const primaryApp = Array.isArray(data.appIds) && data.appIds.length > 0 ? data.appIds[0] : data;
    const appId = String(primaryApp?.appId || '').trim();
    const privateKey = String(primaryApp?.appPrivatePkcsKey || '').trim();
    const alipayPublicKey = String(primaryApp?.alipayPublicKey || '').trim();
    const gateway = String(primaryApp?.gatewayUrl || data.gatewayUrl || DEFAULT_SANDBOX_GATEWAY).trim();
    if (!appId || !privateKey || !alipayPublicKey) {
      return null;
    }
    const partner = data.sandboxAccounts?.partner || {};
    return {
      source: SANDBOX_CONFIG_PATH,
      envType: 'sandbox',
      appId,
      privateKey,
      alipayPublicKey,
      gateway,
      sellerId: String(partner.userId || data.sellerId || '').trim(),
      sellerEmail: String(partner.email || data.sellerEmail || '').trim(),
    };
  } catch {
    return null;
  }
}

function isValidPublicHttpUrl(urlText) {
  const text = String(urlText || '').trim();
  if (!text) return false;
  try {
    const u = new URL(text);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizePublicOrigin(raw) {
  const text = String(raw || '').trim().replace(/\/+$/, '');
  if (!text) return '';
  if (/^https?:\/\//i.test(text)) return text;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(:\d+)?$/i.test(text)) {
    return `https://${text}`;
  }
  return '';
}

function isNonLocalPublicHttpsUrl(urlText) {
  const text = String(urlText || '').trim();
  if (!text) return false;
  try {
    const u = new URL(text);
    const host = u.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return false;
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getConfig() {
  const port = Number(process.env.PORT || 3000);
  const explicitAppBaseUrl =
    normalizePublicOrigin(process.env.APP_BASE_URL) ||
    normalizePublicOrigin(process.env.RENDER_EXTERNAL_URL) ||
    normalizePublicOrigin(process.env.ZEABUR_WEB_DOMAIN) ||
    normalizePublicOrigin(process.env.RAILWAY_PUBLIC_DOMAIN) ||
    '';
  const appBaseUrl = explicitAppBaseUrl || `http://localhost:${port}`;

  const envAppId = (process.env.ALIPAY_APP_ID || process.env.AIPAY_APP_ID || '').trim();
  const envPrivateKey = (
    process.env.ALIPAY_PRIVATE_KEY ||
    process.env.AIPAY_PRIVATE_PKCS_KEY ||
    process.env.AIPAY_PRIVATE_KEY ||
    ''
  ).trim();
  const envPublicKey = (
    process.env.ALIPAY_PUBLIC_KEY ||
    process.env.AIPAY_ALIPAY_PUBLIC_KEY ||
    ''
  ).trim();
  const hasProdCreds = Boolean(envAppId && envPrivateKey && envPublicKey);

  const rawPayMode = (process.env.PAY_MODE || '').trim();
  const rawAlipayEnv = (process.env.ALIPAY_ENV || '').trim().toLowerCase();
  const sandboxCfg = loadSandboxFileConfig();

  const rawNotifyUrl = (process.env.ALIPAY_NOTIFY_URL || '').trim();
  const notifyUrl = isValidPublicHttpUrl(rawNotifyUrl)
    ? rawNotifyUrl
    : isNonLocalPublicHttpsUrl(explicitAppBaseUrl)
      ? `${explicitAppBaseUrl}/api/pay/notify`
      : '';

  // 优先逻辑：显式配置生产凭据且非强制沙箱时走生产；否则只要项目根存在有效 .alipay-sandbox.json 即走支付宝真实沙箱网关
  const useProd =
    rawAlipayEnv === 'production' ||
    ((rawPayMode === 'alipay_basic' || rawPayMode === 'nowpay') && hasProdCreds);

  if (useProd && hasProdCreds) {
    const payMode = rawPayMode === 'nowpay' ? 'nowpay' : 'alipay_basic';
    return {
      port,
      explicitAppBaseUrl,
      appBaseUrl,
      requestedPayMode: rawPayMode || payMode,
      payMode,
      envType: 'production',
      hasAlipayCreds: true,
      hasSandboxConfig: Boolean(sandboxCfg),
      alipayAppId: envAppId,
      alipayPrivateKey: envPrivateKey,
      alipayPublicKey: envPublicKey,
      alipayGateway: (process.env.ALIPAY_GATEWAY || DEFAULT_PROD_GATEWAY).trim(),
      alipaySellerId: (process.env.ALIPAY_SELLER_ID || '').trim(),
      alipaySellerEmail: (process.env.ALIPAY_SELLER_EMAIL || '').trim(),
      notifyUrl,
      nowpayProductSingle: (process.env.ALIPAY_NOWPAY_PRODUCT_SINGLE || '').trim(),
      nowpayProductPack5: (process.env.ALIPAY_NOWPAY_PRODUCT_PACK5 || '').trim(),
    };
  }

  if (sandboxCfg && rawPayMode !== 'sandbox_demo') {
    return {
      port,
      explicitAppBaseUrl,
      appBaseUrl,
      requestedPayMode: rawPayMode || 'alipay_sandbox',
      payMode: 'alipay_sandbox',
      envType: 'sandbox',
      hasAlipayCreds: true,
      hasSandboxConfig: true,
      sandboxConfigPath: sandboxCfg.source,
      alipayAppId: sandboxCfg.appId,
      alipayPrivateKey: sandboxCfg.privateKey,
      alipayPublicKey: sandboxCfg.alipayPublicKey,
      alipayGateway: sandboxCfg.gateway,
      alipaySellerId: sandboxCfg.sellerId,
      alipaySellerEmail: sandboxCfg.sellerEmail,
      notifyUrl,
      nowpayProductSingle: '',
      nowpayProductPack5: '',
    };
  }

  return {
    port,
    explicitAppBaseUrl,
    appBaseUrl,
    requestedPayMode: rawPayMode || 'sandbox_demo',
    payMode: 'sandbox_demo',
    envType: 'unconfigured',
    hasAlipayCreds: false,
    hasSandboxConfig: Boolean(sandboxCfg),
    alipayAppId: '',
    alipayPrivateKey: '',
    alipayPublicKey: '',
    alipayGateway: DEFAULT_SANDBOX_GATEWAY,
    alipaySellerId: '',
    alipaySellerEmail: '',
    notifyUrl: '',
    nowpayProductSingle: '',
    nowpayProductPack5: '',
  };
}
