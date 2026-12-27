/**
 * BOD Program LMS — Permanent Multi-User Executive Authentication Module
 * Pure-JS SHA-256 verification (zero external dependencies; works on HTTPS, HTTP, and offline file://).
 * Supports:
 *   1. Barracuda-proof 1-click Permanent Access Links (#access=<CODE> or ?access=<CODE>)
 *   2. Standard Email + Password login (preserves all existing passwords)
 *   3. Email + Permanent Access Code fallback (case-insensitive)
 */
(function () {
  const SALT = 'bod-mecrl-campus22-v3::';

  // Pure-JS SHA-256 implementation (RFC 6234) so login works even on file:// or locked-down corporate browsers
  function sha256(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    const mathPow = Math.pow;
    const maxWord = mathPow(2, 32);
    let result = '';
    const words = [];
    const asciiBitLength = ascii.length * 8;
    let hash = sha256.h = sha256.h || [];
    const k = sha256.k = sha256.k || [];
    let primeCounter = k.length;
    const isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while (ascii.length % 64 - 56) ascii += '\x00';
    for (let i = 0; i < ascii.length; i++) {
      const j = ascii.charCodeAt(i);
      if (j >> 8) return '';
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words.length] = ((asciiBitLength / maxWord) | 0);
    words[words.length] = (asciiBitLength);
    for (let j = 0; j < words.length;) {
      const w = words.slice(j, j += 16);
      const oldHash = hash;
      hash = hash.slice(0, 8);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = hash[0], e = hash[4];
        const temp1 = hash[7]
          + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
          + ((e & hash[5]) ^ ((~e) & hash[6]))
          + k[i]
          + (w[i] = (i < 16) ? w[i] : (
            w[i - 16]
            + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
            + w[i - 7]
            + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
          ) | 0);
        const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
          + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (let i = 0; i < 8; i++) {
      for (let j = 3; j + 1; j--) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += ((b < 16) ? 0 : '') + b.toString(16);
      }
    }
    return result;
  }

  const ACCOUNTS = [
    {
      id: 'chuck_nervick',
      aliases: [
        'chuckn@mediaedge.ca', 'chuck@mediaedge.ca', 'chuck.nervick@mediaedge.ca',
        'cnervick@mediaedge.ca', 'chuck.nervick', 'chuck nervick', 'chuckn', 'chuck'
      ],
      hashes: [
        '2d07b02e94c7de6c3565b615384238f50b1926918f64066416466adc90856ae1',
        '4074aa31ca190f817ae79502509f88f6db9c69dbca22aca2f4ed54c219ca0410'
      ],
      tokenHash: 'eff282745432356c67f0399ba6ce585d9f8fe1cea06668732eff3bf514a65d5f',
      profile: {
        firstName: 'Chuck',
        lastName: 'Nervick',
        salutation: 'Mr.',
        email: 'chuckn@mediaedge.ca',
        badgeId: 'BOD-1001',
        province: 'ON',
        role: 'SVP · All 5 Live + IEM',
        timezone: 'America/Toronto',
        locale: 'English',
        manager: 'Kevin Brown (President, MediaEdge Communications)',
        bio: 'Senior Vice President, MEC Real Learning Inc. — Building Operations Designation (BOD) Program Executive Reviewer.'
      }
    },
    {
      id: 'kevin_brown',
      aliases: [
        'kevinb@mediaedge.ca', 'kevin@mediaedge.ca', 'kevin.brown@mediaedge.ca',
        'kbrown@mediaedge.ca', 'kevin.brown', 'kevin brown', 'kevinb', 'kevin'
      ],
      hashes: [
        'ed085868379fffd5a1bdb4d4ec5891fb9b1114a3f3f41bcc0dc2d49381398697',
        '969b5349450425c9762f6e8d76321dd7134279cb7782654a43da9e6f13eb8005'
      ],
      tokenHash: '4eb7715552a7db4ff5e4c20d259e301f03453e978b0f447af9c1e393b41aee42',
      profile: {
        firstName: 'Kevin',
        lastName: 'Brown',
        salutation: 'Mr.',
        email: 'kevinb@mediaedge.ca',
        badgeId: 'BOD-1002',
        province: 'ON',
        role: 'President · All 5 Live + IEM',
        timezone: 'America/Toronto',
        locale: 'English',
        manager: 'MediaEdge Communications Inc. Executive Office',
        bio: 'President, MediaEdge Communications Inc. — Building Operations Designation (BOD) Program Executive Reviewer.'
      }
    },
    {
      id: 'roman_bodnarchuk',
      aliases: [
        'roman@wisdomtwin.ai', 'roman@n5r.com', 'roman@n5r.ai',
        'roman.bodnarchuk', 'roman bodnarchuk', 'roman'
      ],
      hashes: [
        '05adedd34cab3f39babdf86b021b343d58b8eb9a6845bd10ff466d5dc2b766c2',
        '68a45e36b0cdd337a6ba2b198278dc6aaa50c38b33c2fc8be89fe42350354a21'
      ],
      tokenHash: 'e2a78828c633efc70c15d077ac5d7e018c68a940642cc8681ce74e643b3cb11e',
      profile: {
        firstName: 'Roman',
        lastName: 'Bodnarchuk',
        salutation: 'Mr.',
        email: 'roman@wisdomtwin.ai',
        badgeId: 'BOD-1000',
        province: 'ON',
        role: 'Admin · All 5 Live + IEM',
        timezone: 'America/Toronto',
        locale: 'English',
        manager: 'WisdomTwin / N5R Platform Architecture',
        bio: 'CEO, WisdomTwin / N5R — BOD LMS Platform Architecture & Modernization Lead.'
      }
    }
  ];

  function normalizeToken(raw) {
    let s = String(raw || '').trim();
    try { s = decodeURIComponent(s); } catch (e) {}
    return s.replace(/\s+/g, '').toLowerCase();
  }

  function authenticateToken(rawToken) {
    const norm = normalizeToken(rawToken);
    if (!norm) return { ok: false, error: 'Missing access token.' };
    const digest = sha256(SALT + 'token::' + norm);
    const acct = ACCOUNTS.find(a => a.tokenHash && a.tokenHash === digest);
    if (!acct) return { ok: false, error: 'Unrecognized permanent access link.' };
    return { ok: true, account: acct };
  }

  function extractTokenFromLocation(loc) {
    if (!loc) return null;
    const sources = [];
    if (loc.hash && loc.hash.length > 1) sources.push(loc.hash.slice(1));
    if (loc.search && loc.search.length > 1) sources.push(loc.search.slice(1));
    for (const src of sources) {
      try {
        const params = new URLSearchParams(src);
        const val = params.get('access') || params.get('token') || params.get('key');
        if (val) return val;
      } catch (e) {}
      const m = src.match(/(?:^|[&?#])(?:access|token|key)=([^&#]+)/i);
      if (m && m[1]) return m[1];
    }
    return null;
  }

  function authenticate(username, password) {
    const u = String(username || '').trim().toLowerCase();
    const p = String(password || '').trim();

    // Fail-safe: if an executive pastes their Permanent Access Code into either box, log them in directly
    if (p) {
      const byPassToken = authenticateToken(p);
      if (byPassToken.ok) return byPassToken;
    }
    if (u && !p) {
      const byUserToken = authenticateToken(u);
      if (byUserToken.ok) return byUserToken;
    }

    if (!u || !p) {
      return { ok: false, error: 'Please enter your MediaEdge email and password (or paste your Permanent Access Code).' };
    }
    const acct = ACCOUNTS.find(a => a.aliases.includes(u));
    if (!acct) {
      return { ok: false, error: 'Unrecognized User Name. Please use your assigned MediaEdge email address (e.g., chuckn@mediaedge.ca or kevinb@mediaedge.ca).' };
    }
    const digest = sha256(SALT + p);
    const validHashes = Array.isArray(acct.hashes) ? acct.hashes : (acct.hash ? [acct.hash] : []);
    if (validHashes.includes(digest)) {
      return { ok: true, account: acct };
    }
    return { ok: false, error: 'Incorrect password or access code. Click the eye icon to verify, or use your 1-click Permanent Access Link.' };
  }

  window.BODAuth = {
    authenticate,
    authenticateToken,
    extractTokenFromLocation,
    sha256,
    getAccountById: function (id) {
      return ACCOUNTS.find(a => a.id === id) || null;
    }
  };
})();
