import { abrirBatalha } from "./batalha.js";
// 🎴 Personagens e ⚔️ Equipe — tudo validado e calculado no servidor; aqui só mostramos.
const $ = (id) => document.getElementById(id);
const tg = window.Telegram?.WebApp;
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => Number(n || 0).toLocaleString("pt-BR");
const api = (acao, extra) => window.chamarApi(acao, extra);
const POS_LINHA = { 1: "frente", 2: "frente", 3: "meio", 4: "tras", 5: "tras" };
const NOME_LINHA = { frente: "FRENTE", meio: "MEIO", tras: "TRÁS" };
const ERROS = {
  personagem_repetido: "Esse personagem já está na equipe.", personagem_nao_disponivel: "Personagem indisponível (anunciado ou não é seu).",
  equipe_vazia: "Coloque pelo menos 1 personagem.", posicao_invalida: "Posição inválida.", slot_invalido: "Equipe inválida.",
};

let dados = null, pers = [], forms = [], slotAtual = 1, rascunho = null, sujo = false, abaAtual = "abaPerfil";

const rar = (k) => dados.raridades.find((r) => r.chave === k) || { nome: k, cor: "#888", ordem: 0 };
const ele = (k) => dados.elementos.find((e) => e.chave === k) || { nome: k, emoji: "", cor: "#555" };
const cla = (k) => dados.classes.find((c) => c.chave === k) || { nome: k, emoji: "", linha: "" };

function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast"; t.textContent = msg; document.body.append(t);
  setTimeout(() => t.remove(), 2400);
}

async function garantirDados() {
  if (dados) return;
  dados = await api("rpg_dados");
  const add = (sel, lista, txt) => lista.forEach((x) => sel.insertAdjacentHTML("beforeend", `<option value="${esc(x.chave)}">${esc(txt(x))}</option>`));
  add($("fRar"), dados.raridades, (r) => r.nome);
  add($("fEl"), dados.elementos, (e) => `${e.emoji} ${e.nome}`);
  add($("fCl"), dados.classes, (c) => `${c.emoji} ${c.nome}`);
  for (const id of ["fRar", "fEl", "fCl"]) $(id).onchange = renderCartas;
}

const icone = (p) => p.imagem_url ? p.imagem_url.replace(/carta\.webp$/, "icone.webp") : null;
function arte(p, cls = "arte", rosto = false) {
  const e = ele(p.elemento), c = cla(p.classe);
  const url = rosto ? icone(p) : p.imagem_url;
  const img = url ? `<img src="${esc(url)}" alt="" loading="lazy">` : `<div class="ini">${esc(p.nome[0])}</div><div class="breve">arte em breve</div>`;
  return `<div class="${cls}" style="--ec:${e.cor}">${img}<div class="emo">${e.emoji}${c.emoji}</div></div>`;
}

// ---------- Personagens ----------
async function carregarPersonagens() {
  await garantirDados();
  const r = await api("personagens");
  pers = r.personagens || [];
  renderCartas();
}

function renderCartas() {
  const fr = $("fRar").value, fe = $("fEl").value, fc = $("fCl").value;
  const lista = pers.filter((p) => (!fr || p.raridade === fr) && (!fe || p.elemento === fe) && (!fc || p.classe === fc))
    .sort((a, b) => rar(b.raridade).ordem - rar(a.raridade).ordem || b.poder - a.poder);
  $("qtdPers").textContent = `${pers.length} no total`;
  const box = $("cartas");
  if (!lista.length) { box.innerHTML = `<div class="card vazio" style="grid-column:1/-1">Nenhum personagem com esse filtro.</div>`; return; }
  box.innerHTML = lista.map((p) => {
    const r = rar(p.raridade);
    return `<div class="carta ${esc(p.raridade)}" style="--rc:${r.cor}" data-id="${p.id}">${arte(p)}
      <span class="selo">${esc(r.nome)}</span>
      <div class="info"><b>${esc(p.nome)}</b><small>Nv ${p.nivel} · ⚡ ${fmt(p.poder)}${p.bloqueado ? " · 🔒" : ""}</small></div></div>`;
  }).join("");
  box.querySelectorAll(".carta").forEach((el) => el.onclick = () => detalhe(pers.find((p) => p.id == el.dataset.id)));
}

function folha(html) {
  const m = $("modal");
  m.innerHTML = `<div class="fundo"><div class="folha">${html}</div></div>`;
  const f = m.querySelector(".fundo");
  f.onclick = (ev) => { if (ev.target === f) fechar(); };
  tg?.BackButton?.show(); tg?.BackButton?.onClick(fechar);
  return m.querySelector(".folha");
}
function fechar() { $("modal").innerHTML = ""; tg?.BackButton?.hide(); tg?.BackButton?.offClick(fechar); }

function detalhe(p) {
  const r = rar(p.raridade), e = ele(p.elemento), c = cla(p.classe), d = dados.regras.desbloqueio, a = p.atributos;
  const hab = (h, nivel, extra = "") => {
    const bloq = p.nivel < nivel;
    return `<div class="hab ${extra} ${bloq ? "bloq" : ""}"><b>${bloq ? "🔒" : "✅"} ${esc(h.nome)}</b>
      <small style="float:right;color:var(--sub)">${bloq ? `Libera no Nv ${nivel}` : "Ativa"}</small><p>${esc(h.desc)}</p></div>`;
  };
  folha(`
    <div style="display:flex;gap:14px;align-items:center">
      <div class="carta" style="--rc:${r.cor};width:110px;flex:none;cursor:default">${arte(p)}</div>
      <div><div class="nome">${esc(p.nome)}</div><div style="color:var(--sub);font-size:13px">${esc(p.titulo)}</div>
        <div class="bonus"><span style="border-color:${r.cor}">${esc(r.nome)}</span><span>${e.emoji} ${esc(e.nome)}</span><span>${c.emoji} ${esc(c.nome)}</span></div>
        <div style="margin-top:8px;font-weight:800">Nv ${p.nivel} · ⚡ ${fmt(p.poder)}</div></div>
    </div>
    <p style="color:var(--sub);font-size:13px;margin-top:10px">${esc(c.papel)} Melhor posição: <b>${NOME_LINHA[c.linha] || "-"}</b>.</p>
    <div class="tabela">
      <div><small>❤️ VIDA</small><b>${fmt(a.hp)}</b></div><div><small>⚔️ ATQ</small><b>${fmt(a.atk)}</b></div><div><small>🛡️ DEF</small><b>${fmt(a.def)}</b></div>
      <div><small>💨 VEL</small><b>${fmt(a.vel)}</b></div><div><small>🎯 CRÍTICO</small><b>${Math.round(a.crit_taxa * 100)}%</b></div><div><small>💥 DANO CRÍT.</small><b>${Math.round(a.crit_dano * 100)}%</b></div>
    </div>
    <h2>Habilidades</h2>
    ${hab(p.habilidade, d.habilidade)}${hab(p.passiva, d.passiva)}${hab(p.suprema, d.suprema, "sup")}
    <button class="botao sec" style="margin-top:14px" id="fecharFolha">Fechar</button>`);
  $("fecharFolha").onclick = fechar;
}

// ---------- Equipe ----------
async function carregarFormacoes(manterSlot = false) {
  await garantirDados();
  const [rp, rf] = await Promise.all([api("personagens"), api("formacoes")]);
  pers = rp.personagens || [];
  forms = rf.formacoes || [];
  if (!manterSlot) slotAtual = (forms.find((f) => f.ativa) || { slot: 1 }).slot;
  selecionarSlot(slotAtual);
}

function selecionarSlot(n) {
  slotAtual = n;
  const f = forms.find((x) => x.slot === n);
  rascunho = { nome: f?.nome || `Equipe ${n}`, posicoes: { ...(f?.posicoes || {}) } };
  sujo = false;
  renderEquipe();
}

function renderEquipe() {
  const f = forms.find((x) => x.slot === slotAtual);
  $("slots").innerHTML = [1, 2, 3].map((n) => {
    const fx = forms.find((x) => x.slot === n);
    return `<button data-s="${n}" class="${n === slotAtual ? "on" : ""}">${fx?.ativa ? "⭐ " : ""}${esc(fx?.nome || `Equipe ${n}`)}</button>`;
  }).join("");
  $("slots").querySelectorAll("button").forEach((b) => b.onclick = () => {
    if (sujo && !confirm("Descartar alterações não salvas?")) return;
    selecionarSlot(Number(b.dataset.s));
  });
  const eq = !sujo && f ? f.equipe : null;
  $("poderEquipe").textContent = eq ? fmt(eq.poder_total) : "—";
  $("tagAtiva").textContent = f?.ativa ? "⭐ Equipe em uso" : "";
  $("tagAtiva").style.display = f?.ativa ? "" : "none";
  $("bonusEquipe").innerHTML = eq
    ? (eq.bonus.length ? eq.bonus.map((b) => `<span>${ele(b.elemento).emoji} ${b.qtd}× ${esc(ele(b.elemento).nome)}: +${b.atributo_pct}% ${esc(nomeAtr(b.atributo))}${b.dano_pct ? ` · +${b.dano_pct}% dano` : ""}</span>`).join("")
      : `<span style="background:none;border-color:var(--borda);color:var(--sub)">Junte 2+ do mesmo elemento para ganhar bônus</span>`)
    : `<span style="background:none;border-color:var(--borda);color:var(--sub)">Salve para calcular o poder</span>`;
  const tile = (pos) => {
    const id = rascunho.posicoes[pos];
    const p = pers.find((x) => x.id == id);
    if (!p) return `<div class="pos" data-pos="${pos}"><span class="num">${pos}</span>＋ Vazio</div>`;
    const certo = cla(p.classe).linha === POS_LINHA[pos];
    return `<div class="pos cheia" data-pos="${pos}" style="--rc:${rar(p.raridade).cor}">${arte(p, "arte", true)}<span class="num">${pos}</span>
      <span class="certo" title="${certo ? "Posição ideal (+5%)" : "Fora da posição ideal"}">${certo ? "✅" : "↔️"}</span><span class="nome-pos">${esc(p.nome)}</span></div>`;
  };
  const linha = (nome, poss) => `<div class="linha-campo"><div class="rot">${nome}</div></div><div class="linha-campo">${poss.map(tile).join("")}</div>`;
  $("campo").innerHTML = linha("🛡️ FRENTE", [1, 2]) + linha("⚔️ MEIO", [3]) + linha("🏹 TRÁS", [4, 5]);
  $("campo").querySelectorAll(".pos").forEach((el) => el.onclick = () => escolher(el.dataset.pos));
  $("naoSalvo").classList.toggle("esconder", !sujo);
  $("btAtivar").disabled = !!f?.ativa && !sujo;
}

function nomeAtr(k) { return { hp: "VIDA", atk: "ATQ", def: "DEF", vel: "VEL", crit_taxa: "crítico", crit_dano: "dano crítico" }[k] || k; }

function escolher(pos) {
  const ocupado = Object.fromEntries(Object.entries(rascunho.posicoes).map(([k, v]) => [String(v), k]));
  const lista = [...pers].sort((a, b) => b.poder - a.poder);
  const ideal = POS_LINHA[pos];
  const f = folha(`<h2>Posição ${pos} · ${NOME_LINHA[ideal]}</h2>
    <p style="color:var(--sub);font-size:13px">✅ = classe ideal para essa linha (+5% nos atributos)</p>
    <div class="lista-esc">
      <div class="esc" data-id=""><div class="mini" style="--ec:#333;--rc:#555">🗑️</div><div><b>Deixar vazio</b></div></div>
      ${lista.map((p) => {
        const r = rar(p.raridade), c = cla(p.classe), e = ele(p.elemento), em = ocupado[p.id];
        const img = p.imagem_url ? `<img src="${esc(icone(p))}" alt="">` : esc(p.nome[0]);
        return `<div class="esc" data-id="${p.id}" ${p.bloqueado ? 'style="opacity:.45"' : ""}>
          <div class="mini" style="--ec:${e.cor};--rc:${r.cor}">${img}</div>
          <div style="flex:1"><b>${esc(p.nome)}</b> ${c.linha === ideal ? "✅" : ""}<small>${esc(r.nome)} · ${e.emoji} ${c.emoji} ${esc(c.nome)} · Nv ${p.nivel}</small></div>
          <div style="text-align:right"><b style="color:var(--ouro)">⚡${fmt(p.poder)}</b><small>${p.bloqueado ? "🔒 anunciado" : em ? (em === String(pos) ? "aqui" : `na pos. ${em}`) : ""}</small></div></div>`;
      }).join("")}
    </div>`);
  f.querySelectorAll(".esc").forEach((el) => el.onclick = () => {
    const id = el.dataset.id;
    const p = pers.find((x) => x.id == id);
    if (p?.bloqueado) return toast("Esse personagem está anunciado no mercado.");
    for (const [k, v] of Object.entries(rascunho.posicoes)) if (String(v) === id) delete rascunho.posicoes[k];
    if (id) rascunho.posicoes[pos] = Number(id); else delete rascunho.posicoes[pos];
    sujo = true; fechar(); renderEquipe();
    tg?.HapticFeedback?.selectionChanged();
  });
}

async function salvar(ativar) {
  if (!Object.keys(rascunho.posicoes).length) return toast(ERROS.equipe_vazia);
  $("btSalvar").disabled = $("btAtivar").disabled = true;
  try {
    const r = await api("salvar_formacao", { slot: slotAtual, nome: rascunho.nome, posicoes: rascunho.posicoes, ativar });
    forms = r.formacoes || forms;
    selecionarSlot(slotAtual);
    toast(ativar ? "⭐ Equipe salva e em uso!" : "💾 Equipe salva!");
    tg?.HapticFeedback?.notificationOccurred("success");
  } catch (e) {
    toast(ERROS[e.message] || "Não foi possível salvar. Tente de novo.");
    tg?.HapticFeedback?.notificationOccurred("error");
  } finally {
    $("btSalvar").disabled = false; renderEquipe();
  }
}
$("btSalvar").onclick = () => salvar(false);
$("btAtivar").onclick = () => salvar(true);
$("btBatalha").onclick = () => {
  if (sujo) return toast("Salve a equipe antes de ver a batalha.");
  if (!forms.some((f) => f.ativa)) return toast("Toque em ⭐ Usar esta equipe primeiro.");
  abrirBatalha({ pers, forms });
};

// ---------- Abas ----------
async function abrirAba(id) {
  if (abaAtual === "abaEquipe" && id !== "abaEquipe" && sujo && !confirm("Sair sem salvar a equipe?")) return;
  abaAtual = id;
  document.querySelectorAll(".nav button").forEach((b) => b.classList.toggle("on", b.dataset.aba === id));
  for (const a of ["abaPerfil", "abaPersonagens", "abaEquipe"]) $(a).classList.toggle("esconder", a !== id);
  window.scrollTo({ top: 0 });
  try {
    if (id === "abaPersonagens") await carregarPersonagens();
    if (id === "abaEquipe") await carregarFormacoes();
  } catch { toast("Não foi possível carregar. Verifique sua internet."); }
}
document.querySelectorAll(".nav button").forEach((b) => b.onclick = () => abrirAba(b.dataset.aba));

// Chamado pelo tempo real quando algo muda no banco (bot ou app)
window.rpgAtualizar = () => {
  if (abaAtual === "abaPersonagens") carregarPersonagens().catch(() => {});
  if (abaAtual === "abaEquipe" && !sujo) carregarFormacoes(true).catch(() => {});
};
