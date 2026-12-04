// Uso: node tests/heat.test.js   (lê o núcleo puro de index.html entre HEAT-CORE:BEGIN e HEAT-CORE:END)
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const core = src.split('/* HEAT-CORE:BEGIN')[1].split('/* HEAT-CORE:END */')[0].replace(/^[^\n]*\n/, '');
const H = new Function(core + '; return {calcularHeat, uWeek, uWeekStart, heatDeltaLuta, clampHeat, heatLabelKey, HEAT_LABELS, LIMITE_PARADA, HEAT_INICIAL};')();
const {calcularHeat: calc, uWeek, uWeekStart} = H;
let n = 0; const t = (nome, fn) => { try { fn(); n++; console.log('ok  -', nome); } catch (e) { console.log('FALHOU -', nome, '\n', e.message); process.exitCode = 1; } };
const W = 2800;                                   // semana arbitrária de criação
const base = (extra) => Object.assign({inicial: 3, desde: W, semanaAtual: W, ultimoAvancoBase: W, eventos: []}, extra);
const luta = (semana, estrelas, ref) => ({semana, tipo: 'luta', estrelas, ref: ref || 's|' + semana});

t('semana ISO: segunda a domingo na mesma semana', () => {
  assert.strictEqual(uWeek('2026-01-05'), uWeek('2026-01-11'));   // seg..dom
  assert.strictEqual(uWeek('2026-01-12'), uWeek('2026-01-05') + 1);
  assert.strictEqual(uWeekStart(uWeek('2026-01-08')), '2026-01-05');
});
t('luta >= 4 estrelas: +1; <= 2: -1; 3 ou sem nota: 0', () => {
  assert.strictEqual(calc(base({eventos: [luta(W, 4)]})).heat, 4);
  assert.strictEqual(calc(base({eventos: [luta(W, 5)]})).heat, 4);
  assert.strictEqual(calc(base({eventos: [luta(W, 2)]})).heat, 2);
  assert.strictEqual(calc(base({eventos: [luta(W, 0)]})).heat, 2);
  assert.strictEqual(calc(base({eventos: [luta(W, 3)]})).heat, 3);
  assert.strictEqual(calc(base({eventos: [luta(W, null)]})).heat, 3);
});
t('etapa avançada: +1', () => assert.strictEqual(calc(base({eventos: [{semana: W, tipo: 'etapa', id: 'a'}]})).heat, 4));
t('limite superior 5: nunca passa de 5', () => {
  const r = calc(base({inicial: 5, eventos: [luta(W, 5, 'a'), luta(W, 4.5, 'b'), {semana: W, tipo: 'etapa', id: 'c'}]}));
  assert.strictEqual(r.heat, 5); assert.strictEqual(r.log.length, 0);   // nada mudou, nada no log
});
t('limite inferior 1: nunca passa de 1', () => {
  const r = calc(base({inicial: 1, eventos: [luta(W, 1, 'a'), luta(W, 0, 'b')]}));
  assert.strictEqual(r.heat, 1); assert.strictEqual(r.log.length, 0);
});
t('semana sem avanço: -1 por semana encerrada, no máximo uma vez por semana', () => {
  const r = calc(base({semanaAtual: W + 3}));        // semanas W+1, W+2 encerradas sem avanço (W é a de criação; W+3 ainda aberta)
  assert.strictEqual(r.heat, 1);
  assert.strictEqual(calc(base({inicial: 1, semanaAtual: W + 3})).log.length, 0);   // já no mínimo: nada a registrar
  assert.strictEqual(r.log.filter(e => e.tipo === 'semana').length, 2);   // 3→2→1
  const r2 = calc(base({semanaAtual: W + 1}));        // W+1 aberta, W é de criação -> nada
  assert.strictEqual(r2.heat, 3);
});
t('semana com avanço não é penalizada e várias lutas na mesma semana não duplicam a penalidade', () => {
  const r = calc(base({semanaAtual: W + 3, eventos: [luta(W + 1, 3, 'a'), luta(W + 1, 3, 'b')]}));
  assert.strictEqual(r.log.filter(e => e.tipo === 'semana').length, 1);   // só W+2
  assert.strictEqual(r.heat, 2);
});
t('rivalidade criada no meio da semana: a semana de criação nunca penaliza', () => {
  const r = calc(base({desde: W, semanaAtual: W + 1}));
  assert.strictEqual(r.heat, 3);
});
t('edição de resultado: recalcular não duplica o delta', () => {
  const ev = [luta(W, 4, 'show1|0')];
  const a = calc(base({eventos: ev})), b = calc(base({eventos: ev})), c = calc(base({eventos: ev, semanaAtual: W}));
  assert.deepStrictEqual(a, b); assert.deepStrictEqual(a, c);
  assert.strictEqual(a.heat, 4);
  const editado = calc(base({eventos: [luta(W, 2, 'show1|0')]}));   // mesma luta, nota corrigida de 4 para 2
  assert.strictEqual(editado.heat, 2);
  assert.strictEqual(editado.log.length, 1);
  const semNota = calc(base({eventos: [luta(W, null, 'show1|0')]})); // nota removida
  assert.strictEqual(semNota.heat, 3); assert.strictEqual(semNota.log.length, 0);
});
t('voltar o universo uma semana: eventos futuros são ignorados e a penalidade some', () => {
  const ev = [luta(W + 2, 5, 'x')];
  const adiante = calc(base({semanaAtual: W + 3, eventos: ev}));
  const atras = calc(base({semanaAtual: W + 1, eventos: ev}));
  assert.strictEqual(atras.heat, 3); assert.strictEqual(atras.log.length, 0);
  assert.strictEqual(adiante.log.length, 2);   // W+1 sem avanço (-1) e a luta 5★ de W+2 (+1)
  assert.strictEqual(atras.ultimoAvanco, W);   // a luta de W+2 ainda não aconteceu
});
t('estagnação: parada com 3 semanas sem avanço (limite configurável)', () => {
  assert.strictEqual(calc(base({semanaAtual: W + 2})).parada, false);
  const r = calc(base({semanaAtual: W + 3})); assert.strictEqual(r.parada, true); assert.strictEqual(r.semanasParada, 3);
  assert.strictEqual(calc(base({semanaAtual: W + 2, limite: 2})).parada, true);
});
t('avanço zera a contagem de estagnação', () => {
  const r = calc(base({semanaAtual: W + 4, eventos: [luta(W + 3, 3)]}));
  assert.strictEqual(r.ultimoAvanco, W + 3); assert.strictEqual(r.semanasParada, 1); assert.strictEqual(r.parada, false);
});
t('luta sem nota conta como avanço (só não muda o heat)', () => {
  const r = calc(base({semanaAtual: W + 1, eventos: [luta(W, null)]}));
  assert.strictEqual(r.ultimoAvanco, W);
});
t('ajuste manual entra no log e respeita 1..5', () => {
  const r = calc(base({inicial: 5, eventos: [{semana: W, tipo: 'manual', id: 'm1', pedido: 1, motivo: 'x'}]}));
  assert.strictEqual(r.heat, 5);
  const r2 = calc(base({eventos: [{semana: W, tipo: 'manual', id: 'm1', pedido: -1, motivo: 'Público frio'}]}));
  assert.strictEqual(r2.heat, 2); assert.strictEqual(r2.log[0].tipo, 'manual'); assert.strictEqual(r2.log[0].motivo, 'Público frio');
});
t('eventos anteriores a "desde" são ignorados (rivalidades migradas não são penalizadas pelo passado)', () => {
  const r = calc(base({eventos: [luta(W - 5, 1)]}));
  assert.strictEqual(r.heat, 3);
});
t('rótulos: 1-2 Fria, 3 Morna, 4 Quente, 5 Pegando fogo (PT e EN)', () => {
  const k = H.heatLabelKey, L = H.HEAT_LABELS;
  assert.deepStrictEqual([1, 2, 3, 4, 5].map(h => L.pt[k(h)]), ['Fria', 'Fria', 'Morna', 'Quente', 'Pegando fogo']);
  assert.deepStrictEqual([1, 2, 3, 4, 5].map(h => L.en[k(h)]), ['Cold', 'Cold', 'Warm', 'Hot', 'On fire']);
});
t('é uma função pura: não altera a entrada', () => {
  const ev = [luta(W, 4)], copia = JSON.stringify(ev);
  calc(base({eventos: ev})); assert.strictEqual(JSON.stringify(ev), copia);
});
console.log(n + ' testes passaram' + (process.exitCode ? ' (HÁ FALHAS)' : ''));
