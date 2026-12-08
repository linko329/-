# 纸花匣 · Papier Flora

**3D 参数化莫奈花艺折叠礼盒 × 互动插花 × 1:1 工程刀版工坊**  
PAYATHON 2026（支付宝 AI 付年度黑客松）参赛作品 — 接入支付宝 AI 网页应用收款（`alipay.trade.page.pay`）。

## 核心体验
- **实时 3D 折叠花盒展台**：支持法式圆形抱抱桶、云朵手捧花束、手提花艺礼袋、立体弹出花卡四种参数化纸艺结构，实时展开/折叠刀版与 3D 自由缩放平移视角。
- **27 种 3D 莫奈花卉与法式配饰工坊**：自研高精度程序化与 Blender 雕塑花材模型，支持自由配花、刻字铭牌、火漆小挂牌、丝绒蝴蝶结与丰收金麦穗，以及 4 种印象派光影氛围（晨雾、落日、暮夜、巴黎圣诞）。
- **AI 策展花艺师 & 立体火漆拆封仪式**：一键生成情感花语配花与专属赠礼信封，支持收藏至永恒花廊并生成减碳编号。
- **支付宝 AI 付商业闭环**：接入正式生产级支付宝网页收款（RSA2 加签、异步通知验签、主动查单兜底与幂等解锁），解锁高清双面莫奈明信片、花市采买单与 1:1 激光雕刻工程刀版 SVG/PNG。

## 本地运行
```bash
npm install
npm run build
npm start
```
默认监听 `http://localhost:3000`。

## 一键部署到 Render / Zeabur
本仓库已包含 `render.yaml`（默认新加坡节点 + `/api/health` 健康检查 + 自动识别公网 `return_url` 与 `notify_url`）。

在云平台环境变量中填入你的支付宝线上凭证即可启用正式收款：
- `PAY_MODE=alipay_basic`
- `ALIPAY_ENV=production`
- `ALIPAY_GATEWAY=https://openapi.alipay.com/gateway.do`
- `ALIPAY_APP_ID`（生产应用 APPID）
- `ALIPAY_PUBLIC_KEY`（生产支付宝公钥）
- `ALIPAY_PRIVATE_KEY`（生产应用私钥，自动兼容 PKCS#1 / PKCS#8）
