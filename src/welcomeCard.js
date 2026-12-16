const { Resvg } = require('@resvg/resvg-js');

const CARD_WIDTH = 900;
const CARD_HEIGHT = 400;

const DEFAULT_WELCOME_IMAGE_CONFIG = {
  bgColor: '#0B0709',
  accentColor: '#10B981',
  bgImageUrl: '',
  overlayOpacity: 0.45,
  showArcs: true,
  borderRadius: 24,
  avatar: {
    enabled: true,
    x: 450,
    y: 112,
    size: 116,
    borderColor: '#10B981',
    borderWidth: 3,
    glow: true,
  },
  username: {
    enabled: true,
    x: 450,
    y: 224,
    fontSize: 42,
    color: '#FFFFFF',
    align: 'middle',
  },
  subtitle: {
    enabled: true,
    text: '<kullanıcıadı> sunucuya katıldı!',
    x: 450,
    y: 266,
    fontSize: 20,
    color: '#A1A1AA',
    align: 'middle',
  },
  serverInfo: {
    enabled: true,
    showServerName: true,
    showMemberCount: true,
    memberLabel: 'Üye',
    x: 450,
    y: 344,
    fontSize: 16,
    color: '#E4E4E7',
    showPill: true,
  },
};

const DEFAULT_LEAVE_IMAGE_CONFIG = {
  bgColor: '#0B0709',
  accentColor: '#EF4444',
  bgImageUrl: '',
  overlayOpacity: 0.45,
  showArcs: true,
  borderRadius: 24,
  avatar: {
    enabled: true,
    x: 450,
    y: 112,
    size: 116,
    borderColor: '#EF4444',
    borderWidth: 3,
    glow: true,
  },
  username: {
    enabled: true,
    x: 450,
    y: 224,
    fontSize: 42,
    color: '#FFFFFF',
    align: 'middle',
  },
  subtitle: {
    enabled: true,
    text: '<kullanıcıadı> sunucudan ayrıldı.',
    x: 450,
    y: 266,
    fontSize: 20,
    color: '#A1A1AA',
    align: 'middle',
  },
  serverInfo: {
    enabled: true,
    showServerName: true,
    showMemberCount: true,
    memberLabel: 'Kalan Üye',
    x: 450,
    y: 344,
    fontSize: 16,
    color: '#E4E4E7',
    showPill: true,
  },
};

function clampNum(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeHex(val, fallback) {
  const s = String(val || '').trim();
  return /^#[0-9A-Fa-f]{6}$/.test(s) ? s : fallback;
}

function sanitizeAlign(val, fallback = 'middle') {
  return val === 'start' || val === 'middle' || val === 'end' ? val : fallback;
}

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalizeImageConfig(raw, isLeave = false) {
  const base = isLeave ? DEFAULT_LEAVE_IMAGE_CONFIG : DEFAULT_WELCOME_IMAGE_CONFIG;
  const src = raw && typeof raw === 'object' ? raw : {};
  const av = src.avatar && typeof src.avatar === 'object' ? src.avatar : {};
  const un = src.username && typeof src.username === 'object' ? src.username : {};
  const sub = src.subtitle && typeof src.subtitle === 'object' ? src.subtitle : {};
  const si = src.serverInfo && typeof src.serverInfo === 'object' ? src.serverInfo : {};

  return {
    bgColor: sanitizeHex(src.bgColor, base.bgColor),
    accentColor: sanitizeHex(src.accentColor, base.accentColor),
    bgImageUrl: typeof src.bgImageUrl === 'string' ? src.bgImageUrl.trim().slice(0, 500) : '',
    overlayOpacity: clampNum(src.overlayOpacity, 0, 0.95, base.overlayOpacity),
    showArcs: src.showArcs !== undefined ? Boolean(src.showArcs) : base.showArcs,
    borderRadius: Math.round(clampNum(src.borderRadius, 0, 48, base.borderRadius)),
    avatar: {
      enabled: av.enabled !== undefined ? Boolean(av.enabled) : base.avatar.enabled,
      x: Math.round(clampNum(av.x, 0, CARD_WIDTH, base.avatar.x)),
      y: Math.round(clampNum(av.y, 0, CARD_HEIGHT, base.avatar.y)),
      size: Math.round(clampNum(av.size, 48, 260, base.avatar.size)),
      borderColor: sanitizeHex(av.borderColor, base.avatar.borderColor),
      borderWidth: Math.round(clampNum(av.borderWidth, 0, 12, base.avatar.borderWidth)),
      glow: av.glow !== undefined ? Boolean(av.glow) : base.avatar.glow,
    },
    username: {
      enabled: un.enabled !== undefined ? Boolean(un.enabled) : base.username.enabled,
      x: Math.round(clampNum(un.x, 0, CARD_WIDTH, base.username.x)),
      y: Math.round(clampNum(un.y, 0, CARD_HEIGHT, base.username.y)),
      fontSize: Math.round(clampNum(un.fontSize, 16, 96, base.username.fontSize)),
      color: sanitizeHex(un.color, base.username.color),
      align: sanitizeAlign(un.align, base.username.align),
    },
    subtitle: {
      enabled: sub.enabled !== undefined ? Boolean(sub.enabled) : base.subtitle.enabled,
      text: typeof sub.text === 'string' ? sub.text.slice(0, 120) : base.subtitle.text,
      x: Math.round(clampNum(sub.x, 0, CARD_WIDTH, base.subtitle.x)),
      y: Math.round(clampNum(sub.y, 0, CARD_HEIGHT, base.subtitle.y)),
      fontSize: Math.round(clampNum(sub.fontSize, 12, 48, base.subtitle.fontSize)),
      color: sanitizeHex(sub.color, base.subtitle.color),
      align: sanitizeAlign(sub.align, base.subtitle.align),
    },
    serverInfo: {
      enabled: si.enabled !== undefined ? Boolean(si.enabled) : base.serverInfo.enabled,
      showServerName: si.showServerName !== undefined ? Boolean(si.showServerName) : base.serverInfo.showServerName,
      showMemberCount: si.showMemberCount !== undefined ? Boolean(si.showMemberCount) : base.serverInfo.showMemberCount,
      memberLabel: typeof si.memberLabel === 'string' ? si.memberLabel.slice(0, 40) : base.serverInfo.memberLabel,
      x: Math.round(clampNum(si.x, 0, CARD_WIDTH, base.serverInfo.x)),
      y: Math.round(clampNum(si.y, 0, CARD_HEIGHT, base.serverInfo.y)),
      fontSize: Math.round(clampNum(si.fontSize, 10, 36, base.serverInfo.fontSize)),
      color: sanitizeHex(si.color, base.serverInfo.color),
      showPill: si.showPill !== undefined ? Boolean(si.showPill) : base.serverInfo.showPill,
    },
  };
}

function isPrivateOrBlockedHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  if (!h || h === 'localhost' || h === '::1' || h === '0.0.0.0' || h.endsWith('.local')) {
    return true;
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

async function fetchImageAsDataUri(rawUrl) {
  const urlStr = String(rawUrl || '').trim();
  if (!urlStr || urlStr.length > 500) return '';

  let parsed;
  try {
    parsed = new URL(urlStr);
  } catch {
    return '';
  }

  if (parsed.protocol !== 'https:') return '';
  if (isPrivateOrBlockedHost(parsed.hostname)) return '';

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(parsed.toString(), { signal: controller.signal });
    if (!res.ok) return '';

    const contentType = (res.headers.get('content-type') || 'image/png').split(';')[0].trim().toLowerCase();
    if (!contentType.startsWith('image/') || contentType === 'image/svg+xml') return '';

    const contentLength = Number(res.headers.get('content-length') || 0);
    if (contentLength > 4 * 1024 * 1024) return '';

    const arrayBuf = await res.arrayBuffer();
    if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > 4 * 1024 * 1024) return '';

    const b64 = Buffer.from(arrayBuf).toString('base64');
    return `data:${contentType};base64,${b64}`;
  } catch {
    return '';
  } finally {
    clearTimeout(timeout);
  }
}

function replaceCardPlaceholders(text, { username, displayName, serverName, memberCount }) {
  return String(text || '')
    .replace(/<kullanıcıadı>/gi, displayName || username || 'Üye')
    .replace(/<kullanıcı>/gi, displayName || username || 'Üye')
    .replace(/<sunucuadı>/gi, serverName || 'Sunucu')
    .replace(/<üyesayısı>/gi, String(memberCount ?? 0));
}

function buildWelcomeCardSvg(rawConfig, params = {}) {
  const isLeave = Boolean(params.isLeave);
  const cfg = normalizeImageConfig(rawConfig, isLeave);

  const displayName = String(params.displayName || params.username || 'Üye').slice(0, 32);
  const serverName = String(params.serverName || 'Sunucu').slice(0, 48);
  const memberCount = Number(params.memberCount) || 0;
  const avatarDataUri = params.avatarDataUri || '';
  const bgDataUri = params.bgDataUri || '';

  const subtitleText = replaceCardPlaceholders(cfg.subtitle.text, {
    username: params.username,
    displayName,
    serverName,
    memberCount,
  });

  const infoParts = [];
  if (cfg.serverInfo.showServerName && serverName) {
    infoParts.push(serverName);
  }
  if (cfg.serverInfo.showMemberCount) {
    const lbl = cfg.serverInfo.memberLabel?.trim() || 'Üye';
    infoParts.push(`${memberCount.toLocaleString('tr-TR')} ${lbl}`);
  }
  const serverInfoText = infoParts.join('  •  ');
  const pillWidth = Math.max(180, Math.min(820, Math.round(serverInfoText.length * cfg.serverInfo.fontSize * 0.56 + 44)));
  const pillHeight = Math.round(cfg.serverInfo.fontSize * 1.9);

  const avR = cfg.avatar.size / 2;
  const avX = cfg.avatar.x - avR;
  const avY = cfg.avatar.y - avR;

  const fontStack = 'DejaVu Sans, Liberation Sans, Segoe UI, Arial, sans-serif';

  const parts = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}">`
  );
  parts.push('<defs>');
  parts.push(
    `<clipPath id="cardClip"><rect x="0" y="0" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" rx="${cfg.borderRadius}" ry="${cfg.borderRadius}" /></clipPath>`
  );
  if (cfg.avatar.enabled) {
    parts.push(
      `<clipPath id="avatarClip"><circle cx="${cfg.avatar.x}" cy="${cfg.avatar.y}" r="${avR}" /></clipPath>`
    );
  }
  parts.push(
    `<radialGradient id="topGlow" cx="50%" cy="22%" r="60%">
      <stop offset="0%" stop-color="${cfg.accentColor}" stop-opacity="0.24" />
      <stop offset="65%" stop-color="${cfg.accentColor}" stop-opacity="0.04" />
      <stop offset="100%" stop-color="${cfg.accentColor}" stop-opacity="0" />
    </radialGradient>`
  );
  parts.push(
    `<radialGradient id="bottomGlow" cx="50%" cy="100%" r="55%">
      <stop offset="0%" stop-color="${cfg.accentColor}" stop-opacity="0.22" />
      <stop offset="70%" stop-color="${cfg.accentColor}" stop-opacity="0.03" />
      <stop offset="100%" stop-color="${cfg.accentColor}" stop-opacity="0" />
    </radialGradient>`
  );
  parts.push('</defs>');

  parts.push('<g clip-path="url(#cardClip)">');
  parts.push(`<rect x="0" y="0" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${cfg.bgColor}" />`);

  if (bgDataUri) {
    parts.push(
      `<image href="${escapeXml(bgDataUri)}" x="0" y="0" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" preserveAspectRatio="xMidYMid slice" />`
    );
    if (cfg.overlayOpacity > 0) {
      parts.push(
        `<rect x="0" y="0" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="#000000" fill-opacity="${cfg.overlayOpacity}" />`
      );
    }
  }

  parts.push(`<rect x="0" y="0" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#topGlow)" />`);
  parts.push(`<rect x="0" y="0" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#bottomGlow)" />`);

  if (cfg.showArcs) {
    const arcRadii = [340, 410, 480, 550];
    arcRadii.forEach((r, idx) => {
      const isAccent = idx === 1 || idx === 3;
      const stroke = isAccent ? cfg.accentColor : '#FFFFFF';
      const op = isAccent ? '0.28' : '0.08';
      parts.push(
        `<circle cx="${CARD_WIDTH / 2}" cy="560" r="${r}" fill="none" stroke="${stroke}" stroke-opacity="${op}" stroke-width="1.3" />`
      );
    });
  }

  parts.push(
    `<rect x="0.75" y="0.75" width="${CARD_WIDTH - 1.5}" height="${CARD_HEIGHT - 1.5}" rx="${cfg.borderRadius}" ry="${cfg.borderRadius}" fill="none" stroke="#FFFFFF" stroke-opacity="0.1" stroke-width="1.5" />`
  );

  if (cfg.avatar.enabled) {
    if (cfg.avatar.glow) {
      parts.push(
        `<circle cx="${cfg.avatar.x}" cy="${cfg.avatar.y}" r="${avR + 10}" fill="${cfg.accentColor}" fill-opacity="0.18" />`
      );
    }
    parts.push(`<circle cx="${cfg.avatar.x}" cy="${cfg.avatar.y}" r="${avR}" fill="#1E1F22" />`);
    if (avatarDataUri) {
      parts.push(
        `<image href="${escapeXml(avatarDataUri)}" x="${avX}" y="${avY}" width="${cfg.avatar.size}" height="${cfg.avatar.size}" clip-path="url(#avatarClip)" preserveAspectRatio="xMidYMid slice" />`
      );
    } else {
      const initial = escapeXml((displayName[0] || 'U').toUpperCase());
      parts.push(
        `<text x="${cfg.avatar.x}" y="${cfg.avatar.y}" fill="#FFFFFF" font-family="${fontStack}" font-size="${Math.round(cfg.avatar.size * 0.42)}" font-weight="700" text-anchor="middle" dominant-baseline="central">${initial}</text>`
      );
    }
    if (cfg.avatar.borderWidth > 0) {
      parts.push(
        `<circle cx="${cfg.avatar.x}" cy="${cfg.avatar.y}" r="${avR}" fill="none" stroke="${cfg.avatar.borderColor}" stroke-width="${cfg.avatar.borderWidth}" />`
      );
    }
  }

  if (cfg.username.enabled && displayName) {
    parts.push(
      `<text x="${cfg.username.x}" y="${cfg.username.y}" fill="${cfg.username.color}" font-family="${fontStack}" font-size="${cfg.username.fontSize}" font-weight="700" text-anchor="${cfg.username.align}">${escapeXml(displayName)}</text>`
    );
  }

  if (cfg.subtitle.enabled && subtitleText) {
    parts.push(
      `<text x="${cfg.subtitle.x}" y="${cfg.subtitle.y}" fill="${cfg.subtitle.color}" font-family="${fontStack}" font-size="${cfg.subtitle.fontSize}" font-weight="400" text-anchor="${cfg.subtitle.align}">${escapeXml(subtitleText)}</text>`
    );
  }

  if (cfg.serverInfo.enabled && serverInfoText) {
    if (cfg.serverInfo.showPill) {
      const px = Math.round(cfg.serverInfo.x - pillWidth / 2);
      const py = Math.round(cfg.serverInfo.y - pillHeight * 0.68);
      parts.push(
        `<rect x="${px}" y="${py}" width="${pillWidth}" height="${pillHeight}" rx="${Math.round(pillHeight / 2)}" fill="#FFFFFF" fill-opacity="0.06" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1" />`
      );
    }
    parts.push(
      `<text x="${cfg.serverInfo.x}" y="${cfg.serverInfo.y}" fill="${cfg.serverInfo.color}" font-family="${fontStack}" font-size="${cfg.serverInfo.fontSize}" font-weight="500" text-anchor="middle">${escapeXml(serverInfoText)}</text>`
    );
  }

  parts.push('</g>');
  parts.push('</svg>');
  return parts.join('');
}

async function renderWelcomeCardBuffer(rawConfig, params = {}) {
  const cfg = normalizeImageConfig(rawConfig, Boolean(params.isLeave));

  const [avatarDataUri, bgDataUri] = await Promise.all([
    cfg.avatar.enabled && params.avatarUrl ? fetchImageAsDataUri(params.avatarUrl) : Promise.resolve(''),
    cfg.bgImageUrl ? fetchImageAsDataUri(params.bgImageUrl) : Promise.resolve(''),
  ]);

  const svg = buildWelcomeCardSvg(cfg, {
    ...params,
    avatarDataUri,
    bgDataUri,
  });

  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: CARD_WIDTH },
    font: {
      loadSystemFonts: true,
      defaultFontFamily: 'DejaVu Sans',
    },
  });

  const rendered = resvg.render();
  return rendered.asPng();
}

module.exports = {
  CARD_WIDTH,
  CARD_HEIGHT,
  DEFAULT_WELCOME_IMAGE_CONFIG,
  DEFAULT_LEAVE_IMAGE_CONFIG,
  normalizeImageConfig,
  buildWelcomeCardSvg,
  renderWelcomeCardBuffer,
};
