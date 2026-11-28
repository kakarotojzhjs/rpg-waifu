// ⚔️ PRÉVIA da batalha automática (só visual, no celular). O combate de verdade (calculado no servidor) é a Fase 4.
const $ = (id) => document.getElementById(id);
const tg = window.Telegram?.WebApp;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const ALTURA = 108;                       // altura da personagem parada na tela (px)
const X_LINHA = { 1: 0.45, 2: 0.37, 3: 0.24, 4: 0.06, 5: 0.0 };
const Y_POS = { 1: 6, 2: 34, 3: 20, 4: 4, 5: 36 };
const MOBS = [
  { nome: "Slime Verde", cor: "#5bd16b", hp: 1.0 }, { nome: "Slime de Fogo", cor: "#ff6b3d", hp: 1.4 },
  { nome: "Slime Gélido", cor: "#7fd8ff", hp: 1.8 }, { nome: "Slime Sombrio", cor: "#8a5cff", hp: 2.4 },
];

let rodando = false, ciclo = 0;

function slimeSVG(cor) {
  return `<svg viewBox="0 0 120 100" width="104" height="88"><defs><radialGradient id="g${ciclo}" cx="40%" cy="30%" r="75%">
    <stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".25" stop-color="${cor}"/><stop offset="1" stop-color="${cor}" stop-opacity=".75"/></radialGradient></defs>
    <ellipse cx="60" cy="94" rx="44" ry="6" fill="rgba(0,0,0,.35)"/>
    <path d="M14 88 C10 50 30 14 60 14 C90 14 110 50 106 88 Z" fill="url(#g${ciclo})" stroke="#1a0f2e" stroke-width="4"/>
    <ellipse cx="44" cy="56" rx="7" ry="10" fill="#1a0f2e"/><ellipse cx="74" cy="56" rx="7" ry="10" fill="#1a0f2e"/>
    <circle cx="46" cy="52" r="3" fill="#fff"/><circle cx="76" cy="52" r="3" fill="#fff"/>
    <path d="M50 72 Q60 80 70 72" stroke="#1a0f2e" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
}

async function carregarImg(src) {
  return new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
}

// Prepara cada personagem da equipe ativa: quadros de animação (se tiver arte) ou bolinha com a inicial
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
        const anim = await (await fetch(base + "anim.json")).json();
        const q = {};
        await Promise.all(Object.entries(anim).map(async ([nome, n]) => {
          q[nome] = (await Promise.all(Array.from({ length: n }, (_, i) => carregarImg(`${base}${nome}_${i + 1}.png`)))).filter(Boolean);
        }));
        if (q.parada?.length) { h.quadros = q; h.escala = ALTURA / q.parada[0].naturalHeight; }
      } catch { /* sem quadros: usa bolinha */ }
    }
    lista.push(h);
  }
  return lista.sort((a, b) => b.pos - a.pos);
}

function desenharHeroi(h, palco) {
  const el = document.createElement("div"); el.className = "heroi";
  el.style.left = `${X_LINHA[h.pos] * 100}%`; el.style.bottom = `${Y_POS[h.pos]}px`; el.style.zIndex = 50 - Y_POS[h.pos];
  if (h.quadros) { const img = document.createElement("img"); img.src = h.quadros.parada[0].src; img.style.height = ALTURA + "px"; el.append(img); h.img = img; }
  else { const b = document.createElement("div"); b.className = "bola"; b.textContent = h.p.nome[0]; el.append(b); h.bola = b; }
  const vida = document.createElement("div"); vida.className = "vida"; vida.innerHTML = "<i></i>"; el.append(vida);
  h.el = el; h.vida = vida.firstChild; palco.append(el);
}

function quadro(h, anim, i) {
  if (!h.img) return;
  const lista = h.quadros[anim] || h.quadros.parada; const im = lista[Math.min(i, lista.length - 1)];
  h.img.src = im.src; h.img.style.height = Math.round(im.naturalHeight * h.escala) + "px";
}
async function tocar(h, anim, ms = 110) {
  if (!h.img) { h.bola.classList.add(anim === "ataque" || anim === "habilidade" ? "pula" : "treme"); await espera(ms * 3); h.bola.className = "bola"; return; }
  const n = (h.quadros[anim] || []).length || 1;
  for (let i = 0; i < n; i++) { quadro(h, anim, i); await espera(ms); }
}
const parado = (h) => h.hp > 0 && quadro(h, "parada", 0);

function numero(palco, x, y, texto, cls) {
  const n = document.createElement("div"); n.className = "num " + cls; n.textContent = texto;
  n.style.left = x + "px"; n.style.bottom = y + "px"; palco.append(n); setTimeout(() => n.remove(), 1000);
}

async function andar(herois, palco, ms) {
  palco.classList.add("andando"); const fim = Date.now() + ms; let i = 0;
  while (Date.now() < fim && rodando) { herois.forEach((h) => h.hp > 0 && quadro(h, "caminhada", i % 4)); i++; await espera(140); }
  palco.classList.remove("andando"); herois.forEach(parado);
}

async function loop(estado) {
  const palco = $("palco"); palco.querySelectorAll(".heroi,.mob,.num").forEach((x) => x.remove());
  $("btlInfo").textContent = "Carregando equipe…";
  const herois = await montarHerois(estado);
  if (!herois.length) { $("btlInfo").textContent = "Monte e salve uma equipe primeiro."; return; }
  herois.forEach((h) => desenharHeroi(h, palco));
  let abates = 0, moedas = 0, onda = 0;
  const atkMedio = herois.reduce((s, h) => s + h.p.atributos.atk, 0) / herois.length;
  while (rodando) {
    $("btlInfo").textContent = "Avançando…";
    await andar(herois, palco, 1400); if (!rodando) break;
    const tipo = MOBS[Math.min(Math.floor(onda / 2), MOBS.length - 1)]; onda++; ciclo++;
    const mob = { hpMax: Math.round(atkMedio * 7 * tipo.hp), atk: Math.round(atkMedio * 0.45 * tipo.hp) }; mob.hp = mob.hpMax;
    const m = document.createElement("div"); m.className = "mob entra"; m.innerHTML = slimeSVG(tipo.cor) + `<div class="vida mobvida"><i></i></div><small>${tipo.nome}</small>`;
    palco.append(m); const mvida = m.querySelector(".mobvida i");
    await espera(500); m.classList.remove("entra");
    $("btlInfo").textContent = `⚔️ ${tipo.nome}!`;
    let turno = 0;
    while (mob.hp > 0 && rodando) {
      for (const h of herois) {
        if (h.hp <= 0 || mob.hp <= 0 || !rodando) continue;
        h.ataques++;
        const especial = h.ataques % 3 === 0;
        const cura = especial && h.p.classe === "curandeiro";
        await tocar(h, especial ? "habilidade" : "ataque", especial ? 160 : 110);
        const mx = m.offsetLeft + 30;
        if (cura) {
          const valor = Math.round(h.p.atributos.atk * 2.2);
          herois.forEach((a) => { if (a.hp > 0) { a.hp = Math.min(a.hpMax, a.hp + valor); a.vida.style.width = (a.hp / a.hpMax * 100) + "%"; numero(palco, a.el.offsetLeft + 20, 150, "+" + valor, "cura"); } });
        } else {
          const crit = Math.random() < h.p.atributos.crit_taxa;
          let dano = h.p.atributos.atk * (especial ? 1.7 : 1) * (0.9 + Math.random() * 0.2) * (crit ? h.p.atributos.crit_dano : 1);
          dano = Math.round(dano); mob.hp = Math.max(0, mob.hp - dano);
          mvida.style.width = (mob.hp / mob.hpMax * 100) + "%";
          m.classList.remove("apanha"); void m.offsetWidth; m.classList.add("apanha");
          numero(palco, mx, 120, (crit ? "💥 " : "") + dano, crit ? "crit" : "dano");
        }
        parado(h); await espera(120);
      }
      turno++;
      if (mob.hp > 0 && rodando) {   // o slime contra-ataca quem está na frente
        const alvo = herois.filter((h) => h.hp > 0).sort((a, b) => a.pos - b.pos)[0];
        if (!alvo) break;
        m.classList.add("ataca"); await espera(260); m.classList.remove("ataca");
        const dano = Math.round(Math.max(1, mob.atk * (0.85 + Math.random() * 0.3) - alvo.p.atributos.def * 0.3));
        alvo.hp = Math.max(1, alvo.hp - dano);  // na prévia ninguém morre
        alvo.vida.style.width = (alvo.hp / alvo.hpMax * 100) + "%";
        numero(palco, alvo.el.offsetLeft + 30, 150, "-" + dano, "levou");
        await tocar(alvo, "dano", 140); parado(alvo);
      }
    }
    if (!rodando) break;
    m.classList.add("morre"); abates++;
    const ganho = 8 + onda * 3; moedas += ganho;
    numero(palco, m.offsetLeft + 20, 110, `+${ganho} 🪙`, "moeda");
    $("btlAbates").textContent = abates; $("btlMoedas").textContent = moedas;
    tg?.HapticFeedback?.impactOccurred?.("light");
    await espera(700); m.remove();
  }
}

export function abrirBatalha(estado) {
  if (rodando) return;
  const ov = $("batalha"); ov.classList.remove("esconder"); rodando = true;
  $("btlAbates").textContent = 0; $("btlMoedas").textContent = 0;
  loop(estado).catch(() => { $("btlInfo").textContent = "Não foi possível carregar a prévia."; });
}
function fecharBatalha() { rodando = false; $("batalha").classList.add("esconder"); }
$("btlFechar").onclick = fecharBatalha;
