/* Phase 1: Supabase identity. Do not confuse a successful login with online multiplayer. */
(() => {
  'use strict';
  const $ = (s) => document.getElementById(s);
  const gate = $('authGate'), form = $('authForm'), email = $('authEmail'), password = $('authPassword');
  const submit = $('authSubmit'), home = $('authHome'), sheet = $('authSheet'), sheetTitle = $('authSheetTitle');
  const msg = $('authMessage'), aux = $('authAux'), cancel = $('authCancel'), sw = $('authSwitch'), back = $('authBack');
  const goIn = $('authGoSignIn'), goG = $('authGoogle'), lastBadge = $('authLastUsed'), eye = $('authShowPw'), footer = gate.querySelector('.auth-footer');
  const acc = $('accountControl');
  const accToggle=$('authAccountToggle');
  // The profile icon opens Online Games directly. The old intermediate
  // account dropdown is no longer used; Sign out lives in lobby settings.
  accToggle.addEventListener('click',(event)=>{
    event.stopPropagation();
    if(typeof window.familyChessOpenLobby==='function')window.familyChessOpenLobby();
    else window.familyChessLobbyRequested=true;
  });
  const config = window.CHESS_SUPABASE || {};
  let mode = 'signin';
  let recovering = false;
  let client = null;
  /* the email you last signed in with on this device, for the "Last used" button */
  const LAST = 'chess.auth.last';
  const lastEmail = () => { try { return localStorage.getItem(LAST) || ''; } catch { return ''; } };
  const rememberEmail = (e) => { try { if (e) localStorage.setItem(LAST, e); } catch {} };
  /* how you signed in last on this device ('google' or 'email'), for the "Last used" tag */
  const METHOD = 'chess.auth.method', GOOGLE = 'chess.auth.google';
  const lastMethod = () => { try { return localStorage.getItem(METHOD) || (lastEmail() ? 'email' : ''); } catch { return ''; } };
  const setMethod = (m) => { try { localStorage.setItem(METHOD, m); } catch {} };
  /* Google appears only once it's switched on for the project (checked live, remembered so it doesn't pop in) */
  const showGoogle = (on) => { goG.hidden = !on; goIn.classList.toggle('primary', !on); try { localStorage.setItem(GOOGLE, on ? '1' : '0'); } catch {} placeBadge(); };
  const LABEL = { signin: 'Sign in', signup: 'Create account', forgot: 'Send reset link', update: 'Save password' };
  const TITLE = { signin: 'Sign in', signup: 'Create account', forgot: 'Reset password', update: 'New password' };
  const setMessage = (message, kind = '') => { msg.textContent = message; msg.classList.toggle('error', kind === true || kind === 'error'); msg.classList.toggle('ok', kind === 'ok'); };
  const busy = (on) => { submit.disabled = on; submit.classList.toggle('busy', on); submit.textContent = on ? 'One moment…' : LABEL[mode]; };
  /* the first screen: artwork, the name, and two buttons at thumb height */
  function placeBadge() {
    const m = lastMethod(), btn = m === 'google' && !goG.hidden ? goG : m === 'email' && !goG.hidden ? goIn : null;
    lastBadge.hidden = !btn; if (btn) btn.append(lastBadge);
  }
  /* switching between the buttons and the form: the card glides to its new place with the artwork (no jump) */
  const card = gate.querySelector('.auth-card');
  const glide = (change) => {
    if (gate.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
    const y0 = card.getBoundingClientRect().top; change();
    const dy = y0 - card.getBoundingClientRect().top; if (Math.abs(dy) < 2) return;
    card.style.transition = 'none'; card.style.transform = 'translateY(' + dy + 'px)'; void card.offsetHeight;
    card.style.transition = 'transform .45s cubic-bezier(.32,.72,0,1)'; card.style.transform = '';
    setTimeout(() => { card.style.transition = ''; }, 480);
  };
  const showHome = () => {
    placeBadge();
    if (document.activeElement && gate.contains(document.activeElement)) document.activeElement.blur();
    glide(() => { gate.dataset.view = 'home'; home.hidden = false; sheet.hidden = true; footer.before(msg); setMessage(''); });
  };
  const setMode = (next) => {
    mode = next;
    recovering = next === 'update';
    sheetTitle.textContent = TITLE[mode];
    $('emailGroup').hidden = mode === 'update';
    $('passwordGroup').hidden = mode === 'forgot';
    password.autocomplete = mode === 'signup' || mode === 'update' ? 'new-password' : 'current-password';
    password.placeholder = mode === 'signin' ? 'Required' : 'At least 8 characters';
    $('authPasswordLabel').textContent = mode === 'update' ? 'New password' : 'Password';
    aux.hidden = mode !== 'signin';
    sw.hidden = !['signin', 'signup'].includes(mode);
    sw.innerHTML = mode === 'signup' ? 'Have an account? <b>Sign in</b>' : 'New here? <b>Create an account</b>';
    cancel.hidden = mode !== 'forgot';
    back.hidden = mode === 'update';
    password.value = ''; password.type = 'password'; eye.setAttribute('aria-pressed', 'false'); eye.setAttribute('aria-label', 'Show password');
    setMessage('');
    busy(false);
  };
  /* the sheet: one form for signing in, creating an account and resetting a password */
  const openSheet = (next, focus = true) => {
    setMode(next);
    gate.hidden = false; glide(() => { gate.dataset.view = 'sheet'; home.hidden = true; sheet.hidden = false; form.after(msg); });   /* messages sit right under the button */
    if (next === 'signin' && !email.value) email.value = lastEmail();
    if (focus && matchMedia('(hover: hover)').matches) (next !== 'update' && !email.value ? email : password).focus({ preventScroll: true });
  };
  /* signing in: close the keyboard, let the page get its full height back (the board re-fits behind the
     sign-in screen), then fade the sign-in screen out instead of cutting to the app */
  let leaving = 0;
  const leave = () => {
    if (gate.hidden || leaving) return;
    if (document.activeElement && gate.contains(document.activeElement)) document.activeElement.blur();
    leaving = setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
      gate.classList.add('leaving');
      setTimeout(() => { gate.hidden = true; gate.classList.remove('leaving'); leaving = 0; window.dispatchEvent(new Event('resize')); showHome(); }, 420);
    }, document.activeElement === document.body ? 260 : 0);
  };
  const showUser = (user) => {
    if (recovering) return;
    if (user && !gate.hidden && gate.dataset.view === 'sheet') leave(); else if (!leaving) gate.hidden = !!user;
    acc.hidden = !user;
    if(!user)accToggle.setAttribute('aria-expanded','false');
    if (user) { setMessage(''); rememberEmail(user.email); }
  };
  goIn.addEventListener('click', () => openSheet('signin'));
  goG.addEventListener('click', async () => {
    if (!client || !client.auth.signInWithOAuth) { setMessage('Google sign-in isn’t available here.', true); return; }
    goG.disabled = true; setMethod('google');
    const { error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/' } });
    if (error) { goG.disabled = false; setMessage(error.message || 'Couldn’t start Google sign-in.', true); }
  });
  try { showGoogle(localStorage.getItem(GOOGLE) === '1' || !!window.CHESS_PREVIEW); } catch { showGoogle(false); }
  sw.addEventListener('click', () => openSheet(mode === 'signup' ? 'signin' : 'signup'));
  aux.addEventListener('click', () => openSheet('forgot'));
  cancel.addEventListener('click', () => openSheet('signin'));
  back.addEventListener('click', () => (mode === 'forgot' ? openSheet('signin') : showHome()));
  gate.addEventListener('keydown', (e) => { if (e.key === 'Escape' && gate.dataset.view === 'sheet' && mode !== 'update') { e.preventDefault(); back.click(); } });
  eye.addEventListener('click', () => { const show = password.type === 'password'; password.type = show ? 'text' : 'password'; eye.setAttribute('aria-pressed', String(show)); eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); });
  setMode('signin');
  showHome();
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(config.url || '') || !/^sb_publishable_|^eyJ/.test(config.publishableKey || '')) {
    submit.disabled = true; goIn.disabled = goG.disabled = true;
    setMessage('Site setup is incomplete. Add the Supabase Project URL and publishable key to config.js.', true);
    return;
  }
  if (!window.supabase?.createClient) {
    submit.disabled = true;
    setMessage('Couldn’t load sign-in. Check your connection and reload.', true);
    return;
  }
  try { client = window.supabase.createClient(config.url, config.publishableKey, { auth: { autoRefreshToken:true, persistSession:true, detectSessionInUrl:true } }); }
  catch (e) { submit.disabled = true; setMessage('The login service couldn’t start: ' + e.message, true); return; }
  window.chessSupabase = client;
  if (!window.CHESS_PREVIEW) fetch(config.url + '/auth/v1/settings', { headers: { apikey: config.publishableKey } })
    .then((r) => (r.ok ? r.json() : null)).then((d) => { if (d && d.external) showGoogle(!!d.external.google); }).catch(() => {});
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const userEmail = email.value.trim();
    const userPassword = password.value;
    if (mode !== 'update' && (!userEmail || !email.checkValidity())) { setMessage('Enter a valid email address.', true); email.focus(); return; }
    if (mode !== 'forgot' && userPassword.length < 8) { setMessage(mode === 'signin' ? 'Enter your password (at least 8 characters).' : 'Use at least 8 characters for your password.', true); password.focus(); return; }
    busy(true);
    setMessage('');
    try {
      if (mode === 'signin') {
        const {data,error} = await client.auth.signInWithPassword({email:userEmail,password:userPassword});
        if (error) throw error;
        setMethod('email');
        showUser(data.user);
      } else if (mode === 'signup') {
        const {data,error} = await client.auth.signUp({email:userEmail,password:userPassword,options:{emailRedirectTo:location.origin+'/'}});
        if (error) throw error;
        if (data.session) showUser(data.user);
        else { rememberEmail(userEmail); setMessage('Check your email for a confirmation link, then come back and sign in.', 'ok'); }
      } else if (mode === 'forgot') {
        const {error} = await client.auth.resetPasswordForEmail(userEmail,{redirectTo:location.origin+'/'});
        if (error) throw error;
        setMessage('If this address has an account, a reset link is on its way.', 'ok');
      } else if (mode === 'update') {
        const {error} = await client.auth.updateUser({password:userPassword});
        if (error) throw error;
        recovering = false;
        setMode('signin'); showHome();
        const {data} = await client.auth.getUser();
        showUser(data.user);
      }
    } catch (e) {
      setMessage(e?.message || 'Couldn’t complete that request. Try again.', true);
    } finally { busy(false); }
  });
  $('authSignOut').addEventListener('click', async () => {
    $('authSignOut').disabled = true;
    const {error} = await client.auth.signOut();
    $('authSignOut').disabled = false;
    if (error) { alert('Sign-out failed: ' + error.message); return; }
    recovering = false;
    setMode('signin'); showHome();
    showUser(null);
  });
  client.auth.onAuthStateChange((event,session) => {
    if (event === 'PASSWORD_RECOVERY') { openSheet('update'); return; }
    if (event === 'SIGNED_OUT') { recovering = false; showHome(); showUser(null); return; }
    if (!recovering) showUser(session?.user || null);
  });
  // Offline with an expired token the session can't refresh: let a known player in for practice;
  // online features reconnect when the signal returns.
  const storedUser = () => { try { for (const k of Object.keys(localStorage)) if (/^sb-.*-auth-token$/.test(k)) { const u = JSON.parse(localStorage.getItem(k))?.user; if (u?.id) return u; } } catch {} return null; };
  client.auth.getSession().then(({data,error}) => {
    if (error) { const u = !navigator.onLine && storedUser(); if (u) { showUser(u); return; } setMessage('Couldn’t check your account. Try reloading.', true); return; }
    if (!recovering) showUser(data.session?.user || null);
  }).catch((e) => { const u = !navigator.onLine && storedUser(); if (u) showUser(u); else setMessage('Couldn’t check your account: ' + e.message, true); });
})();