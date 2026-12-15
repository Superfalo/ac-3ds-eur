const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const [src,dest]=process.argv.slice(2);
const b=fs.readFileSync(src),original=Buffer.from(b);
assert.equal(b.toString('ascii',0,4),'3DSX');
// Identify every field by content. Pointers may move between builds.
const first=b.indexOf('Give            ');
const entries=[];
for(let i=first;i>=0;i=b.indexOf('Give            ',i+1)){
 const slots=Array.from({length:73},(_,j)=>b.subarray(i+20*j,i+20*j+16));
 if(crypto.createHash('sha256').update(Buffer.concat(slots)).digest('hex')==='9dec3869f05402478db9f0b96d29bb83d673c67cac4370dceca93f15a8742c7e')entries.push(i);
}
assert.equal(entries.length,1,'Unknown inventory layout');
const start=entries[0];
const labels={
 Give:'Dar',Swap:'Cambiar','Never mind':'Cancelar',"That's Fine":'De acuerdo','Drop All':'Dejar todo',Remove:'Quitar',
 'Mix it up':'Mezclar','Basic Paste':'Pegar','Drop as Clothes':'Dejar ropa','Drop as Umbrella':'Dejar paraguas',
 Drop:'Dejar',Use:'Usar',Grab:'Coger','Use on Floor':'Para el suelo','Use on Walls':'Para las paredes',
 'Use on Umbrella':'Para el paraguas','Use on Clothes':'Para la ropa','Take out all':'Sacar todo','Take out':'Sacar',
 Listen:'Escuchar','Copy All':'Copiar todo',Yes:'Sí','Throw All Away':'Tirar todo',No:'No',Open:'Abrir',
 'Let Go':'Soltar',Release:'Liberar',Bury:'Enterrar',Order:'Encargar','Grab One':'Coger uno','Grab All':'Coger todo',
 Bells:'Bayas',Read:'Leer','Spread on Floor':'Poner en suelo',Quit:'Salir',Display:'Exponer',Present:'Regalar',
 'Set Price':'Poner precio','Write Letter':'Escribir carta','Give Away':'Regalar','Throw Away':'Tirar',Plant:'Plantar',
 'Put Away':'Guardar','Put on Wall':'Colgar',Rewrite:'Reescribir',Send:'Enviar','Sell All':'Vender todo',Sell:'Vender',
 Erect:'Colocar','Take it':'Llevármelo'
};
const enc=s=>Buffer.from([...s].map(c=>({'í':130,'á':35}[c]??c.charCodeAt(0))));
const allowed=new Set(),used=new Set();
let count=0;
for(let i=start;i<start+73*20;i+=20){
 const field=b.subarray(i,i+16),key=field.toString('latin1').trimEnd();
 if(/^\d+$/.test(key)||key==='????')continue;
 if(key.startsWith('Price')){field.write('Precio',0,'ascii');}
 else{
  assert(Object.hasOwn(labels,key),key);
  const bytes=enc(labels[key]);assert(bytes.length<=16,key);
  field.fill(32);bytes.copy(field);used.add(key);
 }
 for(let j=0;j<16;j++)allowed.add(i+j);
 count++;
}
assert.equal(used.size,Object.keys(labels).length);
for(let j=0;j<b.length;j++)if(b[j]!==original[j])assert(allowed.has(j));
fs.writeFileSync(dest,b,{flag:'wx'});
assert(fs.readFileSync(dest).equals(b));
console.log('Inventory labels:',count);
