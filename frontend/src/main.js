import './styles.css';
import { supabase, configured, api } from './api.js';
import { startApp } from './app.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let started = false;
// login | signup | forgot | reset — a password-reset link from the email opens the page with "type=recovery"
let mode = /type=recovery/.test(location.hash) ? 'reset' : 'login';

function header(eyebrow, title, sub) {
  $('#hd').innerHTML = `<div class="wrap"><div class="top"><div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1></div></div>${sub ? `<p class="sub">${sub}</p>` : ''}</div>`;
}

const AUTH_ERR = {
  invalid_credentials: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
  email_not_confirmed: 'ยังไม่ได้ยืนยันอีเมล กรุณาเปิดลิงก์ในอีเมลที่ส่งไปตอนสมัคร',
  user_already_exists: 'อีเมลนี้มีบัญชีแล้ว ลองเข้าสู่ระบบ',
  email_exists: 'อีเมลนี้มีบัญชีแล้ว ลองเข้าสู่ระบบ',
  weak_password: 'รหัสผ่านง่ายเกินไป ใช้อย่างน้อย 8 ตัวอักษร',
  same_password: 'รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสเดิม',
  over_email_send_rate_limit: 'ส่งอีเมลถี่เกินไป กรุณารอสักครู่แล้วลองใหม่',
  over_request_rate_limit: 'ลองหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่',
  validation_failed: 'กรุณาตรวจอีเมลและรหัสผ่านอีกครั้ง',
};
const authMsg = e => AUTH_ERR[e?.code] || (e?.status === 0 || e?.name === 'AuthRetryableFetchError' ? 'เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่' : 'เกิดข้อผิดพลาด: ' + (e?.message || 'ลองใหม่อีกครั้ง'));

function msg(text, err) {
  const s = $('#amsg');
  if (s) { s.textContent = text; s.className = 'status' + (err ? ' err' : ''); }
}

function renderAuth(info) {
  document.body.classList.add('auth');
  const tabs = `<div class="tabs" role="tablist"><button type="button" role="tab" data-amode="login" aria-selected="${mode === 'login'}">เข้าสู่ระบบ</button><button type="button" role="tab" data-amode="signup" aria-selected="${mode === 'signup'}">สมัครสมาชิก</button></div>`;
  let body;
  if (mode === 'login' || mode === 'signup') {
    header('ยินดีต้อนรับสู่', 'บันทึกสะเก็ดเงิน', 'ติดตามผิว น้ำหนัก และสุขภาพ เพื่อคุยกับแพทย์ได้ง่ายขึ้น');
    body = `${tabs}
    <form id="authf" class="fcard" novalidate>
      <label for="a-email">อีเมล<input type="email" id="a-email" name="email" autocomplete="email" required></label>
      <label for="a-pw">รหัสผ่าน${mode === 'signup' ? '<small>อย่างน้อย 8 ตัวอักษร</small>' : ''}<input type="password" id="a-pw" name="password" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}" minlength="8" required></label>
      ${mode === 'signup' ? '<label for="a-pw2">ยืนยันรหัสผ่าน<input type="password" id="a-pw2" name="password2" autocomplete="new-password" minlength="8" required></label>' : ''}
      <button class="btn block" type="submit">${mode === 'signup' ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ'}</button>
      ${mode === 'login' ? '<button type="button" class="linkbtn" data-amode="forgot">ลืมรหัสผ่าน</button>' : ''}
      <span id="amsg" class="status" role="status"></span>
    </form>
    <div class="card"><p class="note" style="margin:0">ข้อมูลสุขภาพของคุณเก็บในบัญชีส่วนตัว ผู้ใช้อื่นมองไม่เห็น และคุณลบได้ทุกเมื่อจากหน้า "ฉัน"</p></div>`;
  } else if (mode === 'forgot') {
    header('ลืมรหัสผ่าน', 'ตั้งรหัสผ่านใหม่', 'เราจะส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ไปที่อีเมลของคุณ');
    body = `<form id="forgotf" class="fcard" novalidate>
      <label for="a-email">อีเมล<input type="email" id="a-email" name="email" autocomplete="email" required></label>
      <button class="btn block" type="submit">ส่งลิงก์</button>
      <button type="button" class="linkbtn" data-amode="login">กลับไปเข้าสู่ระบบ</button>
      <span id="amsg" class="status" role="status"></span></form>`;
  } else {
    header('บัญชีของคุณ', 'ตั้งรหัสผ่านใหม่', '');
    body = `<form id="resetf" class="fcard" novalidate>
      <label for="a-pw">รหัสผ่านใหม่<small>อย่างน้อย 8 ตัวอักษร</small><input type="password" id="a-pw" name="password" autocomplete="new-password" minlength="8" required></label>
      <label for="a-pw2">ยืนยันรหัสผ่านใหม่<input type="password" id="a-pw2" name="password2" autocomplete="new-password" minlength="8" required></label>
      <button class="btn block" type="submit">บันทึกรหัสผ่าน</button>
      <span id="amsg" class="status" role="status"></span></form>`;
  }
  $('#view').innerHTML = `<div class="stack">${body}</div>`;
  if (info) msg(info.text, info.err);
}

function onAuthClick(e) {
  if (started) return;
  const b = e.target.closest('[data-amode]');
  if (b) { mode = b.dataset.amode; renderAuth(); return; }
  if (e.target.id === 'resend') {
    const email = e.target.dataset.email;
    supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: location.origin } })
      .then(({ error }) => msg(error ? authMsg(error) : 'ส่งอีเมลยืนยันอีกครั้งแล้ว', !!error));
  }
}

async function onAuthSubmit(e) {
  const f = e.target;
  if (!['authf', 'forgotf', 'resetf'].includes(f.id)) return;
  e.preventDefault();
  const d = new FormData(f), email = String(d.get('email') || '').trim(), pw = String(d.get('password') || ''), pw2 = String(d.get('password2') || '');
  const btn = f.querySelector('button[type=submit]');
  if (f.id !== 'resetf' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return msg('กรุณากรอกอีเมลให้ถูกต้อง', true);
  if (f.id !== 'forgotf' && pw.length < 8) return msg('รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร', true);
  if ((f.id === 'resetf' || mode === 'signup') && pw !== pw2) return msg('รหัสผ่านทั้งสองช่องไม่ตรงกัน', true);
  btn.disabled = true;
  try {
    if (f.id === 'forgotf') {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin });
      if (error) throw error;
      msg('ถ้าอีเมลนี้มีบัญชี เราได้ส่งลิงก์ตั้งรหัสผ่านใหม่ไปแล้ว กรุณาตรวจกล่องจดหมาย (และโฟลเดอร์สแปม)');
    } else if (f.id === 'resetf') {
      const { error } = await supabase.auth.updateUser({ password: pw });
      if (error) throw error;
      history.replaceState(null, '', location.pathname);
      const { data } = await supabase.auth.getSession();
      if (data.session) boot(data.session);
    } else if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({ email, password: pw, options: { emailRedirectTo: location.origin } });
      if (error) throw error;
      if (!data.session) {
        mode = 'login';
        renderAuth({ text: 'สมัครเรียบร้อย กรุณาเปิดลิงก์ยืนยันในอีเมล ' + email + ' แล้วกลับมาเข้าสู่ระบบ' });
      }
      // with email confirmation turned off, onAuthStateChange(SIGNED_IN) starts the app
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
      if (error) {
        if (error.code === 'email_not_confirmed') {
          msg(authMsg(error), true);
          f.insertAdjacentHTML('beforeend', `<button type="button" class="btn ghost" id="resend" data-email="${esc(email)}">ส่งอีเมลยืนยันอีกครั้ง</button>`);
          return;
        }
        throw error;
      }
    }
  } catch (err) {
    msg(authMsg(err), true);
  } finally {
    if (btn.isConnected) btn.disabled = false;
  }
}

function boot(session) {
  if (started || !session) return;
  started = true;
  document.body.classList.remove('auth');
  startApp({
    api,
    user: session.user,
    signOut: async () => { await supabase.auth.signOut(); location.replace(location.pathname); },
  });
}

if (!configured) {
  header('ตั้งค่าไม่ครบ', 'บันทึกสะเก็ดเงิน', '');
  $('#view').innerHTML = `<div class="card"><p style="margin:0">เว็บไซต์ยังไม่ได้ตั้งค่า VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY และ VITE_API_URL ดูวิธีตั้งค่าใน README.md</p></div>`;
} else {
  $('#view').addEventListener('click', onAuthClick);
  $('#view').addEventListener('submit', onAuthSubmit);
  supabase.auth.onAuthStateChange((event, session) => {
    // do not await Supabase calls inside this callback; defer instead
    setTimeout(() => {
      if (event === 'PASSWORD_RECOVERY') { mode = 'reset'; if (!$('#resetf')) renderAuth(); return; }
      if (event === 'SIGNED_OUT') { if (started) location.replace(location.pathname); else { mode = 'login'; renderAuth(); } return; }
      if (mode === 'reset') {
        if (session && !$('#resetf')) renderAuth();
        else if (event === 'INITIAL_SESSION') { mode = 'login'; history.replaceState(null, '', location.pathname); renderAuth({ text: 'ลิงก์ตั้งรหัสผ่านใช้ไม่ได้หรือหมดอายุแล้ว กรุณาขอลิงก์ใหม่', err: true }); }
        return;
      }
      if (session) { if (location.hash.includes('access_token')) history.replaceState(null, '', location.pathname); boot(session); }
      else if (event === 'INITIAL_SESSION') {
        const p = new URLSearchParams(location.hash.slice(1));
        const err = p.get('error_description');
        if (err) history.replaceState(null, '', location.pathname);
        renderAuth(err ? { text: 'ลิงก์ใช้ไม่ได้หรือหมดอายุแล้ว กรุณาลองใหม่', err: true } : null);
      }
    }, 0);
  });
}
