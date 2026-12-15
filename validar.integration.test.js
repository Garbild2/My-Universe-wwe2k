const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1360,height:1100},acceptDownloads:true});const p=await ctx.newPage();
let errs=[],dlg=[],decline=false;p.on('pageerror',e=>{errs.push(e.message);console.log('ERR',e.message)});
p.on('dialog',async d=>{dlg.push(d.type()+': '+d.message());if(d.type()==='prompt')return d.accept('NOVO JOGO');if(d.type()==='confirm'&&decline)return d.dismiss();return d.accept();});
await p.goto(process.env.APP_URL||'http://localhost:8765/index.html');await p.waitForTimeout(400);
const ok=(n,c)=>{console.log(c?'ok  -':'FALHOU -',n);if(!c)process.exitCode=1;};
await p.evaluate(()=>{
 const mk=(id,n,x)=>Object.assign({id,name:n,brand:'Raw',role:'Lutador',division:'Masculino',card:'Main Eventer',alignment:'Face',status:'Ativo',origin:'EUA',stats:{wins:0,losses:0,draws:0}},x||{});
 S.roster=[mk('a','Alpha'),mk('b','Bravo'),mk('c','Charlie'),mk('d','Delta'),mk('e','Eva',{division:'Feminino'}),mk('g','Golf',{status:'Lesionado'})];
 S.teams=[];S.feuds=[];
 S.titles=[{id:'T1',name:'World Title',brand:'Raw',champ:'a',history:[],defs:0}];
 S.shows=[{id:'s1',name:'Raw 1',type:'Show semanal',brand:'Raw',brands:['Raw'],date:'2026-06-01',matches:[],completed:false}];
 S.weeklyPush={Raw:{key:'s1',singles:['c'],tags:[],prev:[],prevTags:[]}};
 S=mig(JSON.parse(JSON.stringify(S)));save();B='Raw';go('shows');});
const add=async(slots,type,title)=>p.evaluate(([sl,ty,ti])=>{openBuilder('s1');BLD.type=ty||'Single';BLD.n=sl.length;bldResize();BLD.slots=sl.slice();BLD.title=ti||'';const n=S.shows[0].matches.length;bldAdd();const r=S.shows[0].matches.length-n;closeBuilder();return r;},[slots,type,title]);
// 1 lesionado
decline=true;dlg.length=0;let r=await add(['g','b']);ok('lesionado: pede confirmação e recusar NÃO adiciona',r===0&&dlg.some(x=>/Golf está lesionado\. Troque o lutador ou confirme/.test(x)));
decline=false;dlg.length=0;r=await add(['g','b']);ok('lesionado: confirmar adiciona',r===1);
ok('builder lista lesionado com 🩹',await p.evaluate(()=>{openBuilder('s1');BLD.tab='Todos';bldG();const t=document.getElementById('bldG').textContent;closeBuilder();return t.includes('🩹 Golf');}));
// 5 título sem campeão = erro bloqueante
dlg.length=0;r=await add(['c','d'],'Single','World Title');ok('título sem campeão na luta: BLOQUEIA (erro)',r===0&&dlg.some(x=>/⛔.*campeão \(Alpha\)/.test(x)));
r=await add(['a','d'],'Single','World Title');ok('título com campeão na luta: adiciona',r===1);
// 2 duplo
dlg.length=0;decline=true;r=await add(['a','c']);ok('duplo: pede confirmação; recusar não adiciona',r===0&&dlg.some(x=>/Alpha está escalado em 2 lutas/.test(x)));
decline=false;r=await add(['a','c']);ok('duplo: confirmar explicitamente adiciona e registra',r===1&&await p.evaluate(()=>!!S.shows[0].valOk['duplo:a']));
// 7 mista
dlg.length=0;r=await add(['e','b']);ok('mista: aviso e marca intencional ao confirmar',r===1&&await p.evaluate(()=>S.shows[0].matches[3].intencional===true)&&dlg.some(x=>/mistura homens e mulheres/.test(x)));
await p.evaluate(()=>{draw();});
// UI
ok('painel "Revisão do card" visível',await p.$('.vpanel')!==null&&/REVISÃO DO CARD/.test(await p.$eval('.vpanel',e=>e.textContent)));
const badges=await p.$$eval('.vbadge',e=>e.map(x=>x.textContent));console.log(badges);ok('ícone de aviso na luta afetada (lesionado)',badges.length===1&&/⚠/.test(badges[0]));
await p.screenshot({path:'/tmp/val_painel.png'});
// clicar na mensagem leva à luta
await p.evaluate(()=>window.scrollTo(0,0));await p.click('.vpanel .vi .vtx');await p.waitForTimeout(250);
ok('tocar na mensagem destaca a luta (vflash)',await p.$('.vflash')!==null);
// finalizar: erros (sem resultado) impedem
await p.evaluate(()=>tryComplete('s1'));await p.waitForTimeout(150);
let modal=await p.$eval('#valm',e=>e.innerText);ok('finalizar abre a revisão com erros (sem resultado)',/sem resultado/.test(modal)&&/voltar e corrigir/i.test(modal)&&!/finalizar mesmo assim/i.test(modal));
await p.screenshot({path:'/tmp/val_modal_erro.png'});
await p.evaluate(()=>valFinish('s1'));ok('valFinish com erro NÃO conclui',await p.evaluate(()=>!S.shows[0].completed));
await p.evaluate(()=>{valClose();S.shows[0].matches.forEach((m,i)=>{if(m.matchType!=='Promo')setMatchResult('s1',i,m.participants[0]);});});
await p.evaluate(()=>tryComplete('s1'));await p.waitForTimeout(150);
modal=await p.$eval('#valm',e=>e.innerText);ok('só avisos: oferece "Finalizar mesmo assim"',/finalizar mesmo assim/i.test(modal)&&!/voltar e corrigir/i.test(modal));
await p.screenshot({path:'/tmp/val_modal_aviso.png'});
await p.click('#valm .add.red');await p.waitForTimeout(150);ok('Finalizar mesmo assim conclui o show',await p.evaluate(()=>S.shows[0].completed===true));
// show finalizado editado: perde resultado -> erro volta no painel
await p.evaluate(()=>{setMatchResult('s1',0,'');draw();});ok('show finalizado editado: erro "sem resultado" no painel',/sem resultado/.test(await p.$eval('.vpanel',e=>e.textContent)));
// lutador removido do roster
await p.evaluate(()=>{S.roster=S.roster.filter(x=>x.id!=='b');save();draw();});ok('lutador removido: mensagem clara e app não quebra',/removido do roster/.test(await p.$eval('.vpanel',e=>e.textContent)));
// EN
await p.evaluate(()=>setLang('en'));await p.waitForTimeout(300);ok('EN: painel traduzido com nomes interpolados',/CARD REVIEW/.test(await p.$eval('.vpanel',e=>e.textContent))&&/Golf is injured/.test(await p.$eval('.vpanel',e=>e.textContent)));
await p.screenshot({path:'/tmp/val_en.png'});await p.evaluate(()=>setLang('pt'));
// push ignorado e dica em show novo
await p.evaluate(()=>{S.roster.push({id:'b',name:'Bravo',brand:'Raw',role:'Lutador',division:'Masculino',status:'Ativo',stats:{wins:0,losses:0,draws:0}});
 S.shows.push({id:'s2',name:'Raw 2',type:'Show semanal',brand:'Raw',brands:['Raw'],date:'2026-06-08',matches:[{t:'',participants:['a','b'],matchType:'Single',result:'',title:''}],completed:false});S.weeklyPush.Raw={key:'s2',singles:['c','d'],tags:[],prev:[],prevTags:[]};save();draw();});
const v2=await p.evaluate(()=>valRun(S.shows[1],'montar').map(x=>x.regra));ok('push semanal ignorado aparece como aviso',v2.includes('push_ignorado'));
// ---- backup só lutadores
const [dl]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>{go('bk');exportRoster();})]);
const fp=await dl.path();const bk=JSON.parse(require('fs').readFileSync(fp,'utf8'));
ok('backup de lutadores: só roster (sem shows/títulos)',bk.tipo==='lutadores'&&bk.roster.length===6&&!bk.shows&&!bk.titles&&bk.roster.every(x=>x.role==='Lutador'));
bk.roster.push({id:'zz',name:'Novato',brand:'Marte',role:'Lutador',division:'Masculino'});bk.roster.find(x=>x.name==='Alpha').origin='Brasil';
await p.evaluate(t=>importRoster(t),JSON.stringify(bk));await p.waitForTimeout(500);
ok('importar lutadores: atualiza existente, adiciona novo (brand inválida→Free Agency), mantém shows',await p.evaluate(()=>S.roster.find(x=>x.name==='Alpha').origin==='Brasil'&&S.roster.find(x=>x.name==='Novato').brand==='Free Agency'&&S.shows.length===2&&S.roster.length===7));
ok('arquivo inválido: mensagem sem alterar',await p.evaluate(()=>{const n=S.roster.length;importRoster('{"x":1}');return S.roster.length===n&&/inválido/i.test($('msg').textContent);}));
await p.screenshot({path:'/tmp/val_backup.png'});
// ---- redefinir roster global
await p.evaluate(()=>go('globalRoster'));await p.waitForTimeout(150);
ok('botão Redefinir roster no Roster Global',/REDEFINIR ROSTER/.test(await p.$eval('.grfoot',e=>e.textContent)));
decline=true;dlg.length=0;await p.evaluate(()=>rosterReset());await p.waitForTimeout(150);ok('recusar a confirmação não muda nada',await p.evaluate(()=>S.roster.some(r=>r.brand==='Raw')));
decline=false;await p.evaluate(()=>rosterReset());await p.waitForTimeout(500);
ok('redefinir: todos os lutadores na Free Agency, Ativo, títulos vagos, push limpo',await p.evaluate(()=>S.roster.filter(r=>r.role==='Lutador').every(r=>r.brand==='Free Agency'&&r.status==='Ativo')&&!S.titles.some(t=>t.champ)&&!Object.keys(S.weeklyPush).length&&S.shows.length===2));
await p.screenshot({path:'/tmp/val_reset_roster.png'});
// ---- novo jogo
const [dl2]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>{go('bk');novoJogo();})]);await p.waitForTimeout(600);
const full=JSON.parse(require('fs').readFileSync(await dl2.path(),'utf8'));
ok('novo jogo: baixa backup completo antes',full.shows.length===2&&full.roster.length===7);
ok('novo jogo: universo no modo padrão (sem lutadores/shows/rivalidades, brands e títulos padrão)',await p.evaluate(()=>S.roster.length===0&&S.shows.length===0&&S.feuds.length===0&&S.titles.length>0&&S.titles.every(t=>!t.champ)&&BR3.length>=3));
decline=true;await p.evaluate(()=>{S.roster.push({id:'q',name:'Q',role:'Lutador',brand:'Raw',status:'Ativo'});save();novoJogo();});await p.waitForTimeout(300);ok('novo jogo: cancelar não reseta',await p.evaluate(()=>S.roster.length===1));
console.log('erros de página:',errs.length);ok('sem erros de JS',errs.length===0);
await b.close();})();
