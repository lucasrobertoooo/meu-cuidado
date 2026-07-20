// pluggy.js — roda no MAIN. Integração bancária (Open Finance) via Pluggy.
// Porte do ~/.hammerspoon/pluggy.lua (testado com dados reais no Companheiro).
// Escreve NÃO-DESTRUTIVAMENTE em state.financeiro.rows (só linhas origem:'Pluggy';
// manuais intactas; upsert por pid@mês). Segredos e chamadas autenticadas SÓ aqui.
const fs = require('fs');
const path = require('path');

const BASE = 'https://api.pluggy.ai';
const TX_CAP = 30;

function makePluggy({ userDataDir, loadState, saveState, onUpdated }) {
  const SECRET = path.join(userDataDir, 'pluggy_secret.json');
  const ITEMS  = path.join(userDataDir, 'pluggy_items.json');
  const readJSON = p => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; } };
  const cfg = () => readJSON(SECRET) || {};
  const hasSecret = () => { const c = cfg(); return !!(c.clientId && c.clientSecret); };
  const items = () => (readJSON(ITEMS) || {}).items || [];

  let _apiKey = null, _apiKeyAt = 0;
  async function apiKey() {
    if (_apiKey && Date.now() - _apiKeyAt < 90 * 60 * 1000) return _apiKey; // cache ~1.5h
    const c = cfg(); if (!c.clientId) throw new Error('sem pluggy_secret');
    const r = await fetch(`${BASE}/auth`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: c.clientId, clientSecret: c.clientSecret }) });
    if (!r.ok) throw new Error('auth ' + r.status);
    _apiKey = (await r.json()).apiKey; _apiKeyAt = Date.now(); return _apiKey;
  }
  const get = async (url, key) => { const r = await fetch(BASE + url, { headers: { 'X-API-KEY': key } }); return r.ok ? r.json() : null; };

  const friendlyBank = n => { n = (n || '').toLowerCase();
    if (n.includes('santander')) return 'Santander';
    if (n.includes('nubank') || n.includes('nu pagament')) return 'Nubank';
    if (n.includes('c6')) return 'C6'; if (n.includes('inter')) return 'Inter';
    if (n.includes('ita')) return 'Itaú'; if (n.includes('bradesco')) return 'Bradesco';
    if (n.includes('caixa')) return 'Caixa'; if (n.includes('banco do brasil')) return 'BB';
    return (n || 'conta').slice(0, 22); };
  const dueDay = iso => { const m = typeof iso === 'string' && iso.match(/^\d{4}-\d{2}-(\d{2})/); return m ? +m[1] : null; };
  const curMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

  function flatten(itemAccounts) {
    const flat = [];
    for (const grp of itemAccounts) {
      let bank = ''; for (const a of grp) if (a.type === 'BANK') { bank = friendlyBank(a.name); break; }
      if (!bank && grp[0]) bank = friendlyBank(grp[0].name);
      for (const a of grp) {
        let label;
        if (a.type === 'BANK') label = bank + (/(SAVINGS)/.test(a.subtype || '') ? ' · Poupança' : ' · Conta');
        else if (a.type === 'CREDIT') { const card = (a.name || 'cartão').trim();
          label = (bank && !card.toLowerCase().includes(bank.toLowerCase())) ? `${bank} ${card}` : card; }
        else label = (a.name || '').trim();
        flat.push({ pid: a.id, type: a.type, subtype: a.subtype, balance: a.balance, creditData: a.creditData, label });
      }
    }
    return flat;
  }
  const pickFatura = (bills, month) => {
    let chosen = null, latest = null;
    for (const b of bills || []) { const iso = (b.dueDate || '').slice(0, 10); if (!iso) continue;
      if (iso.slice(0, 7) === month) chosen = b;
      if (!latest || iso > (latest.dueDate || '').slice(0, 10)) latest = b; }
    return chosen || latest;
  };
  const futureFaturas = (txs, month) => {
    const by = {}; for (const t of txs || []) { const m = (t.date || '').slice(0, 7); if (m && m > month) by[m] = (by[m] || 0) + (t.amount || 0); }
    const out = {}; for (const m in by) if (by[m] > 0.005) out[m] = by[m]; return out;
  };

  // upsert MULTI-MÊS não-destrutivo (== applyPluggyRows do Lua)
  function applyRows(state, pluggyRows) {
    state.financeiro = state.financeiro || { rows: [] };
    const rows = state.financeiro.rows;
    const incoming = {}, managed = {};
    for (const pr of pluggyRows) { incoming[pr.pid + '@' + pr.mes] = pr; managed[pr.mes] = true; }
    const out = [];
    for (const r of rows) {
      if (r.pid) { const key = r.pid + '@' + r.mes, pr = incoming[key];
        if (pr) { Object.assign(r, { cat: pr.cat, label: pr.label, valor: pr.valor, status: pr.status, venc: pr.venc, origem: 'Pluggy' }); out.push(r); pr._seen = true; }
        else if (managed[r.mes]) { /* órfã em mês gerenciado → poda */ }
        else out.push(r);
      } else out.push(r); // manual → intacto
    }
    for (const pr of pluggyRows) if (!pr._seen)
      out.push({ id: `pluggy-${pr.pid}-${pr.mes}`, pid: pr.pid, mes: pr.mes, cat: pr.cat, label: pr.label,
                 valor: pr.valor, status: pr.status, venc: pr.venc, origem: 'Pluggy', nota: '' });
    state.financeiro.rows = out;
  }

  async function sync() {
    if (!hasSecret()) return { ok: false, msg: 'sem credenciais' };
    const key = await apiKey();
    const ids = items(); if (!ids.length) return { ok: false, msg: 'sem bancos conectados' };
    const month = curMonth();

    const itemAccounts = [];
    for (const id of ids) { const d = await get(`/accounts?itemId=${id}`, key); if (d?.results) itemAccounts.push(d.results); }
    const flat = flatten(itemAccounts);

    const billsByPid = {}, txByPid = {};
    for (const a of flat) {
      const tx = await get(`/v2/transactions?accountId=${a.pid}`, key); txByPid[a.pid] = tx?.results || [];
      if (a.type === 'CREDIT') { const b = await get(`/bills?accountId=${a.pid}`, key); billsByPid[a.pid] = b?.results || []; }
    }

    const rows = [];
    for (const a of flat) {
      if (a.type === 'BANK') rows.push({ pid: a.pid, mes: month, cat: 'Tenho', label: a.label, valor: a.balance || 0, status: 'Pago' });
      else if (a.type === 'CREDIT') {
        const fat = pickFatura(billsByPid[a.pid], month);
        const dd = dueDay(a.creditData?.balanceDueDate) || (fat && dueDay(fat.dueDate));
        rows.push({ pid: a.pid, mes: month, cat: 'Cartão', label: a.label, valor: fat ? (fat.totalAmount || 0) : 0, status: 'Previsto', venc: (fat && dueDay(fat.dueDate)) || dd });
        const fut = futureFaturas(txByPid[a.pid], month);
        for (const m in fut) rows.push({ pid: a.pid, mes: m, cat: 'Cartão', label: a.label, valor: fut[m], status: 'Previsto', venc: dd });
      }
    }

    const today = new Date().toISOString().slice(0, 10);
    const extrato = { updatedAt: Date.now(), accounts: flat.map(a => {
      const txs = []; for (const t of txByPid[a.pid] || []) { const d = (t.date || '').slice(0, 10);
        if (d <= today) { const amt = t.amount || 0, v = a.type === 'CREDIT' ? -amt : amt;
          txs.push({ d, v, t: (t.description || '').replace(/\s+/g, ' ').slice(0, 60), c: t.category || '' }); if (txs.length >= TX_CAP) break; } }
      return { label: a.label, cat: a.type === 'CREDIT' ? 'Cartão' : 'Conta', txs };
    }) };

    const state = loadState();
    applyRows(state, rows);
    state.pluggy = state.pluggy || {};
    state.pluggy.extrato = extrato;
    state.pluggy.status = { ts: Date.now(), banks: rows.filter(r => r.cat === 'Tenho').length,
                            cards: rows.filter(r => r.cat === 'Cartão' && r.mes === month).length,
                            future: rows.filter(r => r.cat === 'Cartão' && r.mes > month).length };
    saveState(state);
    if (onUpdated) onUpdated();
    return { ok: true, ...state.pluggy.status };
  }

  function purge() {
    const s = loadState(); s.financeiro = s.financeiro || { rows: [] };
    s.financeiro.rows = s.financeiro.rows.filter(r => r.origem !== 'Pluggy' && !String(r.id || '').startsWith('pluggy-'));
    if (s.pluggy) { delete s.pluggy.extrato; delete s.pluggy.status; }
    saveState(s);
  }

  function saveSecret(clientId, clientSecret) { fs.writeFileSync(SECRET, JSON.stringify({ clientId, clientSecret })); _apiKey = null; }

  let timer = null;
  function start() { if (timer) return; timer = setInterval(() => sync().catch(() => {}), 6 * 3600 * 1000); setTimeout(() => sync().catch(() => {}), 12000); }

  return { sync, purge, start, apiKey, items, hasSecret, saveSecret,
    addItem: (id) => { const cur = items(); if (!cur.includes(id)) fs.writeFileSync(ITEMS, JSON.stringify({ items: [...cur, id] })); },
    removeItem: (id) => fs.writeFileSync(ITEMS, JSON.stringify({ items: items().filter(x => x !== id) })),
    // exportado p/ teste (lógica pura)
    _test: { flatten, pickFatura, futureFaturas, applyRows, dueDay, friendlyBank } };
}
module.exports = { makePluggy };
