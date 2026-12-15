// Uso: node tests/validar.test.js   (lê o núcleo puro entre VALID-CORE:BEGIN e VALID-CORE:END de index.html)
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const core = src.split('/* VALID-CORE:BEGIN */')[1].split('/* VALID-CORE:END */')[0];
const V = new Function(core + '; return {validarCard, valFmt, VAL_REGRAS, VAL_MSG, VAL_RUMBLE_N};')();
const {validarCard: vc} = V;
let n = 0; const t = (nome, fn) => { try { fn(); n++; console.log('ok  -', nome); } catch (e) { console.log('FALHOU -', nome, '\n', e.message); process.exitCode = 1; } };

const R = (id, name, extra) => Object.assign({id, name, brand: 'Raw', division: 'Masculino', status: 'Ativo'}, extra);
const roster = [R('a', 'Rey'), R('b', 'Cody'), R('c', 'Seth'), R('d', 'Drew'), R('e', 'Bianca', {division: 'Feminino'}),
  R('f', 'Jey', {brand: 'SmackDown'}), R('g', 'Dom', {status: 'Lesionado'}), R('h', 'Finn', {status: 'Ausente'})];
const teams = [{id: 't1', name: 'Dupla', members: ['a', 'b'], brand: 'Raw'}];
const titles = [{id: 'T1', name: 'World', brand: 'Raw', champ: 'a'}, {id: 'T2', name: 'Vago', brand: 'Raw', champ: ''}, {id: 'T3', name: 'Tag', brand: 'Raw', champ: 't1'}];
const ctx = (x) => Object.assign({lang: 'pt', roster, teams, titles, push: {}, feuds: [], fase: 'montar', hoje: '2026-06-01'}, x);
const luta = (ids, x) => Object.assign({matchType: 'Single', participants: ids, result: '', title: '', t: ''}, x);
const show = (ms, x) => Object.assign({id: 's1', name: 'Raw', brand: 'Raw', matches: ms, completed: false}, x);
const por = (iss, regra) => iss.filter(i => i.regra === regra);

t('card limpo: nenhuma mensagem', () => assert.deepStrictEqual(vc(show([luta(['a', 'b'])]), ctx()), []));
t('1. lesionado: aviso forte com nome e instrução', () => {
  const l = por(vc(show([luta(['a', 'g'])]), ctx()), 'lesionado'); assert.strictEqual(l.length, 1);
  assert.strictEqual(l[0].nivel, 'aviso'); assert.ok(l[0].forte); assert.strictEqual(l[0].lutaId, 0); assert.strictEqual(l[0].lutadorId, 'g');
  assert.match(l[0].mensagem, /Dom está lesionado\. Troque o lutador ou confirme/);
});
t('1. lesionado com data de retorno e em inglês', () => {
  const c = ctx({roster: roster.map(r => r.id === 'g' ? Object.assign({}, r, {injUntil: '2026-03-12'}) : r)});
  assert.match(por(vc(show([luta(['a', 'g'])]), c), 'lesionado')[0].mensagem, /até 12\/03\/2026/);
  const en = por(vc(show([luta(['a', 'g'])]), Object.assign({}, c, {lang: 'en'})), 'lesionado')[0].mensagem;
  assert.match(en, /Dom is injured until 12\/03\/2026\. Swap the wrestler or confirm/);
});
t('1. tag com parceiro lesionado cita o parceiro', () => {
  const m = luta(['a', 'g', 'b', 'c'], {matchType: 'Tag Team', groups: [['a', 'g'], ['b', 'c']]});
  const l = por(vc(show([m]), ctx()), 'lesionado'); assert.strictEqual(l.length, 1);
  assert.match(l[0].mensagem, /Dom está lesionado e é parceiro de Rey na luta de tag/);
});
t('1. ausente é aviso (não forte)', () => { const l = por(vc(show([luta(['a', 'h'])]), ctx()), 'lesionado'); assert.strictEqual(l[0].nivel, 'aviso'); assert.ok(!l[0].forte); assert.match(l[0].mensagem, /Finn está ausente/); });
t('2. lutador em duas lutas: ERRO bloqueante, confirmável', () => {
  const l = por(vc(show([luta(['a', 'b']), luta(['a', 'c'])]), ctx()), 'duplo'); assert.strictEqual(l.length, 1);
  assert.strictEqual(l[0].nivel, 'erro'); assert.ok(l[0].confirmavel); assert.deepStrictEqual(l[0].lutaIds, [0, 1]); assert.match(l[0].mensagem, /Rey está escalado em 2 lutas/);
});
t('2. exceção: Royal Rumble não conta como segunda luta', () => {
  const rr = luta(['a', 'c', 'd'], {matchType: 'Royal Rumble'});
  assert.strictEqual(por(vc(show([rr, luta(['a', 'b'])]), ctx()), 'duplo').length, 0);
});
t('2. exceção: Battle Royal não conta como segunda luta', () => {
  const br = luta(['a', 'c', 'd'], {matchType: 'Battle Royal'});
  assert.strictEqual(por(vc(show([br, luta(['a', 'b'])]), ctx()), 'duplo').length, 0);
});
t('2. Rumble + Battle Royal + 2 lutas normais ainda dá erro', () => {
  const l = por(vc(show([luta(['a', 'b'], {matchType: 'Battle Royal'}), luta(['a', 'c']), luta(['a', 'd'])]), ctx()), 'duplo'); assert.strictEqual(l.length, 1); assert.strictEqual(l[0].lutaIds.length, 2);
});
t('2. promo não conta como luta', () => assert.strictEqual(por(vc(show([luta(['a'], {matchType: 'Promo'}), luta(['a', 'b'])]), ctx()), 'duplo').length, 0));
t('2. confirmação explícita (valOk) remove o erro', () => {
  const s = show([luta(['a', 'b']), luta(['a', 'c'])], {valOk: {'duplo:a': true}}); assert.strictEqual(por(vc(s, ctx()), 'duplo').length, 0);
});
t('2. tipos livres configuráveis via ctx', () => {
  const s = show([luta(['a', 'b'], {matchType: 'Gauntlet'}), luta(['a', 'c'])]); assert.strictEqual(por(vc(s, ctx({tiposLivres: ['Gauntlet']})), 'duplo').length, 0);
});
t('3. lutador de outra brand em show de uma brand: aviso', () => {
  const l = por(vc(show([luta(['a', 'f'])]), ctx()), 'outra_brand'); assert.strictEqual(l.length, 1); assert.strictEqual(l[0].nivel, 'aviso'); assert.match(l[0].mensagem, /Jey é da brand SmackDown/);
});
t('3. PPV multi-brand com as duas brands: sem aviso', () => assert.strictEqual(por(vc(show([luta(['a', 'f'])], {type: 'PPV', brands: ['Raw', 'SmackDown']}), ctx()), 'outra_brand').length, 0));
t('4. push ignorado: lista quem ficou de fora', () => {
  const c = ctx({push: {Raw: {singles: ['c', 'd'], tags: [{id: 't1', members: ['a', 'b']}]}}});
  const l = por(vc(show([luta(['e', 'e2'])]), c), 'push_ignorado'); assert.strictEqual(l.length, 1);
  assert.strictEqual(l[0].nivel, 'aviso'); assert.match(l[0].mensagem, /Seth, Drew, Rey, Cody/);
});
t('4. push: basta um do push no card para não avisar', () => {
  const c = ctx({push: {Raw: {singles: ['c', 'd'], tags: []}}}); assert.strictEqual(por(vc(show([luta(['a', 'c'])]), c), 'push_ignorado').length, 0);
});
t('4. push: tag do push no card conta', () => {
  const c = ctx({push: {Raw: {singles: [], tags: [{id: 't1', members: ['a', 'b']}]}}}); assert.strictEqual(por(vc(show([luta(['a', 'c'])]), c), 'push_ignorado').length, 0);
});
t('4. push: card vazio só avisa ao finalizar', () => {
  const c = ctx({push: {Raw: {singles: ['c'], tags: []}}});
  assert.strictEqual(por(vc(show([]), c), 'push_ignorado').length, 0); assert.strictEqual(por(vc(show([]), Object.assign(c, {fase: 'finalizar'})), 'push_ignorado').length, 1);
});
t('5. título em jogo sem o campeão: ERRO', () => {
  const l = por(vc(show([luta(['b', 'c'], {title: 'World'})]), ctx()), 'titulo_sem_campeao'); assert.strictEqual(l.length, 1);
  assert.strictEqual(l[0].nivel, 'erro'); assert.match(l[0].mensagem, /O World está em jogo, mas o campeão \(Rey\) não está na luta/);
});
t('5. campeão presente / título vago: sem erro', () => {
  assert.strictEqual(por(vc(show([luta(['a', 'c'], {title: 'World'})]), ctx()), 'titulo_sem_campeao').length, 0);
  assert.strictEqual(por(vc(show([luta(['b', 'c'], {title: 'Vago'})]), ctx()), 'titulo_sem_campeao').length, 0);
});
t('5. título de tag: um integrante da dupla campeã basta', () => {
  const m = luta(['a', 'c', 'd', 'e'], {title: 'Tag', matchType: 'Tag Team', groups: [['a', 'c'], ['d', 'e']]});
  assert.strictEqual(por(vc(show([m]), ctx()), 'titulo_sem_campeao').length, 0);
  assert.strictEqual(por(vc(show([Object.assign({}, m, {participants: ['c', 'd'], groups: [['c'], ['d']]})]), ctx()), 'titulo_sem_campeao').length, 1);
});
t('6. sem resultado: só ao finalizar', () => {
  const s = show([luta(['a', 'b']), luta(['c', 'd'], {result: 'Seth'}), luta(['a'], {matchType: 'Promo'})]);
  assert.strictEqual(por(vc(s, ctx()), 'sem_resultado').length, 0);
  const l = por(vc(s, ctx({fase: 'finalizar'})), 'sem_resultado'); assert.strictEqual(l.length, 1); assert.strictEqual(l[0].nivel, 'erro'); assert.strictEqual(l[0].lutaId, 0);
});
t('6. show já finalizado editado: resultado faltando volta a ser erro', () => assert.strictEqual(por(vc(show([luta(['a', 'b'])], {completed: true}), ctx()), 'sem_resultado').length, 1));
t('7. homem x mulher: aviso até marcar como intencional', () => {
  const l = por(vc(show([luta(['a', 'e'])]), ctx()), 'divisao_mista'); assert.strictEqual(l.length, 1); assert.strictEqual(l[0].nivel, 'aviso'); assert.strictEqual(l[0].acao, 'intencional');
  assert.strictEqual(por(vc(show([luta(['a', 'e'], {intencional: true})]), ctx()), 'divisao_mista').length, 0);
});
t('7. mesma divisão: sem aviso', () => assert.strictEqual(por(vc(show([luta(['a', 'b'])]), ctx()), 'divisao_mista').length, 0));
t('8. Royal Rumble com menos de 30: ERRO; com 30: ok', () => {
  const ids = n => Array.from({length: n}, (_, i) => 'x' + i), r = roster.concat(ids(30).map(i => R(i, i)));
  const l = por(vc(show([luta(ids(12), {matchType: 'Royal Rumble', division: 'Masculino'})]), ctx({roster: r})), 'rumble_incompleto');
  assert.strictEqual(l.length, 1); assert.strictEqual(l[0].nivel, 'erro'); assert.match(l[0].mensagem, /12 de 30/);
  assert.strictEqual(por(vc(show([luta(ids(30), {matchType: 'Royal Rumble'})]), ctx({roster: r})), 'rumble_incompleto').length, 0);
});
t('9. rivalidade sem luta há 3+ semanas: dica que não bloqueia', () => {
  const f = {id: 'f1', nome: 'Rey x Cody', ids: ['a', 'b'], ended: false, desde: '2026-04-01', ultimaLuta: '2026-04-20'};
  const l = por(vc(show([luta(['c', 'd'])], {date: '2026-06-01'}), ctx({feuds: [f]})), 'rivalidade_parada');
  assert.strictEqual(l.length, 1); assert.strictEqual(l[0].nivel, 'dica'); assert.match(l[0].mensagem, /Rey x Cody está sem luta há 6 semanas/);
});
t('9. sem dica: luta no card, recente, encerrada ou brand diferente', () => {
  const base = {id: 'f1', nome: 'Rey x Cody', ids: ['a', 'b'], ended: false, desde: '2026-04-01', ultimaLuta: '2026-04-20'}, sh = show([luta(['c', 'd'])], {date: '2026-06-01'});
  assert.strictEqual(por(vc(show([luta(['a', 'b'])], {date: '2026-06-01'}), ctx({feuds: [base]})), 'rivalidade_parada').length, 0);
  assert.strictEqual(por(vc(sh, ctx({feuds: [Object.assign({}, base, {ultimaLuta: '2026-05-25'})]})), 'rivalidade_parada').length, 0);
  assert.strictEqual(por(vc(sh, ctx({feuds: [Object.assign({}, base, {ended: true})]})), 'rivalidade_parada').length, 0);
  assert.strictEqual(por(vc(sh, ctx({feuds: [Object.assign({}, base, {ids: ['a', 'f']})]})), 'rivalidade_parada').length, 0);
});
t('borda: lutador removido do roster depois de escalado: erro claro, sem quebrar', () => {
  const iss = vc(show([luta(['a', 'zzz'], {title: 'World'})]), ctx()); const l = por(iss, 'removido');
  assert.strictEqual(l.length, 1); assert.strictEqual(l[0].nivel, 'erro'); assert.match(l[0].mensagem, /removido do roster/);
});
t('ordenação: erros, depois avisos, depois dicas', () => {
  const f = {id: 'f1', nome: 'X x Y', ids: ['c', 'd'], ended: false, desde: '2026-01-01', ultimaLuta: ''};
  const iss = vc(show([luta(['a', 'g']), luta(['a', 'b'])], {date: '2026-06-01'}), ctx({feuds: [f]}));
  assert.deepStrictEqual(iss.map(i => i.nivel), ['erro', 'aviso', 'dica']);
});
t('uma regra que lança exceção não derruba as outras', () => {
  const regras = [{id: 'ruim', nivel: 'erro', run() { throw new Error('x'); }}].concat(V.VAL_REGRAS);
  assert.strictEqual(por(vc(show([luta(['a', 'g'])]), ctx({regras})), 'lesionado').length, 1);
});
t('regra nova é só um objeto na lista (extensível)', () => {
  const regras = V.VAL_REGRAS.concat([{id: 'minha', nivel: 'aviso', run: () => [{msg: 'minha', params: {}, lutaId: 0}]}]); V.VAL_MSG.minha = {pt: 'oi', en: 'hi'};
  assert.strictEqual(por(vc(show([luta(['a', 'b'])]), ctx({regras})), 'minha')[0].mensagem, 'oi');
});
t('toda mensagem existe em PT e EN, com os mesmos marcadores', () => {
  Object.keys(V.VAL_MSG).forEach(k => { const m = V.VAL_MSG[k]; if (k === 'minha') return; assert.ok(m.pt && m.en, k);
    const ph = s => (s.match(/\{\w+\}/g) || []).sort().join(); assert.strictEqual(ph(m.pt), ph(m.en), k); });
});
console.log(n + ' testes ok');
