// Modal renderer for "cloud" tab (Account Binding, Realm Treasury & Cloud Save Sync).
'use strict';

function renderCloudModal() {
  const st = typeof SupabaseOnline !== 'undefined' ? SupabaseOnline.getStatus() : {
    status: 'offline',
    userId: '',
    email: '',
    isAnonymous: false,
    wallet: { gold: state.gold, diamond: state.diamond, xmasCookies: state.xmasCookies || 0 },
    lastSyncAt: 0,
    lastError: ''
  };

  const badgeText = st.status === 'online'
    ? 'ONLINE · SYNC ACTIVE'
    : st.status === 'sql_missing'
      ? 'REALM MAINTENANCE'
      : st.status === 'auth_required'
        ? 'SIGN IN REQUIRED'
        : st.status === 'connecting'
          ? 'CONNECTING...'
          : 'OFFLINE MODE';

  const badgeColor = st.status === 'online'
    ? '#4dffb8'
    : (st.status === 'auth_required' || st.status === 'sql_missing')
      ? '#ffd95a'
      : '#ff6b7a';

  const shortUid = st.userId ? `${st.userId.slice(0, 8)}…${st.userId.slice(-4)}` : 'UNBOUND';
  const syncTxt = st.lastSyncAt ? new Date(st.lastSyncAt).toLocaleTimeString() : '—';
  const isSignedIn = Boolean(st.userId);
  const acctMode = !isSignedIn ? 'NOT LINKED' : (st.email ? st.email : 'GUEST ACCOUNT');

  modalBody.innerHTML = `
    <div class="util-sanctuary-wrap">
      <div class="us-header-strip">
        <span>REALM: <b style="color:${badgeColor};">${badgeText}</b></span>
        <span>PLAYER ID: <span class="cyan">${shortUid}</span></span>
      </div>

      <div class="us-restore-box" style="margin-top:8px;">
        <div class="us-restore-txt">
          REALM TREASURY · ${acctMode}
          <small>
            GOLD: <b style="color:#ffd95a;">${fmtNum(state.gold)}</b> ·
            DIA: <b style="color:#6beeff;">${fmtNum(state.diamond)}</b> ·
            COOKIES: <b style="color:#ff8fb1;">${fmtNum(state.xmasCookies || 0)}</b>
            <br/>Realm: Global · Last Sync: ${syncTxt}
          </small>
        </div>
      </div>

      ${st.lastError ? `<div class="us-restore-box" style="margin-top:8px;border-color:rgba(255,107,122,0.55);">
        <div class="us-restore-txt" style="color:#ff9aa6;">
          NOTICE
          <small style="color:#ffd6dc;">${String(st.lastError).replace(/[<>&]/g, '')}</small>
        </div>
      </div>` : ''}

      ${st.status === 'sql_missing' ? `<div class="us-restore-box" style="margin-top:8px;border-color:rgba(255,217,90,0.6);">
        <div class="us-restore-txt">
          REALM VAULT UNAVAILABLE
          <small>The realm server is currently under maintenance. Tap RECONNECT below to try again.</small>
        </div>
        <div class="us-restore-btns">
          <button class="us-plate-btn gold" id="btn-cloud-retry" style="height:38px;"><span>RECONNECT</span></button>
        </div>
      </div>` : ''}

      ${!isSignedIn ? `
        <div class="us-restore-box" style="margin-top:8px;">
          <div class="us-restore-txt">
            ACCOUNT LOGIN / REGISTER
            <small>Sign in with Email &amp; Password to keep your progress across devices, or continue as Guest.</small>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;width:100%;margin-top:8px;">
            <input id="cloud-email" type="email" autocomplete="email" placeholder="EMAIL ADDRESS"
              style="width:100%;box-sizing:border-box;padding:10px 12px;background:#0e0c0b;border:1px solid rgba(216,170,78,0.45);color:#f5ebd4;font-family:var(--font-ui);font-size:10px;" />
            <input id="cloud-pass" type="password" autocomplete="current-password" placeholder="PASSWORD (MIN 6 CHARS)"
              style="width:100%;box-sizing:border-box;padding:10px 12px;background:#0e0c0b;border:1px solid rgba(216,170,78,0.45);color:#f5ebd4;font-family:var(--font-ui);font-size:10px;" />
          </div>
          <div class="us-save-actions" style="margin-top:10px;">
            <button class="us-plate-btn gold" id="btn-cloud-signin"><span>SIGN IN</span></button>
            <button class="us-plate-btn ivory" id="btn-cloud-signup"><span>REGISTER</span></button>
            <button class="us-plate-btn ivory" id="btn-cloud-guest"><span>GUEST PLAY</span></button>
          </div>
        </div>
      ` : `
        <div class="us-save-actions" style="margin-top:10px;">
          <button class="us-plate-btn gold" id="btn-cloud-sync"><span>SAVE PROGRESS</span></button>
          <button class="us-plate-btn crimson" id="btn-cloud-signout"><span>SIGN OUT</span></button>
        </div>
      `}
    </div>`;

  const retryBtn = document.getElementById('btn-cloud-retry');
  if (retryBtn) {
    retryBtn.addEventListener('click', async () => {
      playSfx('coin');
      const ok = await SupabaseOnline.bootstrap();
      showToast(ok ? 'Connected to Realm Server!' : 'Realm server still unavailable — try again shortly.');
      renderModalContent('cloud');
    });
  }

  const signInBtn = document.getElementById('btn-cloud-signin');
  if (signInBtn) {
    signInBtn.addEventListener('click', async () => {
      const email = (document.getElementById('cloud-email') || {}).value || '';
      const pass = (document.getElementById('cloud-pass') || {}).value || '';
      if (!email || !pass) { showToast('Enter your email and password!'); return; }
      playSfx('coin');
      const res = await SupabaseOnline.signInWithEmail(email, pass);
      if (res.ok) {
        showToast('Signed in! Progress synced.');
      } else {
        showToast(res.error || 'Sign-in failed.');
      }
      renderModalContent('cloud');
    });
  }

  const signUpBtn = document.getElementById('btn-cloud-signup');
  if (signUpBtn) {
    signUpBtn.addEventListener('click', async () => {
      const email = (document.getElementById('cloud-email') || {}).value || '';
      const pass = (document.getElementById('cloud-pass') || {}).value || '';
      if (!email || pass.length < 6) { showToast('Enter a valid email and password (6+ chars)!'); return; }
      playSfx('coin');
      const res = await SupabaseOnline.signUpWithEmail(email, pass);
      if (res.ok && res.needsConfirm) {
        showToast('Account created! Check your email to verify, then Sign In.');
      } else if (res.ok) {
        showToast('Account registered & synced!');
      } else {
        showToast(res.error || 'Registration failed.');
      }
      renderModalContent('cloud');
    });
  }

  const guestBtn = document.getElementById('btn-cloud-guest');
  if (guestBtn) {
    guestBtn.addEventListener('click', async () => {
      playSfx('coin');
      const ok = await SupabaseOnline.signInGuest();
      showToast(ok ? 'Guest account connected!' : 'Guest login unavailable — please sign in with Email.');
      renderModalContent('cloud');
    });
  }

  const syncBtn = document.getElementById('btn-cloud-sync');
  if (syncBtn) {
    syncBtn.addEventListener('click', async () => {
      playSfx('coin');
      await SupabaseOnline.flushCombatBatch(true);
      const ok = await SupabaseOnline.syncCloudSaveNow(false, true);
      showToast(ok ? 'Progress saved!' : 'Sync failed — check your connection.');
      renderModalContent('cloud');
    });
  }

  const outBtn = document.getElementById('btn-cloud-signout');
  if (outBtn) {
    outBtn.addEventListener('click', async () => {
      playSfx('coin');
      await SupabaseOnline.signOut();
      showToast('Signed out from account.');
      renderModalContent('cloud');
    });
  }
}
