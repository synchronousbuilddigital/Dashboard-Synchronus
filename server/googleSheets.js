import crypto from 'crypto';

let cachedToken = null;
let cachedTokenExpiry = 0;

export function isGoogleSheetsConfigured() {
  return Boolean(
    (process.env.GOOGLE_SHEETS_CLIENT_EMAIL || '').trim() &&
    (process.env.GOOGLE_SHEETS_PRIVATE_KEY || '').trim()
  );
}

export function getServiceAccountEmail() {
  return (process.env.GOOGLE_SHEETS_CLIENT_EMAIL || '').trim();
}

export function extractSpreadsheetId(urlOrId = '') {
  const s = String(urlOrId || '').trim();
  if (!s) return '';
  const match = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match) return match[1];
  return s.replace(/[^a-zA-Z0-9-_]/g, '');
}

async function getAccessToken() {
  const nowSec = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedTokenExpiry - 60 > nowSec) {
    return cachedToken;
  }

  const clientEmail = getServiceAccountEmail();
  const privateKey = (process.env.GOOGLE_SHEETS_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
  if (!clientEmail || !privateKey) {
    throw new Error('Google Sheets API is not configured. Add GOOGLE_SHEETS_CLIENT_EMAIL and GOOGLE_SHEETS_PRIVATE_KEY to .env');
  }

  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claim = Buffer.from(
    JSON.stringify({
      iss: clientEmail,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      iat: nowSec,
      exp: nowSec + 3600
    })
  ).toString('base64url');

  const signingInput = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  const signature = signer.sign(privateKey).toString('base64url');
  const assertion = `${signingInput}.${signature}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion
    })
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google OAuth failed (${res.status}): ${errText}`);
  }

  const data = await res.json();
  cachedToken = data.access_token;
  cachedTokenExpiry = nowSec + Number(data.expires_in || 3600);
  return cachedToken;
}

export function formatSheetRange(tabName = 'Sheet1', cellRange = 'A1') {
  const safeTab = (String(tabName || 'Sheet1').trim() || 'Sheet1').replace(/'/g, "''");
  return `'${safeTab}'!${cellRange}`;
}

async function resolveOrCreateTab(spreadsheetId, tabName, token, createIfMissing = false) {
  const desired = (String(tabName || 'Sheet1').trim() || 'Sheet1');
  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties.title`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!metaRes.ok) {
    const errText = await metaRes.text().catch(() => '');
    throw new Error(`Could not read Google Sheet tabs (${metaRes.status}): ${errText}`);
  }
  const meta = await metaRes.json();
  const titles = (meta.sheets || []).map((s) => s.properties?.title).filter(Boolean);
  const exact = titles.find((t) => t === desired);
  if (exact) return exact;
  const ciMatch = titles.find((t) => t.toLowerCase() === desired.toLowerCase());
  if (ciMatch) return ciMatch;

  if (createIfMissing) {
    const addRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          requests: [{ addSheet: { properties: { title: desired } } }]
        })
      }
    );
    if (!addRes.ok) {
      const errText = await addRes.text().catch(() => '');
      throw new Error(`Could not create tab "${desired}" (${addRes.status}): ${errText}`);
    }
    return desired;
  }
  return titles[0] || desired;
}

export async function getSheetValues(spreadsheetId, range = 'Sheet1!A1:ZZ2000') {
  const token = await getAccessToken();
  let formatted = range;
  if (range.includes('!')) {
    const rawTab = range.split('!')[0].replace(/^'|'$/g, '');
    const cellPart = range.split('!').slice(1).join('!');
    const realTab = await resolveOrCreateTab(spreadsheetId, rawTab, token, false);
    formatted = formatSheetRange(realTab, cellPart);
  }
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(formatted)}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google Sheets read failed (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return Array.isArray(data.values) ? data.values : [];
}

export async function putSheetValues(spreadsheetId, tabName = 'Sheet1', values = []) {
  const token = await getAccessToken();
  const realTab = await resolveOrCreateTab(spreadsheetId, tabName, token, true);
  const clearRange = formatSheetRange(realTab, 'A:ZZ');
  const writeRange = formatSheetRange(realTab, 'A1');

  // Clear old rows first so deleted records don't remain as ghosts
  await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(clearRange)}:clear`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    }
  );

  const writeUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(writeRange)}?valueInputOption=USER_ENTERED`;
  const res = await fetch(writeUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ values })
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google Sheets write failed (${res.status}): ${errText}`);
  }
  return res.json();
}
