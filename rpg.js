import { abrirBatalha, abrirPvp } from "./batalha.js?v=29";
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
  saldo_insuficiente: "NekoCoins insuficientes.", nivel_max: "Item já está no nível máximo.", item_invalido: "Item inválido.",
  personagem_invalido: "Personagem inválida.", nada_vendido: "Nada para vender (itens equipados ou 🔒 não são vendidos).",
  fragmentos_insuficientes: "Fragmentos insuficientes.", estrela_max: "Já está com estrelas no máximo.", limite_diario: "Limite de hoje atingido.",
  fora_da_loja: "Essa oferta mudou. Atualize a loja.", preco_invalido: "Preço inválido.", ja_anunciado: "Ela já está à venda.",
  personagem_bloqueado: "Personagem bloqueada não pode ser vendida.", ultima_personagem: "Você não pode vender sua última personagem.",
  muitos_anuncios: "Você já tem 10 anúncios ativos.", anuncio_invalido: "Esse anúncio não está mais disponível.", proprio_anuncio: "Esse anúncio é seu.",
  ja_tem_personagem: "Você já tem essa personagem.", personagem_anunciada: "Ela está à venda no mercado.", limite_pvp: "Você já fez as 10 lutas de hoje. Volta amanhã!",
  sem_oponente: "Nenhum oponente disponível agora. Tente mais tarde.", sem_permissao: "Só admins podem fazer isso.",
  valor_invalido: "Valor inválido.", jogador_nao_encontrado: "Jogador não encontrado.", nao_pode_si_mesmo: "Você não pode banir a si mesmo.",
  alvo_admin: "Não dá para banir outro admin.", config_invalida: "Regras inválidas: mantenha os mesmos campos e tipos.",
  personagem_nao_encontrada: "Personagem não encontrada nesse anime.", muitos_pedidos: "Muitos cliques seguidos. Espere um pouco.", espere: "Calma! Espere uns segundos.", sem_equipe: "Monte uma equipe antes (aba Equipe).", esgotado: "Pacote esgotado hoje. Volta amanhã!", pacote_invalido: "Pacote inválido.", inventario_cheio: "Inventário cheio. Venda alguns itens.", qtd_invalida: "Quantidade inválida.", sem_repetidas: "Você não tem essas repetidas (sempre fica 1 de cada).", oferta_indisponivel: "Essa oferta já saiu da loja.", limite_anuncios: "Você já tem 20 anúncios ativos.",
};
const SLOTS = { arma: { ic: "🗡️", nome: "Arma" }, armadura: { ic: "🛡️", nome: "Armadura" }, acessorio: { ic: "💍", nome: "Acessório" } };
const estrelas = (n, max = 5) => "★".repeat(n) + "☆".repeat(Math.max(0, max - n));
const txtAtr = (a) => Object.entries(a || {}).map(([k, v]) => k === "crit_taxa" || k === "crit_dano" ? `+${Math.round(v * 1000) / 10}% ${nomeAtr(k)}` : `+${fmt(v)} ${nomeAtr(k)}`).join(" · ");
const erroMsg = (e) => ERROS[e?.message] || "Não deu certo. Tente de novo.";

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
      ${p.anunciado ? `<span class="tag-venda">💰 À VENDA</span>` : ""}<div class="info"><b>${esc(p.nome)}</b><small>Nv ${p.nivel} · ⚡ ${fmt(p.poder)}${p.bloqueado ? " · 🔒" : ""}</small>${p.estrelas ? `<small class="estrelas">${"★".repeat(p.estrelas)}</small>` : ""}</div></div>`;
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
        <div style="margin-top:8px;font-weight:800">Nv ${p.nivel} · ⚡ ${fmt(p.poder)}</div>
        <div class="estrelas">${estrelas(p.estrelas || 0, p.estrelas_max || 5)}</div></div>
    </div>
    <div class="eslots">${Object.entries(SLOTS).map(([k, s]) => {
      const e = (p.equips || []).find((x) => x.slot === k);
      return e ? `<div class="eslot cheio" data-slot="${k}" style="--rc:${rar(e.raridade).cor}"><div class="ic">${s.ic}</div><b>${esc(e.nome)} +${e.nivel}</b><small>${esc(txtAtr(e.atributos))}</small></div>`
        : `<div class="eslot" data-slot="${k}"><div class="ic" style="opacity:.4">${s.ic}</div><b>${s.nome}</b><small>vazio — toque</small></div>`;
    }).join("")}</div>
    <div class="hab"><b>🧩 Fragmentos: ${fmt(p.fragmentos || 0)}${p.custo_estrela ? ` / ${p.custo_estrela}` : ""}</b>
      <small style="float:right;color:var(--sub)">${p.custo_estrela ? "+1 ★ = +10% atributos" : "Estrelas no máximo"}</small>
      ${p.custo_estrela ? `<button class="botao" id="btEstrela" style="margin-top:8px" ${(p.fragmentos || 0) < p.custo_estrela ? "disabled" : ""}>⭐ Subir estrela (${p.custo_estrela} 🧩)</button>` : ""}</div>
    <p style="color:var(--sub);font-size:13px;margin-top:10px">${esc(c.papel)} Melhor posição: <b>${NOME_LINHA[c.linha] || "-"}</b>.</p>
    <div class="tabela">
      <div><small>❤️ VIDA</small><b>${fmt(a.hp)}</b></div><div><small>⚔️ ATQ</small><b>${fmt(a.atk)}</b></div><div><small>🛡️ DEF</small><b>${fmt(a.def)}</b></div>
      <div><small>💨 VEL</small><b>${fmt(a.vel)}</b></div><div><small>🎯 CRÍTICO</small><b>${Math.round(a.crit_taxa * 100)}%</b></div><div><small>💥 DANO CRÍT.</small><b>${Math.round(a.crit_dano * 100)}%</b></div>
    </div>
    <h2>Habilidades</h2>
    ${hab(p.habilidade, d.habilidade)}${hab(p.passiva, d.passiva)}${hab(p.suprema, d.suprema, "sup")}
    ${p.anunciado ? `<div class="aviso" style="margin-top:14px">💰 Ela está à venda no 🛒 Mercado (aba Loja). Para tirar, cancele o anúncio lá.</div>`
      : `<button class="botao sec" style="margin-top:14px" id="btVenderPers">💰 Vender no mercado</button>`}
    <button class="botao sec" style="margin-top:8px" id="fecharFolha">Fechar</button>`);
  $("fecharFolha").onclick = fechar;
  if ($("btVenderPers")) $("btVenderPers").onclick = () => venderPersonagem(p);
  $("modal").querySelectorAll(".eslot").forEach((el) => el.onclick = () => escolherEquip(p, el.dataset.slot));
  if ($("btEstrela")) $("btEstrela").onclick = async () => {
    $("btEstrela").disabled = true;
    try { const r = await api("subir_estrela", { personagem: p.id }); toast(`⭐ ${p.nome} agora tem ${r.estrelas} estrela(s)!`);
      tg?.HapticFeedback?.notificationOccurred("success"); await reabrirFicha(p.id); }
    catch (e) { toast(erroMsg(e)); $("btEstrela").disabled = false; }
  };
}

async function reabrirFicha(id) {
  const r = await api("personagens"); pers = r.personagens || [];
  if (abaAtual === "abaPersonagens") renderCartas();
  const p = pers.find((x) => x.id === id); if (p) detalhe(p); else fechar();
}

async function escolherEquip(p, slot) {
  let inv;
  try { inv = await api("inventario"); } catch { return toast("Não foi possível carregar os itens."); }
  const atual = (p.equips || []).find((x) => x.slot === slot);
  const lista = inv.equips.filter((e) => e.slot === slot && e.id !== atual?.id)
    .sort((a, b) => rar(b.raridade).ordem - rar(a.raridade).ordem || b.nivel - a.nivel);
  const f = folha(`<h2>${SLOTS[slot].ic} ${SLOTS[slot].nome} de ${esc(p.nome)}</h2>
    <div class="itens">
      ${atual ? `<div class="item" data-id="" style="--rc:#555"><div class="ic">🗑️</div><div><b>Tirar ${esc(atual.nome)}</b></div></div>` : ""}
      ${lista.length ? lista.map((e) => `<div class="item" data-id="${e.id}" style="--rc:${rar(e.raridade).cor}"><div class="ic">${SLOTS[e.slot].ic}</div>
        <div style="flex:1"><b>${esc(e.nome)} +${e.nivel}</b><small>${esc(rar(e.raridade).nome)} · ${esc(txtAtr(e.atributos))}</small>
        ${e.personagem_nome ? `<small>⚠️ está com ${esc(e.personagem_nome)} (vai trocar)</small>` : ""}</div></div>`).join("")
        : `<div class="vazio">Nenhum item desse tipo. Ganhe vencendo batalhas ou na 🏪 Loja.</div>`}
    </div><button class="botao sec" style="margin-top:12px" id="voltarFicha">Voltar</button>`);
  $("voltarFicha").onclick = () => detalhe(p);
  f.querySelectorAll(".item").forEach((el) => el.onclick = async () => {
    const id = el.dataset.id;
    try {
      await api("equipar", id ? { equip: Number(id), personagem: p.id } : { equip: atual.id, personagem: null });
      tg?.HapticFeedback?.selectionChanged(); await reabrirFicha(p.id);
    } catch (e) { toast(erroMsg(e)); }
  });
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
  const lista = pers.filter((p) => !p.anunciado).sort((a, b) => b.poder - a.poder);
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
  for (const a of ["abaPerfil", "abaPersonagens", "abaEquipe", "abaAlbum", "abaItens", "abaArena", "abaLoja", "abaAdmin"]) $(a).classList.toggle("esconder", a !== id);
  window.scrollTo({ top: 0 });
  try {
    if (id === "abaPerfil") await carregarMissoes();
    if (id === "abaPersonagens") await carregarPersonagens();
    if (id === "abaEquipe") await carregarFormacoes();
    if (id === "abaItens") await carregarItens();
    if (id === "abaAlbum") await carregarAlbum();
    if (id === "abaArena") await carregarArena();
    if (id === "abaAdmin") await carregarAdmin();
    if (id === "abaLoja") await carregarLoja();
  } catch { toast("Não foi possível carregar. Verifique sua internet."); }
}
document.querySelectorAll(".nav button").forEach((b) => b.onclick = () => abrirAba(b.dataset.aba));

// Chamado pelo tempo real quando algo muda no banco (bot ou app)
window.rpgAtualizar = () => {
  if (abaAtual === "abaPersonagens") carregarPersonagens().catch(() => {});
  if (abaAtual === "abaEquipe" && !sujo) carregarFormacoes(true).catch(() => {});
  if (abaAtual === "abaItens" && !modoVenda) carregarItens().catch(() => {});
  if (abaAtual === "abaAlbum") carregarAlbum().catch(() => {});
  if (abaAtual === "abaPerfil") carregarMissoes().catch(() => {});
};

// ---------- 📋 Missões diárias (F10) ----------
async function carregarMissoes() {
  const d = await api("missoes"), el = $("missoes");
  const todas = d.missoes.every((m) => m.resgatada);
  el.innerHTML = `<h2>📋 Missões diárias <span class="ao-vivo">${d.missoes.filter((m) => m.resgatada).length}/${d.missoes.length}</span></h2>` +
    d.missoes.map((m) => `<div class="mis"><div class="txt"><b>${esc(m.nome)}</b><br><small>${m.qtd}/${m.meta} · 🪙 ${m.moedas}</small>
      <div class="barra-frag"><i style="width:${Math.round(m.qtd / m.meta * 100)}%"></i></div></div>
      <button data-m="${esc(m.chave)}" ${m.resgatada || m.qtd < m.meta ? "disabled" : ""}>${m.resgatada ? "✔" : "Pegar"}</button></div>`).join("") +
    `<div class="mis"><div class="txt"><b>🎁 Completar todas</b><br><small>🪙 ${d.bonus_todas}</small></div>
      <button data-m="_todas" ${d.bonus_resgatado || !todas ? "disabled" : ""}>${d.bonus_resgatado ? "✔" : "Pegar"}</button></div>
    <small style="color:var(--sub)">Renova todo dia à meia-noite (horário de Brasília).</small>`;
  el.querySelectorAll("button[data-m]").forEach((b) => b.onclick = async () => {
    b.disabled = true;
    try { const r = await api("missao_resgatar", { chave: b.dataset.m }); toast(`🪙 +${r.moedas} moedas!`); tg?.HapticFeedback?.notificationOccurred?.("success"); }
    catch { toast("Ainda não dá para pegar."); }
    carregarMissoes().catch(() => {});
  });
}
carregarMissoes().catch(() => {});

// ---------- 🎒 Itens (Fase 5) ----------
let inv = null, modoVenda = false, selVenda = new Set();
async function carregarItens() {
  await garantirDados();
  if (!$("fRarItem").options[1]) {
    dados.raridades.forEach((r) => $("fRarItem").insertAdjacentHTML("beforeend", `<option value="${esc(r.chave)}">${esc(r.nome)}</option>`));
    $("fSlot").onchange = $("fRarItem").onchange = renderItens;
  }
  inv = await api("inventario");
  renderItens();
}

function renderItens() {
  const fs = $("fSlot").value, fr = $("fRarItem").value;
  const lista = inv.equips.filter((e) => (!fs || e.slot === fs) && (!fr || e.raridade === fr))
    .sort((a, b) => rar(b.raridade).ordem - rar(a.raridade).ordem || b.nivel - a.nivel);
  $("qtdItens").textContent = `${inv.equips.length}/${inv.max_inventario}`;
  $("listaItens").innerHTML = lista.length ? lista.map((e) => `<div class="item ${selVenda.has(e.id) ? "sel" : ""}" data-id="${e.id}" style="--rc:${rar(e.raridade).cor}">
      <div class="ic">${SLOTS[e.slot].ic}</div><div style="flex:1"><b>${esc(e.nome)} +${e.nivel}</b> ${e.bloqueado ? "🔒" : ""}
      <small>${esc(rar(e.raridade).nome)} · ${esc(txtAtr(e.atributos))}</small>${e.personagem_nome ? `<small>👤 ${esc(e.personagem_nome)}</small>` : ""}</div>
      <small style="text-align:right">💰 ${fmt(e.venda)}</small></div>`).join("")
    : `<div class="card vazio">Nenhum equipamento. Vença batalhas ou abra baús na 🏪 Loja.</div>`;
  $("listaItens").querySelectorAll(".item").forEach((el) => el.onclick = () => {
    const e = inv.equips.find((x) => x.id == el.dataset.id);
    if (!modoVenda) return fichaItem(e);
    if (e.personagem_id || e.bloqueado) return toast("Itens equipados ou 🔒 não podem ser vendidos.");
    selVenda.has(e.id) ? selVenda.delete(e.id) : selVenda.add(e.id);
    renderItens();
  });
  const total = inv.equips.filter((e) => selVenda.has(e.id)).reduce((t, e) => t + e.venda, 0);
  $("barraVenda").classList.toggle("esconder", !modoVenda);
  $("barraVenda").innerHTML = `Toque nos itens para marcar · ${selVenda.size} item(ns) = 💰 ${fmt(total)}
    <button class="botao" id="btConfVenda" style="margin-top:8px" ${selVenda.size ? "" : "disabled"}>Vender marcados</button>`;
  $("btVenderVarios").textContent = modoVenda ? "✖ Cancelar" : "💰 Vender vários";
  if ($("btConfVenda")) $("btConfVenda").onclick = () => vender([...selVenda]);
  $("listaFrag").innerHTML = inv.fragmentos.length ? inv.fragmentos.sort((a, b) => rar(b.raridade).ordem - rar(a.raridade).ordem).map((f) => {
    const pct = f.tem ? 100 : Math.min(100, Math.round(f.qtd / f.liberar * 100));
    return `<div class="item" style="--rc:${rar(f.raridade).cor};cursor:default"><div class="ic">🧩</div><div style="flex:1"><b>${esc(f.nome)}</b>
      <small>${esc(rar(f.raridade).nome)} · ${f.tem ? `${fmt(f.qtd)} para subir estrelas` : `${fmt(f.qtd)}/${f.liberar} para liberar`}</small>
      ${f.tem ? "" : `<div class="barra-frag"><i style="width:${pct}%"></i></div>`}</div></div>`;
  }).join("") : `<div class="vazio">Sem fragmentos ainda. Chefes (fase 15) sempre dão fragmentos.</div>`;
}
$("btVenderVarios").onclick = () => { modoVenda = !modoVenda; selVenda.clear(); renderItens(); };

async function vender(ids) {
  if (!ids.length) return;
  if (!confirm(`Vender ${ids.length} item(ns)? Não dá para desfazer.`)) return;
  try { const r = await api("vender_equip", { ids }); toast(`💰 Vendido: +${fmt(r.moedas)} NekoCoins`); tg?.HapticFeedback?.notificationOccurred("success"); }
  catch (e) { toast(erroMsg(e)); }
  modoVenda = false; selVenda.clear(); fechar(); await carregarItens();
}

function fichaItem(e) {
  const r = rar(e.raridade);
  folha(`<div style="display:flex;gap:12px;align-items:center"><div class="eslot cheio" style="--rc:${r.cor};width:84px;cursor:default"><div class="ic">${SLOTS[e.slot].ic}</div><b>+${e.nivel}</b></div>
      <div><div class="nome">${esc(e.nome)}</div><div class="bonus"><span style="border-color:${r.cor}">${esc(r.nome)}</span><span>${SLOTS[e.slot].nome}</span></div></div></div>
    <p style="margin-top:10px">${esc(txtAtr(e.atributos))}</p>
    <p style="color:var(--sub);font-size:13px">Nível ${e.nivel}/${inv.nivel_max} · cada nível +10% · ${e.personagem_nome ? `com 👤 ${esc(e.personagem_nome)}` : "não equipado"}</p>
    ${e.custo_melhorar != null ? `<button class="botao" id="btMelhorar">⬆️ Melhorar para +${e.nivel + 1} (🪙 ${fmt(e.custo_melhorar)})</button>` : `<div class="aviso">Nível máximo</div>`}
    <div class="acoes" style="margin-top:8px">
      <button class="botao sec" id="btBloq">${e.bloqueado ? "🔓 Desbloquear" : "🔒 Bloquear"}</button>
      <button class="botao sec" id="btVender" ${e.personagem_id || e.bloqueado ? "disabled" : ""}>💰 Vender (${fmt(e.venda)})</button>
    </div>
    ${e.personagem_id ? `<button class="botao sec" id="btTirar" style="margin-top:8px">Tirar de ${esc(e.personagem_nome || "personagem")}</button>` : ""}
    <button class="botao sec" style="margin-top:8px" id="fecharFolha">Fechar</button>`);
  $("fecharFolha").onclick = fechar;
  const depois = async (id) => { await carregarItens(); const n = inv.equips.find((x) => x.id === id); n ? fichaItem(n) : fechar(); };
  if ($("btMelhorar")) $("btMelhorar").onclick = async () => {
    $("btMelhorar").disabled = true;
    try { const r = await api("melhorar_equip", { equip: e.id }); toast(`⬆️ ${e.nome} +${r.nivel}!`); tg?.HapticFeedback?.notificationOccurred("success"); await depois(e.id); }
    catch (er) { toast(erroMsg(er)); $("btMelhorar").disabled = false; }
  };
  $("btBloq").onclick = async () => { try { await api("bloquear_equip", { equip: e.id }); await depois(e.id); } catch (er) { toast(erroMsg(er)); } };
  $("btVender").onclick = () => vender([e.id]);
  if ($("btTirar")) $("btTirar").onclick = async () => { try { await api("equipar", { equip: e.id, personagem: null }); await depois(e.id); } catch (er) { toast(erroMsg(er)); } };
}

// ---------- 🏪 Loja (Fase 5) ----------
async function carregarLoja() {
  await garantirDados();
  const [l, al, mc] = await Promise.all([api("loja"), api("album"), api("mercado")]);
  renderPacotes(al.pacotes); mercado = mc; renderMercado();
  $("lojaDia").textContent = "muda todo dia";
  $("lojaBaus").innerHTML = Object.entries(l.baus).map(([k, b]) => `<div class="oferta"><div class="ic" style="font-size:30px">🎁</div>
    <div style="flex:1"><b>${esc(b.nome)}</b><small style="display:block;color:var(--sub)">1 equipamento aleatório · mínimo ${esc(rar(dados.raridades.find((r) => r.ordem === b.min)?.chave).nome)}</small></div>
    <button class="botao" data-item="${k}" data-qtd="1">🪙 ${fmt(b.preco)}</button></div>`).join("");
  $("lojaFrag").innerHTML = l.fragmentos.map((f) => {
    const r = rar(f.raridade), meu = l.meus_frag[f.base_id] || 0, resta = f.limite - f.comprados;
    const img = f.imagem_url ? `<img src="${esc(f.imagem_url.replace(/carta\.webp$/, "icone.webp"))}" alt="">` : esc(f.nome[0]);
    return `<div class="oferta" style="border-left:4px solid ${r.cor}"><div class="esc" style="padding:0;border:0;background:none;cursor:default"><div class="mini" style="--ec:#333;--rc:${r.cor}">${img}</div></div>
      <div style="flex:1"><b>🧩 ${esc(f.nome)}</b><small style="display:block;color:var(--sub)">${esc(r.nome)} · você tem ${fmt(meu)} · hoje: ${f.comprados}/${f.limite}</small></div>
      <button class="botao" data-item="${esc(f.item)}" data-qtd="1" ${resta > 0 ? "" : "disabled"}>🪙 ${fmt(f.preco)}</button></div>`;
  }).join("");
  document.querySelectorAll("#abaLoja button[data-item]").forEach((b) => b.onclick = () => comprar(b));
}

async function comprar(b) {
  b.disabled = true;
  try {
    const r = await api("loja_comprar", { item: b.dataset.item, qtd: Number(b.dataset.qtd) });
    if (r.equips) toast("🎁 Você ganhou: " + r.equips.map((e) => `${e.nome} (${rar(e.raridade).nome})`).join(", "));
    else if (r.fragmento) toast(r.fragmento.liberou ? `🎉 ${r.fragmento.nome} liberada!` : `🧩 ${r.fragmento.nome}: ${r.fragmento.qtd} fragmentos`);
    tg?.HapticFeedback?.notificationOccurred("success");
  } catch (e) { toast(erroMsg(e)); }
  await carregarLoja();
}

// ---------- 📚 Álbum do bot + 📦 Pacotes (Fase 6) ----------
const RAR_BOT = { Comum: { e: "⚪", n: "Comum", c: "#9aa3b2" }, Incomum: { e: "🟢", n: "Incomum", c: "#3ecf6e" }, Rara: { e: "🟠", n: "Rara", c: "#ff9a3c" },
  Epica: { e: "🟣", n: "Épica", c: "#b26bff" }, Lendaria: { e: "🔴", n: "Lendária", c: "#ff4d5e" }, Mistica: { e: "🌈", n: "Mística", c: "#ffd34a" } };
const rb = (k) => RAR_BOT[k] || { e: "", n: k, c: "#888" };
const nomeAnime = (a) => a.replace(/_/g, " ").replace(/^pokemon$/i, "Pokémon");
let album = null;

async function carregarAlbum() {
  const [al, mo] = await Promise.all([api("album"), api("mochila").catch(() => null)]);
  album = al; renderMochila(mo);
  const animes = [...new Set(album.cartas.map((c) => c.anime))];
  const sel = $("albAnime"), atual = sel.value;
  sel.innerHTML = animes.map((a) => `<option value="${esc(a)}">${esc(nomeAnime(a))}</option>`).join("");
  if (animes.includes(atual)) sel.value = atual;
  sel.onchange = $("albFiltro").onchange = renderAlbum;
  renderAlbum();
}

// Mochila: waifus que caíram no RPG esperando o jogador coletar
function renderMochila(mo) {
  const el = $("albMochila"), it = mo?.itens || [];
  if (!it.length) { el.innerHTML = `<h2>🎒 Mochila <span class="ao-vivo">0/${mo?.max ?? 30}</span></h2><p style="color:var(--sub);font-size:13px;margin:0">Vazia. Waifus do álbum podem cair (bem raramente) nas batalhas do RPG.</p>`; return; }
  el.innerHTML = `<h2>🎒 Mochila <span class="ao-vivo">${it.length}/${mo.max}</span></h2>
    <div class="bonus">${it.map((w) => { const r = rb(w.raridade); return `<span style="border-color:${r.c}">${r.e} ${esc(w.nome || "?")}</span>`; }).join("")}</div>
    <button class="botao" id="btnColetarMochila" style="margin-top:10px">💖 Coletar ${it.length} para o álbum</button>`;
  $("btnColetarMochila").onclick = async () => {
    try { const r = await api("mochila_coletar"); const n = r.coletadas.filter((c) => c.nova).length;
      toast(`💖 ${r.coletadas.length} waifu(s) no álbum!${n ? ` (${n} nova${n > 1 ? "s" : ""})` : ""}`); tg?.HapticFeedback?.notificationOccurred?.("success"); await carregarAlbum(); }
    catch (e) { toast("Não deu para coletar agora."); }
  };
}

function renderAlbum() {
  const a = $("albAnime").value, f = $("albFiltro").value;
  const todas = album.cartas.filter((c) => c.anime === a).sort((x, y) => x.id - y.id);
  const tenho = todas.filter((c) => c.qtd > 0).length;
  $("albTotal").textContent = `${tenho}/${todas.length}`;
  $("albBarra").style.width = `${todas.length ? Math.round(tenho / todas.length * 100) : 0}%`;
  const lista = todas.filter((c) => !f || (f === "tenho" ? c.qtd > 0 : c.qtd === 0));
  $("albGrade").innerHTML = lista.length ? lista.map((c) => {
    const r = rb(c.raridade);
    if (!c.qtd) return `<div class="fig falta" style="--rc:${r.c}"><span class="num">nº ${c.id}</span><div class="so-nome">❔<small>${r.e} ${esc(r.n)}</small></div></div>`;
    const corpo = c.img ? `<img src="${esc(c.img)}" alt="" loading="lazy"><div class="rot">${r.e} ${esc(c.nome)}</div>`
      : `<div class="so-nome">${esc(c.nome)}<small>${r.e} ${esc(r.n)}</small><small>imagem só no bot</small></div>`;
    return `<div class="fig" data-k="${esc(c.anime)}|${c.id}" style="--rc:${r.c}"><span class="num">nº ${c.id}</span>${c.qtd > 1 ? `<span class="qt">x${c.qtd}</span>` : ""}${corpo}</div>`;
  }).join("") : `<div class="card vazio" style="grid-column:1/-1">Nada aqui com esse filtro.</div>`;
  $("albGrade").querySelectorAll(".fig[data-k]").forEach((el) => el.onclick = () => {
    const [an, id] = el.dataset.k.split("|"); const c = album.cartas.find((x) => x.anime === an && x.id == id);
    verFigurinha(c);
  });
}

function verFigurinha(c) {
  const r = rb(c.raridade);
  folha(`${c.img ? `<img src="${esc(c.img)}" alt="" style="width:100%;border-radius:14px;border:2px solid ${r.c}">` : ""}
    <div class="nome" style="margin-top:10px">${esc(c.nome)}</div>
    <div class="bonus"><span style="border-color:${r.c}">${r.e} ${esc(r.n)}</span><span>📖 ${esc(nomeAnime(c.anime))}</span><span>nº ${c.id}</span><span>x${c.qtd}</span></div>
    ${c.img ? "" : `<p style="color:var(--sub);font-size:13px">A imagem dessa figurinha aparece só no bot.</p>`}
    <button class="botao sec" style="margin-top:12px" id="fecharFolha">Fechar</button>`);
  $("fecharFolha").onclick = fechar;
}

function renderPacotes(pacotes) {
  $("lojaPacotes").innerHTML = pacotes.map((p) => {
    const ch = Object.entries(p.chances).filter(([, v]) => v > 0).map(([k, v]) => `${rb(k).e}${v}%`).join(" ");
    return `<div class="oferta"><div class="ic" style="font-size:30px">📦</div>
      <div style="flex:1"><b>${esc(p.nome)}</b><small style="display:block;color:var(--sub)">🎁 ${p.qtd} waifus · ${p.estoque > 0 ? `🟢 ${p.estoque} em estoque` : "🔴 Esgotado"}</small>
      <small style="display:block;color:var(--sub)">${ch}</small></div>
      <button class="botao" data-pacote="${esc(p.tipo)}" ${p.estoque > 0 ? "" : "disabled"}>🪙 ${fmt(p.preco)}</button></div>`;
  }).join("");
  document.querySelectorAll("#lojaPacotes button[data-pacote]").forEach((b) => b.onclick = () => comprarPacote(b));
}

async function comprarPacote(b) {
  b.disabled = true;
  try {
    const r = await api("comprar_pacote", { tipo: b.dataset.pacote });
    tg?.HapticFeedback?.notificationOccurred("success");
    folha(`<h2>🎉 ${esc(r.pacote)} aberto!</h2><div class="alb-grade">${r.cartas.map((c) => {
      const k = rb(c.raridade);
      return `<div class="fig" style="--rc:${k.c};cursor:default"><span class="num">nº ${c.carta_id}</span>${c.nova ? `<span class="qt">NOVA</span>` : ""}
        ${c.imagem_url ? `<img src="${esc(c.imagem_url)}" alt=""><div class="rot">${k.e} ${esc(c.nome)}</div>` : `<div class="so-nome">${esc(c.nome)}<small>${k.e} ${esc(k.n)}</small></div>`}</div>`;
    }).join("")}</div><p style="color:var(--sub);font-size:13px">💰 Saldo: ${fmt(r.saldo)} · estoque restante: ${r.estoque}</p>
    <button class="botao sec" style="margin-top:8px" id="fecharFolha">Fechar</button>`);
    $("fecharFolha").onclick = fechar;
  } catch (e) { toast(erroMsg(e)); }
  await carregarLoja();
}

// ---------- 🛒 Mercado de personagens (Fase 7) ----------
let mercado = null;
function renderMercado() {
  const f = $("mercFiltro").value;
  $("mercFiltro").onchange = renderMercado;
  const lista = mercado.anuncios.filter((a) => (f === "meus" ? a.meu : true));
  $("mercLista").innerHTML = lista.length ? lista.map((a) => {
    const r = rar(a.raridade), h = Math.max(0, Math.round((new Date(a.expira_em) - Date.now()) / 36e5 * 10) / 10);
    const img = a.imagem_url ? `<img src="${esc(a.imagem_url.replace(/carta\.webp$/, "icone.webp"))}" alt="">` : esc((a.nome || "?")[0]);
    const botao = a.meu ? `<button class="botao sec" data-cancelar="${a.id}">Cancelar</button>`
      : a.ja_tenho ? `<button class="botao" disabled>Já tenho</button>` : `<button class="botao" data-comprar="${a.id}">🪙 ${fmt(a.preco)}</button>`;
    return `<div class="oferta" style="border-left:4px solid ${r.cor}"><div class="esc" style="padding:0;border:0;background:none;cursor:default"><div class="mini" style="--ec:#333;--rc:${r.cor}">${img}</div></div>
      <div style="flex:1"><b>${esc(a.nome)}</b> <span class="estrelas">${"★".repeat(a.estrelas || 0)}</span>
      <small style="display:block;color:var(--sub)">${esc(r.nome)} · Nv ${a.nivel} · ${a.com_itens ? `🎒 com ${a.qtd_itens} item(ns)` : "sem itens"}</small>
      <small style="display:block;color:var(--sub)">👤 ${esc(a.vendedor_nome)} · ⏳ ${h}h${a.meu ? ` · 🪙 ${fmt(a.preco)}` : ""}</small></div>${botao}</div>`;
  }).join("") : `<div class="vazio">${f === "meus" ? "Você não tem anúncios. Venda pela ficha da personagem." : "Nenhuma personagem à venda agora."}</div>`;
  document.querySelectorAll("#mercLista [data-comprar]").forEach((b) => b.onclick = () => comprarAnuncio(Number(b.dataset.comprar)));
  document.querySelectorAll("#mercLista [data-cancelar]").forEach((b) => b.onclick = () => cancelarAnuncio(Number(b.dataset.cancelar)));
  const ST = { vendido: "✅ vendida", expirado: "⏳ voltou (não vendeu)", cancelado: "✖ cancelado" };
  $("mercHist").innerHTML = mercado.historico.length ? mercado.historico.map((h) =>
    `<div class="item" style="cursor:default"><div class="ic">${h.vendi ? "📤" : "📥"}</div><div style="flex:1"><b>${esc(h.nome)}</b>
      <small>${h.vendi ? (ST[h.status] || h.status) : "✅ comprada"} · 🪙 ${fmt(h.preco)}</small></div></div>`).join("") : `<div class="vazio">Nada ainda.</div>`;
}

async function comprarAnuncio(id) {
  const a = mercado.anuncios.find((x) => x.id === id);
  if (!a || !confirm(`Comprar ${a.nome} por 🪙 ${fmt(a.preco)}${a.com_itens ? " (com itens)" : ""}?`)) return;
  try { await api("mercado_comprar", { anuncio: id }); toast(`🎉 ${a.nome} agora é sua!`); tg?.HapticFeedback?.notificationOccurred("success"); }
  catch (e) { toast(erroMsg(e)); }
  await carregarLoja();
}

async function cancelarAnuncio(id) {
  if (!confirm("Cancelar o anúncio? A taxa de 10% não volta.")) return;
  try { await api("mercado_cancelar", { anuncio: id }); toast("Anúncio cancelado. A personagem voltou para você."); }
  catch (e) { toast(erroMsg(e)); }
  await carregarLoja();
}

function venderPersonagem(p) {
  const temItens = (p.equips || []).length > 0;
  const f = folha(`<h2>💰 Vender ${esc(p.nome)}</h2>
    <p style="color:var(--sub);font-size:13px">O anúncio fica 12h no 🛒 Mercado. A taxa de 10% é paga agora e <b>não volta</b>, mesmo se ninguém comprar.
    Se não vender, ela volta para você. Enquanto estiver à venda, sai da sua equipe.</p>
    <label style="display:block;margin:10px 0 4px;font-weight:800">Preço (NekoCoins)</label>
    <input id="vPreco" type="number" min="1" step="1" inputmode="numeric" placeholder="Ex.: 1000" style="width:100%;padding:12px;border-radius:12px;border:1px solid var(--borda);background:var(--card);color:inherit;font-size:16px">
    <label style="display:flex;gap:8px;align-items:center;margin:12px 0"><input id="vItens" type="checkbox" ${temItens ? "" : "disabled"}>
      Vender com os itens equipados ${temItens ? `(${p.equips.map((e) => esc(e.nome) + " +" + e.nivel).join(", ")})` : "(ela não tem itens)"}</label>
    <div class="aviso" id="vTaxa">Taxa: 🪙 0</div>
    <button class="botao" id="vOk" style="margin-top:10px">Anunciar</button>
    <button class="botao sec" id="vVolta" style="margin-top:8px">Voltar</button>`);
  const taxa = () => { const v = Math.floor(Number($("vPreco").value) || 0); return v > 0 ? Math.max(1, Math.ceil(v * 0.1)) : 0; };
  $("vPreco").oninput = () => ($("vTaxa").textContent = `Taxa (10%): 🪙 ${fmt(taxa())} — você recebe 🪙 ${fmt(Math.floor(Number($("vPreco").value) || 0))} se vender`);
  $("vVolta").onclick = () => detalhe(p);
  $("vOk").onclick = async () => {
    const preco = Math.floor(Number($("vPreco").value) || 0);
    if (preco < 1) return toast("Digite um preço.");
    if (!confirm(`Anunciar ${p.nome} por 🪙 ${fmt(preco)}? Taxa de 🪙 ${fmt(taxa())} (não volta).`)) return;
    $("vOk").disabled = true;
    try { await api("mercado_anunciar", { personagem: p.id, preco, com_itens: $("vItens").checked }); toast("💰 Anunciada no mercado!"); await reabrirFicha(p.id); }
    catch (e) { toast(erroMsg(e)); $("vOk").disabled = false; }
  };
}

// ---------- 🏆 Arena PvP (Fase 7) ----------
// ---------- 🐉 Chefe Mundial (F11) — ao vivo ----------
let raidTimer = null, raidVivo = null, raidD = null, raidOff = 0;
const NOME_ERRO_RAID = { raid_fechada: "O chefe já foi embora.", sem_tentativas: "Você já usou suas 2 chances.", equipe_usada: "Essa equipe já lutou. Use outra.", sem_equipe: "Essa equipe está vazia." };
const CB = ["#ff3d5a", "#ff9f43", "#ffd93d", "#6bcb77", "#00d2d3", "#4d96ff", "#9b6bff", "#ff5fa2"];
const agoraSrv = () => Date.now() + raidOff;
// vida que aparece = vida já descontada + parte dos ataques que ainda está "acontecendo"
function raidCalc() {
  const d = raidD, t = agoraSrv(); let hp = d.hp, herois = 0;
  for (const a of d.ataques || []) {
    const i = Date.parse(a.ini), f = Date.parse(a.fim); if (t >= f) continue;
    const p = Math.max(0, Math.min(1, (t - i) / Math.max(1, f - i))); hp += Math.round(a.dano * (1 - p)); herois += a.n;
  }
  return { hp: Math.min(d.hp_max, hp), herois };
}
function pintarRaidVivo() {
  const d = raidD; if (!d || !$("rbBar")) return;
  const { hp, herois } = raidCalc();
  const nb = Math.max(1, d.barras || 1), porBarra = d.hp_max / nb, resta = hp > 0 ? Math.ceil(hp / porBarra) : 0;
  const noAtual = Math.round(hp - (resta - 1) * porBarra), wb = Math.max(0, Math.min(100, noAtual / porBarra * 100));
  const cor = CB[(resta - 1 + 80) % CB.length], prox = resta > 1 ? CB[(resta - 2 + 80) % CB.length] : "#1a1030";
  $("rbX").textContent = "x" + resta; $("rbN").textContent = `${fmt(Math.max(0, noAtual))}/${fmt(Math.round(porBarra))}`;
  $("rbBar").style.background = prox; const i = $("rbBar").firstChild; i.style.width = wb + "%"; i.style.background = cor;
  const furia = Math.round((d.forca_por_barra || 0) * (nb - resta) * 100);
  $("rbTot").textContent = `❤️ ${fmt(hp)} / ${fmt(d.hp_max)} (${Math.round(hp / d.hp_max * 1000) / 10}%)` + (furia ? ` · 🔥 Fúria +${furia}% ataque` : "");
  $("rbAt").textContent = `⚔️ ${fmt(herois)} heroína${herois === 1 ? "" : "s"} atacando agora · 👥 ${fmt(d.jogadores || 0)} jogador${d.jogadores === 1 ? "" : "es"}`;
  const seg = Math.max(0, Math.round((Date.parse(d.fim) - agoraSrv()) / 1000));
  $("rbTempo").textContent = `⏱ ${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, "0")}`;
  const mf = d.meu_ataque_fim ? Date.parse(d.meu_ataque_fim) : 0, box = $("rbMeus");
  if (box) box.classList.toggle("ativo", agoraSrv() < mf);
  if ($("rbMeusTxt")) $("rbMeusTxt").textContent = agoraSrv() < mf ? `⚔️ Atacando… ${Math.ceil((mf - agoraSrv()) / 1000)}s` : "Sua equipe terminou o ataque";
}
async function carregarRaid() {
  clearTimeout(raidTimer);
  const el = $("raidBox"); if (!el) return;
  const [d, f] = await Promise.all([api("raid_estado"), api("formacoes").catch(() => ({ formacoes: [] }))]);
  raidD = d; raidOff = d.agora ? Date.parse(d.agora) - Date.now() : 0;
  const rank = (d.ranking || []).map((x, i) => `<div class="rk ${x.eu ? "eu" : ""}"><span>${["🥇", "🥈", "🥉"][i] || `${i + 1}º`} ${esc(x.nome)}</span><b>${fmt(x.dano)}</b></div>`).join("");
  if (d.status === "ativo") {
    const usados = d.slots_usados || [], resta = d.max_tentativas - d.tentativas;
    const eqs = (f.formacoes || []).filter((x) => x.equipe?.membros?.length);
    const bts = resta <= 0 ? `<p style="color:var(--sub)">Você usou suas ${d.max_tentativas} chances. Volte no próximo chefe!</p>`
      : eqs.map((x) => `<button class="botao" data-slot="${x.slot}" ${usados.includes(x.slot) ? "disabled" : ""}>⚔️ Atacar com ${esc(x.nome || "Equipe " + x.slot)}${usados.includes(x.slot) ? " (já lutou)" : ""}</button>`).join("") || `<p style="color:var(--sub)">Monte uma equipe na aba ⚔️ Equipe.</p>`;
    const meus = (d.meus_herois || []).map((h) => `<div class="rh">${h.imagem_url ? `<img src="${esc(h.imagem_url)}" alt="">` : `<span>${esc((h.nome || "?")[0])}</span>`}<small>${esc(h.nome)}</small></div>`).join("");
    el.innerHTML = `<h2>🐉 ${esc(d.nome)} <span class="ao-vivo" id="rbTempo"></span></h2>
      <div class="rbAt" id="rbAt"></div>
      <div class="bossBox"><img class="boss" src="raid/${esc(d.slug)}.gif" alt="">
        <div class="bhp"><b class="bx" id="rbX"></b><div class="bbar" id="rbBar"><i></i></div><b class="bn" id="rbN"></b></div></div>
      <small id="rbTot"></small>
      ${meus ? `<div class="rbMeus" id="rbMeus"><div class="t"><b>Suas heroínas</b> <small id="rbMeusTxt"></small></div><div class="rhs">${meus}</div></div>` : ""}
      <p style="margin:8px 0 0">Seu dano: <b>${fmt(d.meu_dano)}</b> · posição <b>${d.meu_dano ? d.minha_pos + "º" : "-"}</b> · chances: <b>${resta}/${d.max_tentativas}</b></p>
      <div class="bts">${bts}</div>
      <p style="color:var(--sub);font-size:12px">Cada chance usa uma equipe diferente. Todos que derem dano ganham moedas e fragmentos; o top 3 ganha waifus para o álbum. Se o chefe cair, prêmio em dobro!</p>
      ${rank ? `<h2 style="margin-top:10px">🏆 Ranking de dano</h2>${rank}` : ""}`;
    el.querySelectorAll("button[data-slot]").forEach((b) => b.onclick = async () => {
      el.querySelectorAll("button[data-slot]").forEach((x) => (x.disabled = true));
      b.textContent = "⚔️ Entrando na raid…";
      try { const r = await api("raid_atacar", { slot: Number(b.dataset.slot) });
        toast(`💥 Sua equipe vai causar ${fmt(r.dano)} de dano!${r.derrotado ? " O chefe caiu! 🎉" : ""}`); tg?.HapticFeedback?.notificationOccurred?.("success"); }
      catch (e) { toast(NOME_ERRO_RAID[e.message] || "Não deu para atacar agora."); }
      carregarRaid().catch(() => {});
    });
    clearInterval(raidVivo); pintarRaidVivo(); raidVivo = setInterval(pintarRaidVivo, 250);
    raidTimer = setTimeout(() => { if (abaAtual === "abaArena") carregarRaid().catch(() => {}); else clearInterval(raidVivo); }, 3000);
  } else {
    clearInterval(raidVivo);
    if (d.status === "encerrado" && d.resultado) {
      const res = d.resultado;
      const top = (res.top || []).map((t) => `<div class="rk"><span>${["🥇", "🥈", "🥉"][t.pos - 1]} ${esc(t.nome)}</span><b>${fmt(t.dano)}</b></div>`).join("");
      el.innerHTML = `<h2>🐉 ${esc(res.nome || d.nome)} ${res.derrotado ? "foi derrotado! 🎉" : "fugiu…"}</h2>
        <p style="color:var(--sub);font-size:13px">${fmt(res.participantes)} jogadores lutaram. Prêmios já entregues.${d.meu_dano ? ` Seu dano: <b>${fmt(d.meu_dano)}</b>.` : ""}</p>${top}
        <p style="color:var(--sub);font-size:12px">O próximo chefe aparece num horário surpresa. O bot avisa no grupo!</p>`;
    } else {
      el.innerHTML = `<h2>🐉 Chefe Mundial</h2><p style="color:var(--sub);font-size:13px">Um chefe gigante aparece 1 vez por dia em horário surpresa e fica 10 minutos. O bot avisa no grupo — corra para atacar!</p>`;
    }
  }
}

async function carregarArena() {
  carregarRaid().catch(() => {});
  await garantirDados();
  const s = await api("pvp_estado");
  $("pvpPontos").textContent = fmt(s.pontos); $("pvpPos").textContent = (s.vitorias + s.derrotas) ? `#${s.posicao}` : "-";
  $("pvpVD").textContent = `${s.vitorias} / ${s.derrotas}`; $("pvpLutas").textContent = `${s.lutas_hoje}/${s.limite} hoje`;
  pvpPode = s.lutas_hoje < s.limite;
  carregarPvpLista().catch(() => {});
  rankDados = s.rank || null; pintarRank();
}

let pvpPode = true, rankDados = null, rankTipo = "lutar";
function pintarRank() {
  document.querySelectorAll(".rkAbas button").forEach((b) => b.classList.toggle("ativo", b.dataset.rk === rankTipo));
  $("rkLutar").classList.toggle("esconder", rankTipo !== "lutar"); $("rkRank").classList.toggle("esconder", rankTipo === "lutar");
  const r = rankDados; if (!r || rankTipo === "lutar") return;
  const lista = r[rankTipo] || [], pvp = rankTipo === "pvp";
  $("pvpRanking").innerHTML = lista.length ? lista.map((x) => `<div class="rank ${x.eu ? "eu" : ""}">
    <div class="pos">${x.pos <= 3 ? ["🥇", "🥈", "🥉"][x.pos - 1] : x.pos}</div><div style="flex:1;min-width:0"><b>${esc(x.nome)}</b><small style="display:block;color:var(--sub)">${x.v}V / ${x.d}D</small></div>
    <b>${pvp ? fmt(x.valor) + " pts" : "Fase " + fmt(x.valor)}</b></div>`).join("")
    : `<div class="vazio">${pvp ? "Ninguém lutou no PvP ainda." : "Ninguém avançou nas fases ainda."}</div>`;
  const meu = pvp ? r.meu_pvp : r.meu_avanco;
  const ms = new Date(r.fim) - Date.now(), d = Math.max(0, Math.floor(ms / 864e5)), h = Math.max(0, Math.floor((ms % 864e5) / 36e5));
  $("rkFim").textContent = `⏳ Prêmios em ${d}d ${h}h (toda segunda 00:00)` + (meu ? ` · Você: ${meu}º` : "");
  const p = r.premios || {}, P = p.premios || [], rs = p.resto || {};
  $("rkPremios").innerHTML = P.map((x, i) => `<p>${["🥇", "🥈", "🥉"][i]} 🪙 ${fmt(x.moedas)} · 🧩 ${x.frag} fragmentos · 💖 ${x.waifus + (x.garantida ? 1 : 0)} waifus${x.garantida ? " (1 garantida Épica, Lendária ou Mística)" : ""}</p>`).join("")
    + `<p>4º ao ${rs.ate}º: 🪙 ${fmt(rs.moedas || 0)} · 🧩 ${rs.frag || 0} fragmentos</p><p style="color:var(--sub)">Vale para os dois rankings: PvP e Avanço.</p>`;
  const u = r.ultima, top = u && u[rankTipo];
  $("rkUltima").innerHTML = top && top.length ? `<b>🏅 Vencedores da semana passada:</b> ` + top.map((x) => `${["🥇", "🥈", "🥉"][x.pos - 1]} ${esc(x.nome)}`).join(" · ") : "";
}
document.querySelectorAll(".rkAbas button").forEach((b) => b.onclick = () => { rankTipo = b.dataset.rk; pintarRank(); });
async function carregarPvpLista() {
  const busca = $("pvpBusca").value.trim();
  const l = await api("pvp_lista", busca ? { busca } : {});
  const lista = Array.isArray(l) ? l : l.lista || l.dados || [];
  $("pvpLista").innerHTML = lista.length ? lista.map((x) => `<div class="rank">
    <div style="flex:1;min-width:0"><b>${esc(x.nome)}</b><small style="display:block;color:var(--sub)">${x.username ? "@" + esc(x.username) + " · " : ""}ID ${x.user_id}</small>
    <small style="display:block;color:var(--sub)">🏆 ${fmt(x.pontos)} pts · ⚡ ${fmt(x.poder)} · ${x.vitorias}V/${x.derrotas}D</small></div>
    <button class="lutar" data-id="${x.user_id}" ${pvpPode ? "" : "disabled"}>⚔️ Lutar</button></div>`).join("")
    : `<div class="vazio">${busca ? "Ninguém encontrado." : "Ainda não tem outros jogadores com equipe."}</div>`;
  $("pvpLista").querySelectorAll(".lutar").forEach((b) => b.onclick = async () => {
    $("pvpLista").querySelectorAll(".lutar").forEach((x) => (x.disabled = true)); b.textContent = "⏳";
    try { const r = await api("pvp_batalha", { oponente: b.dataset.id }); abrirPvp(r); }
    catch (e) { toast(erroMsg(e)); }
    carregarArena().catch(() => {});
  });
}
$("pvpBuscar").onclick = () => carregarPvpLista().catch(() => toast("Não deu para buscar agora."));
$("pvpBusca").onkeydown = (e) => { if (e.key === "Enter") $("pvpBuscar").click(); };

// ---------- 🛡️ Painel admin (Fase 8) — o servidor confere se é admin em cada ação ----------
let adm = { eco: null, album: null };
async function carregarAdmin() {
  const [eco, alb, mc] = await Promise.all([api("adm_economia"), api("adm_album"), api("mercado")]);
  adm.eco = eco; adm.album = alb;
  const linhas = (lst) => lst.map((m) => `<div class="rank" style="padding:6px 10px"><div style="flex:1">${esc(m.motivo)} <small style="color:var(--sub)">×${fmt(m.vezes)}</small></div>
    <small style="color:#3ecf6e">+${fmt(m.entrou)}</small>&nbsp;<small style="color:#ff6b6b">−${fmt(m.saiu)}</small></div>`).join("") || `<div class="vazio">Nada.</div>`;
  $("admEco").innerHTML = `<div class="tabela"><div><small>MOEDAS NO JOGO</small><b>${fmt(eco.total_moedas)}</b></div><div><small>JOGADORES</small><b>${fmt(eco.jogadores)}</b></div>
    <div><small>NO RPG</small><b>${fmt(eco.jogadores_rpg)}</b></div><div><small>BANIDOS</small><b>${fmt(eco.banidos)}</b></div></div>
    <details open style="margin-top:8px"><summary>Entradas e saídas — 24h</summary><div class="itens" style="margin-top:6px">${linhas(eco.por_motivo_24h)}</div></details>
    <details style="margin-top:6px"><summary>Entradas e saídas — 7 dias</summary><div class="itens" style="margin-top:6px">${linhas(eco.por_motivo_7d)}</div></details>`;
  const mostrarCfg = () => ($("admCfg").value = JSON.stringify(eco.configs[$("admCfgChave").value] || {}, null, 2));
  $("admCfgChave").onchange = mostrarCfg; mostrarCfg();
  // álbum
  const animes = [...new Set(alb.personagens.map((p) => p.anime))], sel = $("admAlbAnime"), atual = sel.value;
  sel.innerHTML = animes.map((a) => `<option value="${esc(a)}">${esc(nomeAnime(a))}</option>`).join("");
  if (animes.includes(atual)) sel.value = atual;
  sel.onchange = renderAdmAlbum; renderAdmAlbum();
  // mercado
  $("admMercado").innerHTML = mc.anuncios.length ? mc.anuncios.map((a) => `<div class="rank"><div style="flex:1"><b>${esc(a.nome)}</b>
    <small style="display:block;color:var(--sub)">👤 ${esc(a.vendedor_nome)} · 🪙 ${fmt(a.preco)}${a.com_itens ? " · com itens" : ""}</small></div>
    <button class="botao sec" data-rem="${a.id}" style="width:auto;margin:0;padding:6px 10px">Remover</button></div>`).join("") : `<div class="vazio">Nenhum anúncio ativo.</div>`;
  document.querySelectorAll("#admMercado [data-rem]").forEach((b) => b.onclick = async () => {
    if (!confirm("Remover esse anúncio? A personagem volta para o dono (a taxa não volta).")) return;
    try { await api("adm_mercado_remover", { anuncio: Number(b.dataset.rem) }); toast("Anúncio removido."); } catch (e) { toast(erroMsg(e)); }
    carregarAdmin();
  });
  // log
  const NOME_ACAO = { moedas: "💰 moedas", banir: "🚫 baniu", desbanir: "✅ desbaniu", config: "⚙️ regras", album_liberar: "📚 liberou", album_bloquear: "📚 bloqueou",
    mercado_remover: "🛒 removeu anúncio", pvp_resetar: "♻️ zerou PvP" };
  $("admLog").innerHTML = eco.log.length ? eco.log.map((l) => `<div class="rank" style="padding:6px 10px"><div style="flex:1">${NOME_ACAO[l.acao] || esc(l.acao)} ${l.alvo ? `<b>${esc(l.alvo)}</b>` : ""}
    ${l.acao === "moedas" ? `<small>(${l.dados.delta > 0 ? "+" : ""}${fmt(l.dados.delta)})</small>` : ""}<small style="display:block;color:var(--sub)">admin ${esc(String(l.admin))} · ${new Date(l.criado_em).toLocaleString("pt-BR")}</small></div></div>`).join("")
    : `<div class="vazio">Nenhuma ação ainda.</div>`;
}

function renderAdmAlbum() {
  const a = $("admAlbAnime").value;
  $("admAlbum").innerHTML = adm.album.personagens.filter((p) => p.anime === a).map((p) => `<div class="rank"><div style="flex:1"><b>${esc(p.nome)}</b>
    <small style="display:block;color:var(--sub)">${p.cartas} carta(s) · ${p.com_imagem} com imagem no app</small></div>
    <button class="botao ${p.liberada ? "sec" : ""}" data-alb="${esc(p.nome)}" data-lib="${p.liberada ? 0 : 1}" style="width:auto;margin:0;padding:6px 10px">${p.liberada ? "🔒 Bloquear" : "✅ Liberar"}</button></div>`).join("");
  document.querySelectorAll("#admAlbum [data-alb]").forEach((b) => b.onclick = async () => {
    const liberar = b.dataset.lib === "1", nome = b.dataset.alb;
    if (liberar && !confirm(`Liberar imagens de ${nome}?\n\nConfirme: ${nome} é ADULTA na obra original e as imagens não têm nudez.`)) return;
    try { await api("adm_album_liberar", { anime: a, nome, liberar }); toast(liberar ? `✅ ${nome} liberada. Reinicie o bot para enviar as imagens.` : `🔒 ${nome} bloqueada.`); }
    catch (e) { toast(erroMsg(e)); }
    carregarAdmin();
  });
}

$("admBuscar").onclick = async () => {
  const t = $("admBusca").value.trim(); if (!t) return;
  try {
    const r = await api("adm_buscar", { texto: t });
    $("admJogadores").innerHTML = r.jogadores.length ? r.jogadores.map((j) => `<div class="rank" data-j="${j.user_id}" style="cursor:pointer"><div style="flex:1"><b>${esc(j.nome || "Sem nome")}</b>${j.banido ? " 🚫" : ""}
      <small style="display:block;color:var(--sub)">ID ${j.user_id}</small></div><b>🪙 ${fmt(j.nekocoins)}</b></div>`).join("") : `<div class="vazio">Ninguém encontrado.</div>`;
    document.querySelectorAll("#admJogadores [data-j]").forEach((el) => el.onclick = () => fichaAdmin(Number(el.dataset.j)));
  } catch (e) { toast(erroMsg(e)); }
};

async function fichaAdmin(id) {
  let r; try { r = await api("adm_jogador", { alvo: id }); } catch (e) { return toast(erroMsg(e)); }
  const j = r.jogador;
  folha(`<h2>👤 ${esc(j.nome || "Sem nome")} ${r.ban ? "🚫" : ""}</h2><p style="color:var(--sub);font-size:13px">ID ${j.user_id}</p>
    <div class="tabela"><div><small>MOEDAS</small><b>${fmt(j.nekocoins)}</b></div><div><small>PERSONAGENS</small><b>${r.personagens}</b></div><div><small>ITENS</small><b>${r.equipamentos}</b></div>
      <div><small>FIGURINHAS</small><b>${fmt(r.figurinhas)}</b></div><div><small>FASE RPG</small><b>${r.rpg ? r.rpg.fase : "-"}</b></div><div><small>PVP</small><b>${r.pvp ? r.pvp.pontos : "-"}</b></div></div>
    ${r.ban ? `<div class="aviso">🚫 Banido: ${esc(r.ban.motivo || "sem motivo")}</div>` : ""}
    <h2 style="margin-top:12px">💰 Moedas</h2>
    <input id="aDelta" type="number" step="1" placeholder="Ex.: 500 para dar, -500 para tirar" style="width:100%;padding:10px;border-radius:12px;border:1px solid var(--borda);background:var(--card);color:inherit">
    <input id="aMotivo" placeholder="Motivo (aparece no extrato)" style="width:100%;margin-top:6px;padding:10px;border-radius:12px;border:1px solid var(--borda);background:var(--card);color:inherit">
    <button class="botao" id="aMoedas" style="margin-top:8px">Aplicar</button>
    <button class="botao sec" id="aBan" style="margin-top:12px">${r.ban ? "✅ Desbanir do jogo" : "🚫 Banir do jogo"}</button>
    <details style="margin-top:10px"><summary>Últimas transações</summary><div class="itens" style="margin-top:6px">${r.extrato.map((t) => `<div class="rank" style="padding:6px 10px"><div style="flex:1">${esc(t.motivo)}
      <small style="display:block;color:var(--sub)">${new Date(t.criado_em).toLocaleString("pt-BR")}</small></div><b>${t.delta > 0 ? "+" : ""}${fmt(t.delta)}</b></div>`).join("")}</div></details>
    <button class="botao sec" id="fecharFolha" style="margin-top:10px">Fechar</button>`);
  $("fecharFolha").onclick = fechar;
  $("aMoedas").onclick = async () => {
    const delta = Math.trunc(Number($("aDelta").value) || 0); if (!delta) return toast("Digite um valor.");
    if (!confirm(`${delta > 0 ? "Dar" : "Tirar"} 🪙 ${fmt(Math.abs(delta))} ${delta > 0 ? "para" : "de"} ${j.nome}?`)) return;
    try { const x = await api("adm_moedas", { alvo: id, delta, motivo: $("aMotivo").value }); toast(`Feito. Novo saldo: 🪙 ${fmt(x.saldo)}`); fichaAdmin(id); } catch (e) { toast(erroMsg(e)); }
  };
  $("aBan").onclick = async () => {
    const banir = !r.ban; let motivo = "";
    if (banir) { motivo = prompt(`Motivo do banimento de ${j.nome}:`) || ""; if (!confirm(`Banir ${j.nome} do jogo?`)) return; }
    try { await api("adm_banir", { alvo: id, banir, motivo }); toast(banir ? "🚫 Banido." : "✅ Desbanido."); fichaAdmin(id); } catch (e) { toast(erroMsg(e)); }
  };
}

$("admCfgSalvar").onclick = async () => {
  let valor; try { valor = JSON.parse($("admCfg").value); } catch { return toast("Texto inválido. Confira vírgulas e aspas."); }
  const chave = $("admCfgChave").value;
  if (!confirm(`Salvar as regras de "${chave}"? Vale na hora para todos os jogadores.`)) return;
  try { await api("adm_config", { chave, valor }); toast("💾 Regras salvas."); await carregarAdmin(); } catch (e) { toast(erroMsg(e)); }
};

$("admPvpReset").onclick = async () => {
  if (!confirm("Zerar o ranking PvP de TODOS os jogadores (volta para 1000 pontos)?")) return;
  if (!confirm("Tem certeza? Não dá para desfazer.")) return;
  try { const r = await api("adm_pvp_resetar"); toast(`♻️ Ranking zerado (${r.jogadores} jogadores).`); } catch (e) { toast(erroMsg(e)); }
  carregarAdmin();
};

// Aberto pelo botão do aviso do chefe no grupo (startapp=raid)
if (tg?.initDataUnsafe?.start_param === "raid") abrirAba("abaArena");
{ const sp = String(tg?.initDataUnsafe?.start_param || ""), m = /^duelo_(\d+)$/.exec(sp);
  if (m) abrirAba("abaArena").then(() => api("pvp_assistir", { duelo: Number(m[1]) }).then(abrirPvp).catch(() => toast("Esse duelo não está mais disponível."))); }
// Aberto pelo aviso de venda no grupo (startapp=mercado)
if (tg?.initDataUnsafe?.start_param === "mercado") abrirAba("abaLoja").then(() => setTimeout(() => $("mercLista")?.scrollIntoView({ behavior: "smooth", block: "start" }), 600));

// ---------- 🛍️ Venda de waifus do álbum: loja especial, venda rápida e anúncios ----------
let wl = null, wr = null, lojaSub = "geral";
const tempoRest = (iso) => { const m = Math.max(0, Math.round((new Date(iso) - Date.now()) / 6e4)); return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}` : `${m}min`; };
const wFoto = (img, r) => img ? `<img class="wfoto" src="${esc(img)}" alt="" loading="lazy" style="border:2px solid ${r.c}">` : `<div class="wfoto" style="border:2px solid ${r.c}">${r.e}</div>`;
async function abrirLojaSub(sub) {
  lojaSub = sub;
  document.querySelectorAll("#lojaMenu button").forEach((b) => b.classList.toggle("on", b.dataset.lm === sub));
  for (const [k, id] of [["geral", "lmGeral"], ["especial", "lmEspecial"], ["rapida", "lmRapida"], ["vender", "lmVender"]]) $(id).classList.toggle("esconder", k !== sub);
  try {
    if (sub === "especial") { wl = await api("wl_listar"); renderEspecial(); }
    else if (sub === "rapida" || sub === "vender") { [wr, wl] = await Promise.all([api("wl_repetidas"), api("wl_listar")]); sub === "rapida" ? renderRapida() : renderVender(); }
    $("lojaSaldo").textContent = (wl || wr) ? `💰 Seu saldo: ${fmt((wl || wr).saldo)} NekoCoins` : "";
  } catch (e) { toast("Não deu para carregar agora."); }
}
document.querySelectorAll("#lojaMenu button").forEach((b) => b.onclick = () => abrirLojaSub(b.dataset.lm));

function renderEspecial() {
  const of = wl.ofertas, selA = $("wlAnime"), selR = $("wlRar"), keepA = selA.value, keepR = selR.value;
  selA.innerHTML = `<option value="">Todos os álbuns</option>` + [...new Set(of.map((o) => o.anime))].sort().map((a) => `<option value="${esc(a)}">${esc(nomeAnime(a))}</option>`).join("");
  selR.innerHTML = `<option value="">Todas raridades</option>` + Object.keys(RAR_BOT).map((k) => `<option value="${k}">${RAR_BOT[k].e} ${esc(RAR_BOT[k].n)}</option>`).join("");
  selA.value = keepA; selR.value = keepR; if (selA.value !== keepA) selA.value = "";
  selA.onchange = selR.onchange = $("wlOrdem").onchange = pintarEspecial;
  pintarEspecial();
}
function pintarEspecial() {
  const fa = $("wlAnime").value, fr = $("wlRar").value, ord = $("wlOrdem").value;
  let l = wl.ofertas.filter((o) => (!fa || o.anime === fa) && (!fr || o.raridade === fr) && (ord !== "meus" || o.meu));
  if (ord === "barato") l = [...l].sort((a, b) => a.preco - b.preco); else if (ord === "caro") l = [...l].sort((a, b) => b.preco - a.preco);
  $("wlLista").innerHTML = l.length ? l.map((o) => {
    const r = rb(o.raridade);
    const bt = o.meu ? `<button class="botao sec" data-wc="${o.id}">Cancelar</button>` : `<button class="botao" data-wb="${o.id}">🪙 ${fmt(o.preco)}</button>`;
    return `<div class="oferta" id="of${o.id}" style="border-left:4px solid ${r.c}">${wFoto(o.img, r)}<div style="flex:1;min-width:0"><b>${esc(o.nome)}</b>
      <small style="display:block;color:var(--sub)">${r.e} ${esc(r.n)} · nº ${o.carta} · ${esc(nomeAnime(o.anime))}</small>
      <small style="display:block;color:var(--sub)">x${o.qtd} · 👤 ${esc(o.vendedor)} · ⏳ ${tempoRest(o.expira_em)}${o.tenho ? " · ✅ você já tem" : " · 🆕 nova p/ você"}${o.meu ? ` · 🪙 ${fmt(o.preco)}` : ""}</small></div>${bt}</div>`;
  }).join("") : `<div class="vazio">${ord === "meus" ? "Você não tem anúncios." : "Nenhuma waifu à venda com esse filtro."}</div>`;
  document.querySelectorAll("#wlLista [data-wb]").forEach((b) => b.onclick = () => comprarWaifu(Number(b.dataset.wb)));
  document.querySelectorAll("#wlLista [data-wc]").forEach((b) => b.onclick = () => cancelarWaifu(Number(b.dataset.wc)));
}
async function comprarWaifu(id) {
  const o = wl.ofertas.find((x) => x.id === id); if (!o) return;
  if (!confirm(`Comprar 1x ${o.nome} (${rb(o.raridade).n}) por 🪙 ${fmt(o.preco)}?`)) return;
  try { const r = await api("wl_comprar", { anuncio: id, wqtd: 1 }); toast(`🎉 ${r.nome} agora é sua!${r.nova ? " (nova no álbum)" : ""}`); tg?.HapticFeedback?.notificationOccurred?.("success"); }
  catch (e) { toast(erroMsg(e)); }
  await abrirLojaSub("especial");
}
async function cancelarWaifu(id) {
  if (!confirm("Cancelar o anúncio? As waifus voltam para você.")) return;
  try { await api("wl_cancelar", { anuncio: id }); toast("Anúncio cancelado. As waifus voltaram."); } catch (e) { toast(erroMsg(e)); }
  await abrirLojaSub(lojaSub);
}

function renderRapida() {
  const l = wr.lista, sel = $("wrAnime")?.value || "";
  const animes = [...new Set(l.map((c) => c.anime))].sort();
  $("wrCard").innerHTML = `<h2>⚡ Venda rápida <span class="ao-vivo">o bot compra na hora</span></h2>
    <div class="bonus">${Object.entries(wr.precos).map(([k, v]) => `<span>${rb(k).e} ${v}</span>`).join("")}</div>
    <p style="color:var(--sub);font-size:13px;margin:8px 0">Só repetidas: você sempre fica com 1 de cada. Para ganhar mais, anuncie em 💸 Vender p/ jogadores.</p>
    ${l.length ? `<div class="filtros"><select id="wrAnime"><option value="">Todos os álbuns</option>${animes.map((a) => `<option value="${esc(a)}">${esc(nomeAnime(a))}</option>`).join("")}</select></div>
    <button class="botao" id="wrTudo" style="margin:10px 0"></button><div class="itens" id="wrLista"></div>` : `<div class="vazio">Você não tem repetidas.</div>`}`;
  if (!l.length) return;
  $("wrAnime").value = animes.includes(sel) ? sel : "";
  $("wrAnime").onchange = pintarRapida; pintarRapida();
}
function pintarRapida() {
  const a = $("wrAnime").value, l = wr.lista.filter((c) => !a || c.anime === a);
  const tot = l.reduce((t, c) => t + c.extra * c.preco_rapido, 0), qt = l.reduce((t, c) => t + c.extra, 0);
  $("wrTudo").textContent = `⚡ Vender ${qt} repetida(s) por 🪙 ${fmt(tot)}`;
  $("wrTudo").onclick = () => venderRapido(a || null, null, qt, tot);
  $("wrLista").innerHTML = l.map((c) => { const r = rb(c.raridade);
    return `<div class="oferta" style="border-left:4px solid ${r.c}">${wFoto(c.img, r)}<div style="flex:1;min-width:0"><b>${esc(c.nome)}</b>
      <small style="display:block;color:var(--sub)">${r.e} nº ${c.carta} · ${esc(nomeAnime(c.anime))} · ${c.extra} repetida(s)</small></div>
      <button class="botao" data-wk="${esc(c.anime)}|${c.carta}">🪙 ${fmt(c.extra * c.preco_rapido)}</button></div>`; }).join("");
  document.querySelectorAll("#wrLista [data-wk]").forEach((b) => b.onclick = () => { const [an, ca] = b.dataset.wk.split("|"); const c = wr.lista.find((x) => x.anime === an && x.carta == ca); venderRapido(an, Number(ca), c.extra, c.extra * c.preco_rapido); });
}
async function venderRapido(anime, carta, qt, tot) {
  if (!qt || !confirm(`Vender ${qt} repetida(s) por 🪙 ${fmt(tot)}? Você fica com 1 de cada.`)) return;
  try { const r = await api("wl_rapida", { anime, carta }); toast(`⚡ Vendeu ${r.qtd} por 🪙 ${fmt(r.total)}!`); tg?.HapticFeedback?.notificationOccurred?.("success"); }
  catch (e) { toast(erroMsg(e)); }
  await abrirLojaSub("rapida");
}

function renderVender() {
  const l = wr.lista, meus = wl.ofertas.filter((o) => o.meu);
  $("wvCard").innerHTML = `<h2>💸 Vender para jogadores <span class="ao-vivo">${wr.meus_anuncios}/${wr.max_anuncios} anúncios</span></h2>
    <p style="color:var(--sub);font-size:13px;margin:0 0 8px">Você escolhe o preço. Só repetidas (fica 1 de cada). O anúncio dura ${wr.horas}h na 🛍️ Loja especial e aparece no grupo. Se ninguém comprar, volta para você.</p>
    <div class="itens" id="wvLista">${l.length ? l.map((c) => { const r = rb(c.raridade);
      return `<div class="oferta" style="border-left:4px solid ${r.c}">${wFoto(c.img, r)}<div style="flex:1;min-width:0"><b>${esc(c.nome)}</b>
        <small style="display:block;color:var(--sub)">${r.e} nº ${c.carta} · ${esc(nomeAnime(c.anime))} · ${c.extra} repetida(s)</small></div>
        <button class="botao" data-wa="${esc(c.anime)}|${c.carta}">💸 Anunciar</button></div>`; }).join("") : `<div class="vazio">Você não tem repetidas para vender.</div>`}</div>
    ${meus.length ? `<h2 style="margin-top:14px">📌 Meus anúncios</h2><div class="itens">${meus.map((o) => { const r = rb(o.raridade);
      return `<div class="oferta" style="border-left:4px solid ${r.c}">${wFoto(o.img, r)}<div style="flex:1;min-width:0"><b>${esc(o.nome)}</b> x${o.qtd}
        <small style="display:block;color:var(--sub)">🪙 ${fmt(o.preco)} cada · ⏳ ${tempoRest(o.expira_em)}</small></div><button class="botao sec" data-wc="${o.id}">Cancelar</button></div>`; }).join("")}</div>` : ""}`;
  document.querySelectorAll("#wvCard [data-wa]").forEach((b) => b.onclick = () => { const [an, ca] = b.dataset.wa.split("|"); anunciarWaifu(wr.lista.find((x) => x.anime === an && x.carta == ca)); });
  document.querySelectorAll("#wvCard [data-wc]").forEach((b) => b.onclick = () => cancelarWaifu(Number(b.dataset.wc)));
}
function anunciarWaifu(c) {
  const r = rb(c.raridade);
  folha(`<h2>💸 Anunciar ${esc(c.nome)}</h2>
    <div class="oferta" style="border-left:4px solid ${r.c};margin-bottom:10px">${wFoto(c.img, r)}<div><b>${r.e} ${esc(r.n)}</b><small style="display:block;color:var(--sub)">nº ${c.carta} · você tem ${c.extra} repetida(s)</small></div></div>
    <label style="display:block;margin:6px 0 4px;font-weight:800">Quantas?</label>
    <input id="wvQtd" type="number" min="1" max="${c.extra}" value="1" inputmode="numeric" style="width:100%;padding:12px;border-radius:12px;border:1px solid var(--borda);background:var(--card);color:inherit;font-size:16px">
    <label style="display:block;margin:10px 0 4px;font-weight:800">Preço de cada (NekoCoins)</label>
    <input id="wvPreco" type="number" min="1" step="1" inputmode="numeric" placeholder="Ex.: 500" style="width:100%;padding:12px;border-radius:12px;border:1px solid var(--borda);background:var(--card);color:inherit;font-size:16px">
    <div class="aviso" style="margin-top:10px">Fica ${wr.horas}h na loja. Sem compra, volta para você. Venda rápida paga só 🪙 ${c.preco_rapido}.</div>
    <button class="botao" id="wvOk" style="margin-top:10px">Anunciar</button><button class="botao sec" id="wvVolta" style="margin-top:8px">Voltar</button>`);
  $("wvVolta").onclick = fechar;
  $("wvOk").onclick = async () => {
    const q = Math.floor(Number($("wvQtd").value) || 0), p = Math.floor(Number($("wvPreco").value) || 0);
    if (q < 1 || q > c.extra) return toast(`Quantidade de 1 a ${c.extra}.`);
    if (p < 1) return toast("Digite o preço.");
    if (!confirm(`Anunciar ${q}x ${c.nome} por 🪙 ${fmt(p)} cada?`)) return;
    $("wvOk").disabled = true;
    try { await api("wl_anunciar", { anime: c.anime, carta: c.carta, wqtd: q, wpreco: p }); toast("💸 Anunciada! O aviso vai pro grupo."); fechar(); await abrirLojaSub("vender"); }
    catch (e) { toast(erroMsg(e)); $("wvOk").disabled = false; }
  };
}

// Atalhos vindos dos botões do bot: startapp=perfil|saldo|album|repetidas|pacotes|loja|wloja|vender|rapida|rank
{ const sp = String(tg?.initDataUnsafe?.start_param || "");
  const alvo = { perfil: ["abaPerfil"], saldo: ["abaPerfil"], album: ["abaAlbum"], repetidas: ["abaAlbum"], pacotes: ["abaLoja", "geral"], loja: ["abaLoja", "especial"],
    wloja: ["abaLoja", "especial"], vender: ["abaLoja", "vender"], rapida: ["abaLoja", "rapida"], rank: ["abaArena"] }[sp.replace(/_\d+$/, "")];
  if (alvo) abrirAba(alvo[0]).then(() => alvo[1] && abrirLojaSub(alvo[1])).then(() => { const m = /^wloja_(\d+)$/.exec(sp);
    if (m) setTimeout(() => { const el = $("of" + m[1]); el?.scrollIntoView({ behavior: "smooth", block: "center" }); if (el) el.style.outline = "2px solid var(--ouro)"; }, 500); }); }
