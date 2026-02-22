// Retícula Studio — code.js v5
// Sandbox do Figma (ES5 puro, sem DOM, sem canvas, sem fetch).
//
// Estrutura de exportação:
//   Frame-raiz "Composição · Retícula Studio"
//     Group "Retícula · Ponto em Círculo"      ← kind=reticula
//       Vetor/Forma "Máscara · Círculo"         ← isMask=true (PRIMEIRO filho)
//       Group "Padrão · Ponto"                  ← elementos já dentro do bbox
//     Group "Forma · Onda"                      ← kind=shape
//       Vetor/Forma "Onda"

figma.showUI(__html__, { width: 860, height: 600, title: 'Retícula Studio' });

// ─────────────────────────────────────────────────────────
// UTILIDADES
// ─────────────────────────────────────────────────────────

function rgb(hex) {
  hex = (hex || '#000000').replace('#', '');
  if (hex.length === 3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
  return {
    r: parseInt(hex.slice(0,2), 16) / 255,
    g: parseInt(hex.slice(2,4), 16) / 255,
    b: parseInt(hex.slice(4,6), 16) / 255,
  };
}

function fills(hex) { return [{ type: 'SOLID', color: rgb(hex) }]; }
function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function lerp(a, b, t)    { return a + (b - a) * clamp(t, 0, 1); }
function srand(n)          { var x = Math.sin(Math.abs(n) + 1) * 43758.5453; return x - Math.floor(x); }

function gradT(x, y, W, H, dir) {
  if (dir === 'horizontal') return clamp(x / W, 0, 1);
  if (dir === 'vertical')   return clamp(y / H, 0, 1);
  if (dir === 'diagonal')   return clamp((x/W + y/H) * .5, 0, 1);
  if (dir === 'radial') {
    var dx = x - W/2, dy = y - H/2;
    return clamp(Math.sqrt(dx*dx + dy*dy) / (Math.max(W,H) * .6), 0, 1);
  }
  return .5;
}

var BLEND_MAP = {
  multiply:'MULTIPLY', screen:'SCREEN', overlay:'OVERLAY',
  difference:'DIFFERENCE', exclusion:'EXCLUSION',
};

// ─────────────────────────────────────────────────────────
// DICIONÁRIOS PT-BR
// ─────────────────────────────────────────────────────────

var NOME_FORMA = {
  circle:    'Círculo',
  ellipse:   'Elipse',
  rect:      'Retângulo',
  roundrect: 'Ret. Arredondado',
  wave:      'Onda',
  crescent:  'Crescente',
  drop:      'Gota',
  arch:      'Arco',
};

var NOME_PADRAO = {
  dot:        'Ponto',
  dothex:     'Hexagonal',
  line:       'Linha',
  hachure:    'Hachura',
  cross:      'Cruzado',
  square:     'Quadrado',
  diamond:    'Diamante',
  ellipse:    'Elipse',
  brick:      'Tijolo',
  concentric: 'Concêntrico',
  radial:     'Radial',
  zigzag:     'Zigzag',
  graddot:    'Ponto Gradiente',
  gradline:   'Linha Gradiente',
};

function nomeForma(shapeType)  { return NOME_FORMA[shapeType]  || 'Forma';  }
function nomePadrao(patType)   { return NOME_PADRAO[patType]   || 'Padrão'; }

function nomeLayer(layer) {
  // Usa o nome personalizado do usuário quando disponível
  if (layer.name && layer.name.indexOf('Retícula ') !== 0 && layer.name.indexOf('Shape ') !== 0) {
    return layer.name;
  }
  if (layer.kind === 'reticula') {
    var p = nomePadrao((layer.pat || {}).type);
    var s = nomeForma(layer.shapeType);
    return 'Retícula · ' + p + ' em ' + s;
  }
  return 'Forma · ' + nomeForma(layer.shapeType);
}

// ─────────────────────────────────────────────────────────
// BOUNDING BOX DA MÁSCARA
// Usada para eliminar elementos gerados fora da área visível
// antes mesmo de serem criados (performance + limpeza).
// ─────────────────────────────────────────────────────────

function maskBBox(layer, W, H) {
  var cx = W  * clamp(layer.x  || .5, 0, 1);
  var cy = H  * clamp(layer.y  || .5, 0, 1);
  var rx = Math.max(2, layer.rx || 80);
  var ry = Math.max(2, layer.ry || 80);
  var r  = Math.min(rx, ry);
  var st = layer.shapeType || 'circle';

  var x0, y0, w2, h2;

  switch (st) {
    case 'circle':
      x0=cx-r;      y0=cy-r;      w2=r*2;      h2=r*2;      break;
    case 'ellipse':
      x0=cx-rx;     y0=cy-ry;     w2=rx*2;     h2=ry*2;     break;
    case 'rect':
    case 'roundrect':
      x0=cx-rx;     y0=cy-ry;     w2=rx*2;     h2=ry*2;     break;
    case 'drop':
      x0=cx-rx;     y0=cy-ry;     w2=rx*2;     h2=ry*1.9;   break;
    case 'wave':
      // wave tem excesso de ~28% por causa da distorção orgânica
      x0=cx-rx*1.3; y0=cy-ry*1.3; w2=rx*2.6;   h2=ry*2.6;   break;
    case 'arch':
      x0=cx-rx;     y0=cy;        w2=rx*2;     h2=ry;       break;
    case 'crescent':
      x0=cx-r;      y0=cy-r;      w2=r*2;      h2=r*2;      break;
    default:
      x0=cx-rx;     y0=cy-ry;     w2=rx*2;     h2=ry*2;
  }

  return {
    x:  Math.max(0, x0),
    y:  Math.max(0, y0),
    x2: Math.min(W, x0 + w2),
    y2: Math.min(H, y0 + h2),
  };
}

// ─────────────────────────────────────────────────────────
// CRIA NÓ DE MÁSCARA NO FIGMA
// ─────────────────────────────────────────────────────────

function criarMascara(containerGroup, layer, W, H) {
  var cx = W  * clamp(layer.x  || .5, 0, 1);
  var cy = H  * clamp(layer.y  || .5, 0, 1);
  var rx = Math.max(2, layer.rx || 80);
  var ry = Math.max(2, layer.ry || 80);
  var r  = Math.min(rx, ry);
  var st = layer.shapeType || 'circle';
  var node;

  if (st === 'circle') {
    node = figma.createEllipse();
    containerGroup.appendChild(node);
    node.resize(r*2, r*2);
    node.x = cx - r;
    node.y = cy - r;

  } else if (st === 'ellipse') {
    node = figma.createEllipse();
    containerGroup.appendChild(node);
    node.resize(rx*2, ry*2);
    node.x = cx - rx;
    node.y = cy - ry;

  } else if (st === 'rect') {
    node = figma.createRectangle();
    containerGroup.appendChild(node);
    node.resize(rx*2, ry*2);
    node.x = cx - rx;
    node.y = cy - ry;

  } else if (st === 'roundrect') {
    node = figma.createRectangle();
    containerGroup.appendChild(node);
    node.resize(rx*2, ry*2);
    node.x = cx - rx;
    node.y = cy - ry;
    node.cornerRadius = clamp((layer.roundness || 20) * r * .01, 0, r);

  } else if (st === 'drop') {
    var dp = 'M '+cx+' '+(cy-ry)+
      ' C '+(cx+rx*.7)+' '+(cy-ry*.3)+
      ' '+(cx+rx*.7)+' '+(cy+ry*.6)+
      ' '+cx+' '+(cy+ry*.85)+
      ' C '+(cx-rx*.7)+' '+(cy+ry*.6)+
      ' '+(cx-rx*.7)+' '+(cy-ry*.3)+
      ' '+cx+' '+(cy-ry)+' Z';
    node = figma.createVector();
    containerGroup.appendChild(node);
    node.vectorPaths = [{ windingRule: 'NONZERO', data: dp }];

  } else if (st === 'wave') {
    var sd = layer.seed || 0;
    var wp = 'M ';
    for (var wi = 0; wi <= 64; wi++) {
      var wa = (wi/64) * Math.PI * 2;
      var ww = 1 + Math.sin(wa*3+sd)*.18 + Math.cos(wa*2-sd)*.08;
      var wpx = (cx + Math.cos(wa)*rx*ww).toFixed(1);
      var wpy = (cy + Math.sin(wa)*ry*ww).toFixed(1);
      wp += (wi === 0 ? '' : ' L ') + wpx + ' ' + wpy;
    }
    wp += ' Z';
    node = figma.createVector();
    containerGroup.appendChild(node);
    node.vectorPaths = [{ windingRule: 'NONZERO', data: wp }];

  } else if (st === 'arch') {
    var ap = 'M '+(cx-rx)+' '+(cy+ry);
    for (var ai = 0; ai <= 32; ai++) {
      var aa = Math.PI - (ai/32)*Math.PI;
      ap += ' L '+(cx+Math.cos(aa)*rx).toFixed(1)+' '+(cy+ry*.2+Math.sin(aa)*rx).toFixed(1);
    }
    ap += ' L '+(cx+rx)+' '+(cy+ry)+' Z';
    node = figma.createVector();
    containerGroup.appendChild(node);
    node.vectorPaths = [{ windingRule: 'NONZERO', data: ap }];

  } else if (st === 'crescent') {
    var cp = '';
    for (var ci = 0; ci <= 48; ci++) {
      var ca = (ci/48)*Math.PI*2;
      cp += (ci===0?'M ':'L ')+(cx+Math.cos(ca)*r).toFixed(1)+' '+(cy+Math.sin(ca)*r).toFixed(1)+' ';
    }
    cp += 'Z ';
    var ocx2 = cx+r*.4, ocy2 = cy-r*.15, or2 = r*.78;
    for (var oi = 0; oi <= 48; oi++) {
      var oa = (oi/48)*Math.PI*2;
      cp += (oi===0?'M ':'L ')+(ocx2+Math.cos(oa)*or2).toFixed(1)+' '+(ocy2+Math.sin(oa)*or2).toFixed(1)+' ';
    }
    cp += 'Z';
    node = figma.createVector();
    containerGroup.appendChild(node);
    node.vectorPaths = [{ windingRule: 'EVENODD', data: cp }];

  } else {
    // fallback: retângulo
    node = figma.createRectangle();
    containerGroup.appendChild(node);
    node.resize(rx*2, ry*2);
    node.x = cx - rx;
    node.y = cy - ry;
  }

  node.fills   = fills(layer.color || '#000000');
  node.strokes = [];
  return node;
}

// ─────────────────────────────────────────────────────────
// GERAÇÃO DOS ELEMENTOS DO PADRÃO
// Elementos são gerados direto no grupo destino.
// Elementos fora da bbox da máscara são descartados ANTES
// de serem criados (sem custo de nó no Figma).
// ─────────────────────────────────────────────────────────

function gerarPadrao(grupoDestino, pat, W, H, cor, bbox) {
  var tipo    = pat.type    || 'dot';
  var sp      = Math.max(2, pat.density || 14);
  var sizePct = clamp((pat.size || 45) / 100, .01, 1);
  var angulo  = (pat.angle  || 0) * Math.PI / 180;
  var offset  = clamp((pat.offset || 50) / 100, 0, 1);
  var jitter  = pat.jitter  || 0;
  var gradDir = pat.gradDir || 'none';
  var gradMin = clamp((pat.gradMin || 5)  / 100, 0, 1);
  var gradMax = clamp((pat.gradMax || 85) / 100, 0, 1);
  var seed    = pat.seed    || 0;
  var fp      = fills(cor);
  var ex      = sp * 3;
  var MAX_NOS = 1400;   // limite de segurança de nós Figma
  var contagem = 0;
  var cosA = Math.cos(angulo), sinA = Math.sin(angulo);
  var espessura = Math.max(.5, sp * sizePct * .5);

  // Margens para elementos que cruzam a borda da máscara
  var margem = sp * 1.8;
  var bx0 = bbox ? bbox.x  - margem : -ex * 2;
  var by0 = bbox ? bbox.y  - margem : -ex * 2;
  var bx1 = bbox ? bbox.x2 + margem : W  + ex * 2;
  var by1 = bbox ? bbox.y2 + margem : H  + ex * 2;

  // Verifica se ponto (com raio de tolerância) está dentro da bbox
  function dentroBBox(x, y, raio) {
    var pad = raio || 0;
    return x + pad >= bx0 && x - pad <= bx1 &&
           y + pad >= by0 && y - pad <= by1;
  }

  // Raio do dot conforme gradiente ou tamanho fixo
  function raioElemento(x, y) {
    if (gradDir !== 'none') {
      return Math.max(.3, sp * lerp(gradMin, gradMax, gradT(x, y, W, H, gradDir)) * .5);
    }
    return Math.max(.3, sp * sizePct * .48);
  }

  // ── Primitivas de criação ──

  function criaPonto(cx, cy, r) {
    if (contagem >= MAX_NOS || r < .3 || !dentroBBox(cx, cy, r)) return;
    var el = figma.createEllipse();
    grupoDestino.appendChild(el);
    el.resize(r*2, r*2);
    el.x = cx - r; el.y = cy - r;
    el.fills = fp; el.strokes = [];
    el.name = 'Ponto';
    contagem++;
  }

  function criaRetangulo(cx, cy, larg, alt, rotGraus) {
    if (contagem >= MAX_NOS || !dentroBBox(cx, cy, Math.max(larg, alt) * .7)) return;
    var sq = figma.createRectangle();
    grupoDestino.appendChild(sq);
    sq.resize(Math.max(.5, larg), Math.max(.5, alt));
    sq.x = cx - larg/2; sq.y = cy - alt/2;
    if (rotGraus) sq.rotation = rotGraus;
    sq.fills = fp; sq.strokes = [];
    sq.name = 'Elemento';
    contagem++;
  }

  function criaLinha(x1, y1, x2, y2, esp) {
    if (contagem >= MAX_NOS) return;
    var mx = (x1+x2)/2, my = (y1+y2)/2;
    var metade = Math.max(Math.abs(x2-x1), Math.abs(y2-y1)) * .5;
    if (!dentroBBox(mx, my, metade)) return;
    var dx = x2-x1, dy = y2-y1;
    var comp = Math.sqrt(dx*dx + dy*dy);
    if (comp < .5) return;
    var graus = Math.atan2(dy, dx) * 180 / Math.PI;
    var ln = figma.createRectangle();
    grupoDestino.appendChild(ln);
    ln.resize(comp, Math.max(.5, esp));
    ln.x = mx - comp/2; ln.y = my - esp/2;
    ln.rotation = -graus;
    ln.fills = fp; ln.strokes = [];
    ln.name = 'Linha';
    contagem++;
  }

  function criaAnel(cx, cy, r, esp) {
    if (contagem >= MAX_NOS || r < .5 || !dentroBBox(cx, cy, r)) return;
    var el = figma.createEllipse();
    grupoDestino.appendChild(el);
    el.resize(r*2, r*2);
    el.x = cx - r; el.y = cy - r;
    el.fills = []; el.strokes = fp;
    el.strokeWeight = Math.max(.5, esp);
    el.strokeAlign = 'CENTER';
    el.name = 'Anel';
    contagem++;
  }

  // ── Iterador de grid ──
  function percorreGrid(fn) {
    for (var row = -ex; row < H + ex; row += sp) {
      var rowOffset = (Math.round(row/sp) % 2 !== 0) ? sp * offset : 0;
      for (var col = -ex; col < W + ex; col += sp) {
        if (contagem >= MAX_NOS) return;
        var gx = col + rowOffset, gy = row;
        // Rotaciona o grid
        if (angulo !== 0) {
          var ox = gx - W/2, oy = gy - H/2;
          gx = ox*cosA - oy*sinA + W/2;
          gy = ox*sinA + oy*cosA + H/2;
        }
        // Jitter orgânico
        var jx = jitter ? (srand(col*7 + row*3 + seed) - .5) * jitter * .35 : 0;
        var jy = jitter ? (srand(col*3 + row*7 + seed*1.3) - .5) * jitter * .35 : 0;
        fn(gx + jx, gy + jy, col, row);
      }
    }
  }

  // ── Padrões ──

  if (tipo === 'dot' || tipo === 'dothex' || tipo === 'graddot') {
    percorreGrid(function(px, py) { criaPonto(px, py, raioElemento(px, py)); });

  } else if (tipo === 'square') {
    percorreGrid(function(px, py) {
      var r = raioElemento(px, py) * 1.1;
      criaRetangulo(px, py, r*2, r*2, 0);
    });

  } else if (tipo === 'diamond') {
    percorreGrid(function(px, py) {
      var r = raioElemento(px, py) * 1.1;
      criaRetangulo(px, py, r*2, r*2, 45);
    });

  } else if (tipo === 'ellipse') {
    percorreGrid(function(px, py) {
      var r = raioElemento(px, py);
      if (contagem >= MAX_NOS || r < .3 || !dentroBBox(px, py, r)) return;
      var el = figma.createEllipse();
      grupoDestino.appendChild(el);
      el.resize(r*2, Math.max(.5, r*1.1));
      el.x = px - r; el.y = py - r*.55;
      el.fills = fp; el.strokes = [];
      el.name = 'Elipse';
      contagem++;
    });

  } else if (tipo === 'line') {
    var lc = 0;
    for (var ly = -ex; ly < H + ex; ly += sp) {
      if (lc++ > 500 || contagem >= MAX_NOS) break;
      criaLinha(-ex, ly, W+ex, ly, espessura);
    }

  } else if (tipo === 'hachure') {
    var D = W + H + ex*2, hc = 0;
    for (var hi = -D; hi < D; hi += sp) {
      if (hc++ > 600 || contagem >= MAX_NOS) break;
      criaLinha(hi, -ex, hi + H + ex*2, H + ex, espessura);
    }

  } else if (tipo === 'cross') {
    var cc = 0;
    for (var cly = -ex; cly < H + ex; cly += sp) {
      if (cc++ > 600 || contagem >= MAX_NOS) break;
      criaLinha(-ex, cly, W+ex, cly, espessura);
    }
    for (var clx = -ex; clx < W + ex; clx += sp) {
      if (cc++ > 600 || contagem >= MAX_NOS) break;
      criaLinha(clx, -ex, clx, H+ex, espessura);
    }

  } else if (tipo === 'brick') {
    var bw = sp * 1.8, bc = 0;
    for (var by = -ex; by < H + ex; by += sp) {
      if (bc > 700 || contagem >= MAX_NOS) break;
      criaLinha(-ex, by, W+ex, by, espessura); bc++;
      var bOff = (Math.round(by/sp) % 2 === 0) ? 0 : bw * .5;
      for (var bx = -ex + bOff; bx < W + ex; bx += bw) {
        if (bc > 700 || contagem >= MAX_NOS) break;
        criaLinha(bx, by, bx, by+sp, espessura); bc++;
      }
    }

  } else if (tipo === 'concentric') {
    var ocx = W * offset, ocy = H * .5;
    var mR = Math.sqrt(W*W + H*H), rc = 0;
    for (var ri = sp; ri < mR + sp; ri += sp) {
      if (rc++ > 300 || contagem >= MAX_NOS) break;
      criaAnel(ocx, ocy, ri, espessura * .8);
    }

  } else if (tipo === 'radial') {
    var rcx = W*.5, rcy = H*.5;
    var mR2 = Math.sqrt(W*W + H*H);
    var passos = Math.min(200, Math.max(8, Math.round(360 / (sp * .35))));
    for (var ri2 = 0; ri2 < passos && contagem < MAX_NOS; ri2++) {
      var ra = (ri2/passos) * Math.PI * 2;
      criaLinha(rcx, rcy, rcx + Math.cos(ra)*mR2, rcy + Math.sin(ra)*mR2, espessura * .7);
    }

  } else if (tipo === 'zigzag') {
    var amp = sp * .4, sw2 = sp * .5, zc = 0;
    for (var zy = -ex; zy < H + ex; zy += sp) {
      if (zc++ > 250 || contagem >= MAX_NOS) break;
      var zpx = -ex, zpy = zy - amp, zseg = 0;
      while (zpx < W + ex && contagem < MAX_NOS) {
        var znx = zpx + sw2, zny = zy + (zseg%2===0 ? amp : -amp);
        criaLinha(zpx, zpy, znx, zny, espessura);
        zpx = znx; zpy = zny; zseg++;
      }
    }

  } else if (tipo === 'gradline') {
    var gdir2 = gradDir !== 'none' ? gradDir : 'vertical', glc = 0;
    for (var gly = -ex; gly < H + ex; gly += sp) {
      if (glc++ > 500 || contagem >= MAX_NOS) break;
      var glw = Math.max(.5, sp * lerp(gradMin, gradMax, gradT(W*.5, gly, W, H, gdir2)));
      criaLinha(-ex, gly, W+ex, gly, glw);
    }
  }

  return contagem;
}

// ─────────────────────────────────────────────────────────
// EXPORTA SHAPE SIMPLES
//
// Resultado no Figma:
//   Group "Forma · Onda"
//     Vetor/Forma "Onda"        ← fill da cor da camada
// ─────────────────────────────────────────────────────────

function exportarShape(parentNode, layer, W, H) {
  var nomeF = nomeForma(layer.shapeType);

  // Nó temporário para criar o shape
  var tmp = figma.createFrame();
  figma.currentPage.appendChild(tmp);
  tmp.resize(W, H); tmp.x = 0; tmp.y = 0;
  tmp.fills = []; tmp.clipsContent = false;

  var shapeNode = criarMascara(tmp, layer, W, H);
  shapeNode.name = nomeF;

  // Agrupa no parent real e remove o frame temporário
  var grp = figma.group([shapeNode], parentNode);
  grp.name = nomeLayer(layer);
  grp.opacity = clamp(layer.opacity != null ? layer.opacity : 1, 0, 1);
  if (layer.blend && layer.blend !== 'normal' && BLEND_MAP[layer.blend]) {
    grp.blendMode = BLEND_MAP[layer.blend];
  }

  tmp.remove();
  return grp;
}

// ─────────────────────────────────────────────────────────
// EXPORTA RETÍCULA (padrão com máscara)
//
// Estrutura no Figma:
//   Group "Retícula · Ponto em Círculo"
//     Forma "Máscara · Círculo"   ← isMask=true, SEMPRE O PRIMEIRO FILHO
//     Group "Padrão · Ponto"      ← elementos do padrão
//         Ponto
//         Ponto
//         …
//
// A máscara Figma exige:
//   1. isMask=true no nó da máscara
//   2. A máscara deve ser o PRIMEIRO filho do group
//   3. Os elementos mascarados vêm DEPOIS da máscara no mesmo group
// ─────────────────────────────────────────────────────────

function exportarReticula(parentNode, layer, W, H) {
  var nomeF   = nomeForma(layer.shapeType);
  var nomeP   = nomePadrao((layer.pat || {}).type);
  var nomeCam = nomeLayer(layer);

  // ── Parâmetros do padrão ──
  var pat = {};
  if (layer.pat) {
    var p = layer.pat;
    pat.type    = p.type    || 'dot';
    pat.density = p.density || 14;
    pat.size    = p.size    || 45;
    pat.angle   = p.angle   || 0;
    pat.offset  = p.offset  || 50;
    pat.jitter  = p.jitter  || 0;
    pat.gradDir = p.gradDir || 'none';
    pat.gradMin = p.gradMin || 5;
    pat.gradMax = p.gradMax || 85;
  } else {
    pat = { type:'dot', density:14, size:45, angle:0, offset:50, jitter:0, gradDir:'none', gradMin:5, gradMax:85 };
  }
  pat.seed = layer.seed || 0;

  // ── Bbox para recorte preventivo ──
  var bbox = maskBBox(layer, W, H);

  // ── Cria frame temporário para construir os filhos antes de agrupar ──
  // O Figma exige que figma.group() receba nós já na página.
  var tmpFrame = figma.createFrame();
  figma.currentPage.appendChild(tmpFrame);
  tmpFrame.resize(W, H); tmpFrame.x = 0; tmpFrame.y = 0;
  tmpFrame.fills = []; tmpFrame.clipsContent = false;

  // 1. MÁSCARA — deve ser criada PRIMEIRO (ficará como primeiro filho do group)
  var mascaraNode = criarMascara(tmpFrame, layer, W, H);
  mascaraNode.name   = 'Máscara · ' + nomeF;
  mascaraNode.isMask = true;

  // 2. GRUPO DE PADRÃO — elementos vêm depois da máscara
  var tmpPad = figma.createFrame();
  tmpFrame.appendChild(tmpPad);
  tmpPad.resize(W, H); tmpPad.x = 0; tmpPad.y = 0;
  tmpPad.fills = []; tmpPad.clipsContent = false;

  // Gera os elementos do padrão no frame temporário do padrão
  gerarPadrao(tmpPad, pat, W, H, layer.color || '#000000', bbox);

  // Agrupa os elementos do padrão
  var filhosPad = [];
  for (var fi = 0; fi < tmpPad.children.length; fi++) {
    filhosPad.push(tmpPad.children[fi]);
  }

  var grpPadrao;
  if (filhosPad.length > 0) {
    grpPadrao = figma.group(filhosPad, tmpFrame);
    grpPadrao.name = 'Padrão · ' + nomeP;
  }
  tmpPad.remove();

  // 3. Agrupa máscara + grupo do padrão
  var todosFilhos = [mascaraNode];
  if (grpPadrao) todosFilhos.push(grpPadrao);

  var grpFinal = figma.group(todosFilhos, parentNode);
  grpFinal.name    = nomeCam;
  grpFinal.opacity = clamp(layer.opacity != null ? layer.opacity : 1, 0, 1);
  if (layer.blend && layer.blend !== 'normal' && BLEND_MAP[layer.blend]) {
    grpFinal.blendMode = BLEND_MAP[layer.blend];
  }

  tmpFrame.remove();
  return grpFinal;
}

// ─────────────────────────────────────────────────────────
// MENSAGENS DA UI
// ─────────────────────────────────────────────────────────

figma.ui.onmessage = function(msg) {

  // ── Gerar composição completa ──
  if (msg.type === 'generate') {
    var camadas = msg.layers || [];
    var bg      = msg.bg     || '#FFF5F2';
    var W       = msg.canvasW || 560;
    var H       = msg.canvasH || 700;

    figma.notify('⏳ Gerando composição…');

    // Frame raiz — agrupa toda a composição
    var frameRaiz = figma.createFrame();
    figma.currentPage.appendChild(frameRaiz);
    frameRaiz.name          = 'Composição · Retícula Studio';
    frameRaiz.resize(W, H);
    frameRaiz.clipsContent  = true;   // clip no frame raiz = nada sai para fora
    frameRaiz.fills         = bg !== 'transparent' ? fills(bg) : [];

    // Posiciona no centro da viewport
    var vc = figma.viewport.center;
    frameRaiz.x = Math.round(vc.x - W/2);
    frameRaiz.y = Math.round(vc.y - H/2);

    var total = 0;
    for (var i = 0; i < camadas.length; i++) {
      var l = camadas[i];
      if (!l.visible) continue;
      try {
        if      (l.kind === 'shape')    exportarShape(frameRaiz, l, W, H);
        else if (l.kind === 'reticula') exportarReticula(frameRaiz, l, W, H);
        total++;
      } catch (e) {
        console.error('Erro na camada "' + (l.name||'?') + '": ' + String(e));
      }
    }

    figma.currentPage.selection = [frameRaiz];
    figma.viewport.scrollAndZoomIntoView([frameRaiz]);
    figma.notify('✅ Composição gerada — ' + total + ' camada(s)!');
    figma.ui.postMessage({ type: 'done' });
  }

  // ── Aplicar padrão à seleção atual ──
  if (msg.type === 'apply-to-selection') {
    var sel = figma.currentPage.selection;
    if (!sel || sel.length === 0) {
      figma.notify('⚠️ Selecione um objeto no Figma primeiro', { error: true });
      figma.ui.postMessage({ type: 'done' });
      return;
    }
    var alvo  = sel[0];
    var TW    = Math.max(2, alvo.width);
    var TH    = Math.max(2, alvo.height);
    var l2    = JSON.parse(JSON.stringify(msg.layer));
    l2.x          = .5;
    l2.y          = .5;
    l2.rx         = TW * .5;
    l2.ry         = TH * .5;
    l2.shapeType  = 'rect';

    try {
      var frameApl = figma.createFrame();
      figma.currentPage.appendChild(frameApl);
      frameApl.name         = 'Retícula · Aplicada à Seleção';
      frameApl.resize(TW, TH);
      frameApl.x            = alvo.x;
      frameApl.y            = alvo.y;
      frameApl.fills        = [];
      frameApl.clipsContent = false;

      exportarReticula(frameApl, l2, TW, TH);

      figma.currentPage.selection = [frameApl];
      figma.viewport.scrollAndZoomIntoView([frameApl]);
      figma.notify('✅ Padrão aplicado à seleção!');
    } catch (e) {
      figma.notify('Erro ao aplicar: ' + String(e), { error: true });
    }
    figma.ui.postMessage({ type: 'done' });
  }

  if (msg.type === 'close') figma.closePlugin();
};
