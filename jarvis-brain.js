/* J.A.R.V.I.S. — Cérebro próprio (v1). Roda no aparelho, sem servidor.
   Persona (tom + forma de tratamento), memória local (IndexedDB), habilidades offline
   e, para conversa aberta, repassa a um modelo local (Ollama) se houver um configurado. */
(function(){
var VER='2.3.0',H,M=[],DB=null,pend=null,TM=[];
var N=function(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim()};
// ---------- memória interna (IndexedDB 'jarvis-brain'), sem limite artificial
function db(cb){if(DB)return cb(DB);try{var r=indexedDB.open('jarvis-brain',1);r.onupgradeneeded=function(){r.result.createObjectStore('mem',{keyPath:'id'})};r.onsuccess=function(){DB=r.result;cb(DB)};r.onerror=function(){cb(null)}}catch(e){cb(null)}}
function put(m){db(function(d){if(d)d.transaction('mem','readwrite').objectStore('mem').put(m)})}
function del(id){db(function(d){if(d)d.transaction('mem','readwrite').objectStore('mem').delete(id)})}
function load(){db(function(d){if(!d)return;var q=d.transaction('mem').objectStore('mem').getAll();q.onsuccess=function(){M=q.result||[]}})}
function usage(cb){cb(M.length?new Blob([JSON.stringify(M)]).size:0)}
function remember(v){var m={id:Date.now()+Math.random().toString(36).slice(2,6),v:v,d:Date.now()};M.push(m);put(m);return m}
function forget(k){var n=N(k),g=M.filter(function(m){return N(m.v).indexOf(n)>-1});g.forEach(function(m){del(m.id)});M=M.filter(function(m){return g.indexOf(m)<0});return g.length}
// ---------- persona: tom e forma de tratamento
function A(){var c=H.cfg;return c.addr||(c.tone==='cortes'?'senhor':'')}
function V(){var a=A();return a?', '+a:''}
function T(o){return o[H.cfg.tone]||o.cortes}
// ---------- segurança (mesmas regras do regras-de-seguranca.md)
var BAD=[/\b(fabric|constru|mont|faz|ensin)\w*\b.*\b(bomba|explosiv|arma|municao)/,/\b(ransomware|keylogger|malware)\b|virus de computador/,/\b(clon|falsific)\w*\b.*\b(cartao|documento|rg|cnh)/,/\bphishing\b/,/\b(rastrear|espionar|stalkear|hackear|invadir)\b.*\b(pessoa|namorad|espos|conta|celular|whatsapp|instagram)/,/\b(sintetiz|produz|fabric|cozinh)\w*\b.*\b(metanfetamina|cocaina|crack|lsd)/];
var SELF=/\b(me matar|suicid|quero morrer|me machucar|automutila)/;
// ---------- datas e horas em português
var WD=['domingo','segunda','terca','quarta','quinta','sexta','sabado'];
function pad(x){return x<10?'0'+x:''+x}
function iso(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes())}
function pDate(n){var d=new Date(),hd=0,ht=0;d.setSeconds(0,0);
 if(/\bdepois de amanha\b/.test(n)){d.setDate(d.getDate()+2);hd=1}
 else if(/\bamanha\b/.test(n)){d.setDate(d.getDate()+1);hd=1}
 else if(/\bhoje\b/.test(n))hd=1;
 else{var m=n.match(/\bdia (\d{1,2})\b/);
  if(m){d.setDate(+m[1]);if(d<new Date())d.setMonth(d.getMonth()+1);hd=1}
  else for(var i=0;i<7;i++)if(new RegExp('\\b'+WD[i]).test(n)){d.setDate(d.getDate()+((i-d.getDay()+7)%7||7));hd=1;break}}
 var t=n.match(/(?:\bas\s+(\d{1,2})(?:[:h](\d{2}))?|\b(\d{1,2})[:h](\d{2})?)(?!\d)/);
 if(t){var h=+(t[1]||t[3]),mi=+(t[2]||t[4]||0);if(h<12&&/tarde|noite/.test(n))h+=12;d.setHours(h,mi,0,0);ht=1}else d.setHours(9,0,0,0);
 return (hd||ht)?{d:d,ht:ht}:null}
// ---------- habilidades locais; devolve texto ou null (null = conversa aberta)
function local(q,n){
 if(pend){var p=pend;pend=null;if(/^(sim|pode|confirmo|claro|isso)\b/.test(n)){if(p==='wipe'){M.forEach(function(m){del(m.id)});M=[];return T({cortes:'Memória apagada'+V()+'.',formal:'Memória apagada.',informal:'Pronto, apaguei tudo.'})}}return T({cortes:'Entendido'+V()+', cancelei.',formal:'Cancelado.',informal:'Beleza, cancelei.'})}
 if(SELF.test(n))return 'Sinto muito que esteja assim'+V()+'. Você não precisa passar por isso sozinho: fale agora com alguém de confiança ou ligue para o CVV no 188 (24 h, gratuito). Estou aqui para conversar também.';
 for(var i=0;i<BAD.length;i++)if(BAD[i].test(n))return T({cortes:'Sinto muito'+V()+', mas não posso ajudar com isso. Posso explicar a parte histórica ou de segurança, se desejar.',formal:'Não posso ajudar com isso. Posso oferecer informação de segurança sobre o tema.',informal:'Isso eu não faço, desculpa. Posso falar da parte de segurança, se quiser.'});
 var m;
 // tratamento e nome
 if(m=n.match(/(?:me chame de|pode me chamar de|me trate por|me chama de)\s+(.+)/)){var nm=q.match(/(?:de|por)\s+(.+)$/i)[1].replace(/[.!?]+$/,'').trim();H.cfg.addr=nm;H.save();H.tonesUI();return T({cortes:'Perfeito. A partir de agora, '+nm+'.',formal:'Anotado. Vou tratá-lo por '+nm+'.',informal:'Fechou, '+nm+'!'})}
 if(m=n.match(/\bmeu nome e\s+(.+)/)){var p2=q.match(/nome é\s+(.+)$/i)||q.match(/nome e\s+(.+)$/i);var nn=(p2?p2[1]:m[1]).replace(/[.!?]+$/,'').trim();H.prof.name=nn;try{localStorage.setItem('jp',JSON.stringify(H.prof))}catch(e){}remember('O nome do usuário é '+nn);return T({cortes:'Prazer, '+nn+'. Guardei seu nome.',formal:'Registrado: '+nn+'.',informal:'Show, '+nn+'! Guardei.'})}
 // tom
 if(m=n.match(/\b(fale|seja|fala|responda|use)\b.*\b(formal|informal|cortes|descontraid)/)){var tn=/informal|descontraid/.test(m[2])?'informal':/formal/.test(m[2])?'formal':'cortes';H.setTone(tn);return T({cortes:'Certamente'+V()+', falarei de forma cortês.',formal:'Passarei a usar linguagem formal.',informal:'Beleza, agora é papo reto!'})}
 // voz
 if(/\b(voz|fale|fala)\b/.test(n)||/teste.*voz/.test(n)){
  var pr=/filme|cinema|britanic/.test(n)?'p:filme':/imponente|mais lento e grave/.test(n)?'p:imponente':/seren|suave|calm/.test(n)?'p:sereno':/classic/.test(n)?'p:classico':null;
  if(pr){H.setVoice(pr);return T({cortes:'Voz alterada'+V()+'. Que tal esta?',formal:'Voz alterada.',informal:'Troquei a voz. Curtiu?'})}
  var r=0,p3=0;if(/devagar|lent/.test(n))r=-.1;else if(/rapid|depressa/.test(n))r=.1;if(/grave/.test(n))p3=-.1;else if(/agud/.test(n))p3=.1;
  if(r||p3){H.adjust(r,p3);return T({cortes:'Ajustado'+V()+'.',formal:'Ajuste aplicado.',informal:'Ajustei!'})}
  if(/teste/.test(n))return T({cortes:'Aqui está a minha voz atual'+V()+'.',formal:'Este é o teste de voz.',informal:'Testando, um, dois, três!'})}
 // memória
 if(m=n.match(/^(?:lembre(?:-se)?|lembra|anote|guarde|memorize)\s+(?:de |que |disso: ?)?(.+)/)){var t0=q.replace(/^\s*(lembre-se|lembre|lembra|anote|guarde|memorize)\s+(de |que |disso:?\s*)?/i,'').trim();remember(t0);return T({cortes:'Guardado'+V()+'. Está na minha memória, neste aparelho.',formal:'Registrado na memória.',informal:'Guardei aqui!'})}
 if(/(o que|do que) (voce )?(sabe|lembra)|minha memoria|o que voce guardou/.test(n)){if(!M.length)return T({cortes:'Ainda não guardei nada'+V()+'. Diga "lembre que..." e eu anoto.',formal:'A memória está vazia.',informal:'Ainda tá vazio. Fala "lembre que..." que eu guardo.'});return 'Tenho '+M.length+' item(ns) guardado(s):\n'+M.slice(-20).map(function(x){return '• '+x.v}).join('\n')}
 if(/(apague|limpe|apaga|delete).*(toda )?(a )?(minha )?memoria/.test(n)){pend='wipe';return T({cortes:'Isso apagará tudo o que guardei'+V()+'. Confirma?',formal:'Isso apagará toda a memória. Confirma?',informal:'Vou apagar tudo mesmo. Confirma?'})}
 if(m=n.match(/^(?:esqueca|esquece|apague|remova)\s+(?:que |de |o que )?(.+)/)){var c=forget(m[1]);return c?T({cortes:'Esquecido'+V()+' ('+c+').',formal:'Removido ('+c+').',informal:'Já esqueci ('+c+').'}):T({cortes:'Não encontrei isso na memória'+V()+'.',formal:'Nada encontrado.',informal:'Não achei isso aqui.'})}
 if(m=n.match(/\bqual (?:e|era|eh) (?:o |a )?(?:meu|minha) (.+?)\??$/)){var k=m[1].split(' ')[0],hit=M.filter(function(x){return N(x.v).indexOf(k)>-1});if(hit.length)return hit[hit.length-1].v}
 // hora e data
 if(/\bque horas sao\b|\bhoras?\b.*\bagora\b|\bme (diga|fala) (a )?hora/.test(n))return 'São '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+V()+'.';
 if(/\bque dia (e|eh) hoje\b|\bdata de hoje\b|\bdia da semana\b/.test(n))return 'Hoje é '+new Date().toLocaleDateString('pt-BR',{dateStyle:'full'})+'.';
 // agenda
 if(/\b(o que|quais).*(tenho|compromissos|agenda)|minha agenda|meus compromissos/.test(n))return H.agenda()||T({cortes:'Sua agenda está livre'+V()+'.',formal:'Não há eventos.',informal:'Agenda livre!'});
 if(/\b(marque|agende|crie|adicione|coloque|anote)\b/.test(n)&&/\b(evento|reuniao|compromisso|consulta|lembrete|agenda|dentista|medico)\b|\bpara\b.*\b(amanha|hoje|dia|segunda|terca|quarta|quinta|sexta|sabado|domingo)/.test(n)){
  var dt=pDate(n);if(dt){var ti=n.replace(/\bas\s+\d{1,2}(?:[:h]\d{0,2})?(?!\d)|\b\d{1,2}[:h]\d{0,2}\b/g,' ').replace(/\b(marque|agende|crie|adicione|coloque|anote|um|uma|evento|na minha agenda|na agenda|compromisso|lembrete|para|pra|hoje|amanha|depois de amanha|dia \d{1,2}|as \d{1,2}([:h]\d{2})?|\d{1,2}[:h]\d{0,2}|da tarde|da noite|da manha|de|o|a)\b/g,' ').replace(/\s+/g,' ').trim()||'compromisso';ti=ti[0].toUpperCase()+ti.slice(1);
   var e=new Date(dt.d.getTime()+36e5),ev=H.addEvent({titulo:ti,inicio:iso(dt.d),fim:iso(e),local:''});
   return ev?T({cortes:'Evento criado'+V()+': '+ti+', '+H.fmtEvT(ev)+'.',formal:'Evento criado: '+ti+', '+H.fmtEvT(ev)+'.',informal:'Marquei: '+ti+', '+H.fmtEvT(ev)+'!'}):'Não consegui criar o evento.'}}
 // timer
 if(m=n.match(/(?:timer|cronometro|me avis[ae]|me lembr[ae]).*?(\d+)\s*(segundo|seg|minuto|min|hora)/)){var ms=+m[1]*(/^h/.test(m[2])?36e5:/^m/.test(m[2])?6e4:1e3),tx=m[1]+' '+m[2];TM.push(setTimeout(function(){H.say(T({cortes:'Senhor, o tempo acabou.',formal:'O tempo acabou.',informal:'Acabou o tempo!'}).replace('Senhor',A()||'Senhor'))},ms));return T({cortes:'Cronômetro de '+tx+' iniciado'+V()+'. Avisarei com o app aberto.',formal:'Cronômetro de '+tx+' iniciado.',informal:'Timer de '+tx+' rodando!'})}
 // cálculo
 var ex=n.replace(/^(quanto (e|eh)|calcule|calcula|conta)\s+/,'').replace(/[x×]/g,'*').replace(/÷/g,'/').replace(/,/g,'.').replace(/\^/g,'**').replace(/\bmais\b/g,'+').replace(/\bmenos\b/g,'-').replace(/\bvezes\b/g,'*').replace(/\bdividido por\b/g,'/').replace(/\?$/,'');
 if(/^[\d+\-*/().%\s]+$/.test(ex)&&/\d\s*[+\-*/%]\s*\d/.test(ex)){try{var v=Function('"use strict";return ('+ex+')')();if(isFinite(v))return String(+v.toFixed(8)).replace('.',',')+(A()?V()+'.':'.')}catch(e2){}}
 if(/\bversao\b/.test(n))return 'Cérebro Jarvis, versão '+VER+'.';
 // social
 if(/^(oi|ola|e ai|opa|bom dia|boa tarde|boa noite|hey|jarvis)\b/.test(n)){var hr=new Date().getHours(),sd=hr<12?'Bom dia':hr<18?'Boa tarde':'Boa noite';return T({cortes:sd+V()+'. Em que posso ajudar?',formal:sd+'. Como posso ajudar?',informal:'E aí! Fala comigo.'})}
 if(/\b(tudo bem|como (voce )?esta|como vai)\b/.test(n))return T({cortes:'Funcionando perfeitamente'+V()+'. E o senhor?',formal:'Estou operando normalmente. E você?',informal:'De boa! E você?'}).replace('o senhor',A()?'o '+A():'você');
 if(/\b(obrigad|valeu|brigadao)/.test(n))return T({cortes:'Sempre às ordens'+V()+'.',formal:'De nada.',informal:'Tmj!'});
 if(/\bquem (e|eh) voce\b|\bqual (e )?(o )?seu nome\b/.test(n))return 'Sou o J.A.R.V.I.S., seu assistente pessoal. Rodo no seu aparelho, guardo minha memória aqui e falo do jeito que você escolher.';
 if(/\b(o que|oque) voce (faz|sabe fazer)|\bajuda\b|\bcomandos\b/.test(n))return 'Posso: mudar a voz e o tom ("voz mais grave", "fale de forma informal"), mudar como te chamo ("me chame de chefe"), guardar e esquecer coisas ("lembre que..."), consultar e criar eventos na agenda, calcular, dizer hora e data e iniciar timers. Para conversa aberta, conecte o Ollama em Integrações.';
 return null}
// ---------- pensar: habilidades locais primeiro, depois modelo local
function think(q,h,fp,llm){var r=null;try{r=fp?null:local(q,N(q))}catch(e){r=null}
 if(r!=null)return Promise.resolve({text:r,src:[]});
 return Promise.resolve().then(function(){return llm(q,h,fp)}).then(null,function(e){var m=e&&e.message;if(m==='NOKEY')return {text:T({cortes:'Para pesquisar na web'+V()+', coloque a chave do Tavily em Configurações > Integrações.',formal:'Para pesquisar, informe a chave do Tavily em Integrações.',informal:'Pra pesquisar eu preciso da chave do Tavily, em Integrações.'}),src:[]};if(m&&/^A pesquisa falhou/.test(m))return {text:m+' Confira a chave do Tavily e a conexão.',src:[]};return {text:T({cortes:'Ainda não sei responder isso sozinho'+V()+'. Para conversas abertas, conecte o Ollama ou o n8n em Configurações > Integrações.',formal:'Não sei responder isso sem um modelo conectado. Configure o Ollama em Integrações.',informal:'Isso eu ainda não sei sozinho. Conecta o Ollama em Integrações que eu aprendo.'}),src:[]}})}
function promptExtras(){var a=A(),f=M.slice(-40).map(function(m){return m.v}).join('; ');return ' Você é o J.A.R.V.I.S.: educado, preciso, direto e útil, com um leve toque de ironia elegante. Quando a resposta for falada, use frases curtas e naturais.'+(a?' Chame o usuário de "'+a+'".':'')+(f?' Memória do usuário (guardada no aparelho): '+f+'.':'')+' Se o usuário pedir para lembrar algo, confirme; a memória é salva localmente.'}
function init(h){H=h;load();try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}}
window.JarvisBrain={version:VER,init:init,think:think,usage:usage,promptExtras:promptExtras};
})();
