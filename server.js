/* =====================================================================
   ASTRA ACADEMY — 온라인 배포용 서버 (server.js) · Render 무료 플랜 기준

   - 게임 화면(ASTRA_ACADEMY_FINAL.html)과 아르카 이미지를 제공합니다.
   - 접속 비밀번호(APP_PASSWORD): 로그인한 브라우저만 게임과 API 를 쓸 수 있어요.
   - OpenAI 중계 /api/openai/* : OpenAI API Key 는 서버 환경변수(OPENAI_API_KEY)에만 있습니다.
     게임은 지금과 같은 프롬프트로 요청하고, 서버가 키를 붙여 OpenAI 로 전달합니다 (허용된 경로·모델만).
   - 아르카 음성 /api/arca-tts : ElevenLabs Voice ID xB0O8EWLuFeggCSi2eHV 고정, 저장된 음성 설정 그대로, eleven_v3 우선.
   - 무단 사용·크레딧 소진 방지: 로그인 시도 제한, 분당 호출 제한, 하루 호출 한도(서버 재시작 시 초기화).
   - Render 가 HTTPS 를 제공합니다 (카메라·마이크 사용 가능). PORT 는 Render 가 주는 값을 사용합니다.

   엔드포인트
   GET  /login, POST /api/login, POST /api/logout     접속 비밀번호
   GET  /healthz                                       Render 상태 확인 (공개, 정보 없음)
   GET  /api/health                                    게임 상태 확인
   ALL  /api/openai/responses | audio/transcriptions | models/:id   OpenAI 중계
   POST /api/arca-tts                                  { text, model? } → audio/mpeg
   GET  /api/arca-voice/check | /api/arca-voice/reference
   POST /api/arca-voice/config, DELETE /api/arca-tts/cache       (ADMIN_PASSWORD 를 설정했다면 관리자 비밀번호 필요)
   ===================================================================== */
'use strict';
require('dotenv').config({ quiet: true });
const express = require('express');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const crypto = require('crypto');
const http = require('http');
const https = require('https');
const os = require('os');

/* ---------- 아르카 전용 음성 (고정) ---------- */
const ARCA_VOICE_ID = 'xB0O8EWLuFeggCSi2eHV';
// 비교·선택할 수 있는 모델 (원본 재현 우선 순서). eleven_v3 = Voice Design 음성이 만들어진 v3 엔진 계열.
const MODELS = {
  eleven_v3: { label: 'Eleven v3 (원본 재현 우선)', languageCode: true },
  eleven_multilingual_v2: { label: 'Multilingual v2', languageCode: false },   // language_code 미지원 → 보내지 않음
  eleven_turbo_v2_5: { label: 'Turbo v2.5', languageCode: true },
  eleven_flash_v2_5: { label: 'Flash v2.5 (가장 빠름)', languageCode: true }
};
const MODEL_ORDER = Object.keys(MODELS);

/* ---------- 설정 (.env + voice-config.json) ---------- */
const num = v => (v === undefined || v === null || String(v).trim() === '' ? null : Number(v));
const CFG = {
  port: Number(process.env.PORT || 3000),
  https: /^(1|true|yes|on)$/i.test(process.env.HTTPS || ''),
  apiKey: (process.env.ELEVENLABS_API_KEY || '').trim(),
  language: 'ko',
  outputFormat: 'mp3_44100_128',
  maxChars: Number(process.env.TTS_MAX_CHARS || 300),
  cacheDir: path.join(__dirname, 'cache', 'tts-v2'),
  cacheMaxFiles: Number(process.env.TTS_CACHE_MAX_FILES || 500),
  perMinute: Number(process.env.TTS_RATE_PER_MINUTE || 20),
  configFile: path.join(__dirname, 'voice-config.json'),
  appPassword: (process.env.APP_PASSWORD || '').trim(),
  adminPassword: (process.env.ADMIN_PASSWORD || '').trim(),
  sessionSecret: (process.env.SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex'),
  sessionHours: Number(process.env.SESSION_HOURS || 12),
  openaiKey: (process.env.OPENAI_API_KEY || '').trim(),
  openaiModels: (process.env.OPENAI_ALLOWED_MODELS || 'gpt-6.2-sol,gpt-6-luna,gpt-4o-mini-transcribe').split(',').map(x => x.trim()).filter(Boolean),
  openaiPerMinute: Number(process.env.OPENAI_RATE_PER_MINUTE || 60),
  openaiDaily: Number(process.env.OPENAI_DAILY_LIMIT || 3000),
  ttsDailyChars: Number(process.env.TTS_DAILY_CHAR_LIMIT || 2000),
  onRender: Boolean(process.env.RENDER),
  publicUrl: (process.env.RENDER_EXTERNAL_URL || '').trim(),
  referenceFile: path.join(__dirname, 'assets', 'arca-reference.mp3')
};
const EL_BASE = (process.env.ELEVENLABS_BASE_URL || 'https://api.elevenlabs.io').replace(/\/+$/, '');   // 테스트용으로만 바꿉니다
const PLACEHOLDER = /^(|ELEVENLABS_API_KEY|여기에.*|your[_-]?key.*|sk_x+)$/i;
const keyConfigured = () => Boolean(CFG.apiKey) && !PLACEHOLDER.test(CFG.apiKey);

if (process.env.ELEVENLABS_VOICE_ID && process.env.ELEVENLABS_VOICE_ID.trim() !== ARCA_VOICE_ID) {
  console.warn(`[voice] .env 의 ELEVENLABS_VOICE_ID(${process.env.ELEVENLABS_VOICE_ID.trim()}) 는 무시하고 아르카 Voice ID ${ARCA_VOICE_ID} 를 사용해요.`);
}

// 선택 모델: voice-config.json(관리자 화면에서 저장) → .env → eleven_v3
function loadRuntimeConfig() {
  try { return JSON.parse(fs.readFileSync(CFG.configFile, 'utf8')); } catch { return {}; }
}
const runtime = loadRuntimeConfig();
// 관리자 화면에서 저장한 값(savedAt 있음) → 환경변수 ELEVENLABS_MODEL_ID → eleven_v3
// (Render 무료 플랜은 재시작 때 파일이 초기화되므로, 영구적으로 바꾸려면 Render 환경변수 ELEVENLABS_MODEL_ID 를 바꾸세요)
let currentModel = [runtime.savedAt ? runtime.modelId : null, (process.env.ELEVENLABS_MODEL_ID || '').trim(), 'eleven_v3'].find(m => m && MODELS[m]);

// 음성 설정 덮어쓰기는 .env 에 값을 적었을 때만 (기본: 비워 둠 = 아르카 음성에 저장된 설정 사용)
const OVERRIDE = (() => {
  const o = { stability: num(process.env.ELEVENLABS_STABILITY), similarity_boost: num(process.env.ELEVENLABS_SIMILARITY_BOOST), style: num(process.env.ELEVENLABS_STYLE), speed: num(process.env.ELEVENLABS_SPEED) };
  if (process.env.ELEVENLABS_SPEAKER_BOOST && process.env.ELEVENLABS_SPEAKER_BOOST.trim()) o.use_speaker_boost = /^(1|true|yes|on)$/i.test(process.env.ELEVENLABS_SPEAKER_BOOST);
  Object.keys(o).forEach(k => (o[k] === null || Number.isNaN(o[k])) && delete o[k]);
  return Object.keys(o).length ? o : null;
})();
// eleven_v3 의 stability 는 0.0 / 0.5 / 1.0 (Creative / Natural / Robust) 만 허용 → 덮어쓸 때 가장 가까운 값으로
function settingsForModel(model) {
  if (!OVERRIDE) return null;
  const s = { ...OVERRIDE };
  if (model === 'eleven_v3' && typeof s.stability === 'number') s.stability = [0, 0.5, 1].reduce((a, b) => (Math.abs(b - s.stability) < Math.abs(a - s.stability) ? b : a));
  return s;
}

/* ---------- 아르카 음성 정보 (저장된 설정 포함) ---------- */
const voiceInfo = { checkedAt: 0, voice: null, storedSettings: null, error: null };
async function elFetch(p, opts = {}) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), opts.timeoutMs || 15000);
  try { return await fetch(EL_BASE + p, { ...opts, headers: { 'xi-api-key': CFG.apiKey, ...(opts.headers || {}) }, signal: ctl.signal }); }
  finally { clearTimeout(timer); }
}
async function refreshVoiceInfo(force = false) {
  if (!keyConfigured()) return voiceInfo;
  if (!force && Date.now() - voiceInfo.checkedAt < 10 * 60 * 1000) return voiceInfo;
  voiceInfo.checkedAt = Date.now();
  try {
    const r = await elFetch(`/v1/voices/${ARCA_VOICE_ID}?with_settings=true`);
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { voiceInfo.error = mapError(r.status, j); recordError(voiceInfo.error, 'voice-check'); return voiceInfo; }
    voiceInfo.voice = { id: j.voice_id, name: j.name, category: j.category, description: j.description || '', labels: j.labels || {},
      previewUrl: j.preview_url || null, highQualityModels: j.high_quality_base_model_ids || [], createdAt: j.created_at_unix || null };
    voiceInfo.storedSettings = j.settings || null;
    if (!voiceInfo.storedSettings) {
      const s = await elFetch(`/v1/voices/${ARCA_VOICE_ID}/settings`);
      if (s.ok) voiceInfo.storedSettings = await s.json();
    }
    voiceInfo.error = null;
  } catch (e) { voiceInfo.error = { code: 'network', message: 'ElevenLabs 에 연결하지 못했어요: ' + e.message }; recordError(voiceInfo.error, 'voice-check'); }
  return voiceInfo;
}
// 실제로 요청에 쓰이는 설정과 그 출처
function effectiveSettings(model) {
  const o = settingsForModel(model);
  if (o) return { source: '.env 덮어쓰기', values: o };
  return { source: 'ElevenLabs 에 저장된 아르카 음성 설정', values: voiceInfo.storedSettings || null };
}
function cacheTag(model) {
  return crypto.createHash('sha256').update(JSON.stringify([ARCA_VOICE_ID, model, effectiveSettings(model).values, CFG.outputFormat, MODELS[model].languageCode ? CFG.language : null])).digest('hex').slice(0, 16);
}

/* ---------- 최근 오류 ---------- */
const recentErrors = [];
function recordError(err, where, model) {
  recentErrors.unshift({ at: new Date().toISOString(), where, model: model || null, code: err.code, message: String(err.message || '').slice(0, 300) });
  recentErrors.length = Math.min(recentErrors.length, 12);
}
const ERROR_LABEL = {
  invalid_api_key: 'API Key 오류', voice_not_found: 'Voice ID 오류', missing_permissions: '권한 오류 (Text to Speech 권한 필요)',
  quota_exceeded: '크레딧 부족', model_unavailable: '이 계정에서 쓸 수 없는 모델', free_tier_blocked: '무료 계정 API 사용 제한',
  busy: 'ElevenLabs 혼잡 / 동시 요청 초과', timeout: '응답 시간 초과', network: '네트워크 오류', bad_request: '요청 형식 오류',
  not_configured: 'API Key 미설정', upstream_error: 'ElevenLabs 서버 오류', rate_limited: '요청이 너무 많음', daily_limit: '오늘의 음성 한도 초과', admin_required: '관리자 비밀번호 필요'
};
function mapError(status, body) {
  const d = (body && body.detail) || body || {};
  const st = String(d.status || d.code || '').toLowerCase();
  const message = typeof d === 'string' ? d : (d.message || `ElevenLabs 오류 (${status})`);
  const mk = code => ({ code, status, label: ERROR_LABEL[code], message });
  if (st.includes('quota') || st.includes('credit') || status === 402) return mk('quota_exceeded');
  if (st.includes('invalid_api_key') || st === 'unauthorized') return mk('invalid_api_key');
  if (st.includes('voice_not_found') || st.includes('voice_does_not_exist')) return mk('voice_not_found');
  if (st.includes('model') && (st.includes('not_found') || st.includes('access') || st.includes('not_available') || st.includes('unsupported'))) return mk('model_unavailable');
  if (st.includes('unusual') || st.includes('detected')) return mk('free_tier_blocked');
  if (st.includes('missing_permissions') || st.includes('permission')) return mk('missing_permissions');
  if (status === 401) return mk('invalid_api_key');
  if (status === 404) return mk('voice_not_found');
  if (status === 429) return mk('busy');
  if (status === 400 || status === 422) return mk(/model/i.test(message) ? 'model_unavailable' : 'bad_request');
  return mk('upstream_error');
}

/* ---------- 서버 전체 일시 정지 (크레딧 소진·키 오류 때 헛호출 방지) ---------- */
const paused = { code: null, until: 0 };
function pauseArca(code, ms) { paused.code = code; paused.until = Date.now() + ms; }
function pausedCode() { if (paused.code && Date.now() > paused.until) { paused.code = null; paused.until = 0; } return paused.code; }

/* ---------- 요청 제한 ---------- */
const hits = new Map();
function rateLimited(key, limit = CFG.perMinute, windowMs = 60000) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter(t => now - t < windowMs);
  list.push(now); hits.set(key, list);
  return list.length > limit;
}
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (!v.some(t => now - t < 600000)) hits.delete(k); }, 300000).unref();
// 하루 한도 (한국 시간 자정에 초기화 · 서버가 다시 시작되면 0부터)
const daily = { day: '', openai: 0, ttsChars: 0 };
function today() { const d = new Date(Date.now() + 9 * 3600 * 1000); return d.toISOString().slice(0, 10); }
function dailyCounter() { const t = today(); if (daily.day !== t) Object.assign(daily, { day: t, openai: 0, ttsChars: 0 }); return daily; }

/* ---------- 캐시 (예전 설정으로 만든 음성은 쓰지 않음) ---------- */
fs.mkdirSync(CFG.cacheDir, { recursive: true });
// 이전 버전(cache/tts)은 Voice 설정을 강제로 덮어써서 만든 음성이라 삭제합니다.
fs.rm(path.join(__dirname, 'cache', 'tts'), { recursive: true, force: true }, () => {});
const cacheFile = (model, text) => path.join(CFG.cacheDir, crypto.createHash('sha256').update(cacheTag(model) + '\n' + text).digest('hex') + '.mp3');
async function cacheGet(model, text) {
  const file = cacheFile(model, text);
  try { const buf = await fsp.readFile(file); fsp.utimes(file, new Date(), new Date()).catch(() => {}); return buf; } catch { return null; }
}
async function cachePut(model, text, buf) {
  try {
    await fsp.writeFile(cacheFile(model, text), buf);
    const files = await fsp.readdir(CFG.cacheDir);
    if (files.length > CFG.cacheMaxFiles) {
      const stats = await Promise.all(files.map(async f => ({ f, t: (await fsp.stat(path.join(CFG.cacheDir, f))).mtimeMs })));
      stats.sort((a, b) => a.t - b.t).slice(0, files.length - CFG.cacheMaxFiles).forEach(({ f }) => fsp.unlink(path.join(CFG.cacheDir, f)).catch(() => {}));
    }
  } catch (e) { console.warn('[cache] 저장 실패:', e.message); }
}
async function clearCache() {
  const files = await fsp.readdir(CFG.cacheDir).catch(() => []);
  await Promise.all(files.map(f => fsp.unlink(path.join(CFG.cacheDir, f)).catch(() => {})));
  return files.length;
}
const inflight = new Map();

/* ---------- ElevenLabs Text to Speech ---------- */
class TtsError extends Error { constructor(e) { super(e.message); Object.assign(this, e); } }
function buildBody(text, model) {
  const body = { text, model_id: model };
  if (MODELS[model].languageCode) body.language_code = CFG.language;
  const s = settingsForModel(model);
  if (s) body.voice_settings = s;          // 기본은 넣지 않음 → 아르카 음성에 저장된 설정 그대로
  return body;
}
async function elevenlabsTts(text, model) {
  let res;
  try {
    res = await elFetch(`/v1/text-to-speech/${ARCA_VOICE_ID}?output_format=${CFG.outputFormat}`, {
      method: 'POST', timeoutMs: 30000,
      headers: { 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify(buildBody(text, model))
    });
  } catch (e) {
    throw new TtsError({ code: e.name === 'AbortError' ? 'timeout' : 'network', status: 504, label: ERROR_LABEL.network, message: 'ElevenLabs 에 연결하지 못했어요.' });
  }
  if (res.ok) return Buffer.from(await res.arrayBuffer());
  const j = await res.json().catch(() => ({}));
  throw new TtsError(mapError(res.status, j));
}

/* ---------- 앱 ---------- */
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);                                   // Render 프록시 뒤: 실제 접속 IP·HTTPS 인식
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'Permissions-Policy': 'camera=(self), microphone=(self)' });
  next();
});
const HTML_FILE = 'ASTRA_ACADEMY_FINAL.html';

/* ---------- 접속 비밀번호 (세션 쿠키) ---------- */
const COOKIE = 'astra_session';
const authEnabled = () => Boolean(CFG.appPassword);
function sign(v) { return crypto.createHmac('sha256', CFG.sessionSecret).update(v).digest('base64url'); }
function makeToken() { const body = Buffer.from(JSON.stringify({ exp: Date.now() + CFG.sessionHours * 3600 * 1000, sid: crypto.randomBytes(9).toString('base64url') })).toString('base64url'); return body + '.' + sign(body); }
function readToken(req) {
  const raw = String(req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith(COOKIE + '='));
  if (!raw) return null;
  const [body, mac] = raw.slice(COOKIE.length + 1).split('.');
  if (!body || !mac) return null;
  const a = Buffer.from(sign(body)), b = Buffer.from(mac);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { const data = JSON.parse(Buffer.from(body, 'base64url').toString()); return data.exp > Date.now() ? data : null; } catch { return null; }
}
function sameSecret(given, expected) {
  const a = crypto.createHash('sha256').update(String(given || '')).digest(), b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}
function setSession(req, res) {
  res.setHeader('Set-Cookie', `${COOKIE}=${makeToken()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.round(CFG.sessionHours * 3600)}${req.secure ? '; Secure' : ''}`);
}
// 배포 환경에서 비밀번호가 없으면 열지 않음 (누구나 크레딧을 쓰지 못하게)
const lockedOut = () => CFG.onRender && !authEnabled();
function requireAuth(req, res, next) {
  if (lockedOut()) return res.status(503).set('X-Astra-Auth', 'required').json({ error: 'app_password_missing', message: 'Render 환경변수에 APP_PASSWORD 를 설정해 주세요.' });
  if (!authEnabled()) { req.sid = 'local:' + req.ip; return next(); }
  const t = readToken(req);
  if (!t) return res.status(401).set('X-Astra-Auth', 'required').json({ error: 'auth_required', message: '접속 비밀번호가 필요해요. 다시 로그인해 주세요.' });
  req.sid = t.sid;
  next();
}
function requireAdmin(req, res, next) {
  if (!CFG.adminPassword) return next();
  if (sameSecret(req.headers['x-admin-password'], CFG.adminPassword)) return next();
  return res.status(403).json({ error: 'admin_required', label: ERROR_LABEL.admin_required, message: '관리자 비밀번호가 필요해요 (관리자 설정 → 아르카 음성 진단).' });
}

app.get('/healthz', (req, res) => res.type('text').send('ok'));     // Render 상태 확인용 (정보 없음)
app.use('/assets', express.static(path.join(__dirname, 'assets'), { maxAge: '1h' }));
app.get('/login', (req, res) => {
  if (lockedOut()) return res.status(503).type('html').send('<meta charset="utf-8"><p style="font-family:sans-serif;padding:24px">관리자가 Render 환경변수에 <b>APP_PASSWORD</b> 를 설정해야 접속할 수 있어요.</p>');
  // 온보딩(login.html)은 비밀번호 유무와 상관없이 항상 서비스의 첫 화면입니다.
  if (authEnabled() && readToken(req)) return res.redirect('/');
  res.set('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'login.html'));
});
// login.html 이 입장 암호 단계를 보여 줄지 결정할 때 사용 (비밀번호가 없으면 스토리만 보고 바로 입장)
app.get('/api/auth-mode', (req, res) => res.json({ passwordRequired: lockedOut() || authEnabled() }));
app.post('/api/login', express.json({ limit: '4kb' }), (req, res) => {
  if (lockedOut()) return res.status(503).json({ error: 'app_password_missing', message: 'Render 환경변수에 APP_PASSWORD 를 설정해 주세요.' });
  if (!authEnabled()) return res.json({ ok: true });
  if (rateLimited('login:' + req.ip, 8, 10 * 60 * 1000)) return res.status(429).json({ error: 'too_many_attempts', message: '시도가 너무 많아요. 10분 뒤에 다시 시도해 주세요.' });
  if (!sameSecret(req.body && req.body.password, CFG.appPassword)) return res.status(401).json({ error: 'wrong_password', message: '비밀번호가 맞지 않아요.' });
  setSession(req, res);
  res.json({ ok: true });
});
app.post('/api/logout', (req, res) => { res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`); res.json({ ok: true }); });
const sendGame = (req, res) => {
  if (lockedOut() || (authEnabled() && !readToken(req))) return res.redirect('/login');
  // 비밀번호 없이 실행할 때도 처음 들어오면 온보딩부터 보여 줍니다.
  const onboarded = req.query.from === 'onboarding' || /(?:^|;\s*)astra_onboarded=1/.test(String(req.headers.cookie || ''));
  if (!authEnabled() && !onboarded) return res.redirect('/login');
  res.set('Cache-Control', 'no-cache');
  res.sendFile(path.join(__dirname, HTML_FILE));
};
app.get('/', sendGame);
app.get('/' + HTML_FILE, sendGame);

/* ---------- 봉인 파악 검증 (서버 측) ----------
   아르카 힌트 요청(json_schema 이름 escape_mate_hint)은 봉인이 "파악된" 상태일 때만 OpenAI 로 보냅니다.
   - puzzleIdentification.state 가 PUZZLE_IDENTIFIED / HINT_READY
   - activeExamId 가 실제 봉인(1~3)이고 identifiedPuzzleId 와 같음
   - 확정된 물건이 함께 오면 그 물건이 같은 봉인으로 매칭되었을 것 (matchedExamId === activeExamId)
   카메라 분석 자체는 브라우저에서 이루어지므로, 서버는 요청에 담긴 파악 상태와 일관성을 검증합니다. */
const PUZZLE_IDS = [1, 2, 3];
const HINTABLE = ['PUZZLE_IDENTIFIED', 'HINT_READY'];
function checkHintRequest(body) {
  let req; try { req = JSON.parse(body.toString('utf8')); } catch { return { ok: true }; }
  if (!req || !req.text || !req.text.format || req.text.format.name !== 'escape_mate_hint') return { ok: true };
  const deny = message => ({ ok: false, message });
  try {
    const raw = String(req.input?.[0]?.content?.find(c => c.type === 'input_text')?.text || '');
    const ctx = JSON.parse(raw.slice(raw.indexOf('{')));
    const pi = ctx.puzzleIdentification || {};
    if (!HINTABLE.includes(pi.state)) return deny('아직 어떤 봉인의 단서인지 확인되지 않아 힌트를 만들 수 없어요.');
    if (!PUZZLE_IDS.includes(ctx.activeExamId) || pi.identifiedPuzzleId !== ctx.activeExamId) return deny('파악된 봉인 정보가 올바르지 않아요.');
    if (ctx.confirmedObject && ctx.confirmedObject.matchedExamId !== ctx.activeExamId) return deny('지금 비춘 물건은 파악된 봉인과 연결되지 않아요.');
    return { ok: true };
  } catch { return deny('힌트 요청 형식을 확인할 수 없어요.'); }
}

/* ---------- OpenAI 중계 (키는 서버에만) ---------- */
const OPENAI_BASE = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');   // 테스트용으로만 바꿉니다
const openaiError = (status, code, message) => ({ status, body: { error: { code, type: code, message } } });
app.all('/api/openai/*', requireAuth, express.raw({ type: () => true, limit: '25mb' }), async (req, res) => {
  const sub = req.params[0] || '';
  const allowed = (req.method === 'POST' && (sub === 'responses' || sub === 'audio/transcriptions')) || (req.method === 'GET' && /^models\/[\w.\-:]+$/.test(sub));
  const fail = ({ status, body }) => res.status(status).json(body);
  if (!allowed) return fail(openaiError(404, 'not_allowed', '허용되지 않은 요청이에요.'));
  if (!CFG.openaiKey) return fail(openaiError(503, 'server_key_missing', '서버에 OPENAI_API_KEY 가 설정되지 않았어요.'));
  const body = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  // 허용된 모델만 (값비싼 모델로의 무단 사용 방지)
  let model = null;
  if (sub === 'responses') { try { model = JSON.parse(body.toString('utf8')).model; } catch { return fail(openaiError(400, 'bad_json', '요청 형식이 올바르지 않아요.')); } }
  if (sub === 'audio/transcriptions') { const m = body.toString('latin1').match(/name="model"\r\n\r\n([^\r\n]+)/); model = m && m[1]; }
  if (sub.startsWith('models/')) model = decodeURIComponent(sub.slice(7));
  // Hint requests (ARCA's hint schema) are only relayed once a seal has been identified from a confirmed object.
  if (sub === 'responses') { const v = checkHintRequest(body); if (!v.ok) return fail(openaiError(409, 'puzzle_not_identified', v.message)); }
  if (!CFG.openaiModels.includes(model)) return fail(openaiError(403, 'model_not_allowed', `서버에서 허용하지 않은 모델이에요 (${model}). Render 환경변수 OPENAI_ALLOWED_MODELS 를 확인해 주세요.`));
  if (rateLimited('oa:' + req.sid, CFG.openaiPerMinute) || rateLimited('oaip:' + req.ip, CFG.openaiPerMinute * 2)) return fail(openaiError(429, 'rate_limited', '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.'));
  if (!sub.startsWith('models/')) {
    const d = dailyCounter();
    if (d.openai >= CFG.openaiDaily) return fail(openaiError(429, 'daily_limit', '오늘의 AI 사용 한도에 도달했어요. 내일 다시 시도해 주세요.'));
    d.openai += 1;
  }
  const ctl = new AbortController();
  res.on('close', () => { if (!res.writableEnded) ctl.abort(); });   // the player left / cancelled → stop the upstream request
  try {
    const up = await fetch(`${OPENAI_BASE}/${sub}`, {
      method: req.method,
      headers: { Authorization: `Bearer ${CFG.openaiKey}`, ...(req.headers['content-type'] && req.method !== 'GET' ? { 'Content-Type': req.headers['content-type'] } : {}), Accept: req.headers.accept || '*/*' },
      body: req.method === 'GET' ? undefined : body,
      signal: ctl.signal
    });
    res.status(up.status);
    const ct = up.headers.get('content-type'); if (ct) res.set('Content-Type', ct);
    res.set('Cache-Control', 'no-store');
    if (!up.body) return res.end();
    const { Readable } = require('stream');
    Readable.fromWeb(up.body).on('error', () => res.end()).pipe(res);   // 스트리밍 응답도 그대로 전달
  } catch (e) {
    if (ctl.signal.aborted) return;
    fail(openaiError(502, 'network', 'OpenAI 에 연결하지 못했어요: ' + e.message));
  }
});

app.use(express.json({ limit: '32kb' }));
app.use('/api', (req, res, next) => (req.path === '/login' || req.path === '/logout' || req.path === '/auth-mode') ? next() : requireAuth(req, res, next));

function voiceStatus() {
  const eff = effectiveSettings(currentModel);
  return {
    provider: 'elevenlabs', configured: keyConfigured(),
    voiceId: ARCA_VOICE_ID, voiceName: voiceInfo.voice?.name || null, voiceCategory: voiceInfo.voice?.category || null,
    modelId: currentModel, models: MODEL_ORDER.map(id => ({ id, label: MODELS[id].label })),
    settings: eff.values, settingsSource: eff.source, cacheTag: cacheTag(currentModel),
    language: CFG.language, maxChars: CFG.maxChars,
    paused: pausedCode(), pausedLabel: ERROR_LABEL[pausedCode()] || null,
    referenceAvailable: fs.existsSync(CFG.referenceFile) ? 'file' : (voiceInfo.voice?.previewUrl ? 'preview' : null),
    lastError: recentErrors[0] || null
  };
}
app.get('/api/health', async (req, res) => {
  await refreshVoiceInfo().catch(() => {});
  res.json({ ok: true, apiKeyConfigured: false, openaiRelay: Boolean(CFG.openaiKey), openaiModels: CFG.openaiModels, adminPasswordRequired: Boolean(CFG.adminPassword), authEnabled: authEnabled(),
    limits: { openaiPerMinute: CFG.openaiPerMinute, openaiDaily: CFG.openaiDaily, ttsDailyChars: CFG.ttsDailyChars, ttsPerMinute: CFG.perMinute }, arcaVoice: voiceStatus() });
});

app.post('/api/arca-tts', async (req, res) => {
  const text = String((req.body && req.body.text) || '').replace(/\s+/g, ' ').trim();
  const asked = req.body && req.body.model;
  if (asked && !MODELS[asked]) return res.status(400).json({ error: 'bad_model', message: '지원하지 않는 모델이에요.' });
  if (asked && CFG.adminPassword && !sameSecret(req.headers['x-admin-password'], CFG.adminPassword)) return res.status(403).json({ error: 'admin_required', label: ERROR_LABEL.admin_required, message: '모델 비교는 관리자 비밀번호가 필요해요.' });
  if (!text) return res.status(400).json({ error: 'empty_text', message: '읽을 문장이 없어요.' });
  if (text.length > CFG.maxChars) return res.status(413).json({ error: 'too_long', message: `한 번에 ${CFG.maxChars}자까지 읽을 수 있어요.` });
  await refreshVoiceInfo().catch(() => {});
  const compare = Boolean(asked);                          // 관리자 비교 요청: 그 모델만, 대체 없이
  const order = compare ? [asked] : [currentModel, ...MODEL_ORDER.filter(m => m !== currentModel)];
  const send = (buf, model, cache) => {
    res.set({ 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store', 'X-Arca-Engine': 'elevenlabs', 'X-Arca-Voice': ARCA_VOICE_ID, 'X-Arca-Model': model, 'X-Arca-Cache': cache,
      'Access-Control-Expose-Headers': 'X-Arca-Engine, X-Arca-Voice, X-Arca-Model, X-Arca-Cache' });
    res.end(buf);
  };
  // 캐시: 지금 설정(Voice + Model + 설정 + 문장)과 정확히 같은 음성만
  for (const model of order.slice(0, 1)) { const c = await cacheGet(model, text); if (c) return send(c, model, 'hit'); }
  if (!keyConfigured()) return res.status(503).json({ error: 'not_configured', label: ERROR_LABEL.not_configured, message: '.env 에 ELEVENLABS_API_KEY 가 없어요.' });
  const p = pausedCode();
  if (p) return res.status(503).json({ error: p, label: ERROR_LABEL[p], message: '아르카 음성을 잠시 쉬고 있어요 (관리자 설정 → 음성 연결 확인으로 다시 시도).' });
  if (rateLimited('tts:' + req.sid) || rateLimited('ttsip:' + req.ip, CFG.perMinute * 2)) return res.status(429).json({ error: 'rate_limited', label: ERROR_LABEL.rate_limited, message: '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.' });
  if (dailyCounter().ttsChars + text.length > CFG.ttsDailyChars) return res.status(429).json({ error: 'daily_limit', label: ERROR_LABEL.daily_limit, message: `오늘 만들 수 있는 아르카 음성(${CFG.ttsDailyChars}자)을 모두 썼어요. 저장된 문장은 계속 재생돼요.` });
  let lastErr = null;
  for (const model of order) {
    // 선택한 모델을 이 계정에서 쓸 수 없을 때만 같은 아르카 Voice 로 다음 모델을 시도합니다 (다른 Voice 는 절대 쓰지 않음).
    if (model !== order[0]) { const c = await cacheGet(model, text); if (c) return send(c, model, 'hit'); }
    const key = model + '\n' + text;
    try {
      if (!inflight.has(key)) inflight.set(key, elevenlabsTts(text, model).finally(() => inflight.delete(key)));
      const audio = await inflight.get(key);
      dailyCounter().ttsChars += text.length;
      cachePut(model, text, audio);
      console.log(`[arca-tts] ${model} · ${text.length}자 생성 · "${text.slice(0, 24)}${text.length > 24 ? '…' : ''}"`);
      return send(audio, model, 'miss');
    } catch (e) {
      lastErr = e;
      recordError(e, compare ? 'compare' : 'tts', model);
      console.warn(`[arca-tts] ${model} 실패 ${e.code}: ${e.message}`);
      if (e.code !== 'model_unavailable') break;
    }
  }
  const e = lastErr || { code: 'upstream_error', status: 502, message: '음성을 만들지 못했어요.' };
  if (!compare) {
    if (e.code === 'quota_exceeded') pauseArca(e.code, 30 * 60 * 1000);
    if (['invalid_api_key', 'voice_not_found', 'missing_permissions', 'free_tier_blocked'].includes(e.code)) pauseArca(e.code, 10 * 60 * 1000);
  }
  res.status(e.status && e.status >= 400 ? e.status : 502).json({ error: e.code, label: ERROR_LABEL[e.code] || e.code, message: e.message });
});

app.get('/api/arca-voice/check', async (req, res) => {
  if (!keyConfigured()) return res.status(503).json({ ok: false, error: 'not_configured', label: ERROR_LABEL.not_configured, message: '.env 에 ELEVENLABS_API_KEY 를 넣고 서버를 다시 시작하세요.', recentErrors });
  await refreshVoiceInfo(true);
  if (voiceInfo.error) return res.status(voiceInfo.error.status || 502).json({ ok: false, error: voiceInfo.error.code, label: ERROR_LABEL[voiceInfo.error.code], message: voiceInfo.error.message, recentErrors });
  let usage = null, models = null;
  try {
    const u = await elFetch('/v1/user/subscription');
    if (u.ok) { const s = await u.json(); usage = { tier: s.tier, used: s.character_count, limit: s.character_limit, remaining: s.character_limit - s.character_count, resetUnix: s.next_character_count_reset_unix || null }; }
  } catch {}
  try {
    const m = await elFetch('/v1/models');
    if (m.ok) {
      const list = await m.json();
      models = MODEL_ORDER.map(id => {
        const x = (Array.isArray(list) ? list : []).find(v => v.model_id === id);
        return { id, label: MODELS[id].label, listed: Boolean(x), korean: x ? (x.languages || []).some(l => l.language_id === 'ko') : null, costFactor: x?.model_rates?.character_cost_multiplier ?? null, recommendedForVoice: (voiceInfo.voice.highQualityModels || []).includes(id) };
      });
    }
  } catch {}
  paused.code = null; paused.until = 0;                // 확인을 누르면 일시 정지 해제
  const d = dailyCounter();
  res.json({ ok: true, voice: voiceInfo.voice, storedSettings: voiceInfo.storedSettings, status: voiceStatus(), models, usage, recentErrors, today: { openai: d.openai, openaiLimit: CFG.openaiDaily, ttsChars: d.ttsChars, ttsCharLimit: CFG.ttsDailyChars } });
});

app.get('/api/arca-voice/reference', async (req, res) => {
  if (fs.existsSync(CFG.referenceFile)) return res.sendFile(CFG.referenceFile);
  await refreshVoiceInfo().catch(() => {});
  if (voiceInfo.voice?.previewUrl) return res.redirect(302, voiceInfo.voice.previewUrl);
  res.status(404).json({ error: 'no_reference', message: 'assets/arca-reference.mp3 를 넣거나 API Key 를 설정하면 Voice Design 미리듣기를 쓸 수 있어요.' });
});

app.post('/api/arca-voice/config', requireAdmin, (req, res) => {
  const modelId = req.body && req.body.modelId;
  if (!MODELS[modelId]) return res.status(400).json({ error: 'bad_model', message: '지원하지 않는 모델이에요.' });
  currentModel = modelId;
  try { fs.writeFileSync(CFG.configFile, JSON.stringify({ ...loadRuntimeConfig(), modelId, savedAt: new Date().toISOString() }, null, 2)); } catch (e) { return res.status(500).json({ error: 'save_failed', message: e.message }); }
  console.log(`[voice] 게임 음성 모델 → ${modelId}`);
  res.json({ ok: true, status: voiceStatus() });
});

app.delete('/api/arca-tts/cache', requireAdmin, async (req, res) => {
  const removed = await clearCache();
  console.log(`[cache] 음성 캐시 ${removed}개 삭제`);
  res.json({ ok: true, removed });
});

/* ---------- 시작 ---------- */
function lanAddresses() { return Object.values(os.networkInterfaces()).flat().filter(n => n && n.family === 'IPv4' && !n.internal).map(n => n.address); }
async function start() {
  let server;
  if (CFG.https) {
    const certDir = path.join(__dirname, 'cert');
    const keyFile = path.join(certDir, 'key.pem'), certFile = path.join(certDir, 'cert.pem');
    if (!fs.existsSync(keyFile) || !fs.existsSync(certFile)) {
      const selfsigned = require('selfsigned');
      const altNames = [{ type: 2, value: 'localhost' }, { type: 7, ip: '127.0.0.1' }, ...lanAddresses().map(ip => ({ type: 7, ip }))];
      const pems = await selfsigned.generate([{ name: 'commonName', value: 'astra-academy.local' }], { days: 825, keySize: 2048, algorithm: 'sha256', extensions: [{ name: 'basicConstraints', cA: false }, { name: 'subjectAltName', altNames }] });
      fs.mkdirSync(certDir, { recursive: true });
      fs.writeFileSync(keyFile, pems.private); fs.writeFileSync(certFile, pems.cert);
    }
    server = https.createServer({ key: fs.readFileSync(keyFile), cert: fs.readFileSync(certFile) }, app);
  } else server = http.createServer(app);
  server.listen(CFG.port, '0.0.0.0', async () => {
    const scheme = CFG.https ? 'https' : 'http';
    console.log('\n  ASTRA ACADEMY 서버가 시작되었어요.');
    if (CFG.onRender) console.log(`  · 접속 주소:       ${CFG.publicUrl || 'Render 대시보드의 .onrender.com 주소'}`);
    else {
      console.log(`  · 이 컴퓨터에서:   ${scheme}://localhost:${CFG.port}`);
      lanAddresses().forEach(ip => console.log(`  · 같은 Wi-Fi 기기: ${scheme}://${ip}:${CFG.port}${CFG.https ? '' : '   (카메라·마이크는 HTTPS 필요)'}`));
    }
    console.log(`  · 접속 비밀번호:   ${authEnabled() ? '사용 중' : CFG.onRender ? '없음 — APP_PASSWORD 를 설정할 때까지 접속 차단' : '없음 (로컬 실행)'}`);
    console.log(`  · OpenAI 중계:     ${CFG.openaiKey ? '사용 (서버 키) · 허용 모델 ' + CFG.openaiModels.join(', ') : '꺼짐 — OPENAI_API_KEY 없음 (게임 안내창에서 키 입력 필요)'}`);
    console.log(`  · 호출 한도:       OpenAI ${CFG.openaiPerMinute}/분·${CFG.openaiDaily}/일 · 아르카 음성 ${CFG.perMinute}/분·${CFG.ttsDailyChars}자/일`);
    if (!keyConfigured()) { console.log('  · 아르카 음성:     꺼짐 — ELEVENLABS_API_KEY 를 설정해 주세요\n'); return; }
    await refreshVoiceInfo(true);
    const v = voiceInfo.voice;
    console.log(`  · 아르카 음성:     ${v ? `"${v.name}" (${v.category}) ✓` : `확인 실패 — ${voiceInfo.error?.label || voiceInfo.error?.code}: ${voiceInfo.error?.message}`}`);
    console.log(`  · Voice ID:        ${ARCA_VOICE_ID}`);
    console.log(`  · 모델:            ${currentModel}${runtime.savedAt ? ' (관리자 화면에서 저장)' : process.env.ELEVENLABS_MODEL_ID ? ' (환경변수)' : ' (기본값)'}`);
    console.log(`  · 음성 설정:       ${effectiveSettings(currentModel).source}${voiceInfo.storedSettings ? ' ' + JSON.stringify(voiceInfo.storedSettings) : ''}\n`);
  });
}
if (require.main === module) start();
module.exports = { app, buildBody, mapError, MODELS };
