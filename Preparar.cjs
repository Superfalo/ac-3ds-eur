// Superfalo/ac-3ds-eur RC2. Node 20+, DolphinTool.
// node Preparar.cjs DolphinTool.exe USA.iso Europe.rvz Spanish.iso
// Use a new output file. Keep all disc images outside the repository.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {execFileSync} = require('node:child_process');
const assert = require('node:assert/strict');
const [tool, usa, eur, dest] = process.argv.slice(2);
const check=process.argv.includes('--check'),verify=process.argv.includes('--verify');
assert(!(check&&verify),'Choose either --check or --verify');
assert(dest && /\.iso$/i.test(dest),'Specify a .iso destination');
if(verify)assert(fs.existsSync(dest),'Missing converted ISO');
else if(!check)assert(!fs.existsSync(dest),'Choose a new .iso output path');
const hex = s => Buffer.from(s, 'hex');
function read(fd, pos, len) {
  const b = Buffer.alloc(len);
  assert.equal(fs.readSync(fd, b, 0, len, pos), len);
  return b;
}
function archives(fd) {
  const h = read(fd, 0, 0x430);
  assert.equal(h.toString('ascii', 0, 6), 'GAFE01');
  assert.equal(h[7], 0);
  const size = h.readUInt32BE(0x428);
  assert(size < 8e6);
  const fst = read(fd, h.readUInt32BE(0x424), size);
  const n = fst.readUInt32BE(8);
  const files = {};
  for (let i=12; i<n*12; i+=12) {
    if (fst[i]) continue;
    const j = n*12 + fst.readUInt32BE(i);
    const name = fst.toString('ascii', j, fst.indexOf(0,j));
    if (['forest_1st.arc','forest_2nd.arc','foresta.map','foresta.rel.szs','audiorom.img'].includes(name)) {
      const offset = fst.readUInt32BE(i+4), len = fst.readUInt32BE(i+8);
      assert(len < 9e6);
      files[name] = {offset, bytes: read(fd, offset, len)};
    }
  }
  return files;
}
function member(a,name) {
  assert.equal(a.toString('ascii',0,4),'RARC');
  const u = i=>a.readUInt32BE(i);
  for(let i=32+u(44),n=u(40);n--;i+=20) {
    if(a[i+4]&2) continue;
    const j=32+u(52)+a.readUInt16BE(i+6);
    if(a.toString('ascii',j,a.indexOf(0,j))!==name) continue;
    const start=32+u(12)+u(i+8), end=start+u(i+12);
    assert(end<=a.length);
    return a.subarray(start,end);
  }
  throw Error('Missing '+name);
}
function european(a,name,count) {
  const b=member(a,name+'.bin');
  assert.equal(b.toString('ascii',0,8),'MESGbmg1');
  assert.equal(b.readUInt16BE(40),count);
  assert.equal(b.readUInt16BE(42),4);
  const data=b.indexOf('DAT1',48+4*count);
  assert.equal(b.toString('ascii',data,data+4),'DAT1');
  const offset=i=>i===count ? b.length : data+8+b.readUInt32BE(48+4*i);
  return Array.from({length:count},(_,i)=>{
    assert(offset(i)<=offset(i+1) && offset(i+1)<=b.length);
    return b.subarray(offset(i),offset(i+1));
  });
}
function repack(a,key,count,convert) {
  const data=member(a,key+'_data.bin'), table=member(a,key+'_data_table.bin');
  assert.equal(table.readUInt32BE(count*4),0);
  let old=0, used=0, changed=0;
  const rows=Array.from({length:count},(_,i)=>{
    const end=table.readUInt32BE(4*i);
    assert(end>=old && end<=data.length);
    const src=data.subarray(old,end);
    const row=Buffer.from(convert(src,i));
    if(!row.equals(src)) changed++;
    old=end;
    used+=row.length;
    return row;
  });
  assert(used<=data.length, key+' overflow');
  data.fill(0);
  let pos=0;
  rows.forEach((v,i)=>{
    pos+=v.copy(data,pos);
    table.writeUInt32BE(pos,4*i);
  });
  rows.forEach((v,i)=>assert(v.equals(data.subarray(i?table.readUInt32BE(4*i-4):0,table.readUInt32BE(4*i)))));
  console.log(key,{changed,used,capacity:data.length});
  return changed;
}
// Sizes include the 0x7f prefix. See mFont_cont_info_tbl in m_font_main.c_inc.
const sizes='222325225555524444468a68a222222222222222222222222222222222222222222222222222222263333244333222222226334322622333322222244ce';
function split(b,pal) {
  const result=[];
  for(let i=0;i<b.length;) {
    if(b[i] !== (pal?128:127)) {result.push(b[i++]);continue;}
    const size=pal ? b[i+1] : parseInt(sizes[b[i+1]],16);
    if(!(size>=(pal?5:2) && i+size<=b.length)) throw Error('truncated control');
    result.push(b.toString('hex',i+(pal?2:1),i+size));
    i+=size;
  }
  return result;
}
const isOp=x=>typeof x==='string';
const byte=n=>n.toString(16).padStart(2,'0');
const fixed={
  '0a0008':'5900','05000f':'09030001','050010':'090300ff',
  '050011':'09040001','050012':'090400ff','030005':'09020007',
  '010001':'00','010002':'01','010003':'02',
  '040000':'1a','040001':'1b','040002':'1c','040003':'2e','040004':'40',
  '040005':'2f','040006':'71','040007':'1d','040008':'1e','040009':'1f',
  '04000a':'20','04000b':'21','04000c':'22','04000d':'23','04000e':'30',
  '040010':'75','040011':'74','050000':'04','050001':'55','050004':'06',
  '050005':'07','050006':'0d','050007':'19','050008':'5300','050009':'5301',
  '05000a':'5302','05000c':'60','05000d':'72','05000e':'73',
  '090000':'5d','090001':'5c','090002':'09010004','090003':'09070001',
  '0a0006':'5100','0a0007':'5101','0a0011':'5b','080008':'080000fe'
};
const isChoice=x=>/^(16|17|18|79|7a)/.test(x);
function important(x){
  return /^(00|01|06|07|08|09(?!00|01)|0a|0b|0c|0d|0e|0f|1[0-9]|4[1-9a]|55|56|57|58|5e|5f|60|62|63|6a|77|78|79|7a)/.test(x);
}
function slots(seq) {
  return seq.filter(x=>/^(1[a-b]|2[4-f]|3[1-f]|40|71)$/.test(x)).sort().join();
}
function commonWords(a,b) {
  const words=t=>t.map(x=>isOp(x)?' ':String.fromCharCode(x)).join('').toLowerCase().match(/[a-z]{3,}/g)||[];
  const x=new Set(words(a)), y=new Set(words(b));
  if(!x.size || !y.size)return true;
  return [...x].some(w=>y.has(w));
}
// Original Spanish adaptations for missing PAL text. Brackets preserve
// US controls. Each menu keeps the complete US branch table.
const edited={
  "7231": "\u00a1Bueno, adi\u00f3s!|[00]",
  "7232": "\u00a1Cu\u00eddate mucho!|[00]",
  "7233": "\u00a1Cu\u00eddate!|[00]",
  "7234": "\u00a1Hasta pronto!|[00]",
  "7235": "Ya hablaremos.|[00]",
  "7236": "Vuelve a escribirme.|[00]",
  "7237": "Escr\u00edbeme pronto.|[00]",
  "7238": "\u00a1A ver si quedamos!|[00]",
  "7239": "Ven a verme un d\u00eda.|[00]",
  "7240": "Hablamos pronto.|[00]",
  "7241": "Eso es todo por hoy.|[00]",
  "7242": "\u00a1Sal\u00fadame si me ves!|[00]",
  "7243": "Hasta otra.|[00]",
  "7244": "\u00a1A ver si me ayudas!|[00]",
  "7245": "Espero verte ma\u00f1ana.|[00]",
  "7246": "Espero verte pronto.|[00]",
  "7247": "\u00a1Que tengas buen d\u00eda!|[00]",
  "7248": "\u00a1Hasta la pr\u00f3xima!|[00]",
  "7249": "Espero tu respuesta...|[00]",
  "7250": "Cont\u00e9stame pronto.|[00]",
  "13538": "Llamar|[00]",
  "15834": "\u00bfQuieres leer una|[50e11ed704]melod\u00eda del [50e11ed704]pueblo o|descargar el programa|de lectura al [50198cdc08]e-Reader?",
  "15835": "Pon el [50198cdc08]e-Reader en la|[50198cdc10]Game Boy Advance y|con\u00e9ctala a la [50198cdc08]Nintendo|[50198cdc08]GameCube.[04]|[02]Prepara el [50198cdc08]e-Reader|para leer una tarjeta|[50e11ed711]Animal Crossing-e.[0308]|Pulsa el [5032877d08]Bot\u00f3n A.[04]|[02][05c35f00]Pasa la tarjeta de la[0308]|[05c35f00]melod\u00eda por el e-Reader.[5904][09090001]|[01]",
  "15836": "Lo siento,[0306] no he podido|leer la tarjeta.[04]|[02]Revisa la conexi\u00f3n[0308] y|vuelve a intentarlo.|[00]",
  "15837": "Lo siento,[0306] no he podido|descargar el programa|al [50198cdc08]e-Reader.[04]|[02]Revisa la conexi\u00f3n[0308] y|vuelve a intentarlo.|[00]",
  "15838": "Pon el [50198cdc08]e-Reader en la|[50198cdc11]Game Boy Advance y|con\u00e9ctala a la [50198cdc08]Nintendo|[50198cdc08]GameCube.[04]|[02]Pon el [50198cdc08]e-Reader en|modo [50e11ed70d][50e11ed70d]comunicaci\u00f3n.[0306]|Cuando est\u00e9 listo,|pulsa el [5032877d08]Bot\u00f3n A.[04]|[02]|[05c35f00]Descargando...[0308]|[05c35f00]Espera un momento.[5904][09090001]|[01]",
  "15839": "La [50198cdc11]Game Boy Advance|no est\u00e1 bien conectada.[04]|[02]Revisa la conexi\u00f3n y|vuelve a intentarlo.|[00]",
  "15840": "El [50198cdc08]e-Reader est\u00e1 listo.[04]|[02][090000ff]\u00bfQuieres leer ahora una|tarjeta [50e11ed711]Animal Crossing-e?",
  "15851": "Lo siento, [1a],[0306]|pero para usar este|servicio debes ir a la|oficina de tu pueblo.|[00]",
  "15852": "Muchas gracias por tu|visita.[0308] \u00a1Vuelve pronto!|[00]",
  "15853": "Lo siento,[0304] tu buz\u00f3n est\u00e1|lleno[0308] y no podemos|enviarte m\u00e1s cartas.[04]|[02]Vuelve[0308] cuando hayas|vaciado el buz\u00f3n.[04]|[02]Gracias[0304] por usar la|[50e11ed719]terminal del e-Reader.|[00]",
  "15854": "\u00a1Hola, [1a]![030c]|Gracias por usar la|[50e11ed719]terminal del e-Reader.[04]|[02]\u00bfQuieres leer una|tarjeta [50e11ed711]Animal Crossing-e?[04]|[02]\u00bfO prefieres descargar|el programa de lectura|al [50198cdc08]e-Reader?",
  "15855": "Pon el [50198cdc08]e-Reader en la|[50198cdc08]Game Boy [50198cdc07]Advance y|con\u00e9ctala a la [50198cdc08]Nintendo|[50198cdc08]GameCube.[04]|[02]Pon el [50198cdc08]e-Reader en|modo [50e11ed70d]comunicaci\u00f3n.[0308]|Pulsa el [5032877d08]Bot\u00f3n A cuando|est\u00e9 listo.[04]|[02][05c35f00]Ya puedes pasar una[0308]|[05c35f00]tarjeta Animal Crossing-e.[5904][09090001]|[01]",
  "15856": "Lo siento,[0306] no he podido|leer la tarjeta.[04]|[02]Revisa la conexi\u00f3n[0308] y|vuelve a intentarlo.[04]|[02]Muchas gracias[0304]|por tu visita.|[00]",
  "15857": "Lo siento,[0306] no he podido|descargar el programa|al [50198cdc08]e-Reader.[04]|[02]Vuelve a intentarlo[0308]|tras revisar la conexi\u00f3n.[04]|[02]Gracias[0304] por tu visita.|[00]",
  "15858": "En ese caso,[0306] pon el|[50198cdc08]e-Reader en la [50198cdc08]Game Boy|[50198cdc07]Advance[0306] y con\u00e9ctala a|la [50198cdc11]Nintendo GameCube.[04]|[02]Pon el [50198cdc08]e-Reader en|modo [50e11ed70d]comunicaci\u00f3n.[0306]|Pulsa el [5032877d08]Bot\u00f3n A cuando|est\u00e9 listo.[04]|[02]|[05c35f00]Descargando...[0308]|[05c35f00]\u00a1Espera un momento![5904][09090001]|[01]",
  "15859": "La [50198cdc11]Game Boy Advance|no est\u00e1 bien conectada.[04]|[02]Vuelve a intentarlo[0308]|tras revisar la conexi\u00f3n.[04]|[02]Gracias[0304] por tu visita.|[00]",
  "15860": "Tu [50198cdc08]e-Reader ya puede|leer tarjetas.[04]|[02][090000ff]\u00bfQuieres leer una|tarjeta [50e11ed711]Animal Crossing-e?",
  "15861": "Te he enviado a casa|por correo la carta[0304]|de esa tarjeta.[030c]|Gracias[0304] por tu visita.|[00]",
  "15862": "Gracias.[0308] \u00a1Vuelve pronto!|[00]",
  "15863": "Ya he analizado hoy la|tarjeta que acabas|de pasar.[04]|[02]Solo puedo analizar|cada tarjeta una vez|al d\u00eda.[04]|[02]Vuelve otro d\u00eda,|por favor.[0308] Gracias.|[00]",
  "15864": "La carta de tu tarjeta|[50e11ed712]Animal Crossing-e ya|est\u00e1 en camino.[04]|[02]La recibir\u00e1s en el|pr\u00f3ximo reparto.[030c]|Gracias.|[00]",
  "5339": "[09000017][05c35f00]No puedo leer ni guardar|datos en tu [05c35f00]tarjeta de|memoria.[04]|[02]Tengo que volver a la|pantalla del t\u00edtulo.[04]|[02]Comprueba que la|[50198cdc0b]Memory Card est\u00e9 bien|insertada[0308] e int\u00e9ntalo|de nuevo.|[00]",
  "10306": "[0c050002][09000015]\u00a1Ja, ja![0306] Me lo figuraba.[0310]|[0900000e]\u00a1En [3c], el d\u00eda [3d],|[0306][1a]![04]|[02][090000ff]Esa noche,[0304] todo el mundo|estar\u00e1 junto al lago.[030c]|\u00a1T\u00fa tambi\u00e9n deber\u00edas|venir,[0306] [1c]!|[00]",
  "11748": "[09000017]Lo siento much\u00edsimo,[0306]|pero hoy se celebra el|[50e11ed702]E3.[04]|[02]No aceptamos cartas.[030c]|Disculpa las molestias.[090000ff]|[01]",
  "11749": "Oye,[0306] hoy se celebra el|[50e11ed702]E3.[04]|[02]No guardamos cartas|durante el [50e11ed702]E3.[030c]|[5100][05969696](\u00a1No damos abasto!)[5101][090000ff]|[01]",
  "12259": "[09000015]\u00bfQuieres descargar el|programa de dise\u00f1os en|tu [50198cdc10]Game Boy Advance?[0314][04]|[02][090000ff]\u00bfO prefieres [0900000b]traer un|dise\u00f1o original de tu|[50198cdc10]Game Boy Advance?",
  "12260": "[09000004]Ah,[0302] \u00bfseguro?[0310] [09000015]De acuerdo.[0310]|\u00a1Si necesitas algo,[0308]|no dudes en ped\u00edrmelo!|[00]",
  "12269": "[090000ff]\u00bfLeo la tarjeta ahora|o quieres que prepare|tu [50198cdc08]e-Reader para leer|[0900000b]tarjetas Animal Crossing-e?",
  "12288": "[090000ff]Pon[0306] el [50198cdc08]e-Reader en la|[50198cdc04]Game [50198cdc0b]Boy Advance|y con\u00e9ctala a la|[50198cdc11]Nintendo GameCube.[04]|[02]Sigue los pasos de la|[50198cdc10]Game Boy Advance hasta|que el [50198cdc08]e-Reader pueda|leer tarjetas.[04]|[02]Pulsa el [5032877d08]Bot\u00f3n A cuando|est\u00e9 todo listo.[04]|[02][05c35f00]Pasa ahora la tarjeta[0306]|[05c35f00]por el e-Reader para|[05c35f00]leer el dise\u00f1o.[5904][09090001]|[01]",
  "12289": ".[0302].[0302].[0308]Qu\u00e9 raro.[04]|[02]Parece que la [50198cdc08]Game Boy|[50198cdc07]Advance y el [50198cdc08]e-Reader|no est\u00e1n bien conectados.[04]|[02]Comprueba que la|[50198cdc10]Game Boy Advance no|est\u00e9 apagada[0306] ni en|[50e11ed70a]modo pausa.[04]|[02]Cuando hayas revisado|la conexi\u00f3n, podr\u00e9|ayudarte.[04]|[02]Mientras tanto,[0308]|[0900000b]\u00bfpuedo hacer algo m\u00e1s|por ti?",
  "12290": "[09000004]\u00a1Eh![0310] [0900000f]Qu\u00e9 raro.[0304] No he|podido[0304] leer nada...[04]|[02][09000015]Comprueba la conexi\u00f3n|y que la tarjeta sea la|correcta.[0308] \u00bfPuedes volver|a intentarlo?[04]|[02][090000ff]Mientras tanto,[0306] \u00bfhay[0308]|[0900000b]algo m\u00e1s que pueda|hacer por ti?",
  "12291": "[09000004]\u00a1Eh![0310] [0900000f]Qu\u00e9 raro.[0304] No he|podido[0304] escribir nada...[04]|[02][09000015]\u00bfPuedes revisar todas|las conexiones[0308] y volver|a intentarlo?[04]|[02][090000ff]Mientras tanto,[0306] \u00bfhay[0308]|[0900000b]algo m\u00e1s que pueda|hacer por ti?",
  "12292": "[090000ff]Pon[0306] el [50198cdc08]e-Reader en la|[50198cdc04]Game [50198cdc0b]Boy Advance|y con\u00e9ctala a la|[50198cdc11]Nintendo GameCube.[04]|[02]Pon la [50198cdc10]Game Boy Advance|en [50e11ed712]modo comunicaci\u00f3n.|Cuando est\u00e9 lista,|pulsa el [5032877d08]Bot\u00f3n A.[04]|[02]|[05c35f00]Enviando datos...[0306]|[05c35f00]\u00a1Espera un momento![5904][09090001]|[01]",
  "12294": "[090000ff]\u00bfNecesitas algo m\u00e1s?[0308]|[0900000b]\u00bfEl qu\u00e9?",
  "12295": "[09000015]\u00a1S\u00ed![0302] Eh,[0304] \u00a1claro que s\u00ed![0310]|[0900000b]\u00bfEn qu\u00e9 puedo ayudarte?|",
  "12304": "[09000015]\u00a1Vale![0310] \u00a1Ya he terminado![04]|[02][090000ff]\u00bfQuieres leer una|tarjeta [50198cdc08]e-Reader?|",
  "12305": "[090000ff]\u00bfNecesitas algo m\u00e1s?[0308]|[0900000b]\u00bfEl qu\u00e9?",
  "13540": "[09000016]No apartes la mirada.[0310]|[09000017]Si lo haces,[0305] no podr\u00e9|curarte las penas del|coraz\u00f3n,[0306] [1c].|[00]",
  "13542": "[09000001][030a]\u00a1Deja de lloriquear![0303]|\u00a1Venga, espabila[0304] un|poco,[0304] [1a]![04]|[02][09000016]\u00a1Pareces un beb\u00e9!|[00]",
  "13544": "[09000017]S\u00ed,[0304] bueno,[0304] ya nos veremos.[030a]|En fin.[0308] Con permiso[0304].[0304].[0304].|[00]",
  "13546": "[09000017]No te enteras de nada,|[0304]\u00bfverdad?[0310]|[09000016].[0304].[0304].[0304]Bueno,[0308] hasta luego.|[00]",
  "13548": "[090000ff]Mira,[0304] no tengo tiempo[0308]|para charlar contigo,|[0304]\u00bfvale,[0308] [1c]?|[00]",
  "13550": "No tengo ganas de hablar[0306].[0306].[0306].[030c]|[09000016]Por favor,[0306] \u00a1enti\u00e9ndelo!|[00]",
  "16024": "[09000004]\u00a1Oye![0308] [09000012]\u00a1Qu\u00e9 bien te lo|sabes![0304] Todo el mundo[0304]|[090000ff]sabe que en [2e]|se acampa de maravilla.[04]|[02]Vale,[0306] me toca comprar|tu [74][31], \u00bfno?[0306]|[0c030016]\u00a1Aqu\u00ed tienes![04]|[02][0c03000d]\u00a1Espero que [3f] bayas|sean suficientes![04]|\u00a1Gracias por jugar!|[00]",
  "624": "[0900000b][030a]\u00bfY bien?[030c] \u00bfQuer\u00edas algo|o no,[0308] [1c]?|[00]",
  "625": "[09000017]\u00bfAh, s\u00ed?[0306] Vale.[04]|Si te acuerdas de lo que|ibas a decirme,[0304] av\u00edsame,|[0308][1c].|[00]",
  "626": "[09000016]\u00a1[1a]![030c] \u00a1Qu\u00e9 raro|est\u00e1s![0308] Si tienes algo|que decirme,[0303] \u00a1su\u00e9ltalo,|[0306][1c]!|[00]",
  "627": "[09000005]\u00a1Eh! [0308]\u00a1Venga ya![030c] Me paro|a escucharte [0306]y ahora|resulta que no tienes|nada que decir,[0308] \u00bf[1c]?[04]|[02][09020002][09080001]\u00a1Oye![030a] \u00a1Eso de tomarle el|pelo a la gente est\u00e1 mal![0306]|\u00a1Muy mal![0306] \u00a1MUY MAL![0306]|[00]",
  "628": "[0900000b]\u00a1Un momento![030c]|\u00bfNo hab\u00edas venido|a hablar de algo|conmigo?[04] [090000ff]En fin,[0306] vale.|[00]",
  "629": "[09000002]\u00bfEh?[0304] \u00bfDe verdad?[0306] Vaya.[030c]|Esta vez cre\u00eda que s\u00ed|quer\u00edas algo,[0306] [1c].|[030a]\u00a1Qu\u00e9 despiste el m\u00edo!|[00]",
  "630": "[09000017]\u00bfAh, s\u00ed?[030f] Seguro que|se te ha olvidado.[0308]|Y seguro que era algo|genial,[0308] [1c].|[00]",
  "631": "[09020002][09080001][09000001]\u00a1Si no tienes nada que|decirme, no me pares![030f]|\u00a1Tengo cosas que hacer![0306]|\u00a1En serio,[0308] [1c]!|[00]",
  "632": "[09000002]\u00bfEh?[0308] \u00bfC\u00f3mo?[0308]|\u00bfQu\u00e9 es eso de \"nada\"?[030c]|Me est\u00e1s tomando el|pelo, \u00bfeh,[0308] [1c]?|[00]",
  "633": "[09000002]\u00bfC\u00f3mo dices?[030c]|[09000016]\u00bfMe has parado para|nada?[0304] \u00a1Qu\u00e9 morro![04]|[02]Aunque no lo creas,[0304]|tengo mucho que hacer,|[0306][1c].[0306] \u00a1Much\u00edsimo!|[09020002][09080001]|[00]",
  "634": "[0900000b]\u00bfDe veras?[030c] \u00bfNo necesitas|nada,[0308] [1a]?[0306]|\u00bfSeguro?[04]|[02][090000ff]\u00a1Cuando bajes de las|nubes,[0304] vuelve a verme,|[0306][1c]!|[00]",
  "635": "[09000004]\u00bfEh?[0310] [09000015]En fin.[0306] Hasta a los|mejores [0304]se nos olvidan|cosas.[0308] \u00a1A ti te pasar\u00e1|a diario![0306] \u00a1Ja, ja, ja!|[00]",
  "636": "[09000001][0308]\u00bfQu\u00e9?[0304] \u00a1Pero ser\u00e1s...![0310]|[09000016]\u00a1No me hagas perder el|tiempo![0306] \u00a1H\u00e1blame solo|si es importante![04]|[02]\u00a1Tengo [0306]mil cosas que|hacer![0306] \u00a1Usa la cabeza|de vez en cuando!|[09020002][09080001]|[00]",
  "637": "[09000016]\u00bfQu\u00e9?[0302] \u00bfQu\u00e9?[0304] \u00bfQUEEEE?[030c]|\u00bfPor qui\u00e9n me tomas?[030c]|\u00a1Algo te traes entre|manos, lo s\u00e9![04]|[02][090000ff]\u00a1D\u00edmelo ya![0308]|\u00a1Me va a dar algo![030c]|\u00a1Aaargh![0308] \u00bfA qu\u00e9 has|venido, renacuajo?|[00]",
  "638": "[090000ff]\u00bfEn serio?[0310]|\u00a1No me ocultes nada!|[00]",
  "639": "[09000004]\u00bfQu\u00e9 significa eso?[0310]|[09000016]\u00a1Ya [0304]te vale![030c]|Si no tienes nada que|decirme, \u00a1d\u00e9jame en paz!|[09020002][09080001]|[00]",
  "640": "[0900000b]\u00bfAh, s\u00ed?[0310]|[09000016]Entonces,[0308] \u00bfpara qu\u00e9|me has parado?|[00]",
  "641": "[090000ff]\u00bfQu\u00e9 pasa?[0310] Alguna raz\u00f3n|[0900000b]tendr\u00e1s para robarme|mi valioso tiempo.[0306]|\u00bfO es por fastidiar?[04]|[02][09000016]\u00a1Eh![0306] \u00a1Estate quieto![0308]|Si tienes algo que decir,|\u00a1dilo![0306] \u00a1Rapidito!|[00]",
  "12258": "[090000ff]Cuando dices \"otras|cosas\",[0308] [0900000b]\u00bfa qu\u00e9 te|refieres exactamente?",
  "13539": "[09000007][0305]No puedes ser mala|persona...[0303] Con esos|ojos tan bonitos...|[04]|[02][09000017]Perdona [0303]que dudara de ti.[0310]|[09000012][0314]Si de puro inocente|casi das pena[0306].[0306].[0306].[0306][09020005][09080003]|[00]",
  "13541": ".[0306].[0306].[0306][09000004][0310][09000017]Oye,[0306] no pongas esa cara,|[0303][1c].[030a] \u00a1Venga,[0303] \u00e1nimo![0310]|Fue culpa m\u00eda,[0303] de verdad.[09020005][09080005]|[00]",
  "13543": "[09000002][05969696][5100]\u00a1Ah![0308] \u00bfQu\u00e9 he hecho?[0310]|[05969696]\u00a1Soy lo que m\u00e1s detesto![030a]|[05969696]\u00a1Solo he pensado en m\u00ed|[05969696]y en mis problemas![5101][04]|[02][09000015]Supongo que todo el|mundo tiene cosas que|hacer,[0308] \u00bfverdad,[0304] [1a]?[04]|[02][09000017]Qu\u00e9 mal he quedado.[0310]|[090000ff]Voy a reflexionar[0308] para|ser mejor animal,|[0304][1c].[41]|[00]",
  "13545": "[09000015]\u00a1Era broma,[0306] colega![0310]|Solo te estaba picando|un poco,[0304] \u00a1entre amigos![04]|[02]\u00a1Perd[0304]\u00f3[0304]o[0304]o[0304]o[0304]o[0304]o[0304]o[0304]o[0304]o[0304]o[0304]n![41]|[00]",
  "13547": ".[0304].[0304].[0304][09000015]\u00a1Ay,[0304] retiro lo dicho![04]|[02][09000017]Creo que me he pasado.[030c]|[09000015]Lo siento,[0308] [1c].[41]|[00]",
  "13549": "Pues, la verdad,[030c]|me preguntaba[0306] si no|ser\u00edas una de esas|personas tan raras.|[04]|[02][090000ff]\u00a1Pero me pareces de lo|m\u00e1s normal,[0306] [1c]!|[04]|[02][09000015]\u00a1Igual soy yo quien est\u00e1|fatal por preocuparse|por semejante tonter\u00eda![09020005][09080003][0301]|[00]"
};
function editMessage(src,id){
  const chars={'|':205,'\u00a1':0,'\u00bf':1,'\u00e1':35,'\u00e9':124,'\u00ed':130,'\u00f1':135,'\u00f3':137,'\u00fa':143};
  const out=[];
  for(const token of edited[id].match(/\[[0-9a-f]+\]|./g)){
    if(token.length>1)out.push(127,...hex(token.slice(1,-1)));
    else{
      const c=chars[token]??token.charCodeAt(0);
      assert(chars[token]!==undefined||c>=32&&c<=126);
      out.push(c);
    }
  }
  if(!edited[id].endsWith('[00]')&&!edited[id].endsWith('[01]')){
    const seq=split(src,false),j=seq.findIndex(x=>isOp(x)&&isChoice(x));
    assert(j>=0,'Missing original menu at '+id);
    for(const x of seq.slice(j))if(isOp(x))out.push(127,...hex(x));else out.push(x);
  }
  const b=Buffer.from(out);
  assert.deepEqual(split(b,false).filter(isOp),split(src,false).filter(isOp),'Controls at '+id);
  return b;
}
// PAL moved the first-meeting dialogue to later blocks. Use both English
// scripts as anchors and require the same events and variable IDs.
// The earlier train sequence has its own branch destinations. Reuse
// Spanish dialogue only, splicing in the original US menu or jump.
function legacyTrain(rows,id,es,en,gender){
  const k=id+9826;
  const src=split(rows[id],false);
  let dst=split(convert(rows[k],es[k],en[k],k,gender),false);
  const menu=x=>isOp(x)&&isChoice(x);
  const jump=x=>isOp(x)&&x.startsWith('0e');
  if(id===1135){
    const j=dst.indexOf('09090001');
    assert(j>0);
    dst=dst.slice(j+1);
  }
  if(src.some(menu)){
    const i=src.findIndex(menu),j=dst.findIndex(menu);
    assert.equal(src[i],dst[j]);
    dst=dst.slice(0,j).concat(src.slice(i));
  }else if(src.some(jump)){
    const j=dst.findIndex(jump);
    if(id===1134||id===1148){
      assert(dst.includes('07'));
      dst=['09090001',...dst.slice(0,dst.indexOf('07')+1),'04',205,'02','09090001',
        0,...Buffer.from('Ya he vuelto!')];
    }else if(j>=0)dst=dst.slice(0,j);
    else{
      assert.equal(dst.pop(),'00');
    }
    dst=dst.concat(src.slice(src.findIndex(jump)));
  }
  assert.deepEqual(dst.filter(isOp).filter(important),src.filter(isOp).filter(important));
  assert.equal(slots(dst.filter(isOp)),slots(src.filter(isOp)));
  return Buffer.from(dst.flatMap(x=>isOp(x)?[127,...hex(x)]:[x]));
}
function greetingIndex(i,src,rows) {
  if(i<11141||i>11282)return i;
  const j=i+(i<11212?525:i<11268?361:362);
  const a=split(src,false),b=split(rows[j],false);
  const norm=t=>t.filter(x=>!isOp(x)).map(x=>String.fromCharCode(x)).join('').toLowerCase().replace(/[^a-z0-9]/g,'');
  const x=norm(a),y=norm(b);
  const reviewed=[11159,11238,11241,11263,11265,11268].includes(i);
  if(!x.length||(!reviewed&&x!==y)||(reviewed&&x.slice(0,12)!==y.slice(0,12)))return i;
  const ops=t=>t.filter(isOp);
  if(slots(ops(a))!==slots(ops(b))||ops(a).filter(important).join()!==ops(b).filter(important).join())return i;
  return j;
}
function compatibleSlots(us,translated){
  // Spanish may omit repeated mentions or the player's name.
  // Never introduce a new substitution other than built-in names.
  const source=slots(us).split(',').filter(Boolean),dest=slots(translated).split(',').filter(Boolean);
  return dest.every(x=>source.includes(x)||x==='1a'||x==='2f') &&
    source.every(x=>dest.includes(x)||['1a','1b','2f'].includes(x));
}
function convert(src,es,en,id,gender) {
  if(edited[id])return editMessage(src,id);
  const usText=split(src,false),usCmd=usText.filter(isOp);
  if(!commonWords(usText,split(en,true))) throw Error('alignment');
  const buf=[], choices=usCmd.filter(isChoice);
  const emit=s=>{if(!s||s.length+2!==parseInt(sizes[parseInt(s.slice(0,2),16)],16)*2)throw Error('opcode');buf.push(127,...hex(s));};
  const pal=split(es,true);
  let phone=id===10974;
  for(const t of pal){
    if(phone&&t==='010003'){emit('73');emit('06');phone=false;}
    if(t==='0b000405'&&usCmd.includes('0c0503f2')){emit('0c0503f2');continue;}
    if(t==='ff0001003c'){emit('5a14');continue;}
    if(!isOp(t)){if(t===127)throw Error('reserved');buf.push(t);continue;}
    const type=parseInt(t.slice(0,2),16),v=parseInt(t.slice(2,6),16),arg=t.slice(6);
    // Preserve US-specific quest effects and branch targets by message ID.
    if(id===11027&&t==='0c000030d1')continue;
    if(id===11034&&(t==='030005'||t==='030004'))continue;
    if(id===6346&&t==='0b0006'){for(const op of usCmd.filter(x=>x.startsWith('0a')))emit(op);continue;}
    if([2847,2848].includes(id)&&t==='0b000001'){emit(usCmd.find(x=>x.startsWith('0c02')));continue;}
    if((id===380&&t==='030000')||(id===11115&&t==='090009'))continue;
    if([2221,2222,2225,2226,2258,13324,15166].includes(id)){
      const op=type===2&&v>=5&&v<=8?byte(10+v):type===12&&v===0?'0e':null;
      if(op){emit(usCmd.find(x=>x.startsWith(op)));continue;}
    }
    if(fixed[t]) {emit(fixed[t]);if(t==='04000c'&&usCmd.includes('76')){buf.push(32);emit('76');}continue;}
    switch(type){
    case 1:
      if(v===10&&arg.startsWith('00'))emit('67'+arg.slice(2));
      else if([4,9,11].includes(v)&&arg.startsWith('00'))emit(({4:'03',9:'52',11:'58'})[v]+arg.slice(2));
      else throw Error('time');
      break;
    case 2:
      if(v<5){
        const original=choices.shift();
        if(!original||original.length!==arg.length+2)throw Error('choices');
        emit(original);
      }else emit(['0f','10','11','12','77','78'][v-5]+arg);
      break;
    case 3:
      if(v<5)emit('090200'+byte(v+1));
      else if(v===6)emit('090800'+arg);else throw Error('demo');
      break;
    case 4:
      if(v<18||v>42)throw Error('variable');
      emit(byte(v<=27?v+18:v<=37?v+26:v+11));break;
    case 5:
      if(v===2||v===3){emit(v===2?'5e':'62');emit('04');}
      else throw Error('window');
      break;
    case 6:
      emit('090000'+({0:'ff',24:'fd',25:'fe',39:'2a'}[v]??byte(v<24?v:v<39?v-2:v-3)));break;
    case 7:
      emit('090100'+byte([1,2,3,4,5,6,7,13,10,11,12,14][v]));break;
    case 8:emit(byte(65+v));break;
    case 9:emit('090900'+byte(v-4));break;
    case 10:
      if(v<5)emit(byte(75+v));
      else if(v>=11&&v<=16)emit('59'+byte(v-8));
      else if(v===18||v===19)emit((v===18?'57':'56')+arg);
      else throw Error('audio');
      break;
    case 11:
      if(v<=4)emit('0c'+['02','03','09','05','05'][v]+'00'+byte(parseInt(arg,16)+(v===4?100:0)));
      else if(v>=9&&v<=18)emit('0c0000'+byte(v-6));
      else if(v===5||v===7)emit(v===5?'0c000002':'0c000001');
      else if(v>=19&&v<=25)emit('0c'+['010001','010002','040001','060001','070001','080001','080002'][v-19]);
      else throw Error('quest');
      break;
    case 12:emit(['0e','63','13','14','15',null,null,'6a'][v]+arg);break;
    case 19:{
      // The US engine has no PAL gender inflection. Select a static variant.
      if(v<=2)break;
      const variants=hex(arg).toString('latin1').split('\xfe');
      if(variants.length<2)throw Error('grammar');
      const s=variants[v===20?gender:0];
      if(s.includes('\x7f'))throw Error('grammar');
      buf.push(...Buffer.from(s,'latin1'));break;
    }
    case 255:
      // Ignore PAL-only styling rather than copying invalid command bytes.
      break;
    default:throw Error('unsupported');
    }
  }
  const b=Buffer.from(buf),cmd=split(b,false).filter(isOp);
  // US 0x20 renders the day, 0x1e the month. PAL Spanish puts the day first.
  if(id===10950)assert.equal(cmd.filter(x=>['1f','20','1e','1d'].includes(x)).join(),'1f,20,1e,1d');
  if(cmd.filter(important).join()!==usCmd.filter(important).join())throw Error('flow');
  if(!compatibleSlots(usCmd,cmd)&&!([4597,9279,11121,14427,14559,14563,14567,14623].includes(id)&&!slots(cmd).split(',').filter(Boolean).some(x=>!usCmd.includes(x))))throw Error('slots');
  if(b.length>1500)throw Error('length');
  return b;
}

// The USA engine uses repeated count labels that PAL leaves untranslated.
const countLabels={
  "piece": "pieza",
  "pieces": "piezas",
  "sheet": "hoja",
  "sheets": "hojas",
  "suit": "traje",
  "suits": "trajes",
  "bunch": "ramo",
  "bunches": "ramos",
  "bag": "bolsa",
  "bags": "bolsas",
  "turnip": "nabo",
  "turnips": "nabos",
  "book": "libro",
  "books": "libros",
  "inches": "pulgadas",
  "yards": "yardas",
  "miles": "millas",
  "make yourself at home.": "Est\u00e1s en tu casa."
};
const creditRoles={
  "Staff Credits": "Cr\u00e9ditos",
  "Producer": "Producci\u00f3n",
  "Character Animation": "Animaci\u00f3n",
  "Character Design": "Dise\u00f1o de personajes",
  "Screen Design": "Dise\u00f1o de pantalla",
  "Interior Design": "Interiorismo",
  "Field Design": "Dise\u00f1o del entorno",
  "Effect Design": "Efectos",
  "Event Design": "Eventos",
  "Design Support": "Apoyo de dise\u00f1o",
  "Sound Director": "Direcci\u00f3n de sonido",
  "Field BGM": "M\u00fasica exterior",
  "Indoor BGM": "M\u00fasica interior",
  "Event BGM": "M\u00fasica de eventos",
  "Sound Effect Program": "Efectos de sonido",
  "Sound Support": "Apoyo de sonido",
  "Script": "Guion",
  "Program Director": "Direcci\u00f3n t\u00e9cnica",
  "Program": "Programaci\u00f3n",
  "NES Emulator Program": "Emulador de NES",
  "Technical Support": "Soporte t\u00e9cnico",
  "Supervisor": "Supervisi\u00f3n",
  "Debug Support": "Apoyo de pruebas",
  "Debug": "Pruebas",
  "Special Thanks": "Agradecimientos",
  "Executive Producer": "Producci\u00f3n ejecutiva",
  "NOA Localization Team": "Localizaci\u00f3n de NOA",
  "English Translation": "Traducci\u00f3n inglesa",
  "English Writing & Editing": "Redacci\u00f3n inglesa",
  "Localization Management": "Gesti\u00f3n de idiomas",
  "NOA Engineering Team": "Ingenier\u00eda de NOA",
  "Library Support Team": "Soporte de librer\u00edas"
};
function localLabel(v,i){
  const key=v.toString('latin1');
  if((i>=670&&i<=672)||(i>=1382&&i<=1532)||i===1901){
    if(Object.hasOwn(countLabels,key))return encodeLabel(countLabels[key]);
  }
  // Credit positions differ between editions. Do not mix individual names by index.
  if((i>=1258&&i<=1359)||(i>=1915&&i<=2038)){
    for(const [role,es] of Object.entries(creditRoles)){
      if(key.endsWith(role)){
        const prefix=key.slice(0,-role.length);
        if(!/[A-Za-z]/.test(prefix))return Buffer.concat([v.subarray(0,prefix.length),encodeLabel(es)]);
      }
    }
    return v;
  }
}
function encodeLabel(s){
  const chars={'\u00e1':35,'\u00e9':124,'\u00ed':130,'\u00f1':135,'\u00f3':137,'\u00fa':143};
  return Buffer.from([...s].map(c=>{const code=chars[c]??c.charCodeAt(0);assert(c.charCodeAt(0)<127||chars[c]);return code;}));
}
function unpack(a){
  assert.equal(a.toString('ascii',0,4),'Yaz0');
  const n=a.readUInt32BE(4);
  assert(n>0&&n<=0x2000000);
  const b=Buffer.alloc(n);
  let i=16,p=0;
  while(p<n){
    const mask=a[i++];
    for(let bit=128;bit&&p<n;bit>>=1){
      if(mask&bit)b[p++]=a[i++];
      else{
        const pair=a.readUInt16BE(i);i+=2;
        const dist=(pair&4095)+1,len=pair>>12?(pair>>12)+2:a[i++]+18;
        assert(dist<=p&&p+len<=n);
        for(let j=0;j<len;j++){b[p]=b[p-dist];p++;}
      }
      assert(i<=a.length);
    }
  }
  return b;
}

function catalog(map,szs,section){
  const b=unpack(szs),j=b.readUInt32BE(16)+section*8,start=b.readUInt32BE(j)&~1;
  const tables=new Map();
  for(const [,off,size,key] of map.matchAll(/^\s*([0-9a-f]+)\s+([0-9a-f]+)\s+[0-9a-f]+\s+4\s+((?:itemName_|ftrName2?_)[a-z]+)\s+dataobject\.obj/gm)){
    const pos=parseInt(off,16),len=parseInt(size,16);
    assert(pos+len<=b.readUInt32BE(j+4)&&len%16===0);
    tables.set(key,b.subarray(start+pos,start+pos+len));
  }
  assert.equal(tables.size,18);
  // Match named, fixed-size graphics across all three builds before transplanting.
  const graphics=new Map(),seen=new Set(),variants=new Map();
  for(const [,off,size,key] of map.matchAll(/^\s*([0-9a-f]+)\s+([0-9a-f]+)\s+[0-9a-f]+\s+(?:32|4)\s+(\S+)\s+dataobject\.obj/gm)){
    if(/^(?:fri_win_(?:bell|cash)_tex|kei_win_quit_tex|lat_letter(?:26_test[12]|63_cloth[678])_tex|rom_conveni_ent|rom_shop3_ent|rom_shop4_1_base_tex|rom_shop4_[12]_(?:us_)?sign0[123]?_tex)$/.test(key)){
      const pos=parseInt(off,16),len=parseInt(size,16);
      assert(pos+len<=b.readUInt32BE(j+4));
      if(!variants.has(key))variants.set(key,[]);
      variants.get(key).push(b.subarray(start+pos,start+pos+len));
      continue;
    }
    if(!/^(?:obj_shop_soldout|kai_sousa_(?:icons|letters|punct|ok|backspace|cursor|space|caps|small|inkmoji)|onp_win_(?:[qa-g]|play|erase|ok)|ef_kore|cam_win_camera|obj_[sw]_(?:notice|sightmap|melody)|elc_win_light|kan_win_(?:map|acre)|inv_mwin_(?:items|bells|letters)|inv_(?:mushi|sakana)_moji|tim_win_[a-z]+|clk_win_[a-z]+|cal_win_[a-z]+|dia_win_[a-z]+|fri_win_[a-z]+|tyo_win_[a-z]+|pas_win_[a-z]+|kei_win_[a-z]+|pos_win_post|fkm_win_house|mny_win_money|dir_win_diary|clg_win_(?:top|bottom))_tex(?:_rgb_(?:i4|ia8))?$/.test(key) && !/^(?:obj_[sw]_post_side1_tex_txt|log_win_logo(?:[34]_tex)?)$/.test(key))continue;
    const pos=parseInt(off,16),len=parseInt(size,16);
    if(seen.has(key)){graphics.delete(key);continue;}
    seen.add(key);
    assert(pos+len<=b.readUInt32BE(j+4),key);
    graphics.set(key,b.subarray(start+pos,start+pos+len));
  }
  return {tables,b,graphics,variants};
}

// Yaz0 minimum estimated bit cost per suffix. Distances are 1..4096.
function pack(b) {
  const dst=Buffer.alloc(16+b.length+Math.ceil(b.length/8));
  dst.write('Yaz0');dst.writeUInt32BE(b.length,4);
  const head=new Int32Array(65536).fill(-1),prev=new Int32Array(4096);
  const hash=i=>((b[i]*251+b[i+1])*251+b[i+2])&65535;
  function add(i){const h=hash(i);prev[i&4095]=head[h];head[h]=i;}
  function best(i) {
    let len=2,dist=0,limit=Math.min(273,b.length-i);
    if(limit<3)return [0,0];
    for(let p=head[hash(i)],n=0;p>=0&&i-p<=4096&&n++<128;p=prev[p&4095]){
      if(b[p+len]!==b[i+len]) continue;
      let j=0;while(j<limit&&b[p+j]===b[i+j])j++;
      if(j>len){len=j;dist=i-p;if(len===limit)break;}
    }
    return [dist?len:0,dist];
  }
  const lens=new Uint16Array(b.length),dist=new Uint16Array(b.length);
  for(let i=0;i<b.length;i++){
    [lens[i],dist[i]]=best(i);add(i);
  }
  const cost=new Uint32Array(b.length+1);
  for(let i=b.length-1;i>=0;i--){
    let score=9+cost[i+1],take=0;
    for(let n=3;n<=lens[i];n++){
      const c=(n>=18?25:17)+cost[i+n];
      if(c<=score){score=c;take=n;}
    }
    cost[i]=score;lens[i]=take;
  }
  let i=0,w=16;
  while(i<b.length){
    const flags=w++;
    for(let bit=128;bit&&i<b.length;bit>>=1){
      const n=lens[i],d=dist[i];
      if(!n){
        dst[flags]|=bit;dst[w++]=b[i++];continue;
      }
      dst.writeUInt16BE((n>=18?0:(n-2)<<12)|(d-1),w);w+=2;
      if(n>=18)dst[w++]=n-18;
      i+=n;
    }
  }
  const result=dst.subarray(0,w);
  assert(unpack(result).equals(b),'Yaz0 round trip failed');
  return result;
}

// Read back every byte, including the areas that must match the donor.
// Cartas exclusivas de la edición americana. Adaptaciones breves por ID.
// * = texto libre dividido en dos partes. % = objeto. @ = nombre.
const lettersES={};
function group(id,block){
 for(const line of block.trim().split(/\r?\n/)){
  assert(!lettersES[id]);lettersES[id++]=line;
 }
}
group(690,`
¿Qué tal, @? Espero que bien. Yo estoy un poco *... ¡Bah! ¡Cuídate!
¡Hola, @! Me va de cine. Si tuviera que resumir mi humor, diría que estoy *.
¿Cómo vas, @? Yo, más feliz que *. ¡Hasta pronto!
¿Qué tal todo? Me ha dado por *. ¡A ver si te animas tú también!
¿Sabes por qué me llaman así? Pista: tiene que ver con *.
En mi foto de promoción salgo muy *. En persona gano, ¿eh?
Quiero ser todo un ejemplo de *. ¡Ya verás qué fama voy a tener!
¡Hola, @! Estoy de maravilla. El secreto es *.
¿Qué se sentirá al recibir *? Llevo días dándole vueltas.
¿Cómo estás, @? Yo intento ser un poco más *. ¡Cuesta lo suyo!
Ojalá tuviera tu energía. Me gusta tu estilo, tan *.
¿Qué hay, @? Dormir me sienta de maravilla. ¡Me deja como *!
¿Mi especialidad? Sin duda, *. Pero que quede entre tú y yo.
@, no paro de hacer dulces. ¡El domingo hasta preparé *!
Hola, @. Estos días en mi casa solo se habla de *.
Me encantan las hormigas. Son tan... ¿cómo diría yo? Tan *.
¡No te apoltrones! Un poco de * y a quemar energías.
¿Qué tal, @? No me gusta competir. Prefiero ir un poco más *.
¿Entrenas mucho? Ahora me ha dado por *. ¡Menuda paliza!
¿Sabes qué he aprendido? Para disfrutar de * hay que relajarse.
@, soñé que ganaba el mundial de *. ¡Y tú eras del jurado!
@, voy a dar una fiesta de *. A ver si consigo preparar *.
@, cuando lo tengas claro, olvida lo que digan. ¡Tú, a lo tuyo con *!
¿Hay algo más mono que un tutú? Sí, ¡un tutú con *!
Hola, @. Hoy tengo unas ganas locas de gritar: ¡*!
Si te metes en líos, prueba con *. Igual hasta te echo una mano.
No sé por qué me gusta tanto *. ¡Que llegue ya el fin de semana!
Oye, @, ¿qué tal un poco de ejercicio? Prueba con %.
¿Mi mejor cualidad? Ni siquiera de noche me asusta *.
Escribir cartas me da pereza. Mejor te mando esto: %. ¡Disfrútalo!
Hay que hacer las cosas bien. Anoche no dormí por acabar *.
@, no soporto el desorden. ¡Ni con * doy mi brazo a torcer!
El otro día vino * a casa. Fue una visita de lo más agradable.
@, todos hablan de mi casa. Estoy pensando en conseguir *.
¿Qué opinas, @? Creo que * quedaría genial en casa.
¡Hola, @! No es que me importe, pero se comenta algo de *.
¡No te rindas, @! Y si hace falta, tómate un poco de *.
De vez en cuando, nada como * para recuperar la energía.
Soñé que comía * sin parar. ¡Tenía un hambre de caballo!
Un consejo: si solo piensas en *, acabarás como una cabra.
¿Qué tal? Todo el mundo habla de *. Voy a ver de qué va.
¡Estoy en plena forma! Prueba con * y ya me contarás.
Me apetece comer *... ¡con doble ración de postre!
@, ¿vas mucho al cine? Yo solo veo * en la tele de casa.
Soñé que ganaba el campeonato de *. ¡Qué pena despertarme!
@, aunque no lo parezca, sé mucho de *. ¿A que ya me ves con otros ojos?
@, ¿qué pelis te gustan? A mí me chiflan las de *.
@, ya sé que no soy una eminencia, pero voy a leer * de cabo a rabo.
Cuando me enfado, respiro y pienso en *. Funciona de maravilla.
Hola, @. Dime qué opinas de *. ¡Me muero de curiosidad!
Mis colegas ya me llaman *. ¡Y todo por entrenar contigo!
Adoro los peluches. Daría lo que fuera por uno de *.
Llevo días pensando en *. Tenía que contárselo a alguien.
Dime, @, ¿a ti también te pasa? A veces todo parece tan *...
¿Todo bien? Hay que ponerse al día con *. ¡Nos vemos pronto!
Estos días no puedo dejar de pensar en *. Es superior a mí.
Me gusta la gente de fiar. Para mí, eso vale más que *.
Me ha dado por *. ¿Tú también le has cogido el gusto?
Tengo la casa rodeada de plantas. Cuando vengas te enseñaré *.
Por mal que vaya todo, siempre me quedará *. ¡Eso digo yo!
Encontré esto y en casa solo cogería polvo. Para ti: %.
Oye, ¿no buscabas algo así? No me acuerdo bien. ¡Ahí va! %
¡Voy a montar una biblioteca en casa! Empezaré por *.
Ojalá me dijeran que ya soy todo un ejemplo de *. Te regalo esto: %.
Odio tener que esperar. Cuando todo va lento, me dedico a *.
¿Qué cosas te gustan? A mí a veces me da por * sin saber por qué.
Me encantan los melocotones. Son tan *... ¡hasta que te cae uno encima!
¿Verdad que con un poco de maquillaje parezco más *?
@, quiero ser la imagen de *. ¿A que tengo madera?
¿Se te daba bien el deporte? Hace años yo practicaba *.
¿Sigues en forma? Yo últimamente entreno a base de *.
Mi película favorita es «*». ¡Siempre acabo llorando!
¿Qué se cuenta por ahí? Si me preguntas, diría que estoy *.
¡Qué día tan estupendo! Me lo estoy pasando de miedo con *.
¿Por qué salías en mi sueño con ropa de *? ¡Te quedaba genial!
Mi chico es tan *... ¿Te he contado ya lo que me gusta?
Cuando me dicen que parezco *, me alegro un montón. ¿Y tú?
Encontré * el otro día. No creo que se pueda comer. Qué pena.
Toda mi ropa es de lo más *. ¿Cómo lo ves?
Dime la verdad, ¿hay algo que te preocupe más que *?
¿A que últimamente estoy muy *? Quiero regalarte esto: %.
@, las apariencias engañan. ¡No hay vistas como las de *!
Llevo días practicando *. ¡A ver si pronto puedo enseñártelo!
Se me da bien cantar baladas de *. Un día te dedicaré una.
¿Has visto mi silla rana? Al sentarse suena como *.
Anoche comí setas silvestres. Me sentaron fatal. Estoy como *.
Todo el mundo dice que soy muy *. Yo no lo tengo tan claro.
Jamás bajo la guardia. Ni cuando duermo. Sobre todo si hay *.
No sé qué escribir. En fin... ¿qué tal va lo de *? ¡Adiós!
Estos días dicen que me parezco a *. ¿Tú qué crees?
Que no te parezca raro. Solo intento darle a mi casa un toque de *.
¿Te gusta el fútbol? ¡A mí sí! Sobre todo cuando hay *.
¿Dónde estará mi príncipe? Mientras lo pienso, me entretengo con *.
@, dicen que soy muy *. Es un cumplido, ¿verdad?
¡Viva el rock! Cuando me preguntan por *, subo el volumen.
Estos días aparece esto por todas partes: %. ¿Será cosa del destino?
¿Estudias mucho? No descuides los libros, pero deja un rato para *.
¡Arriba, que hay que moverse! Sigue el ritmo de * y baila.
¡Qué gracia! El mismo chiste sobre * por vigésima mil vez.
Esto no se acaba. Creía que lo de * me iba a durar toda la vida.
Me encanta hacer ejercicio. ¡Lo doy todo con *!
Me gusta mi nombre, aunque llamarme * tampoco habría estado mal.
¡Qué rico está todo lo que lleva *! Podría comerlo a diario.
Solo quería decirte que hoy estoy más * de lo habitual.
¿Qué tal? Yo bien. Un consejo: no te pases con *. ¡Hasta luego!
Pienses lo que pienses, a * no me gana nadie. ¿Te atreves?
@, me confunden con otra persona. Yo creo que soy más bien *.
@, he estado pensando y todo esto me parece muy *. ¿Y a ti?
Hola. ¿Cómo va la vida? Aquí sigo con lo de *. ¡Hasta otra!
Dicen que mi cuarto parece de *. ¡Está lleno de sueños!
Estos días solo pienso en *. ¿Nos echamos un uno contra uno?
¡Todo bien por aquí! Paso el rato haciendo un poco de *.
Una pregunta. ¿Has probado alguna vez *? ¡Tenía que preguntártelo!
¿A que es divertido lo de *? ¡Ahora está de moda!
¿Cuál es tu secreto para que una habitación no parezca demasiado *?
Dime, ¿lees mucho? En cuanto empiezas con *, no puedes parar.
¿Qué tal todo? Yo sigo como siempre, muy *.
@, ¿alguna vez has probado *? ¡Yo le he cogido el gusto!
¡No te burles! Para mí eso es como *. ¡Va en serio!
¿Qué tal? Anoche soñé con *. ¡Espero verte pronto!
¿Lees mucho? Yo poco. Con * ya tengo bastante.
@, ¡tengo noticias! He empezado con *. Ojalá podamos hacerlo juntos.
Los domingos son para descansar. Seguro que te viene bien esto: %.
Dicen que soy muy *. Será porque siempre estoy entrenando.
Hacer ejercicio está bien, pero de vez en cuando toca *.
¿Todo bien? ¿Yo? ¡Me siento increíblemente *!
Estoy tan metido en lo de * que se me va el día. ¿Te apuntas?
No soy pobre. Solo intento llevar una vida un poco más *.
Me lo he pensado bien y he llegado a una conclusión: *.
¿Qué música escuchas? Ahora mismo tengo puesto un disco de *.
Dicen que no hay que juzgar por las apariencias. ¿Lo dirán por *?
Hasta tú tendrás un mal día de vez en cuando. Prueba con *.
A veces me entra un antojo de *. ¡Y no hay quien me lo quite!
¿Dónde andas? Yo ayer intenté preparar *. ¡Menudo desastre!
¡No, ni se te ocurra! Mejor prueba con *.
¿Has visto mi casa? No encontré nada a juego con *.
¡Ya verás! Dentro de poco voy a ser todo un as de *.
@, me aburro un poco. ¿Te apetece hacer algo de * conmigo?
Un consejo: no te eches la culpa de todo. Piensa más en *.
Aunque no lo parezca, me interesa mucho *. ¡Hasta se lo conté al cartero!
¿Qué hay de nuevo? Estoy a tope con *. ¡Pruébalo tú también!
Estoy en plena forma gracias a mis sesiones de *.
Soy una chica, ¡que no se te olvide! También escucho música de *.
Hasta que podamos hacer lo de *, guárdame esto: %.
Llevo días sin poder pensar en otra cosa que en *. ¿Y tú?
Tengo un problema. Intento ser más *, pero no hay manera.
Tengo los ojos rojos de tanto disfrutar de *. ¡Sí que duermo!
¿Qué tal te va? Estos días paso mucho tiempo con *.
Todos dicen que soy muy *. ¿Tú también lo crees?
¡Estoy de maravilla! Me ha dado por *. Te lo recomiendo.
¿Parecí distante al principio? En el fondo soy más bien *.
¡Te reto a una partida de *! Mientras tanto, toma esto: %. No preguntes.
Algún día quiero ser *. ¡Tengo grandes planes!
Mmm... Me apetece comer algo de *. ¿Te vienes?
Pasé por tu casa el otro día por lo de *. Te dejo esto: %.
¿Creías que tu boleto no tenía premio? ¡Qué sensación tan *!
No me interesa nada que sea complicado. Mejor escuchemos *.
¿Qué tal? Así es la vida. ¡A veces es tan *!
¿Te gustan las tradiciones? A mí me hacen sentir muy *.
Lo diré sin rodeos, @. ¡Yo no pienso hacer eso de *!
El mundo es complicado. Hasta hablar con educación parece *.
¡Adivina! El otro día fui a *. La próxima vez vienes conmigo.
¿Qué hay? ¡Eres todo un ejemplo de *! Eso es todo por hoy.
¿Cómo te va? Deberías probar *. No es tanta molestia.
Dicen que no se sabe qué pienso. ¡Con la cara de * que pongo!
No necesito mucho para sentirme bien. Estos días me basta con *.
¿Sabes qué me gusta de ti? Tu manera de hacer lo de *. ¡Hasta pronto!
Necesito que me aclares algo sobre *. Me ronda por la cabeza.
¡Ja, ja! ¿Qué tal? Solo espero que podamos volver a *.
Estos días solo pienso en *. ¡Ya casi soy profesional de *!
Todo el mundo me pregunta por mi nombre. ¿No te parece muy *?
@, ¡hay que motivarse! Todos los días un poquito de *.
¿Por qué me contendré tanto? Con lo que me gustaría ver *...
Me encanta la ropa. ¡Quiero el armario lleno de prendas de *!
@, esto te va a quedar de cine: %. A mí ya no me sirve. ¡Para ti!
¡Cuánto tiempo! Las horas vuelan cuando me pongo a leer *.
@, ¿cómo va todo? ¡Hoy me siento de lo más *!
Si te dijera que en esto de * soy imparable, ¿te reirías?
Para mí, y seguro que para ti también, la vida sin * no sería igual.
Me falta emoción. De vez en cuando me vendría bien un poco de *.
¡Hola, @! ¿Cómo estás? Yo paso los días con *. ¡Hasta pronto!
¿A que no tengo los dientes tan grandes? ¡Hasta * los tiene!
¿Qué hay, @? Llevo días entrenando para *. ¿Qué te parece?
¡Que sí sé cocinar! ¿Mi especialidad? Pues... *.
¿A que mi nombre suena genial? Aunque * también tiene su encanto.
A veces voy de lobo solitario. Cuando me siento a solas, pienso en *.
¿Te preocupa algo? A mí me va bien, pero me inquieta lo de *.
¡Qué difícil es mandar! Hay que tomar tantas decisiones sobre *...
@, el otro día comí * y no me sentó nada bien. ¡Ten cuidado!
@, ¿se te da bien algún deporte? Quizá puedas enseñarme *.
Pensar que puedes con todo sin ayuda es un poco *. Cuenta conmigo.
¿Qué tal el estómago, @? ¡A mí me apetece un buen plato de *!
Menos mal que hay de todo en el mundo. Hasta hay quien adora *.
¿Qué tal, @? He decidido averiguar si de verdad existe *.
¿Qué pasa, @? Ando con mucho lío por lo de *.
Estos días dedico todo mi tiempo a *. ¡Se me pasan los días volando!
¿Te va bien la vida, @? A mí ahora me encanta *.
@, ¿qué te gustaría tener? Yo tengo barba, pero me gustaría *.
He decidido cuidar mi dieta. Pero ¿qué es * sin azúcar?
No muerdo. Si quieres hablar de *, aquí me tienes.
¿Sabes? Creo que mi nombre tiene un aire de *.
¡Hola, @! Necesito saber si tú también escuchas tanta música de *.
¡Adivina! Ya me he decidido a probar *. Bueno, casi...
La vida elegante exige esfuerzo. Para cuidar mi piel uso *.
¿Qué tal? Siempre tengo hambre. ¡Me comería tres raciones de *!
Espero que te vaya bien. Estoy probando recetas de *.
Anoche soñé que buscaba perlas en *. ¡Qué sueño tan raro!
Espero que la vida te trate bien. ¿Te apetece un poco de *?
Pierdo la noción del tiempo si me pongo a leer * antes de dormir.
¿Qué tal se te dan los deportes? A * no me gana nadie.
Hola, @. Me encantan la ropa y los complementos. Algún día diseñaré *.
Siempre me preguntan por qué estoy tan *. ¡Ni yo lo sé!
¡Adoro las flores! Me gustaría cultivar * dentro de casa.
No puedo dormir. Me paso las noches pensando en dónde encontrar *.
@, sueño con que alguien me pida *. ¿Con qué sueñas tú?
Tengo un talento increíble. ¡Se me da de maravilla lo de *!
Hola, @. La próxima vez que vengas te prepararé *. ¡No prometo nada!
¡Buenos días! Estoy tan pendiente de * que ya ni sé qué hora es.
¿Eres feliz? La vida a veces cuesta. Para alegrarte el día, toma: %.
¿Qué tal? Es hora de descansar. Ponte un poco de * y relájate.
¡Vamos! Pon todo en orden y disfruta de *. ¡Te lo has ganado!
¿Cómo vas? Ya he hecho un hueco para * en mi rutina diaria.
¿Qué tal todo? El otro día intenté * y fallé. ¡Volveré a probar!
¿Cómo te sientes? Yo estoy tan * que ojalá dure para siempre.
¡Cuánto tiempo! Todavía echo de menos aquellos días de *.
¡Hola, @! Encontré esto y no lo necesito. Es para ti: %.
Estos días no tengo ganas de nada. Para variar, empezaré con *.
¿Estás comiendo bien? Preparé * y, sin saber por qué, me acordé de ti.
@, ¿sabes algo de *? ¡Algún día tendré que probarlo!
@, ojalá más gente leyera *. ¡Corre la voz!
Te quiero, @. ¿Qué tal la vida? Yo me siento muy *. ¡Adiós!
Escucha, @. Anoche soñé con *. Menos mal que solo fue un sueño.
¿De verdad parezco tan insistente? ¡Será porque soy muy *!
¡Arrr! Ya me he acostumbrado a *. ¡Quiero volver a navegar!
@, ¿cómo haces para estar siempre tan *? ¡Dime tu secreto!
Una pregunta, @. Cuando hablo de mí, todos dicen lo mismo: *. ¿Por qué?
`);

group(926,`
@, gracias por comprar siempre en mi tienda. Acepte este detalle: %.
¡Qué hambre da caminar tanto! En vez de paraguas debería llevar una caña. O quizá *...
¿Ya usas mi alfombra? Es de primera y durará años. Es *. ¡Volvamos a hacer tratos!
¿Llevas uno de mis diseños? Me cuentan que tú también diseñas. Tu trabajo es *.
No pierdas de vista el precio de los nabos. ¡Vaya subidas y bajadas! Son como *.
Nada debes temer. Nos une el destino. La clave de tu fortuna es *. Guárdala en tu corazón.
Me alegra verte correr sin peligro por el pueblo. Ten cuidado con lo de *, @.
Solo nos vemos el 31 de octubre. ¡Ten montones de chuches a mano! Mi favorita es *.
En el norte andamos de cabeza con las fiestas. Yo solo reparto. ¡Y menuda carga de *!
Siempre reparto vuestras cartas. Hoy me toca escribir. Quizá la próxima sea para *.
@, me alegra verte tan feliz cuando vienes a Correos. Las cartas son como *, ¿verdad?
Aunque no lo parezca, hago lo que puedo. Nadie entiende mi mirada. Seguro que es por *.
@, solo hablamos en el tren. Soy como tú, muy *. ¡Me encanta viajar!
Gracias por venir a escucharme. ¿Ya conoces «*»? ¡Menudo temazo! Te espero en el próximo concierto.
¿Pican los peces? ¡La pesca es una batalla! En una palabra: *. ¡Je, je!
Procura no perder nada raro. El otro día nos trajeron * y casi me caigo de espaldas.
Trabajo en la planta de arriba de la tienda de Nook. Por la oferta de hoy te mando esto: %.
Me parezco a mi hermano, pero soy el otro. Dejemos las presentaciones. ¡Toma esto! %
Conseguí algo por canales muy especiales. Ya sabes dónde encontrarme. Te regalo esto: %.
¿No habrás reiniciado? Hoy te dejo en paz. La próxima vez te haré repetir: ¡*!
¡Qué gusto que me rescaten! Te escribo desde el barco. El mar está *. ¡Te traeré un recuerdo!
@, recuerdo el día en que bajaste del tren. Tu cara decía «*». ¡Guardaré el secreto!
Gracias por tus donaciones. ¿Has encontrado algún fósil de *? ¡Sería un hallazgo formidable!
¿Cómo va la vida en tierra? Si te aburres, vente a navegar. ¡Mi barca es toda una *!
@, ¡qué talento tienes para diseñar! Si haces ropa de *, seguro que se pone de moda.
Bueno... quería... que te quedaras con esto... %. Ha sido un placer.
¿Cuándo nos vimos por última vez? A mi edad hasta olvido que debo recordar. ¿Será eso *?
Ay, madre. Esta vez * se va a enfadar de verdad. Espero que me eches una mano...
Gracias por dar trabajo a mi hermano. Acepta este detalle de parte de los dos: %. ¡Y andando!
Espero que no vayas contando chismes sobre mí. ¡Yo no soy *! No hables mal de mí, ¿vale?
¿Otra vez vais a celebrar el Día del Pavo? ¡Espero que no! Esa fiesta es tan *... Ya sabes qué hacer.
¡Qué grata sorpresa! Se nota cuánto te importa el entorno. Eso es *. Ojalá hubiera más gente como tú.
¿Qué significa esa llave? ¿Es una clave? Si escribes en sueños, espera a despertar para echar la carta.
@, ¿para qué sirve la llave que me mandaste? ¿Es algún tipo de contraseña?
¿Qué es esa palabra clave? ¿Una contraseña? ¿Un juego? ¡Quiero saber las reglas!
@, ¿te encuentras bien? No entiendo nada de esa llave. ¿Te has dado un golpe?
¡Oye! No me mandes cosas raras. ¿Qué se supone que debo hacer con esa clave?
Tu carta traía una llave dibujada. Le he dado mil vueltas y sigo sin saber qué abre.
¡Enhorabuena! El premio es para ti. Te llevas esta maravilla: %. ¡Disfrútala!
¡Qué suerte, @! Te llevas esto: %. Es mi forma de darte las gracias por tu amistad.
¡Lo has logrado, @! Mira qué premio te ha tocado: %. ¡A celebrarlo!
Vaya, @, parece que te ha tocado esto: %. ¡Guarda bien esa tarjeta!
¡Has ganado! ¡Has ganado! Pero qué suerte tienes. ¡Y yo que creía que el premio sería para mí!
Ya que tienes mi tarjeta, te corresponde un premio. Ahí va: %. ¡Qué suerte!
¡Increíble, @! Acabas de ganar un premio fabuloso: %. ¡Te lo mereces!
¡Eres un fenómeno! Por eso te llevas esto: %. Y con eso me despido.
Has ganado algo genial: %. ¡A que hace ilusión abrir una carta así!
¡Menuda suerte! ¿Será la tuya o la mía? En cualquier caso, aquí tienes tu premio: %.
¡Qué suerte tienes! Todavía no me creo que hayas ganado esto: %.
¡Vaya, has ganado! Seguro que es por lo bien que te portas conmigo. ¡Sigue así!
`);
assert.equal(Object.keys(lettersES).length,286);


const mailCounts={mail:982,maila:384,mailb:384,mailc:384,ps:982,psz:384,super:982,superz:384};
function mailTables(a){
 return Object.fromEntries(Object.entries(mailCounts).map(([k,n])=>[k,european(a,k,n)]));
}
function mailText(s){
 const codes={'¡':0,'¿':1,'á':35,'é':124,'í':130,'ñ':135,'ó':137,'ú':143,'Á':4,'|':205};
 return Buffer.from([...s.replace(/[«»]/g,'"')].map(c=>{
  assert(Object.hasOwn(codes,c)||/^[ -~]$/.test(c),'Letra desconocida '+c);
  return codes[c]??c.charCodeAt(0);
 }));
}
const specialSign=['','Da Morsi','Alcatifa','Graciela','Juana','Katrina','Ten cuidado','Soponcio','Renato','Carturo','Sol','Estrella','Fran','Totakeke','Martín','Eso es todo... creo','Tendo','Nendo','Ladino','Rese T.','Gulliver','El jefe de estación','Sócrates','Tu capitán','Pili','Mili','Tórtimer','Quiero una red...','Mi hermano y yo','Hasta pronto','No me delates','Cuida la naturaleza'];
function originalLetter(i,src){
 const op=split(src,false).filter(isOp).filter(v=>v!=='74'&&v!=='75');
 const text=lettersES[i];
 let out=[],col=0,lines=1;
 const newline=()=>{out.push(205);lines++;col=0;};
 const extra=op.filter(x=>x==='29').length;
 const words=text.split(' ');
 for(let w of words){
  const part=[];let width=0;
  for(let ch of w){
   if(ch==='*'){part.push(127,38,127,39);width+=24;}
   else if(ch==='@'){part.push(127,36);width+=8;}
   else if(ch==='%'){part.push(127,40);width+=16;}
   else {part.push(...mailText(ch));width++;}
  }
  if(col&&col+1+width>30)newline();
  if(col){out.push(32);col++;}
  out.push(...part);col+=width;
 }
 if(extra){
  if(col+10>30)newline();
  else if(col)out.push(32);
  out.push(127,41);
  if(extra===2)out.push(44,32,127,41);
  out.push(33);
 }
 assert(lines<=6,'Demasiadas líneas '+i+': '+lines);
 while(lines<=6)newline();
 const buf=Buffer.from(out);
 assert.deepEqual(split(buf,false).filter(isOp).sort(),op.sort(),'Variables de carta '+i);
 return buf;
}
function mailRow(key,i,src,pal,en,names){
 if(key==='mail'&&i===49)return Buffer.concat([mailText('¡Soy Ladino el Honrado!|El rey de las ventas llega|a tu pueblo el '),Buffer.from([127,37]),mailText(' de '),Buffer.from([127,36]),mailText('|a las '),Buffer.from([127,38]),mailText(' horas.|¡Busca mi tienda!||')]);
 if(key==='mailc'&&i===250)return Buffer.concat([mailText('¡Vuelve a '),Buffer.from([127,58]),mailText('!|')]);
 if(key==='mail'&&lettersES[i])return originalLetter(i,src);
 if(key==='super'&&lettersES[i])return mailText(i>=964?'¡Enhorabuena, |!':['Hola, |:','Para |:','¡Buenas, |!','¡Hola, |!','¿Qué tal, |?'][i%5]);
 if(key==='ps'&&lettersES[i]){
  if(i<926){
   const name=names.subarray((i-690)*8,(i-689)*8);
   return Buffer.concat([mailText(['Un abrazo, ','De ','Hasta pronto, ','Con cariño, ','Con afecto, ','Saludos de '][i%6]),name]);
  }
  if(i===926)return Buffer.from([68,101,32,127,38,127,39]);
  if(i<958)return mailText(specialSign[i-926]);
  return Buffer.from([68,101,32,127,i<964?42:37]);
 }
 if(['mail','ps','super'].includes(key)&&i<2)return src;
 if(!pal.length){
  if(key==='super'&&src.includes(205))return Buffer.from([205]);
  if(key==='ps'&&i>=192&&i<=196)return mailText('Extra');
  assert(!src.some(c=>c!==205&&c!==32),key+' vacío '+i);
  return src;
 }
 const source=split(src,false),usOps=source.filter(isOp);
 assert(commonWords(source,split(en,true))||key==='super'&&i===34,key+' desalineado '+i);
 const out=[];
 for(const x of split(pal,true)){
  if(!isOp(x)){assert(x!==127);out.push(x);continue;}
  const type=parseInt(x.slice(0,2),16),v=parseInt(x.slice(2,6),16);
  if(type===19){
   if(v>2)out.push(...hex(x.slice(6)).toString('latin1').split('\xfe')[0].split('').map(c=>c.charCodeAt(0)));
   continue;
  }
  assert.equal(type,4);
  if(v===16||v===17)continue; // El artículo inglés automático no se usa en castellano.
  assert(v>=18&&v<=37);
  const slot=byte(v+(v<=27?18:26));
  assert(usOps.includes(slot)||key==='maila'&&i===172,key+' variable '+i);
  out.push(127,parseInt(slot,16));
 }
 if(key.startsWith('super')&&!out.includes(205))out.unshift(205);
 if(key==='mail')while(out.filter(x=>x===205).length<6)out.push(205);
 return Buffer.from(out);
}
function translateMail(first,en,es,names){
 for(const [key,n] of Object.entries(mailCounts)){
  const limit={mail:192,maila:64,mailb:96,mailc:32,super:24,superz:24,ps:32,psz:32}[key];
  repack(first,key,n,(src,i)=>{
   const row=mailRow(key,i,src,es[key][i],en[key][i],names);
   const list=split(row,false);
   const widths={'24':8,'25':8,'26':16,'27':8,'28':16,'29':8,'2a':8,'3d':10,'3e':4,'3f':8};
   const expanded=list.reduce((s,x)=>s+(!isOp(x)?1:widths[x]||16),0);
   assert(expanded<=limit,key+' '+i+' expansión '+expanded);
   assert(row.length<=limit,key+' '+i+' ocupa '+row.length);
   if(key==='mail')assert.equal(row.filter(c=>c===205).length,6);
   if(key.startsWith('super')&&src.includes(205))assert(row.includes(205));
   assert(!row.includes(128));
   return row;
  });
 }
}


function spanishAudio(us,es){
  const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
  assert.equal(sha(us),'3a631dac1a2abb0d5449f85d9b41b7a6346b582d5ac04b73e87aa65ebe66d93f','Audio USA incompatible');
  assert.equal(sha(es),'1e6aa7fe388b09a4c9155983bf2a7c9bf0b6266b51f6e73f7bdb6a3617404e8e','Audio PAL incompatible');
  // Fixed bank locations for the two verified audio archives.
  function voice(g,k,i){
    const usa=g===us,first=k===156;
    const bank=usa?(first?1227104:1257088):(first?1227968:1264832);
    const seq=usa?(first?703072:705856):(first?703392:706624);
    const b=g.subarray(bank,bank+(usa?17664:18432)),q=g.subarray(seq,seq+(usa?1632:1696));
    const p=q.readUInt16BE(38+2*i),idx=q[p+1],a=b.readUInt32BE(8+4*idx),w=b.readUInt32BE(a+16);
    const n=b.readUInt32BE(w),s=b.readUInt32BE(w+4),l=b.readUInt32BE(w+8),c=b.readUInt32BE(w+12);
    return {b,q,p,idx,a,w,n,s,l,c,wave:g.subarray(usa?4182336:4166496)};
  }
  // 0..9 and A..Z keep their US IDs. The RC2 executable maps both forms of ñ to 46.
  for(let k of [156,158]){
let at=voice(us,k,83).s,limit=at
for(let i=83;i<=118;i++){let x=voice(us,k,i);assert.equal(x.s,limit);limit+=(x.n+15)&~15}
for(let i of [...Array.from({length:36},(_,j)=>j+83),46]){
let x=voice(us,k,i),y=voice(es,k,i===46?46:i+8)
for(let z of [x,y]){assert(z.q[z.p]===193&&z.l===z.w+96&&z.c===z.w+16&&z.b.readUInt32BE(z.c+4)===2);assert(z.q[z.p+2]===136)}
assert(at+y.n<=limit)
y.wave.copy(x.wave,at,y.s,y.s+y.n)
y.b.copy(x.b,x.w+16,y.w+16,y.w+112)
x.b.writeUInt32BE(y.n,x.w);x.b.writeUInt32BE(at,x.w+4)
y.b.copy(x.b,x.a+20,y.a+20,y.a+24)
if(i===46){let a=voice(us,k,93);assert(y.q.subarray(y.p+6,y.p+14).equals(a.q.subarray(a.p+6,a.p+14)));x.q.writeUInt16BE(a.p+6,x.p+3)}
else y.q.copy(x.q,x.p+6,y.p+6,y.p+14)
at+=(y.n+15)&~15
}
for(let i of [...Array.from({length:36},(_,j)=>j+83),46]){let x=voice(us,k,i),y=voice(es,k,i===46?46:i+8);assert(x.wave.subarray(x.s,x.s+x.n).equals(y.wave.subarray(y.s,y.s+y.n)));assert(x.b.subarray(x.c,x.c+96).equals(y.b.subarray(y.c,y.c+96)));assert(x.q.subarray(x.q.readUInt16BE(x.p+3),x.q.readUInt16BE(x.p+3)+8).equals(y.q.subarray(y.p+6,y.p+14)))}
console.log(k,at,limit)}

}

function verifyImage(files){
  const original=fs.openSync(usa,'r'),candidate=fs.openSync(dest,'r');
  try{
    const size=fs.fstatSync(original).size;
    assert.equal(fs.fstatSync(candidate).size,size,'ISO size mismatch');
    let position=0;
    function unchangedUntil(end){
      assert(end>=position&&end<=size);
      while(position<end){
        const n=Math.min(4*1024*1024,end-position);
        assert(read(original,position,n).equals(read(candidate,position,n)),
          'Unexpected change in '+position+'..'+(position+n-1));
        position+=n;
      }
    }
    for(const [name,{offset,bytes}] of Object.entries(files).sort((a,b)=>a[1].offset-b[1].offset)){
      unchangedUntil(offset);
      assert(read(candidate,offset,bytes.length).equals(bytes),'Incorrect content: '+name);
      position+=bytes.length;
    }
    unchangedUntil(size);
    console.log('Verified entire ISO:',size,'bytes');
  }finally{fs.closeSync(original);fs.closeSync(candidate);}
}
function checkScript(a,original,spanish){
  const data=member(a,'message_data.bin'),table=member(a,'message_data_table.bin');
  let start=0,changed=0;
  for(let id=0;id<original.length;id++){
    const end=table.readUInt32BE(id*4);
    assert(end>=start&&end<=data.length);
    const row=data.subarray(start,end);
    start=end;
    if(row.equals(original[id]))continue;
    const before=split(original[id],false),after=split(row,false);
    const events=seq=>seq.filter(isOp).filter(important);
    assert.deepEqual(events(after),events(before),'Branch or event mismatch: '+id);
    assert(row.length<=1500,'Too long: '+id);
    const visible=seq=>seq.some(c=>!isOp(c)&&c>32&&c!==205);
    assert(!visible(before)||visible(after),'Lost dialogue at '+id);
    changed++;
  }
  assert(member(a,'npc_name_str_table.bin').equals(spanish),'NPC names mismatch');
  console.log('Checked script and names:',original.length,changed,spanish.length/8);
}
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ac3ds-es-'));
try {
  function extract(file,name,lang='disc') {
    const dir=path.join(tmp,lang);
    execFileSync(tool,['extract','-i',path.resolve(file),'-s',name,'-o',dir,'-q']);
    return path.join(dir,'files',name);
  }
  const tgc=extract(eur,'tgc');
  function region(lang){
    const t=path.join(tgc,'forest_'+lang+'_Final_PAL50.tgc');
    const get=name=>fs.readFileSync(extract(t,name,lang));
    const a=get('forest_1st_script.arc');
    return {
      mail:mailTables(a),msg:european(get('forest_msg.arc'),'msg',16273),
      strings:european(a,'string',2107),opts:european(a,'select',607),
      npc:member(get('forest_2nd.arc'),'npc_name_str_table.bin'),
      items:catalog(get('forestd.map').toString('latin1'),get('forestd.rel.szs'),4)
    };
  }
  const en=region('Eng'),es=region('Spn'),opts=es.opts;
  const gender=process.argv.includes('--female')?1:0;
  const extra={119:'Quiero jugar',120:'Pedir pueblo',121:'Primera vez',122:'Pueblo prestado',
    123:'Pueblo de N64',124:'Devolver pueblo',248:'Escucha!',579:'Leer tarjeta',
    581:'Usar e-Reader',582:'e-Dise\x87os',586:'Carta e-Reader'};
  const fd=fs.openSync(usa,'r');
  const files=archives(fd);
  spanishAudio(files["audiorom.img"].bytes,fs.readFileSync(extract(path.join(tgc,"forest_Spn_Final_PAL50.tgc"),"audiorom.img","Spn")));
  fs.closeSync(fd);
  assert.equal(repack(files['forest_1st.arc'].bytes,'select',607,(_,i)=>{
    const row=opts[i].length ? opts[i] : Buffer.from(extra[i],'latin1');
    assert(row.length && row.length<=19 && !row.includes(127));
    return row;
  }),598); // Nine choices are identical in both editions.
  repack(files['forest_1st.arc'].bytes,'string',2047,(v,i)=>{
    const label=localLabel(v,i);
    if(label)return label;
    let b=es.strings[i];
    if(!v.length||!v.equals(en.strings[i]))return v;
    if(b[0]===128&&b[1]===8&&b[2]===19)b=b.subarray(8);
    if(!b.length||b.includes(127)||b.includes(128)||/abcdefgh|TRANSLATE/i.test(b.toString('latin1')))return v;
    return i===1653?Buffer.from('sept.'):b;
  });
  translateMail(files['forest_1st.arc'].bytes,en.mail,es.mail,es.npc);
  const a=files['forest_2nd.arc'].bytes;
  const npc=member(a,'npc_name_str_table.bin');
  assert(npc.equals(en.npc)&&es.npc.length===npc.length&&npc.length===1888);
  let names=0;
  for(let i=0;i<npc.length;i+=8)if(!npc.subarray(i,i+8).equals(es.npc.subarray(i,i+8)))names++;
  const unique=new Set();
  for(let i=0;i<es.npc.length;i+=8){
    const row=es.npc.subarray(i,i+8);
    assert(row.some(x=>x!==32&&x!==0)&&!row.includes(127)&&!row.includes(128),'Invalid NPC '+i/8);
    unique.add(row.toString('hex'));
  }
  assert.equal(unique.size,236);
  es.npc.copy(npc);
  const kept={},keep=(reason,i,v)=>{(kept[reason]??=[]).push(i);return v;};
  const table=member(a,'message_data_table.bin'),data=member(a,'message_data.bin');
  const originalData=Buffer.from(data);
  const rows=Array.from({length:16273},(_,i)=>originalData.subarray(i?table.readUInt32BE(4*i-4):0,table.readUInt32BE(4*i)));
  let converted=0,train=0,greetings=0,legacy=0;
  repack(a,'message',16273,(v,i)=>{
    if(i<16||v.length<=2)return keep('reservedOrShortUS',i,v);
    if(i>=1124&&i<=1156){
      const b=legacyTrain(rows,i,es.msg,en.msg,gender);
      assert(b.length<=1500);legacy++;converted++;
      return b;
    }
    if(i>=5971&&i<=5974)return keep('placeholder',i,v);
    if(i===1157||(i>=10983&&i<=10987))return keep('trainPadding',i,v);
    const j=es.msg[i].length<=5?greetingIndex(i,v,rows):i;
    if(!edited[i]&&es.msg[j].length<=5){
      const label=v.toString('latin1');
      if(/^(Dummy ?[0-9]|Cranky Guy extra)/.test(label))return keep('placeholder',i,v);
      if(i===5068||i===14022)return keep('diagnostic',i,v);
      if(i>=11288&&i<=11296)return keep('unknown',i,v);
      return keep('shortPAL',i,v);
    }
    try{
      const b=convert(v,es.msg[j],en.msg[j],i,gender);
      // A PAL entry with only a line break and terminator is not dialogue.
      const hasText=x=>split(x,false).some(c=>!isOp(c)&&c>32&&c!==205);
      if(hasText(v)&&!hasText(b))return keep('emptyTranslation',i,v);
      if(i!==j)greetings++;
      converted++;
      if(i>=10950&&i<=10982)train++;
      return b;
    }catch(err){
      if(err.constructor!==Error)throw err;
      return keep(err.message,i,v);
    }
  });
  assert.equal(train,33);
  assert.equal(legacy,33);
  assert.equal(greetings,142);
  checkScript(a,rows,es.npc);
  const rel=files['foresta.rel.szs'].bytes;
  const us=catalog(files['foresta.map'].bytes.toString('latin1'),rel,5);
  let items=0;
  for(const [key,d] of us.tables){
    const eng=en.items.tables.get(key),sp=es.items.tables.get(key);
    assert.equal(d.length,sp.length);
    const normalize=b=>key==='itemName_money'?b.toString('latin1').replace(/,/g,'.'):b.toString('latin1');
    assert(normalize(d)===normalize(eng),key);
    for(let i=0;i<d.length;i+=16){
      const row=sp.subarray(i,i+16);
      if(!row.equals(d.subarray(i,i+16))&&row.some(c=>c!==32&&c!==0)){
        row.copy(d,i);items++;
      }
    }
  }
  const updated=[];
  for(const [key,d] of us.graphics){
    const eng=en.items.graphics.get(key),sp=es.items.graphics.get(key);
    if(!eng||!sp||!d.equals(eng)||d.length!==sp.length||d.equals(sp)||!sp.some(Boolean))continue;
    sp.copy(d);
    updated.push(key);
  }
  for(const key of ['obj_s_notice_tex','obj_w_notice_tex','obj_s_sightmap_tex','obj_w_sightmap_tex','obj_s_melody_tex','obj_w_melody_tex','elc_win_light_tex','kan_win_map_tex','kan_win_acre_tex','inv_mwin_items_tex','inv_mwin_letters_tex','inv_mwin_bells_tex','tim_win_mon_tex_rgb_i4'])assert(updated.includes(key),key);
  // Match repeated shop and stationery tiles by model occurrence.
  for(const [key,tiles] of us.variants){
    const src=en.items.variants.get(key);
    const target=es.items.variants.get(key.replace('_us_','_'));
    for(let i=0;i<tiles.length;i++){
      const d=tiles[i],eng=src?.[i];
      const sp=(key==='rom_shop4_2_us_sign01_tex'&&i===1)?es.items.variants.get(key)?.[0]:target?.[i];
      if(!eng||!sp||sp.length!==d.length||d.equals(sp))continue;
      if(!d.equals(eng)&&key!=='rom_shop4_1_us_sign03_tex')continue;
      assert(sp.some(Boolean));
      sp.copy(d);updated.push(key+'#'+i);
    }
  }

  // PAL GX IA4 128x16, 8x4 tiles. US uses two linear N64 IA4+4 strips.
  const halves=['log_win_logo3_tex','log_win_logo4_tex'].map(k=>us.graphics.get(k));
  const title=es.items.graphics.get('log_win_logo');
  const digest=v=>require('node:crypto').createHash('sha256').update(v).digest('hex');
  assert.equal(digest(Buffer.concat(halves)),'afdadd187097abad42f936599fec1b7eb50f731d91bd4e379a97c0cc37147fe3');
  assert.equal(digest(title),'10800ebf6b0425a6e3b671688e81d4d3034b0cf37195ed63ec344594583dc70f');
  const swap=v=>(v>>4)|((v&15)<<4);
  for(let y=0;y<16;y++)for(let x=0;x<128;x++){
    const i=512*(y>>2)+32*(x>>3)+8*(y%4)+x%8;
    halves[x>>6][64*y+x%64]=swap(title[i]);
  }
  const linear=Buffer.concat(halves);
  for(let tile=0;tile<64;tile++)for(let j=0;j<32;j++){
    const x=(tile%16)*8+j%8,y=(tile>>4)*4+(j>>3);
    assert.equal(swap(linear[(x>=64?1024:0)+64*y+x%64]),title[32*tile+j]);
  }
  updated.push('log_win_logo3_tex','log_win_logo4_tex');
  console.log('Graphics:',updated.length);
  const compressed=pack(us.b);
  assert(unpack(compressed).equals(us.b),'Yaz0 round trip');
  console.log('Yaz0 bytes:',compressed.length,rel.length);
  assert(compressed.length<=rel.length);
  rel.fill(0);compressed.copy(rel);
  delete files['foresta.map'];
  console.log({converted,train,legacy,greetings,names,items,compressed:compressed.length});
  console.log('Kept USA',Object.fromEntries(Object.entries(kept).map(([k,v])=>[k,v.length])));
  if(process.argv.includes('--ids'))console.log(JSON.stringify(kept));
  if(verify)verifyImage(files);
  else if(!check){
    fs.mkdirSync(path.dirname(path.resolve(dest)),{recursive:true});
    fs.copyFileSync(usa,dest,fs.constants.COPYFILE_EXCL);
    const output=fs.openSync(dest,'r+');
    try {
      for(const {offset,bytes} of Object.values(files)){
        assert.equal(fs.writeSync(output,bytes,0,bytes.length,offset),bytes.length);
        assert(read(output,offset,bytes.length).equals(bytes));
      }
    } finally { fs.closeSync(output); }
    console.log('Verified:',dest);
  }
} finally {fs.rmSync(tmp,{recursive:true,force:true});}



