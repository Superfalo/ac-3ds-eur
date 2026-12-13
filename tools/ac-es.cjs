// Experimental Spanish text for the USA revision 0 disc. Node 20+, DolphinTool.
// node ac-es.cjs DolphinTool.exe USA.iso Europe.rvz Spanish.iso
// Use a new output file. Keep all disc images outside the repository.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {execFileSync} = require('node:child_process');
const assert = require('node:assert/strict');
const [tool, usa, eur, dest] = process.argv.slice(2);
assert(dest && /\.iso$/i.test(dest) && !fs.existsSync(dest), 'Choose a new .iso output path');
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
    if (['forest_1st.arc','forest_2nd.arc','foresta.map','foresta.rel.szs'].includes(name)) {
      const offset = fst.readUInt32BE(i+4), len = fst.readUInt32BE(i+8);
      assert(len < 8e6);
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
// US controls. The five-way menu keeps the complete US branch table.
const edited={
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
  if(id===12258){
    const j=src.indexOf(hex('7f79'));assert(j>=0);
    out.push(...src.subarray(j));
  }
  const b=Buffer.from(out);
  assert.deepEqual(split(b,false).filter(isOp),split(src,false).filter(isOp),'Controls at '+id);
  return b;
}
// PAL moved the first-meeting dialogue to later blocks. Use both English
// scripts as anchors and require the same events and variable IDs.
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
  return {tables,b};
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
      msg:european(get('forest_msg.arc'),'msg',16273),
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
  fs.closeSync(fd);
  assert.equal(repack(files['forest_1st.arc'].bytes,'select',607,(_,i)=>{
    const row=opts[i].length ? opts[i] : Buffer.from(extra[i],'latin1');
    assert(row.length && row.length<=19 && !row.includes(127));
    return row;
  }),598); // Nine choices are identical in both editions.
  repack(files['forest_1st.arc'].bytes,'string',2047,(v,i)=>{
    let b=es.strings[i];
    if(!v.length||!v.equals(en.strings[i]))return v;
    if(b[0]===128&&b[1]===8&&b[2]===19)b=b.subarray(8);
    if(!b.length||b.includes(127)||b.includes(128)||/abcdefgh|TRANSLATE/i.test(b.toString('latin1')))return v;
    return i===1653?Buffer.from('sept.'):b;
  });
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
  const rows=Array.from({length:16273},(_,i)=>data.subarray(i?table.readUInt32BE(4*i-4):0,table.readUInt32BE(4*i)));
  let converted=0,train=0,greetings=0;
  repack(a,'message',16273,(v,i)=>{
    if(i<16||v.length<=2)return keep('reservedOrShortUS',i,v);
    const j=es.msg[i].length<=5?greetingIndex(i,v,rows):i;
    if(!edited[i]&&es.msg[j].length<=5)return keep('shortPAL',i,v);
    try{
      const b=convert(v,es.msg[j],en.msg[j],i,gender);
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
  const compressed=pack(us.b);
  assert(compressed.length<=rel.length);
  rel.fill(0);compressed.copy(rel);
  delete files['foresta.map'];
  console.log({converted,train,greetings,names,items,compressed:compressed.length});
  console.log('Kept USA',Object.fromEntries(Object.entries(kept).map(([k,v])=>[k,v.length])));
  if(process.argv.includes('--ids'))console.log(JSON.stringify(kept));
  if(!process.argv.includes('--check')){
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





