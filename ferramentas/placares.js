// Lê os placares dos desafios na página pública da Steam e grava placares.json para o site.
// Roda na GitHub Action (.github/workflows/placares.yml) a cada 20 minutos; os jogadores não enviam nada.
//   node ferramentas/placares.js            (STEAM_APP no ambiente; padrão 480, o Spacewar)
// Só entram as linhas que o jogo também aceitaria: versão, assinatura, volta mínima e, no geral, os 7 tempos
// batendo com os placares das pistas (seção 107 do GUIA-UNITY.md, o mesmo que DesafioBoard.cs confere).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const APP = process.env.STEAM_APP || '480';
const BASE = `https://steamcommunity.com/stats/${APP}/leaderboards/`;
const VERSAO = 1, DIAS = 7, FAIXA = 10_000_000, TOP = 10;
const CHAVE = 'autorama/desafio/5b9e2c71a04d48f6';       // a mesma de Desafios.SignKey (vai junto no jogo)
const raiz = path.join(__dirname, '..');
const saida = path.join(raiz, 'placares.json');

const espera = ms => new Promise(r => setTimeout(r, ms));
async function texto(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'autorama-desafios-placares' } });
      if (r.ok) return await r.text();
    } catch { }
    await espera(1500 * (i + 1));
  }
  return null;
}
const tag = (s, t) => { const m = s.match(new RegExp(`<${t}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${t}>`)); return m ? m[1] : null; };

// Os detalhes vêm em hexadecimal: int32 little-endian, um atrás do outro.
function ints(hex) {
  if (!hex || hex.length % 8 || /[^0-9a-f]/i.test(hex)) return [];
  const b = Buffer.from(hex, 'hex'), r = [];
  for (let i = 0; i + 4 <= b.length; i += 4) r.push(b.readInt32LE(i));
  return r;
}
function assina(payload) {
  const b = crypto.createHmac('sha256', CHAVE).update(payload, 'utf8').digest();
  return Array.from({ length: 8 }, (_, i) => b.readInt32LE(i * 4));
}
const igual = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function pontos(t) {
  const v = t.filter(x => x > 0);
  if (!v.length) return 0;
  return (DIAS - v.length) * FAIXA + Math.round(v.reduce((a, b) => a + b, 0) / v.length);
}

// Lista dos placares do app (nome → id). O Spacewar não tem essa página; aí vale o id gravado em pagina.json.
async function ids() {
  const s = await texto(BASE + '?xml=1');
  const m = new Map();
  if (s) for (const b of s.matchAll(/<leaderboard>([\s\S]*?)<\/leaderboard>/g)) m.set(tag(b[1], 'name'), tag(b[1], 'lbid'));
  return m;
}

async function entradas(lbid, max) {
  const r = [];
  let url = `${BASE}${lbid}/?xml=1&start=1&end=${Math.min(max, 1000)}`, total = 0;
  while (url && r.length < max) {
    const s = await texto(url);
    if (!s || !s.includes('<response>')) return null;
    total = +tag(s, 'totalLeaderboardEntries') || 0;
    for (const e of s.matchAll(/<entry>([\s\S]*?)<\/entry>/g))
      r.push({ id: tag(e[1], 'steamid'), score: +tag(e[1], 'score'), det: ints(tag(e[1], 'details') || '') });
    url = tag(s, 'nextRequestURL');
    await espera(300);
  }
  return { total, todas: r, completo: r.length >= total };
}

function pista(w, dia, p, e) {
  const d = e.det;
  if (d.length < 16 || d[0] !== VERSAO || e.score < (p.minimo || 0)) return false;
  const c = { motor: clamp(d[1], 0, 2), pneu: clamp(d[2], 0, 2), bolha: clamp(d[3], 0, 3), chassi: clamp(d[4], 0, 2) };
  const payload = `p:${w.semana}:${dia + 1}:${e.id}:${e.score}:${c.motor},${c.pneu},${c.bolha},${c.chassi}:${d[6]}:${d[7]}`;
  if (!igual(d.slice(8, 16), assina(payload))) return false;
  e.carro = c;
  return true;
}

function geral(w, e, pistas) {
  const d = e.det;
  if (d.length < 17 || d[0] !== VERSAO) return false;
  const t = d.slice(2, 2 + DIAS);
  if (d[1] !== t.filter(x => x > 0).length || pontos(t) !== e.score) return false;
  if (!igual(d.slice(9, 17), assina(`g:${w.semana}:${e.id}:${e.score}:${t.join(',')}`))) return false;
  // Cada tempo do geral precisa estar no placar da pista (o placar que não veio inteiro só reprova o que achou diferente).
  for (let i = 0; i < DIAS; i++) {
    const b = pistas[i];
    if (!b || t[i] <= 0) continue;
    const l = b.todas.find(x => x.id === e.id);
    if (l ? l.score !== t[i] : b.completo) return false;
  }
  e.tempos = t;
  return true;
}

async function main() {
  const pag = JSON.parse(fs.readFileSync(path.join(raiz, 'pagina.json'), 'utf8'));
  let velho = { semanas: [], nomes: {} };
  try { velho = JSON.parse(fs.readFileSync(saida, 'utf8')); } catch { }
  const nomes = velho.nomes || {};
  const lista = await ids();
  // O Spacewar (480) não tem página pública de placares: sem a lista, nada a ler (o site fica sem os tempos).
  if (!lista.size && !pag.semanas.some(w => w.lbid || w.pistas.some(p => p.lbid))) {
    console.log(`app ${APP}: a Steam não mostra os placares dele em público; nada gravado`);
    return;
  }
  const lb = (nome, fixo) => lista.get(nome) || fixo || null;
  const semanas = [];
  for (const w of pag.semanas) {
    const antes = (velho.semanas || []).find(x => x.semana === w.semana) || { pistas: [] };
    const brutos = [];
    const sem = { semana: w.semana, pistas: [], geral: antes.geral || null };
    for (let i = 0; i < w.pistas.length; i++) {
      const p = w.pistas[i];
      const id = lb(p.board, p.lbid);
      const b = id ? await entradas(id, 1000) : null;
      brutos.push(b);
      if (!b) { sem.pistas.push((antes.pistas || [])[i] || { board: p.board, total: 0, linhas: [] }); continue; }
      const val = b.todas.filter(e => pista(w, i, p, e));
      sem.pistas.push({ board: p.board, total: val.length, linhas: val.slice(0, TOP).map((e, k) => ({ pos: k + 1, id: e.id, ms: e.score, carro: e.carro })) });
    }
    const gid = lb(w.geral, w.lbid);
    const g = gid ? await entradas(gid, 500) : null;
    if (g) {
      const val = g.todas.filter(e => geral(w, e, brutos));
      sem.geral = { total: val.length, linhas: val.slice(0, TOP).map((e, k) => ({ pos: k + 1, id: e.id, pistas: DIAS - Math.floor(e.score / FAIXA), media: e.score % FAIXA, tempos: e.tempos })) };
    }
    semanas.push(sem);
  }
  // Nomes do perfil público da Steam, guardados por um dia.
  const agora = Date.now();
  const usados = new Set(semanas.flatMap(s => [...s.pistas.flatMap(p => p.linhas), ...((s.geral && s.geral.linhas) || [])]).map(l => l.id));
  for (const id of usados) {
    if (nomes[id] && agora - nomes[id].t < 864e5) continue;
    const s = await texto(`https://steamcommunity.com/profiles/${id}/?xml=1`);
    const n = s && tag(s, 'steamID');
    if (n) nomes[id] = { n, t: agora }; else if (!nomes[id]) nomes[id] = { n: '…' + id.slice(-4), t: 0 };
    await espera(300);
  }
  for (const id of Object.keys(nomes)) if (!usados.has(id)) delete nomes[id];
  const out = { app: APP, gerado: velho.gerado || 0, semanas, nomes };
  // Só grava (e a Action só faz commit) quando um placar mudou.
  const mudou = JSON.stringify(semanas) !== JSON.stringify(velho.semanas) || Object.keys(nomes).some(k => !velho.nomes || !velho.nomes[k] || velho.nomes[k].n !== nomes[k].n);
  if (mudou) out.gerado = agora;
  fs.writeFileSync(saida, JSON.stringify(out, null, 1) + '\n');
  const linhas = semanas.reduce((a, s) => a + s.pistas.reduce((b, p) => b + p.linhas.length, 0), 0);
  console.log(`${lista.size} placares no app ${APP} · ${semanas.length} semanas · ${linhas} linhas de pista${mudou ? '' : ' · sem mudança'}`);
}

main().catch(e => { console.error(e); process.exit(1); });
