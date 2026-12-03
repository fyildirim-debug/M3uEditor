#!/usr/bin/env node
/**
 * Docker'siz, tek komutla calisan web surumu: `npm run standalone`.
 *
 * Masaustu uygulamasindaki gomulu PostgreSQL'i (`@embedded-postgres`) burada
 * da kullanir; ayrica PostgreSQL kurmak, kullanici/veritabani olusturmak ya da
 * migration calistirmak gerekmez. Calisan sey normal web surumudur: cok
 * kullanicili, kayit/giris ekranli, ag uzerinden erisilebilir.
 *
 * Veriler (veritabani, logolar, yedekler, gizli anahtarlar) varsayilan olarak
 * `data/standalone/` altindadir; STANDALONE_DATA_DIR ile degistirilebilir.
 * .env'deki ayarlar (PORT, APP_URL, SMTP_*, ALLOW_REGISTRATION ...) gecerlidir;
 * DB_* ve gizli anahtarlar verilmezse burada uretilir ve saklanir.
 *
 * Gomulu PostgreSQL ikilileri glibc tabanli Linux (x64/arm64) ve Windows x64
 * icindir. Android/Termux'ta calismaz: orada sistemin PostgreSQL'i kullanilir
 * (bkz. README "Running without Docker").
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const repoDir = path.resolve(__dirname, '..');
const isTermux = process.platform === 'android' || /com\.termux/.test(process.env.PREFIX || '');

const TERMUX_GUIDE = `
M3U Editor — Android / Termux

Gömülü PostgreSQL Android'de çalışmaz; Termux'un kendi PostgreSQL paketini kullanın:

  pkg install nodejs-lts postgresql git
  mkdir -p $PREFIX/var/lib/postgresql
  initdb $PREFIX/var/lib/postgresql
  pg_ctl -D $PREFIX/var/lib/postgresql -l $PREFIX/var/lib/postgresql/server.log start
  createdb m3u_playlist_editor

Sonra proje klasöründe .env dosyasına şunları yazın:

  DB_HOST=127.0.0.1
  DB_USER=$(whoami)
  DB_PASSWORD=
  DB_NAME=m3u_playlist_editor

ve çalıştırın:

  npm install && (cd frontend && npm install && npm run build)
  npm run migrate
  FRONTEND_DIST_DIR=frontend/dist npm start

Telefon yeniden başlayınca PostgreSQL'i "pg_ctl ... start" ile tekrar açın.
English: the bundled PostgreSQL does not run on Android; use Termux's own
postgresql package as shown above, then "npm run migrate" and "npm start".
`;

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}

function loadSecrets(dir) {
  const file = path.join(dir, 'secrets.json');
  const existing = readJson(file);
  if (existing?.jwtSecret && existing?.encryptionKey && existing?.dbPassword) return existing;
  if (fs.existsSync(path.join(dir, 'pgdata', 'PG_VERSION'))) {
    throw new Error(`${file} eksik ya da bozuk; mevcut veritabanı açılamıyor. Dosyayı yedekten geri koyun.`);
  }
  const secrets = {
    jwtSecret: crypto.randomBytes(32).toString('hex'),
    encryptionKey: crypto.randomBytes(32).toString('hex'),
    dbPassword: crypto.randomBytes(32).toString('hex'),
    createdAt: new Date().toISOString(),
  };
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(secrets, null, 2), { mode: 0o600 });
  return secrets;
}

/**
 * `npm ci --ignore-scripts` ile kurulduysa paketin kitaplik sembolik baglari
 * olusturulmamistir (paketin kendi postinstall'i). Eksikse burada olusturulur.
 */
function hydratePostgresSymlinks() {
  const scope = path.join(repoDir, 'node_modules', '@embedded-postgres');
  if (!fs.existsSync(scope)) return;
  for (const name of fs.readdirSync(scope)) {
    const pkgDir = path.join(scope, name);
    const list = readJson(path.join(pkgDir, 'native', 'pg-symlinks.json')) || [];
    for (const { source, target } of list) {
      const targetPath = path.resolve(pkgDir, target);
      if (fs.existsSync(targetPath)) continue;
      try {
        fs.symlinkSync(path.relative(path.dirname(targetPath), path.resolve(pkgDir, source)), targetPath);
      } catch { /* yazilamiyorsa PostgreSQL acilista hata verir */ }
    }
  }
}

async function main() {
  if (isTermux) {
    console.log(TERMUX_GUIDE);
    process.exit(1);
  }
  if (typeof process.getuid === 'function' && process.getuid() === 0) {
    console.error('npm run standalone root olarak çalıştırılamaz: PostgreSQL root ile açılmaz. Normal bir kullanıcıyla çalıştırın.');
    process.exit(1);
  }

  const frontendDir = path.resolve(process.env.FRONTEND_DIST_DIR || path.join(repoDir, 'frontend', 'dist'));
  if (!fs.existsSync(path.join(frontendDir, 'index.html'))) {
    console.error(`Arayüz derlenmemiş (${frontendDir}). Önce: cd frontend && npm install && npm run build`);
    process.exit(1);
  }

  const dataDir = path.resolve(process.env.STANDALONE_DATA_DIR || path.join(repoDir, 'data', 'standalone'));
  const logDir = path.join(dataDir, 'logs');
  fs.mkdirSync(logDir, { recursive: true });
  const secrets = loadSecrets(dataDir);

  hydratePostgresSymlinks();
  let LocalPostgres;
  try {
    ({ LocalPostgres } = require('../desktop/main/postgres'));
  } catch (error) {
    console.error(`Gömülü PostgreSQL yüklenemedi: ${error.message}\nBu platform desteklenmiyor olabilir ya da paketler kurulmamış: npm install`);
    process.exit(1);
  }

  const { freePort } = require('../desktop/main/ports');
  const port = Number(process.env.PORT) || 3000;
  const dbPort = Number(process.env.STANDALONE_DB_PORT) || await freePort(54329);
  const pgLog = fs.createWriteStream(path.join(logDir, 'postgres.log'), { flags: 'a' });
  const postgres = new LocalPostgres({
    dataDir: path.join(dataDir, 'pgdata'),
    port: dbPort,
    user: 'm3u',
    password: secrets.dbPassword,
    log: (line) => { if (line) pgLog.write(`[${new Date().toISOString()}] ${line}\n`); },
  });

  console.log('PostgreSQL hazırlanıyor…');
  if (await postgres.initialize()) console.log(`Yeni veritabanı oluşturuldu: ${path.join(dataDir, 'pgdata')}`);
  await postgres.start();
  await postgres.ensureDatabase('m3u_editor');

  const appUrl = process.env.APP_URL || `http://localhost:${port}`;
  Object.assign(process.env, {
    NODE_ENV: process.env.NODE_ENV || 'production',
    DB_HOST: '127.0.0.1',
    DB_PORT: String(dbPort),
    DB_NAME: 'm3u_editor',
    DB_USER: 'm3u',
    DB_PASSWORD: secrets.dbPassword,
    JWT_SECRET: process.env.JWT_SECRET || secrets.jwtSecret,
    CREDENTIAL_ENCRYPTION_KEY: process.env.CREDENTIAL_ENCRYPTION_KEY || secrets.encryptionKey,
    APP_URL: appUrl,
    FRONTEND_DIST_DIR: frontendDir,
    // TLS'siz kurulumda yenileme cerezi Secure olursa tarayici onu gondermez.
    COOKIE_SECURE: process.env.COOKIE_SECURE || (appUrl.startsWith('https://') ? 'true' : 'false'),
    UPLOAD_DIR: process.env.UPLOAD_DIR || path.join(dataDir, 'logos'),
    AI_ATTACHMENT_DIR: process.env.AI_ATTACHMENT_DIR || path.join(dataDir, 'ai-attachments'),
    SEARXNG_URL: process.env.SEARXNG_URL || '',
    TRUST_PROXY: process.env.TRUST_PROXY || 'false',
    // make-admin bu kurulumun veritabanina baglanamaz (port/parola burada
    // uretiliyor); ilk kaydolan hesap yonetici olur.
    FIRST_USER_ADMIN: process.env.FIRST_USER_ADMIN || 'true',
  });

  // Gizli anahtarlar .env'deki yer tutucularsa (BURAYI_DEGISTIR_...) uretilenler kullanilir.
  for (const [key, generated] of [['JWT_SECRET', secrets.jwtSecret], ['CREDENTIAL_ENCRYPTION_KEY', secrets.encryptionKey]]) {
    if (/^(BURAYI_DEGISTIR_|replace-with-)/i.test(process.env[key] || '')) process.env[key] = generated;
  }

  const db = require('../src/config/database');
  console.log('Veritabanı güncelleniyor…');
  await db.migrate.latest();

  const { startServer } = require('../src/server');
  const server = await startServer({ port, host: process.env.HOST || '0.0.0.0' });
  console.log(`\nM3U Editor çalışıyor: ${appUrl}\nVeriler: ${dataDir}\nDurdurmak için Ctrl+C.\n`);

  let stopping = false;
  const stop = async (signal) => {
    if (stopping) return;
    stopping = true;
    console.log(`\n${signal} alındı, kapatılıyor…`);
    try { await server.close(); } catch { /* yok say */ }
    try { await postgres.stop(); } catch { /* yok say */ }
    process.exit(0);
  };
  process.on('SIGINT', () => stop('SIGINT'));
  process.on('SIGTERM', () => stop('SIGTERM'));
}

main().catch((error) => {
  console.error(`Başlatılamadı: ${error?.message || error}`);
  process.exit(1);
});
