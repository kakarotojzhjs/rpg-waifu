// ⚔️ Batalha automática: o servidor simula e decide; aqui só tocamos a animação dos eventos.
const $ = (id) => document.getElementById(id);
const tg = window.Telegram?.WebApp;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const ALTURA = 128;                                   // altura da personagem parada (px)
// posição dos PÉS de cada posição da formação (x em % do palco, y em px do chão) e escala de profundidade
const POS = { 1: [0.42, 14, 1], 2: [0.34, 70, 0.88], 3: [0.25, 40, 0.94], 4: [0.12, 14, 1], 5: [0.06, 70, 0.88] };
const CORPO_A_CORPO = ["guerreiro", "assassino", "guardiao"];
const COR_EL = { fogo: "#ff7a3d", gelo: "#9fe6ff", vento: "#8ff0b0", terra: "#d9a25e", raio: "#ffe14d", agua: "#4fb0ff", luz: "#fff3b0", trevas: "#b07cff" };
const VEL = { caminhada: 170, ataque: 170, habilidade: 230, dano: 190 };
let rodando = false;
const ST_TXT = { veneno: "☠️ Veneno", atordoado: "💫 Atordoado", fraco: "⬇️ Fraco", queimar: "🔥 Queimando", congelado: "❄️ Congelado" };
// Suprema: tela escurece, nome aparece e um clarão grande cobre o palco
async function suprema(palco, h, nome, emAliados) {
  const cor = COR_EL[h.p.elemento] || "#fff";
  const o = document.createElement("div"); o.className = "supremo"; o.style.setProperty("--cor", cor);
  o.innerHTML = `<b>✨ ${nome || "Suprema"}</b><small>${h.p.nome}</small>`; palco.append(o);
  tg?.HapticFeedback?.impactOccurred?.("heavy");
  const base = `supremas/${h.p.base_id}/`;
  for (let n = 1; n <= 6; n++) new Image().src = base + n + ".webp";   // pré-carrega durante o nome
  await espera(800); o.querySelector("b").style.opacity = 0; o.querySelector("small").style.opacity = 0;
  const fx = document.createElement("img"); fx.className = "supfx"; fx.style.left = emAliados ? "28%" : "70%"; o.append(fx);
  for (let n = 1; n <= 6; n++) { fx.src = base + n + ".webp"; if (n === 3) tg?.HapticFeedback?.impactOccurred?.("heavy"); await espera(n === 3 ? 260 : 150); }
  o.classList.add("explode"); await espera(300); o.remove();
}
const posDe = (x) => x.img !== undefined && x.slug ? [x.el.offsetLeft + 40, 130] : [xPes(x.el) - 10, POS[x.pos][1] + ALTURA];
// Monstros: quadros 1=parado, 2..(n-2)=ataque, n-1=dano, n=morte (arquivos com parado em 150px de altura)
const quadroMob = (m, n) => `monstros/${m.slug}/${n}.webp?v=2`;
function mostrarQuadro(m, n) { m.img.src = quadroMob(m, n); }
async function ataqueMob(m) { for (let n = 2; n <= m.quadros - 2; n++) { mostrarQuadro(m, n); await espera(150); } }

// Carrega o quadro e descobre onde estão os pés (centro da tinta na parte de baixo) para alinhar sem "pular"
const tela = document.createElement("canvas");
function carregarQuadro(src) {
  return new Promise((ok) => {
    const i = new Image();
    i.onload = () => {
      let pe = i.naturalWidth / 2;
      try {
        const w = i.naturalWidth, h = i.naturalHeight, faixa = Math.max(4, Math.round(h * 0.1));
        tela.width = w; tela.height = faixa; const c = tela.getContext("2d", { willReadFrequently: true });
        c.clearRect(0, 0, w, faixa); c.drawImage(i, 0, h - faixa, w, faixa, 0, 0, w, faixa);
        const d = c.getImageData(0, 0, w, faixa).data; let soma = 0, n = 0;
        for (let y = 0; y < faixa; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 60) { soma += x; n++; }
        if (n) pe = soma / n;
      } catch { /* sem leitura: usa o meio */ }
      ok({ src, w: i.naturalWidth, h: i.naturalHeight, pe, img: i });
    };
    i.onerror = () => ok(null); i.src = src;
  });
}

async function montarHerois(estado) {
  const f = estado.forms.find((x) => x.ativa) || estado.forms[0];
  if (!f) return [];
  const lista = [];
  for (const [pos, id] of Object.entries(f.posicoes || {})) {
    const p = estado.pers.find((x) => x.id == id); if (!p) continue;
    const h = { p, pos: Number(pos), hpMax: p.atributos.hp, hp: p.atributos.hp, quadros: null, ataques: 0 };
    await carregarSprites(h);
    lista.push(h);
  }
  return lista.sort((a, b) => POS[b.pos][1] - POS[a.pos][1]);   // quem está atrás desenha primeiro
}

async function carregarSprites(h) {
    const p = h.p;
    if (p.imagem_url) {
      const base = p.imagem_url.replace(/carta\.webp$/, "quadros/");
      try {
        const anim = await (await fetch(base + "anim.json")).json(); const q = {};
        await Promise.all(Object.entries(anim).map(async ([nome, n]) => {
          q[nome] = (await Promise.all(Array.from({ length: n }, (_, i) => carregarQuadro(`${base}${nome}_${i + 1}.png`)))).filter(Boolean);
        }));
        if (q.parada?.length) { h.quadros = q; h.escala = (ALTURA * POS[h.pos][2]) / q.parada[0].h; }
        const ef = p.imagem_url.replace(/carta\.webp$/, "efeitos/");
        const info = await fetch(ef + "efeitos.json").then((r) => r.ok ? r.json() : []).catch(() => []);
        const lista = Array.isArray(info) ? info : info.lista || [];
        h.modo = Array.isArray(info) ? null : info.modo;
        h.efeitos = {}; for (const n of lista) h.efeitos[n] = ef + n + ".png";
      } catch { /* sem quadros */ }
    }
}

function desenharHeroi(h, palco) {
  const [px, py] = POS[h.pos];
  const el = document.createElement("div"); el.className = "heroi";
  el.style.left = `${(h.flip ? 1 - px : px) * 100}%`; el.style.bottom = `${py}px`; el.style.zIndex = 100 - py;
  if (h.quadros) { const img = document.createElement("canvas"); img.className = "spr-h"; el.append(img); h.img = img; }
  else { const b = document.createElement("div"); b.className = "bola"; b.textContent = h.p.nome[0]; b.style.background = COR_EL[h.p.elemento] || "#9b6bff"; el.append(b); h.bola = b; }
  const vida = document.createElement("div"); vida.className = "vida"; vida.innerHTML = "<i></i>"; el.append(vida);
  if (h.sup) { const en = document.createElement("div"); en.className = "energia"; en.innerHTML = "<i></i>"; el.append(en); h.en = en.firstChild; h.en.style.width = (h.en0 || 0) + "%"; }
  h.el = el; h.vida = vida.firstChild; palco.append(el);
  quadro(h, "parada", 0);
}

// Mostra um quadro com os pés sempre no mesmo ponto
function quadro(h, anim, i) {
  if (!h.img) return;
  const lista = h.quadros[anim]?.length ? h.quadros[anim] : h.quadros.parada; const q = lista[Math.min(i, lista.length - 1)];
  if (h.img.width !== q.w || h.img.height !== q.h) { h.img.width = q.w; h.img.height = q.h; }
  const c = h.img.getContext("2d"); c.clearRect(0, 0, q.w, q.h); c.drawImage(q.img, 0, 0);   // canvas: troca de quadro sem piscar
  h.img.style.height = q.h * h.escala + "px"; h.img.style.left = -q.pe * h.escala + "px";
  if (h.flip) { h.img.style.transformOrigin = `${q.pe * h.escala}px 50%`; h.img.style.transform = "scaleX(-1)"; }
}
async function tocar(h, anim, ms, aoChegarNoFim) {
  if (!h.img) {
    h.bola.classList.add(anim === "dano" ? "treme" : "pula"); await espera(ms * 2); aoChegarNoFim?.(); await espera(ms); h.bola.className = "bola"; return;
  }
  const n = h.quadros[anim]?.length || 1;
  for (let i = 0; i < n; i++) { quadro(h, anim, i); if (i === n - 1) aoChegarNoFim?.(); await espera(ms); }
  await espera(ms * 0.6);
}
const parado = (h) => quadro(h, "parada", 0);
const xPes = (el) => el.offsetLeft + (el.style.transform ? new DOMMatrix(getComputedStyle(el).transform).m41 : 0);

function numero(palco, x, y, texto, cls) {
  const n = document.createElement("div"); n.className = "num " + cls; n.textContent = texto;
  n.style.left = x + "px"; n.style.bottom = y + "px"; palco.append(n); setTimeout(() => n.remove(), 1100);
}
function projetil(palco, de, para, y, cor, grande, img) {
  return new Promise((ok) => {
    const b = document.createElement(img ? "img" : "div"); b.className = img ? "tiro-img" + (grande ? " grande" : "") : "tiro" + (grande ? " grande" : "");
    if (img) b.src = img;
    b.style.setProperty("--c", cor); b.style.left = de + "px"; b.style.bottom = y + "px"; palco.append(b);
    requestAnimationFrame(() => requestAnimationFrame(() => { b.style.transform = `translateX(${para - de}px)`; }));
    setTimeout(() => { b.remove(); ok(); }, 400);
  });
}
function impacto(palco, x, y, cor, img, grande) {
  if (img) {
    const e = document.createElement("img"); e.src = img; e.className = "efeito" + (grande ? " grande" : "");
    e.style.left = x + "px"; e.style.bottom = (y - 30) + "px"; palco.append(e); setTimeout(() => e.remove(), 700); return;
  }
  const e = document.createElement("div"); e.className = "impacto"; e.style.setProperty("--c", cor);
  e.style.left = x + "px"; e.style.bottom = y + "px"; palco.append(e); setTimeout(() => e.remove(), 450);
}

function efeitoEpico(palco, img, x, modo) {
  return new Promise((ok) => {
    const e = document.createElement("img"); e.src = img; e.className = "epico " + modo;
    e.style.left = x + "px"; palco.append(e);
    setTimeout(ok, modo === "cai" ? 520 : 420); setTimeout(() => e.remove(), 1100);
  });
}

async function andar(herois, palco, ms) {
  palco.classList.add("andando"); const fim = Date.now() + ms; let i = 0;
  while (Date.now() < fim && rodando) {
    herois.forEach((h) => { quadro(h, "caminhada", i % 4); h.el.classList.toggle("passo", i % 2 === 0); });
    i++; await espera(VEL.caminhada);
  }
  palco.classList.remove("andando"); herois.forEach((h) => { h.el.classList.remove("passo"); parado(h); });
}

async function atacar(h, mob, m, palco, herois) {
  h.ataques++;
  const especial = h.ataques % 3 === 0, cor = COR_EL[h.p.elemento] || "#fff";
  // os quadros de "habilidade" do GPT vêm com efeito grudado; usamos o ataque + efeito feito no código
  const anim = "ataque", ms = especial ? VEL.habilidade : VEL.ataque;
  if (especial) { h.el.classList.add("carrega"); setTimeout(() => h.el.classList.remove("carrega"), 900); }
  const alvoX = m.offsetLeft + 30, meuX = xPes(h.el);
  const modo = h.modo || (h.p.classe === "curandeiro" ? "cura" : CORPO_A_CORPO.includes(h.p.classe) ? "surge" : "voa");
  if (especial && modo === "cura") {
    await tocar(h, anim, ms, () => {
      const valor = Math.round(h.p.atributos.atk * 2.2);
      herois.forEach((a) => {
        a.hp = Math.min(a.hpMax, a.hp + valor); a.vida.style.width = (a.hp / a.hpMax * 100) + "%";
        impacto(palco, xPes(a.el), POS[a.pos][1] + 40, "#7dffb0", h.efeitos?.habilidade); numero(palco, xPes(a.el) - 14, POS[a.pos][1] + ALTURA, "+" + valor, "cura");
      });
    });
    parado(h); return;
  }
  const golpe = () => {
    const crit = Math.random() < h.p.atributos.crit_taxa;
    const dano = Math.round(h.p.atributos.atk * (especial ? 1.7 : 1) * (0.9 + Math.random() * 0.2) * (crit ? h.p.atributos.crit_dano : 1));
    mob.hp = Math.max(0, mob.hp - dano); m.querySelector(".mobvida i").style.width = (mob.hp / mob.hpMax * 100) + "%";
    m.classList.remove("apanha"); void m.offsetWidth; m.classList.add("apanha"); setTimeout(() => m.classList.remove("apanha"), 260);
    const ef = h.efeitos || {}; impacto(palco, alvoX + 25, 40, cor, especial ? (ef.habilidade || ef.impacto) : ef.impacto, especial); numero(palco, alvoX, 130, (crit ? "💥 " : "") + dano, crit ? "crit" : "dano");
    tg?.HapticFeedback?.impactOccurred?.(crit ? "medium" : "light");
  };
  if (especial && h.efeitos?.habilidade && (modo === "cai" || modo === "surge")) {
    // habilidade épica: cai do céu ou surge em cima do inimigo
    h.el.classList.add("carrega"); await tocar(h, "ataque", ms);
    await efeitoEpico(palco, h.efeitos.habilidade, alvoX + 25, modo);
    golpe(); parado(h); return;
  }
  if (CORPO_A_CORPO.includes(h.p.classe)) {
    // corre até o inimigo, bate e volta
    const dist = Math.max(0, alvoX - meuX - 50);
    h.el.style.transition = "transform .28s ease-in"; h.el.style.transform = `translateX(${dist}px)`; h.el.style.zIndex = 150;
    await espera(290);
    await tocar(h, anim, ms, golpe);
    h.el.style.transition = "transform .3s ease-out"; h.el.style.transform = "";
    await espera(310); h.el.style.zIndex = 100 - POS[h.pos][1];
  } else {
    // à distância: anima e solta um projétil que voa até o inimigo
    await tocar(h, anim, ms, () => {});
    await projetil(palco, meuX + 30, alvoX + 20, POS[h.pos][1] + ALTURA * 0.45, cor, especial, especial ? (h.efeitos?.habilidade || h.efeitos?.projetil) : h.efeitos?.projetil);
    golpe();
  }
  parado(h);
}

const api = (acao, extra) => window.chamarApi(acao, extra);
const NOME_ERRO = { espere: "", sem_equipe: "Escolha uma equipe em uso primeiro.", estagio_bloqueado: "" };
let modoFarm = false, derrotasSeguidas = 0, vitoriasFarm = 0;

function desenharMob(palco, m, i, total) {
  const el = document.createElement("div"); el.className = "mob entra" + (m.chefe ? " chefe" : "");
  const L = [[1, 0], [19, 0], [37, 0], [10, 72], [28, 72]][i] || [3 + i * 15, 0];   // 5 monstros: 3 na frente, 2 atrás
  el.style.right = `${L[0]}%`; el.style.bottom = `${10 + L[1]}px`; el.style.zIndex = L[1] ? 40 - i : 60 - i;
  const esc = (m.chefe ? 150 : 88) / 150;
  el.innerHTML = `<div class="vida mobvida"><i></i></div><img class="spr" alt=""><small>${m.nome}</small>`;
  const img = el.querySelector("img"); img.onload = () => { img.style.height = img.naturalHeight * esc + "px"; };
  for (let n = 2; n <= m.quadros; n++) new Image().src = quadroMob(m, n);   // pré-carrega
  palco.append(el); const x = { ...m, el, img, hpMax: m.hp, vida: el.querySelector(".mobvida i") }; mostrarQuadro(x, 1); return x;
}
function setVida(x, hp) {
  x.hp = hp; x.vida.style.width = Math.max(0, hp / x.hpMax * 100) + "%";
  if (!x.slug) return;   // daqui pra baixo só monstros
  if (hp <= 0) { mostrarQuadro(x, x.quadros); setTimeout(() => x.el.classList.add("morre"), 350); }
  else { mostrarQuadro(x, x.quadros - 1); clearTimeout(x.tv); x.tv = setTimeout(() => x.hp > 0 && mostrarQuadro(x, 1), 260); }
}

async function golpearMob(h, mob, palco, especial, valor, crit) {
  const alvoX = mob.el.offsetLeft + 40, meuX = xPes(h.el), cor = COR_EL[h.p.elemento] || "#fff", ef = h.efeitos || {};
  const modo = h.modo || (CORPO_A_CORPO.includes(h.p.classe) ? "surge" : "voa");
  const dano = () => { mob.el.classList.remove("apanha"); void mob.el.offsetWidth; mob.el.classList.add("apanha");
    impacto(palco, alvoX + 15, 40, cor, especial ? (ef.habilidade || ef.impacto) : ef.impacto, especial);
    numero(palco, alvoX, 130, (crit ? "💥 " : "") + valor, crit ? "crit" : "dano"); tg?.HapticFeedback?.impactOccurred?.(crit ? "medium" : "light"); };
  if (especial && ef.habilidade && (modo === "cai" || modo === "surge")) { h.el.classList.add("carrega"); await tocar(h, "ataque", VEL.habilidade); h.el.classList.remove("carrega"); await efeitoEpico(palco, ef.habilidade, alvoX + 15, modo); dano(); return; }
  if (CORPO_A_CORPO.includes(h.p.classe)) {
    const dist = Math.max(0, alvoX - meuX - 50);
    h.el.style.transition = "transform .25s ease-in"; h.el.style.transform = `translateX(${dist}px)`; h.el.style.zIndex = 150; await espera(260);
    await tocar(h, "ataque", VEL.ataque, dano);
    h.el.style.transition = "transform .28s ease-out"; h.el.style.transform = ""; await espera(290); h.el.style.zIndex = 100 - POS[h.pos][1];
  } else {
    await tocar(h, "ataque", VEL.ataque, () => {});
    await projetil(palco, meuX + 30, alvoX, POS[h.pos][1] + ALTURA * 0.45, cor, especial, especial ? (ef.habilidade || ef.projetil) : ef.projetil);
    dano();
  }
}

async function tocarEvento(e, H, M, palco) {
  if (e.t === "veneno" || e.t === "preso") {   // status (heroínas e monstros)
    const a = H[e.alvo] || M[e.alvo]; if (!a || a.hp <= 0) return;
    const [nx, ny] = posDe(a);
    if (e.t === "preso") { numero(palco, nx - 4, ny, "💫", "levou"); await espera(350); return; }
    numero(palco, nx, ny, (a.slug ? "🔥-" : "☠️-") + e.dano, a.slug ? "dano" : "levou"); setVida(a, e.hp);
    if (a.slug) { await espera(300); return; }
    if (e.hp <= 0) { await tocar(a, "morte", 160); a.el.classList.add("caida"); } else await espera(300);
    return;
  }
  { const q = H[e.de]; if (q?.en && e.en != null) q.en.style.width = e.en + "%"; }
  if (e.sup && H[e.de]) { H[e.de].en.parentNode.classList.remove("cheia"); await suprema(palco, H[e.de], e.nome, e.t === "cura" || e.t === "buff" || e.t === "escudo");
    const hs = H[e.de], gs = e.golpes || (e.alvo ? [{ alvo: e.alvo, dano: e.dano, crit: e.crit, hp: e.hp, st: e.st, dreno: e.dreno, hpDe: e.hpDe }] : []);
    if (e.t === "escudo" || e.t === "buff") Object.values(H).forEach((a) => a.hp > 0 && numero(palco, xPes(a.el) - 14, POS[a.pos][1] + ALTURA, e.t === "escudo" ? "🛡️" : "⬆️ ATQ", "cura"));
    for (const g of gs) { const mob = M[g.alvo]; if (!mob) continue;
      mob.el.classList.remove("apanha"); void mob.el.offsetWidth; mob.el.classList.add("apanha");
      const mx = mob.el.offsetLeft + mob.el.offsetWidth / 2 - 30, my = 120 + (mob.el.offsetTop < 200 ? 40 : 0);
      numero(palco, mx, my, "💥" + g.dano, "crit sup"); setVida(mob, g.hp);
      if (g.st) numero(palco, mx + 10, my - 26, ST_TXT[g.st].split(" ")[0], "dano");
      if (g.dreno) { setVida(hs, g.hpDe); numero(palco, xPes(hs.el) - 14, POS[hs.pos][1] + ALTURA, "+" + g.dreno, "cura"); } }
    if (gs.length) { await espera(500); return; }
  }
  const h = H[e.de], m = M[e.de];
  if (m) {   // inimigo ataca
    const alvo = H[e.alvo]; if (!alvo) return;
    const dist = xPes(alvo.el) + 40 - m.el.offsetLeft;
    m.el.style.transition = "transform .28s ease-in"; m.el.style.transform = `translateX(${dist}px) translateY(-30px)`; await espera(280);
    m.el.style.transform = `translateX(${dist}px)`; await ataqueMob(m);
    impacto(palco, xPes(alvo.el), POS[alvo.pos][1] + 40, e.crit ? "#ffe14d" : "#ff5a5a");
    numero(palco, xPes(alvo.el) - 10, POS[alvo.pos][1] + ALTURA, (e.crit ? "💥 -" : "-") + e.dano, e.crit ? "crit" : "levou"); setVida(alvo, e.hp);
    if (e.st) numero(palco, xPes(alvo.el) - 20, POS[alvo.pos][1] + ALTURA + 26, ST_TXT[e.st], "levou");
    m.el.style.transition = "transform .32s ease-out"; m.el.style.transform = ""; mostrarQuadro(m, 1);
    if (e.hp <= 0) { await tocar(alvo, "morte", 160); alvo.el.classList.add("caida"); } else { await tocar(alvo, "dano", VEL.dano); parado(alvo); }
    await espera(150); return;
  }
  if (!h || h.hp <= 0) return;
  if (e.t === "cura") {
    h.el.classList.add("carrega"); await tocar(h, "ataque", VEL.habilidade); h.el.classList.remove("carrega");
    for (const c of e.alvos) { const a = H[c.alvo]; if (!a) continue; setVida(a, c.hp); impacto(palco, xPes(a.el), POS[a.pos][1] + 40, "#7dffb0", h.efeitos?.habilidade); numero(palco, xPes(a.el) - 14, POS[a.pos][1] + ALTURA, "+" + c.cura, "cura"); }
    parado(h); return;
  }
  const golpes = e.golpes || [{ alvo: e.alvo, dano: e.dano, crit: e.crit, hp: e.hp }];
  const especial = e.t !== "atk";
  if (e.t === "escudo" || e.t === "buff") Object.values(H).forEach((a) => a.hp > 0 && numero(palco, xPes(a.el) - 14, POS[a.pos][1] + ALTURA, e.t === "escudo" ? "🛡️" : "⬆️ ATQ", "cura"));
  for (let i = 0; i < golpes.length; i++) {
    const g = golpes[i], mob = M[g.alvo]; if (!mob) continue;
    if (i === 0) await golpearMob(h, mob, palco, especial, g.dano, g.crit);
    else { impacto(palco, mob.el.offsetLeft + 55, 40, COR_EL[h.p.elemento], h.efeitos?.impacto); numero(palco, mob.el.offsetLeft + 40, 130, g.dano, "dano"); }
    setVida(mob, g.hp);
    if (g.st) numero(palco, mob.el.offsetLeft + 30, 158, ST_TXT[g.st], "dano");
    if (g.dreno) { setVida(h, g.hpDe); numero(palco, xPes(h.el) - 14, POS[h.pos][1] + ALTURA, "+" + g.dreno, "cura"); }
  }
  parado(h);
}

const CEU = ["#0b2559","#a74156","#101249","#41d0f5","#1981f6","#5c131f","#112544","#3091f7","#250e33","#221c7c","#125494","#2e1a6f","#3c6e61","#8050b7","#021a50","#703d6c","#3c2134","#1a3e6b","#481251","#073b81","#c34a5c","#b43e43","#311616","#041e5e","#3d6434","#341839","#241f33","#6098e2","#0e1b72","#1347b6","#2a5e74","#0b1059","#282282","#141d5d","#342072","#789bcf","#0c2c63","#51224a","#281c6b","#60081f"];   // cor do topo de cada cenário (preenche o céu acima da imagem)
function cenario(n) {
  const pc = $("palco").parentNode;
  if (pc.dataset.cen != n) { pc.dataset.cen = n; pc.style.setProperty("--cen", `url(cenarios/${n}.webp)`); pc.style.setProperty("--ceu", CEU[(n - 1) % CEU.length]); pc.classList.add("cen"); }
}

async function loop(estado) {
  const palco = $("palco");
  let herois = null;
  let cenX = 0;
  while (rodando) {
    let r;
    try { r = await api("batalha", { modo: modoFarm ? "farm" : "avancar" }); }
    catch (e) {
      if (e.message === "espere") { await espera(1200); continue; }
      $("btlInfo").textContent = NOME_ERRO[e.message] ?? "Sem conexão, tentando de novo…"; await espera(3000); continue;
    }
    palco.querySelectorAll(".heroi,.mob,.num,.tiro,.impacto,.efeito,.epico").forEach((x) => x.remove());
    if (!herois) herois = await montarHerois(estado);
    const H = {};
    for (const h of herois) { const s = r.herois.find((x) => x.pos === h.pos); if (!s) continue; h.hp = h.hpMax = s.hp; h.sup = s.sup; h.en0 = s.en || 0; desenharHeroi(h, palco); H["h" + h.pos] = h; }
    $("btlFase").textContent = `${r.mapaNome || "Mapa " + r.mapa} · Fase ${r.fase}${r.chefe ? " 👑 CHEFE" : ""}${modoFarm ? " (farm)" : ""}`;
    $("btlInfo").textContent = "Avançando…";
    if (r.cenario) { // F9: fundo do mapa (repete na horizontal e desliza quando a equipe anda)
      const pc = palco.parentNode;
      if (pc.dataset.cen != r.cenario) { pc.dataset.cen = r.cenario; pc.style.setProperty("--cen", `url(cenarios/${r.cenario}.webp)`); pc.style.setProperty("--ceu", CEU[(r.cenario - 1) % CEU.length]); pc.classList.add("cen"); }
      cenX -= 140; pc.style.backgroundPosition = `0 0,calc(50% + ${cenX}px) 100%`;
    }
    await andar(Object.values(H), palco, 700); if (!rodando) break;
    const M = {}; r.inimigos.forEach((m, i) => (M[m.id] = desenharMob(palco, m, i, r.inimigos.length)));
    await espera(60); Object.values(M).forEach((m) => m.el.classList.remove("entra")); await espera(500);
    $("btlInfo").textContent = r.chefe ? "👑 Chefe!" : "⚔️ " + r.inimigos.map((m) => m.nome).join(" · ");
    for (const e of r.eventos) { if (!rodando) break; await tocarEvento(e, H, M, palco); await espera(120); }
    if (!rodando) break;
    const res = r.resultado;
    if (res.venceu) {
      derrotasSeguidas = 0;
      const tx = res.primeira ? `🏆 Vitória! +${res.moedas} 🪙 · +${res.xp} XP` : `Vitória (farm) · +${res.xp} XP`;
      $("btlInfo").textContent = tx + (res.subiram.length ? " · ⬆️ subiu de nível!" : "") + textoDrops(res.drops);
      if (temDrops(res.drops)) window.rpgAtualizar?.();
      $("btlAbates").textContent = Number($("btlAbates").textContent) + r.inimigos.length;
      $("btlMoedas").textContent = Number($("btlMoedas").textContent) + res.moedas;
      if (modoFarm && ++vitoriasFarm >= 5) { modoFarm = false; vitoriasFarm = 0; }   // tenta avançar de novo
      if (res.subiram.length) window.rpgAtualizar?.();
    } else {
      derrotasSeguidas++;
      $("btlInfo").textContent = "💀 Derrota… farmando para ficar mais forte";
      if (!modoFarm) { modoFarm = true; vitoriasFarm = 0; }
    }
    await espera(600);
  }
}

// Fase 5: resumo curto dos drops (equipamentos e fragmentos)
const temDrops = (d) => !!d && ((d.equips || []).length + (d.fragmentos || []).length + (d.waifus || []).length) > 0;
function textoDrops(d) {
  if (!temDrops(d)) return "";
  const eq = (d.equips || []).map((e) => e.vendido ? `${e.nome} (vendido +${e.moedas}🪙)` : `🎒 ${e.nome}`);
  const fr = (d.fragmentos || []).map((f) => f.liberou ? `🎉 ${f.nome} liberada!` : `🧩 ${f.nome} +${f.ganhou}`);
  const wf = (d.waifus || []).map((w) => `💖 ${w.nome} na mochila!`);
  return " · " + [...wf, ...eq, ...fr].join(" · ");
}

async function atualizarColeta() {
  try {
    const r = await api("farm_estado"); const c = r.coleta;
    const hh = Math.floor(c.minutos / 60), mm = c.minutos % 60;
    $("btlColeta").textContent = c.moedas > 0 ? `🎁 Coletar farm: +${c.moedas} 🪙 · +${c.xp} XP${c.sorteios ? ` · 🎲${c.sorteios}` : ""} (${hh}h${String(mm).padStart(2, "0")})` : "🎁 Farm offline acumulando… (vença a fase 1-1)";
    $("btlColeta").disabled = !(c.moedas > 0);
  } catch { /* ignora */ }
}
$("btlColeta").onclick = async () => {
  $("btlColeta").disabled = true;
  try { const r = await api("coletar"); const c = r.coleta; if (c.coletado) { $("btlInfo").textContent = `🎁 Coletado: +${c.moedas} 🪙 · +${c.xp} XP` + textoDrops(c.drops); tg?.HapticFeedback?.notificationOccurred("success"); window.rpgAtualizar?.(); } }
  catch { /* ignora */ }
  atualizarColeta();
};

export function abrirBatalha(estado) {
  if (rodando) return;
  $("batalha").classList.remove("esconder"); rodando = true;
  $("btlAbates").textContent = 0; $("btlMoedas").textContent = 0;
  atualizarColeta();
  loop(estado).catch(() => { $("btlInfo").textContent = "Não foi possível carregar a batalha."; });
}
$("btlFechar").onclick = () => { rodando = false; $("batalha").classList.add("esconder"); };

// ---------- ⚔️ PvP animado: minhas heroínas (esquerda) x heroínas do oponente (direita, espelhadas) ----------
async function montarLado(lista, flip) {
  const out = [];
  for (const x of lista || []) {
    const h = { p: { ...x, atributos: { hp: x.hp } }, pos: Number(x.pos) || 1, hpMax: x.hp, hp: x.hp, quadros: null, ataques: 0, key: x.id, flip };
    await carregarSprites(h); out.push(h);
  }
  return out.sort((a, b) => POS[b.pos][1] - POS[a.pos][1]);
}
const yDe = (a) => POS[a.pos][1];
async function caiOuApanha(alvo, hp) {
  if (hp <= 0) { await tocar(alvo, "morte", 160); alvo.el.classList.add("caida"); } else { await tocar(alvo, "dano", VEL.dano); parado(alvo); }
}
async function golpePvp(a, alvo, palco, especial, valor, crit) {
  const dir = a.flip ? -1 : 1, alvoX = xPes(alvo.el), meuX = xPes(a.el), cor = COR_EL[a.p.elemento] || "#fff", ef = a.efeitos || {};
  const dano = () => {
    impacto(palco, alvoX, yDe(alvo) + 40, cor, especial ? (ef.habilidade || ef.impacto) : ef.impacto, especial);
    numero(palco, alvoX - 10, yDe(alvo) + ALTURA, (crit ? "💥 " : "") + valor, crit ? "crit" : alvo.flip ? "dano" : "levou");
    tg?.HapticFeedback?.impactOccurred?.(crit ? "medium" : "light");
  };
  if (CORPO_A_CORPO.includes(a.p.classe)) {
    const dist = alvoX - meuX - dir * 50;
    a.el.style.transition = "transform .25s ease-in"; a.el.style.transform = `translateX(${dist}px)`; a.el.style.zIndex = 150; await espera(260);
    await tocar(a, "ataque", especial ? VEL.habilidade : VEL.ataque, dano);
    a.el.style.transition = "transform .28s ease-out"; a.el.style.transform = ""; await espera(290); a.el.style.zIndex = 100 - yDe(a);
  } else {
    await tocar(a, "ataque", especial ? VEL.habilidade : VEL.ataque, () => {});
    await projetil(palco, meuX + dir * 30, alvoX, yDe(a) + ALTURA * 0.45, cor, especial, especial ? (ef.habilidade || ef.projetil) : ef.projetil);
    dano();
  }
}
async function tocarPvp(e, T, palco) {
  if (e.t === "veneno" || e.t === "preso") {
    const a = T[e.alvo]; if (!a || a.hp <= 0) return;
    if (e.t === "preso") { numero(palco, xPes(a.el) - 4, yDe(a) + ALTURA, "💫", "levou"); await espera(350); return; }
    numero(palco, xPes(a.el) - 10, yDe(a) + ALTURA, "☠️-" + e.dano, "levou"); setVida(a, e.hp);
    if (e.hp <= 0) { await tocar(a, "morte", 160); a.el.classList.add("caida"); } else await espera(300);
    return;
  }
  const a = T[e.de]; if (!a || a.hp <= 0) return;
  const aliados = Object.values(T).filter((x) => x.flip === a.flip && x.hp > 0);
  if (e.t === "cura") {
    a.el.classList.add("carrega"); await tocar(a, "ataque", VEL.habilidade); a.el.classList.remove("carrega");
    for (const c of e.alvos || []) { const x = T[c.alvo]; if (!x) continue; setVida(x, c.hp); impacto(palco, xPes(x.el), yDe(x) + 40, "#7dffb0", a.efeitos?.habilidade); numero(palco, xPes(x.el) - 14, yDe(x) + ALTURA, "+" + c.cura, "cura"); }
    parado(a); return;
  }
  if (e.t === "escudo" || e.t === "buff") aliados.forEach((x) => numero(palco, xPes(x.el) - 14, yDe(x) + ALTURA, e.t === "escudo" ? "🛡️" : "⬆️ ATQ", "cura"));
  const golpes = e.golpes || [{ alvo: e.alvo, dano: e.dano, crit: e.crit, hp: e.hp, st: e.st, dreno: e.dreno, hpDe: e.hpDe }];
  const especial = e.t !== "atk";
  for (let i = 0; i < golpes.length; i++) {
    const g = golpes[i], alvo = T[g.alvo]; if (!alvo) continue;
    if (i === 0) await golpePvp(a, alvo, palco, especial, g.dano, g.crit);
    else { impacto(palco, xPes(alvo.el), yDe(alvo) + 40, COR_EL[a.p.elemento], a.efeitos?.impacto); numero(palco, xPes(alvo.el) - 10, yDe(alvo) + ALTURA, g.dano, alvo.flip ? "dano" : "levou"); }
    setVida(alvo, g.hp);
    if (g.st && ST_TXT[g.st]) numero(palco, xPes(alvo.el) - 20, yDe(alvo) + ALTURA + 26, ST_TXT[g.st], "levou");
    if (g.dreno) { setVida(a, g.hpDe); numero(palco, xPes(a.el) - 14, yDe(a) + ALTURA, "+" + g.dreno, "cura"); }
    if (i === 0 || g.hp <= 0) await caiOuApanha(alvo, g.hp);
  }
  parado(a);
}

export async function abrirPvp(r) {
  if (rodando) return;
  $("batalha").classList.remove("esconder"); rodando = true;
  const extras = [$("btlColeta"), document.querySelector(".btl-placar"), document.querySelector(".btl-nota")];
  extras.forEach((x) => x && (x.style.display = "none"));
  const fechar = $("btlFechar").onclick;
  $("btlFechar").onclick = () => { $("btlPular")?.remove(); extras.forEach((x) => x && (x.style.display = "")); $("btlFechar").onclick = fechar; fechar(); };
  const palco = $("palco");
  palco.querySelectorAll(".heroi,.mob,.num,.tiro,.impacto,.efeito,.epico,.tiro-img").forEach((x) => x.remove());
  cenario(1 + (Math.abs(Number(r.oponente?.user_id || 7)) % 40));
  $("btlFase").textContent = r.nome_a ? `👀 Duelo · ${r.nome_a} vs ${r.nome_d}` : `🏆 PvP · Você vs ${r.oponente?.nome || "Jogador"}`;
  $("btlInfo").textContent = "Preparando a luta…";
  const [meus, deles] = await Promise.all([montarLado(r.meu_time, false), montarLado(r.time_oponente, true)]);
  const T = {};
  for (const h of [...meus, ...deles]) { desenharHeroi(h, palco); T[h.key] = h; }
  await espera(600); $("btlInfo").textContent = "⚔️ Lutando…";
  let pular = false;
  const bp = document.createElement("button"); bp.className = "botao"; bp.id = "btlPular"; bp.textContent = "⏩ Pular para o resultado";
  bp.style.cssText = "margin:8px 14px;width:calc(100% - 28px)"; bp.onclick = () => { pular = true; bp.remove(); };
  $("btlInfo").after(bp);
  for (const e of r.eventos || []) { if (!rodando || pular) break; await tocarPvp(e, T, palco); await espera(120); }
  bp.remove();
  if (!rodando) return;
  if (pular) for (const e of r.eventos || []) for (const g of e.golpes || e.alvos || [e]) { const x = T[g.alvo]; if (x && g.hp != null) { setVida(x, g.hp); x.el.classList.toggle("caida", g.hp <= 0); } }
  if (!r.resultado) { $("btlInfo").textContent = `🏆 ${r.venceu ? r.nome_a : r.nome_d} venceu o duelo!`; return; }
  const g = r.resultado;
  $("btlInfo").textContent = g.venceu ? `🏆 VITÓRIA! +${g.delta} pontos${g.moedas ? ` · +${g.moedas} 🪙` : ""}` : `💀 Derrota… ${g.delta} pontos`;
  tg?.HapticFeedback?.notificationOccurred?.(g.venceu ? "success" : "error");
}
