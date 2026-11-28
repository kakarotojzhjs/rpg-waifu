// ⚔️ PRÉVIA da batalha automática (só visual, no celular). O combate de verdade (calculado no servidor) é a Fase 4.
const $ = (id) => document.getElementById(id);
const tg = window.Telegram?.WebApp;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const ALTURA = 128;                                   // altura da personagem parada (px)
// posição dos PÉS de cada posição da formação (x em % do palco, y em px do chão) e escala de profundidade
const POS = { 1: [0.42, 14, 1], 2: [0.34, 70, 0.88], 3: [0.25, 40, 0.94], 4: [0.12, 14, 1], 5: [0.06, 70, 0.88] };
const CORPO_A_CORPO = ["guerreiro", "assassino", "guardiao"];
const COR_EL = { fogo: "#ff7a3d", gelo: "#9fe6ff", vento: "#8ff0b0", terra: "#d9a25e", raio: "#ffe14d", agua: "#4fb0ff", luz: "#fff3b0", trevas: "#b07cff" };
const VEL = { caminhada: 170, ataque: 170, habilidade: 230, dano: 190 };
const MOBS = [
  { nome: "Slime Verde", cor: "#5bd16b", hp: 1.0 }, { nome: "Slime de Fogo", cor: "#ff6b3d", hp: 1.4 },
  { nome: "Slime Gélido", cor: "#7fd8ff", hp: 1.8 }, { nome: "Slime Sombrio", cor: "#8a5cff", hp: 2.4 },
];
let rodando = false, ciclo = 0;

function slimeSVG(cor) {
  ciclo++;
  return `<svg viewBox="0 0 120 100" width="110" height="92"><defs><radialGradient id="g${ciclo}" cx="40%" cy="30%" r="75%">
    <stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".25" stop-color="${cor}"/><stop offset="1" stop-color="${cor}" stop-opacity=".8"/></radialGradient></defs>
    <ellipse cx="60" cy="94" rx="44" ry="6" fill="rgba(0,0,0,.35)"/>
    <path d="M14 88 C10 50 30 14 60 14 C90 14 110 50 106 88 Z" fill="url(#g${ciclo})" stroke="#1a0f2e" stroke-width="4"/>
    <ellipse cx="44" cy="56" rx="7" ry="10" fill="#1a0f2e"/><ellipse cx="74" cy="56" rx="7" ry="10" fill="#1a0f2e"/>
    <circle cx="46" cy="52" r="3" fill="#fff"/><circle cx="76" cy="52" r="3" fill="#fff"/>
    <path d="M50 72 Q60 80 70 72" stroke="#1a0f2e" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
}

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
      ok({ src, w: i.naturalWidth, h: i.naturalHeight, pe });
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
    lista.push(h);
  }
  return lista.sort((a, b) => POS[b.pos][1] - POS[a.pos][1]);   // quem está atrás desenha primeiro
}

function desenharHeroi(h, palco) {
  const [px, py] = POS[h.pos];
  const el = document.createElement("div"); el.className = "heroi";
  el.style.left = `${px * 100}%`; el.style.bottom = `${py}px`; el.style.zIndex = 100 - py;
  if (h.quadros) { const img = document.createElement("img"); el.append(img); h.img = img; }
  else { const b = document.createElement("div"); b.className = "bola"; b.textContent = h.p.nome[0]; b.style.background = COR_EL[h.p.elemento] || "#9b6bff"; el.append(b); h.bola = b; }
  const vida = document.createElement("div"); vida.className = "vida"; vida.innerHTML = "<i></i>"; el.append(vida);
  h.el = el; h.vida = vida.firstChild; palco.append(el);
  quadro(h, "parada", 0);
}

// Mostra um quadro com os pés sempre no mesmo ponto
function quadro(h, anim, i) {
  if (!h.img) return;
  const lista = h.quadros[anim]?.length ? h.quadros[anim] : h.quadros.parada; const q = lista[Math.min(i, lista.length - 1)];
  h.img.src = q.src; h.img.style.height = q.h * h.escala + "px"; h.img.style.left = -q.pe * h.escala + "px";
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

async function loop(estado) {
  const palco = $("palco"); palco.querySelectorAll(".heroi,.mob,.num,.tiro,.impacto").forEach((x) => x.remove());
  $("btlInfo").textContent = "Carregando equipe…";
  const herois = await montarHerois(estado);
  if (!herois.length) { $("btlInfo").textContent = "Monte e salve uma equipe primeiro."; return; }
  herois.forEach((h) => desenharHeroi(h, palco));
  let abates = 0, moedas = 0, onda = 0;
  const atkMedio = herois.reduce((s, h) => s + h.p.atributos.atk, 0) / herois.length;
  const ordem = [...herois].sort((a, b) => b.p.atributos.vel - a.p.atributos.vel);   // mais rápida ataca primeiro
  while (rodando) {
    $("btlInfo").textContent = "Avançando…";
    await andar(herois, palco, 1700); if (!rodando) break;
    const tipo = MOBS[Math.min(Math.floor(onda / 2), MOBS.length - 1)]; onda++;
    const mob = { hpMax: Math.round(atkMedio * 7 * tipo.hp), atk: Math.round(atkMedio * 0.45 * tipo.hp) }; mob.hp = mob.hpMax;
    const m = document.createElement("div"); m.className = "mob entra";
    m.innerHTML = slimeSVG(tipo.cor) + `<div class="vida mobvida"><i></i></div><small>${tipo.nome}</small>`;
    palco.append(m); await espera(60); m.classList.remove("entra"); await espera(550);
    $("btlInfo").textContent = `⚔️ ${tipo.nome}!`;
    while (mob.hp > 0 && rodando) {
      for (const h of ordem) {
        if (mob.hp <= 0 || !rodando) break;
        await atacar(h, mob, m, palco, herois); await espera(180);
      }
      if (mob.hp > 0 && rodando) {   // o slime pula em quem está na frente
        const alvo = [...herois].sort((a, b) => a.pos - b.pos)[0];
        const dist = xPes(alvo.el) + 40 - m.offsetLeft;
        m.style.transition = "transform .3s ease-in"; m.style.transform = `translateX(${dist}px) translateY(-30px)`; await espera(300);
        m.style.transform = `translateX(${dist}px)`; await espera(120);
        const dano = Math.round(Math.max(1, mob.atk * (0.85 + Math.random() * 0.3) - alvo.p.atributos.def * 0.3));
        alvo.hp = Math.max(1, alvo.hp - dano); alvo.vida.style.width = (alvo.hp / alvo.hpMax * 100) + "%";
        impacto(palco, xPes(alvo.el), POS[alvo.pos][1] + 40, tipo.cor);
        numero(palco, xPes(alvo.el) - 10, POS[alvo.pos][1] + ALTURA, "-" + dano, "levou");
        m.style.transition = "transform .35s ease-out"; m.style.transform = "";
        await tocar(alvo, "dano", VEL.dano); parado(alvo); await espera(200);
        m.style.transition = "";
      }
    }
    if (!rodando) break;
    m.classList.add("morre"); abates++;
    const ganho = 8 + onda * 3; moedas += ganho;
    numero(palco, m.offsetLeft + 20, 110, `+${ganho} 🪙`, "moeda");
    $("btlAbates").textContent = abates; $("btlMoedas").textContent = moedas;
    await espera(800); m.remove();
  }
}

export function abrirBatalha(estado) {
  if (rodando) return;
  $("batalha").classList.remove("esconder"); rodando = true;
  $("btlAbates").textContent = 0; $("btlMoedas").textContent = 0;
  loop(estado).catch(() => { $("btlInfo").textContent = "Não foi possível carregar a prévia."; });
}
$("btlFechar").onclick = () => { rodando = false; $("batalha").classList.add("esconder"); };
