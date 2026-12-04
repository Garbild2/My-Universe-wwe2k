// Uso: node validacoes.test.js   (lê o núcleo puro de index.html entre HEAT-CORE/VALID-CORE:BEGIN e :END)
const fs = require('fs'), path = require('path'), assert = require('assert');
const file = [path.join(__dirname, 'index.html'), path.join(__dirname, '..', 'index.html')].find(f => fs.existsSync(f));
const src = fs.readFileSync(file, 'utf8');
const pega = nome => src.split('/* ' + nome + ':BEGIN')[1].split('/* ' + nome + ':END */')[0].replace(/^[^\n]*\n/, '');
const V = new Function(pega('HEAT-CORE') + ';' + pega('VALID-CORE') + '; return {validarCard, resumoValidacao, VALID_REGRAS, VALID_MSG, VALID_SEMANAS_RIVALIDADE};')();
const {validarCard, resumoValidacao} = V;
let n = 0; const t = (nome, fn) => { try { fn(); n++; console.log('ok  -', nome); } catch (e) { console.log('FALHOU -', nome, '\n', e.message); process.exitCode = 1; } };

const w = (id, extra) => Object.assign({id, name: id.toUpperCase(), brand: 'Raw', role: 'Lutador', division: 'Masculino', status: 'Ativo'}, extra);
const roster = [w('a'), w('b'), w('c'), w('d'), w('e'), w('f'), w('inj', {status: 'Lesionado'}), w('smk', {brand: 'SmackDown'}), w('fa', {brand: 'Free Agency'}), w('mul', {division: 'Feminino'}), w('mul2', {division: 'Feminino'})];
const luta = (parts, extra) => Object.assign({matchType: 'Single', division: 'Masculino', participants: parts, result: 'x', title: ''}, extra);
const show = (matches, extra) => Object.assign({id: 's1', type: 'Show semanal', brands: ['Raw'], date: '2026-03-02', matches, completed: false}, extra);
const ctx = extra => Object.assign({roster, teams: [], titles: [], feuds: [], shows: [], weeklyPush: {}, lang: 'pt', finalizar: false}, extra);
const regras = (lista, r) => lista.filter(x => x.regra === r);

t('card limpo não gera nada', () => assert.deepStrictEqual(validarCard(show([luta(['a', 'b']), luta(['c', 'd'])]), ctx()), []));
t('cada item traz id, nivel, mensagem, lutaId e lutadorId', () => {
  const x = validarCard(show([luta(['a', 'inj'])]), ctx())[0];
  ['id', 'nivel', 'mensagem', 'lutaId', 'lutadorId'].forEach(k => assert.ok(k in x, k));
});

// 1. lesionado
t('1. lesionado: aviso forte, aponta luta e lutador, diz como corrigir', () => {
  const x = regras(validarCard(show([luta(['a', 'b']), luta(['c', 'inj'])]), ctx()), 'lesionado');
  assert.strictEqual(x.length, 1); assert.strictEqual(x[0].nivel, 'aviso'); assert.ok(x[0].forte);
  assert.strictEqual(x[0].lutaId, 1); assert.strictEqual(x[0].lutadorId, 'inj');
  assert.ok(/INJ está lesionado/.test(x[0].mensagem) && /Troque o lutador ou confirme/.test(x[0].mensagem));
});
t('1. lesionado em luta de tag cita o parceiro', () => {
  const m = luta(['a', 'inj', 'c', 'd'], {matchType: 'Tag Team', groups: [['a', 'inj'], ['c', 'd']]});
  const x = regras(validarCard(show([m]), ctx()), 'lesionado')[0];
  assert.ok(/da dupla com A/.test(x.mensagem), x.mensagem);
});
t('1. avisos não bloqueiam, mas pedem confirmação', () => {
  const r = resumoValidacao(validarCard(show([luta(['a', 'inj'])]), ctx()));
  assert.ok(!r.bloqueia && r.pedeConfirmar);
});

// 2. escalado em duas lutas
t('2. mesmo lutador em duas lutas: erro confirmável', () => {
  const x = regras(validarCard(show([luta(['a', 'b']), luta(['a', 'c'])]), ctx()), 'dupla');
  assert.strictEqual(x.length, 1); assert.strictEqual(x[0].nivel, 'erro'); assert.ok(x[0].confirmavel && !x[0].confirmado);
  assert.ok(/A está escalado em 2 lutas/.test(x[0].mensagem));
  assert.ok(resumoValidacao(validarCard(show([luta(['a', 'b']), luta(['a', 'c'])]), ctx())).bloqueia);
});
t('2. confirmação explícita do usuário libera o erro', () => {
  const l = validarCard(show([luta(['a', 'b']), luta(['a', 'c'])], {vAck: ['dupla:dup:a']}), ctx());
  assert.ok(regras(l, 'dupla')[0].confirmado); assert.ok(!resumoValidacao(l).bloqueia);
});
t('2. exceção: Royal Rumble e Battle Royal podem repetir lutador', () => {
  ['Royal Rumble', 'Battle Royal'].forEach(tp => {
    const l = validarCard(show([luta(['a', 'b', 'c'], {matchType: tp}), luta(['a', 'd'])]), ctx());
    assert.strictEqual(regras(l, 'dupla').length, 0, tp);
  });
});
t('2. promo + luta do mesmo lutador não é duplicidade', () => assert.strictEqual(regras(validarCard(show([luta(['a', 'b'], {matchType: 'Promo'}), luta(['a', 'c'])]), ctx()), 'dupla').length, 0));
t('2. tag team: parceiro repetido em outra luta é detectado', () => {
  const m = luta(['a', 'b', 'c', 'd'], {matchType: 'Tag Team', groups: [['a', 'b'], ['c', 'd']]});
  assert.strictEqual(regras(validarCard(show([m, luta(['b', 'e'])]), ctx()), 'dupla').length, 1);
});

// 3. outra brand
t('3. lutador de outra brand fora do evento: aviso', () => {
  const x = regras(validarCard(show([luta(['a', 'smk'])]), ctx()), 'brandFora');
  assert.strictEqual(x.length, 1); assert.strictEqual(x[0].nivel, 'aviso'); assert.ok(/SMK é da SmackDown/.test(x[0].mensagem));
});
t('3. PPV multi-brand que inclui a brand: sem aviso', () => assert.strictEqual(regras(validarCard(show([luta(['a', 'smk'])], {type: 'PPV', brands: ['Raw', 'SmackDown']}), ctx()), 'brandFora').length, 0));
t('3. Free Agency recebe mensagem própria', () => assert.ok(/Free Agency/.test(regras(validarCard(show([luta(['a', 'fa'])]), ctx()), 'brandFora')[0].mensagem)));

// 4. push semanal
t('4. push ignorado: lista quem ficou de fora (singles e tag)', () => {
  const teams = [{id: 't1', name: 'Dupla X', members: ['e', 'f']}];
  const c = ctx({teams, weeklyPush: {Raw: {key: 's1', singles: ['a', 'c'], tags: ['t1']}}});
  const x = regras(validarCard(show([luta(['a', 'b'])]), c), 'push');
  assert.strictEqual(x.length, 1); assert.strictEqual(x[0].nivel, 'aviso');
  assert.ok(/C, Dupla X/.test(x[0].mensagem) && /ficaram fora do card/.test(x[0].mensagem), x[0].mensagem);
});
t('4. push inteiro no card: sem aviso; push de outro show ou show PPV: ignorado', () => {
  const c = ctx({weeklyPush: {Raw: {key: 's1', singles: ['a', 'b'], tags: []}}});
  assert.strictEqual(regras(validarCard(show([luta(['a', 'b'])]), c), 'push').length, 0);
  assert.strictEqual(regras(validarCard(show([luta(['c', 'd'])]), ctx({weeklyPush: {Raw: {key: 'outro', singles: ['a'], tags: []}}})), 'push').length, 0);
  assert.strictEqual(regras(validarCard(show([luta(['c', 'd'])], {type: 'PPV'}), ctx({weeklyPush: {Raw: {key: 's1', singles: ['a'], tags: []}}})), 'push').length, 0);
});

// 5. título
t('5. título com campeão fora da luta: erro que bloqueia', () => {
  const titles = [{id: 'T', name: 'World Title', brand: 'Raw', champ: 'e'}];
  const l = validarCard(show([luta(['a', 'b'], {title: 'World Title'})]), ctx({titles}));
  const x = regras(l, 'titulo'); assert.strictEqual(x.length, 1); assert.strictEqual(x[0].nivel, 'erro'); assert.ok(!x[0].confirmavel);
  assert.ok(resumoValidacao(l).bloqueia); assert.ok(/campeão do World Title \(E\)/.test(x[0].mensagem));
});
t('5. campeão na luta, título vago ou tag title com a dupla inteira: ok', () => {
  const titles = [{id: 'T', name: 'World Title', brand: 'Raw', champ: 'a'}, {id: 'V', name: 'Vago', brand: 'Raw', champ: ''}, {id: 'G', name: 'Tag Title', brand: 'Raw', champ: 't1'}];
  const teams = [{id: 't1', name: 'Dupla', members: ['c', 'd']}];
  assert.strictEqual(regras(validarCard(show([luta(['a', 'b'], {title: 'World Title'})]), ctx({titles, teams})), 'titulo').length, 0);
  assert.strictEqual(regras(validarCard(show([luta(['a', 'b'], {title: 'Vago'})]), ctx({titles, teams})), 'titulo').length, 0);
  assert.strictEqual(regras(validarCard(show([luta(['c', 'd', 'a', 'b'], {title: 'Tag Title'})]), ctx({titles, teams})), 'titulo').length, 0);
  assert.strictEqual(regras(validarCard(show([luta(['c', 'a', 'b', 'e'], {title: 'Tag Title'})]), ctx({titles, teams})), 'titulo').length, 1);   // só um da dupla campeã
});

// 6. sem resultado
t('6. sem resultado só é cobrado ao finalizar; promo é isenta', () => {
  const s = show([luta(['a', 'b'], {result: ''}), luta(['c', 'd'], {matchType: 'Promo', result: ''})]);
  assert.strictEqual(regras(validarCard(s, ctx()), 'semResultado').length, 0);
  const x = regras(validarCard(s, ctx({finalizar: true})), 'semResultado');
  assert.strictEqual(x.length, 1); assert.strictEqual(x[0].nivel, 'erro'); assert.strictEqual(x[0].lutaId, 0);
});

// 7. divisão misturada
t('7. homem e mulher na mesma luta sem marcar Mix: aviso confirmável', () => {
  const x = regras(validarCard(show([luta(['a', 'mul'])]), ctx()), 'mix');
  assert.strictEqual(x.length, 1); assert.strictEqual(x[0].nivel, 'aviso'); assert.ok(x[0].confirmavel); assert.ok(/MUL/.test(x[0].mensagem));
});
t('7. divisão marcada como Mix, luta só feminina ou luta só masculina: sem aviso', () => {
  assert.strictEqual(regras(validarCard(show([luta(['a', 'mul'], {division: 'Mix'})]), ctx()), 'mix').length, 0);
  assert.strictEqual(regras(validarCard(show([luta(['mul', 'mul2'], {division: 'Feminino'})]), ctx()), 'mix').length, 0);
  assert.strictEqual(regras(validarCard(show([luta(['a', 'b'])]), ctx()), 'mix').length, 0);
});
t('7. confirmação do mix sobrevive a reordenar as lutas', () => {
  const k = regras(validarCard(show([luta(['a', 'mul'])]), ctx()), 'mix')[0].id;
  const reordenado = show([luta(['c', 'd']), luta(['a', 'mul'])], {vAck: [k]});
  assert.ok(regras(validarCard(reordenado, ctx()), 'mix')[0].confirmado);
});

// 8. Royal Rumble
t('8. Royal Rumble com menos de 30: erro; com 30: ok', () => {
  assert.strictEqual(regras(validarCard(show([luta(['a', 'b', 'c'], {matchType: 'Royal Rumble'})]), ctx()), 'rumble')[0].nivel, 'erro');
  const trinta = Array.from({length: 30}, (_, i) => 'r' + i), ros = roster.concat(trinta.map(id => w(id)));
  assert.strictEqual(regras(validarCard(show([luta(trinta, {matchType: 'Royal Rumble'})]), ctx({roster: ros})), 'rumble').length, 0);
});

// 9. rivalidade parada (dica)
t('9. rivalidade ativa sem lutar junto há 3+ semanas: dica que não bloqueia', () => {
  const feuds = [{id: 'f1', sideA: ['a'], sideB: ['b'], resolved: false, heatDesde: 2800}];
  const l = validarCard(show([luta(['c', 'd'])], {date: '2026-03-02'}), ctx({feuds}));
  const x = regras(l, 'rivalidade'); assert.strictEqual(x.length, 1); assert.strictEqual(x[0].nivel, 'dica');
  const r = resumoValidacao(l); assert.ok(!r.bloqueia && !r.pedeConfirmar && r.dicas.length === 1);
});
t('9. sem dica se já estão no card, se lutaram há pouco ou se a rivalidade acabou', () => {
  const feuds = [{id: 'f1', sideA: ['a'], sideB: ['b'], resolved: false, heatDesde: 2800}];
  assert.strictEqual(regras(validarCard(show([luta(['a', 'b'])]), ctx({feuds})), 'rivalidade').length, 0);
  const recente = [{id: 'h', completed: true, date: '2026-02-23', matches: [luta(['a', 'b'])]}];
  assert.strictEqual(regras(validarCard(show([luta(['c', 'd'])]), ctx({feuds, shows: recente})), 'rivalidade').length, 0);
  assert.strictEqual(regras(validarCard(show([luta(['c', 'd'])]), ctx({feuds: [Object.assign({}, feuds[0], {resolved: true})]})), 'rivalidade').length, 0);
});

// casos de borda
t('borda: lutador removido do roster vira erro e não quebra as outras regras', () => {
  const l = validarCard(show([luta(['a', 'fantasma'])]), ctx());
  assert.strictEqual(regras(l, 'removido').length, 1); assert.ok(resumoValidacao(l).bloqueia);
});
t('borda: show vazio, null e contexto vazio não lançam exceção', () => {
  assert.deepStrictEqual(validarCard(show([]), ctx()), []);
  assert.deepStrictEqual(validarCard(null, ctx()), []);
  assert.doesNotThrow(() => validarCard(show([luta(['a', 'b'])]), {}));
});
t('borda: mensagens em inglês e função pura (não altera o show)', () => {
  const s = show([luta(['a', 'inj'])]), antes = JSON.stringify(s);
  assert.ok(/is injured/.test(validarCard(s, ctx({lang: 'en'}))[0].mensagem)); assert.strictEqual(JSON.stringify(s), antes);
});
t('ordem: erros antes de avisos antes de dicas; nova regra é só um item na lista', () => {
  const l = validarCard(show([luta(['a', 'inj']), luta(['a', 'c'])]), ctx());
  const ord = l.map(x => x.nivel); assert.deepStrictEqual(ord, ord.slice().sort((x, y) => ({erro: 0, aviso: 1, dica: 2}[x] - {erro: 0, aviso: 1, dica: 2}[y])));
  V.VALID_REGRAS.push({id: 'teste', nivel: 'dica', run: () => [{chave: 'x', vars: {}}]});
  assert.ok(validarCard(show([]), ctx()).some(x => x.regra === 'teste')); V.VALID_REGRAS.pop();
});
console.log('\n' + n + ' testes concluídos' + (process.exitCode ? ' — COM FALHAS' : ' sem falhas'));
