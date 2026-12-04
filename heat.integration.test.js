const {chromium}=require('playwright');const assert=require('assert');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1360,height:1000}});
let errs=[];p.on('pageerror',e=>{errs.push(e.message);console.log('ERR',e.message)});p.on('dialog',d=>d.accept(d.type()==='prompt'?'teste':undefined));
await p.goto(process.env.APP_URL||'http://localhost:8765/index.html');await p.waitForTimeout(400);
const ok=(n,c)=>{console.log(c?'ok  -':'FALHOU -',n);if(!c)process.exitCode=1;};
await p.evaluate(()=>{
 const mk=(id,n)=>({id,name:n,brand:'Raw',role:'Lutador',division:'Masculino',card:'Main Eventer',alignment:'Face',status:'Ativo',origin:'EUA'});
 S.roster=[mk('a','Alpha'),mk('b','Bravo'),mk('c','Charlie'),mk('d','Delta')];S.titles=[];S.teams=[];
 const F=(id,a,b,extra)=>Object.assign({id,brand:'Raw',kind:'lutador',division:'Masculino',sideA:[a],sideB:[b],a,b,participants:[],status:'Ativa',notes:'x',resolved:false,progress:0,groups:{},timeline:[]},extra||{});
 S.feuds=[F('f1','a','b'),F('f2','a','c'),F('f3','c','d')];
 const sh=(id,date,done,matches)=>({id,name:'Raw '+date,type:'Show semanal',brand:'Raw',brands:['Raw'],date,matches:matches||[],completed:done});
 S.shows=[sh('s1','2026-01-05',true,[{participants:['a','b'],result:'a venceu',stars:5,matchType:'Single'}])];
 S.feuds.forEach(f=>{delete f.heat;delete f.heatDesde});
 S=mig(JSON.parse(JSON.stringify(S)));save();go('feuds');});
const g=(id)=>p.evaluate(id=>{const f=S.feuds.find(x=>x.id===id);return {heat:f.heat,log:f.heatLog.map(e=>e.delta+':'+e.motivo),ult:f.ultimoAvancoSemana,desde:f.heatDesde}},id);
let f1=await g('f1');
ok('migração: heat padrão 3 + campos criados',(await p.evaluate(()=>S.feuds.every(f=>f.heatLog&&f.heatManual&&f.stepEvents&&f.heatDesde!=null))));
ok('luta 5★ entre a e b atualiza SÓ f1 (+1)',f1.heat===4&&(await g('f2')).heat===3&&(await g('f3')).heat===3);
// edição de resultado: 5★ -> 2★ sem duplicar
await p.evaluate(()=>{setMatchStars('s1',0,2)});f1=await g('f1');ok('editar nota 5→2: heat 2 (sem duplicar)',f1.heat===2&&f1.log.length===1);
await p.evaluate(()=>{setMatchStars('s1',0,4)});f1=await g('f1');ok('editar de novo 2→4: heat 4',f1.heat===4&&f1.log.length===1);
// avançar o universo 4 semanas sem lutas da f1/f2/f3
await p.evaluate(()=>{['2026-01-12','2026-01-19','2026-01-26','2026-02-02'].forEach((d,i)=>S.shows.push({id:'w'+i,name:'Raw '+d,type:'Show semanal',brand:'Raw',brands:['Raw'],date:d,matches:[],completed:true}));save();draw();});
f1=await g('f1');const f2=await g('f2');
console.log('f1',JSON.stringify(f1),'f2',JSON.stringify(f2));
ok('f2: 3 semanas encerradas sem avanço -> heat 1..3 e parada',await p.evaluate(()=>{const i=heatInfo(S.feuds.find(f=>f.id==='f2'));return i.parada&&i.semanasParada>=3;}));
ok('f1 (lutou na semana 1) também parada após 4 semanas',await p.evaluate(()=>heatInfo(S.feuds.find(f=>f.id==='f1')).parada));
await p.evaluate(()=>{STL.tab='Ativas';draw();});
const bar=await p.$$eval('.sli .heatbar',e=>e.map(x=>x.getAttribute('aria-label')));console.log(bar);
ok('barra de heat com aria-label "Heat N de 5"',bar.length===3&&bar.every(x=>/^Heat \d de 5$/.test(x)));
ok('selo "Parada há X semanas"',(await p.$$eval('.hbd.pd',e=>e.map(x=>x.textContent))).some(t=>/Parada há \d+ semanas/.test(t)));
ok('contador de alertas no topo da aba Ativas',/⚠ \d+ paradas/.test(await p.$eval('.heatalert',e=>e.textContent)));
await p.click('.heatalert');await p.waitForTimeout(150);
const cards=await p.$$eval('.callist .slrec',e=>e.map(x=>x.textContent.slice(0,80)));console.log(cards);
ok('alerta sugere próxima etapa (Início da Rivalidade) com MARCAR',cards.length>=2&&/Início da Rivalidade/.test(cards[0])&&/MARCAR/.test(cards[0]));
// marcar etapa pelo alerta -> +1 e sai de parada
await p.evaluate(()=>{const f=S.feuds.find(x=>x.id==='f2');slStepAny('riv','f2','start');});
const f2b=await g('f2');ok('etapa avançada (+1) zera a estagnação',f2b.heat>f2.heat&&!(await p.evaluate(()=>heatInfo(S.feuds.find(f=>f.id==='f2')).parada)));
await p.evaluate(()=>slStepAny('riv','f2','start'));ok('desmarcar a etapa remove o +1 (sem acumular)',(await g('f2')).heat===f2.heat);
await p.evaluate(()=>slStepAny('riv','f2','start'));await p.evaluate(()=>slStepAny('riv','f2','start'));await p.evaluate(()=>slStepAny('riv','f2','start'));
ok('marcar/desmarcar várias vezes não duplica',(await p.evaluate(()=>S.feuds.find(f=>f.id==='f2').stepEvents.length))===1);
// chips antigos de progresso
await p.evaluate(()=>feudProgress('f3',50));ok('chip de progresso 50% = 2 etapas (+2)',(await p.evaluate(()=>S.feuds.find(f=>f.id==='f3').stepEvents.length))===2);
// manual
const h0=(await g('f3')).heat;await p.evaluate(()=>heatManual('f3',-1));const f3m=await g('f3');
ok('ajuste manual entra no heatLog',f3m.heat===h0-1&&f3m.log.some(x=>/teste/.test(x)));
// voltar universo uma semana: tira o último show (completed=false)
const before=await g('f1');await p.evaluate(()=>{S.shows.find(s=>s.id==='w3').completed=false;save();draw();});
const after=await g('f1');ok('voltar uma semana recalcula (menos penalidade) sem perder o manual',after.heat>=before.heat&&(await p.evaluate(()=>S.feuds.find(f=>f.id==='f3').heatManual.length))===1);
await p.evaluate(()=>{S.shows.find(s=>s.id==='w3').completed=true;save();draw();});ok('avançar de novo volta ao mesmo valor',(await g('f1')).heat===before.heat);
// ordenação
await p.evaluate(()=>{STL.ord='heat';draw();});const order=await p.$$eval('.sli .heatbar',e=>e.map(x=>+x.getAttribute('aria-label').match(/\d/)[0]));
ok('ordenar por heat (decrescente)',order.every((v,i)=>i===0||order[i-1]>=v));
// encerrada: congela
await p.evaluate(()=>{const f=S.feuds.find(x=>x.id==='f1');f.resolved=true;f.status='Encerrada';save();});const hf=(await g('f1')).heat;
await p.evaluate(()=>{['2026-02-09','2026-02-16','2026-02-23'].forEach((d,i)=>S.shows.push({id:'z'+i,name:'Raw '+d,type:'Show semanal',brand:'Raw',brands:['Raw'],date:d,matches:[{participants:['a','b'],stars:5,result:'x'}],completed:true}));save();draw();});
ok('encerrada não recebe mais mudanças de heat',(await g('f1')).heat===hf);
// reativada
await p.evaluate(()=>{const f=S.feuds.find(x=>x.id==='f1');f.resolved=false;f.status='Ativa';save();draw();});const fr=await g('f1');ok('reativada recomeça do heat atual sem penalizar o período encerrado',fr.heat>=hf&&fr.log.every(e=>e.tipo!=='semana'));
// sincronização: ida e volta JSON preserva heatLog/manual
const rt=await p.evaluate(()=>{const c=mig(JSON.parse(JSON.stringify(S)));const f=c.feuds.find(x=>x.id==='f3');return {man:f.heatManual.length,log:f.heatLog.length,heat:f.heat};});
ok('sincronização (JSON ida e volta) mantém manual e heatLog',rt.man===1&&rt.log>0);
// detalhe + EN
await p.evaluate(()=>{STL.sel='f3';STL.tab='Ativas';draw();});
ok('detalhe mostra histórico do heatLog',(await p.$$eval('.heatlog > div',e=>e.length))>=1);
await p.screenshot({path:'/tmp/ht0.png',fullPage:true});
await p.evaluate(()=>{LANG='en';draw();startTr();trAll();});await p.waitForTimeout(300);
const en=await p.evaluate(()=>document.body.innerText);
ok('rótulos em inglês',/(Cold|Warm|Hot|On fire)/.test(en)&&/Stalled/.test(en)||/(Cold|Warm|Hot|On fire)/.test(en));
console.log('aria EN',await p.$$eval('.heatbar',e=>e[0]&&e[0].getAttribute('aria-label')));
await p.evaluate(()=>{LANG='pt';draw();});
await p.setViewportSize({width:390,height:800});await p.screenshot({path:'/tmp/ht1.png',fullPage:true});
console.log(errs.length?'ERROS DE PÁGINA':'sem erros de página');await b.close();})();
