const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const [src,dest]=process.argv.slice(2);
const b=fs.readFileSync(src),original=Buffer.from(b);
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
assert.equal(hash(b),'e90d2bd3eb6958b9e956f018f16bb9d2f3b7b0662b737d5e32e5b7242214e11a','Se necesita la compilación 22 con inventario-es aplicado');
const chars={'á':35,'é':124,'í':130,'ñ':135,'ó':137,'ú':143,'¿':1};
const allowed=new Set();
let count=0;
function put(i,en,es){
 assert.equal(b.toString('latin1',i,i+en.length),en,String(i));
 assert(es.length<=en.length,es);
 for(const ch of es.padEnd(en.length)){
  assert(Object.hasOwn(chars,ch)||/^[ -~]$/.test(ch),ch);
  assert(!allowed.has(i));allowed.add(i);
  b[i++]=chars[ch]??ch.charCodeAt(0);
 }
 count++;
}
const rows=`
7040112|Your address book is empty!|Tu agenda está vacía.
7040140|Choose an addressee.|Elige destinatario.
7040496|Your Account|Tu cuenta
7040744|When's your birthday?|¿Cuándo cumples años?
7041804|To |A
7041808|from |de
7042088|Not for Sale|No se vende
7047316|Do you want to let|¿Quieres que otros
7047336|anyone else see this diary?|lean este diario?
7047372|Yes|Sí
7050924|Is this OK?|¿Está bien?
7050984|Throw it out|Tirar
7050996|Rewrite|Rehacer
7051004|Yes|Sí
7057496|Bells|Bayas
7057504|How can I help?|¿Qué necesitas?
7057520|Choose one.|Elige uno.
7057532|That's display only.|Solo de exposición.
7057552|How much?|¿Cuánto?
7057564|Choose one.|Elige uno.
7057576|May I help you?|¿Te ayudo?
7057592|Give Away|Regalar
7057604|That's free|Es gratis
7057616|It's|Son
7057624|Got it!|Hecho
7057632|You don't have room.|No tienes sitio.
7057652|You can't afford that.|Te faltan bayas.
7057676|Thank you very much!|Muchas gracias.
7063308|Enter a destination.|Indica el destino.
7063328|Enter a name.|Pon un nombre
7063344|Request a song!|Pide un tema.
7063360|Say it!|Dilo.
7063368|Enter something!|Escribe algo.
7063384|Enter Destination.|Indica el destino.
7063404|Enter your name.|Pon tu nombre.
7073260|Are you sure?|¿Seguro?
7073276|Yes|Sí
7073680|Museum  |Museo
7075384|blank|vacío
7076104|entry   |nota
7076116|December|Dic.
7076124|November|Nov.
7076132|October|Octubre
7076140|September|Sept.
7076152|August|Agosto
7076160|July|Jul.
7076164|June|Jun.
7076168|May|May
7076172|April|Abril
7076180|March|Marzo
7076188|February|Febrero
7076196|January|Enero
7078124|Enter a secret code.|Escribe la clave.
7078144|Enter a receiver.|¿Para quién?
7081052|Your Loan|Tu deuda
7088472|Throw it out?|¿Lo tiras?
7088488|You'll lose|Perderás
7088884|that design.|ese diseño.
7088960|the post office|Correos
7088976|the HRA|la AAD
7088984|home|casa
7088988|Present|Regalo
7088996|Delivery for|Envío para
7089008|fortune|suerte
7089016|Letter to|Carta a
7089064|from|de
7092536|Adjust the clock.|Ajusta el reloj.
7094276|this item!|esto.
7094288|with secret codes!|claves secretas.
7094308|that have nothing to do|que no se usan en las
7094332|You entered letters|Has escrito letras
7094352|to write any more.|para escribir más.
7094372|You don't have room|No tienes sitio
7094392|this NES on the island!|esta NES en la isla.
7094416|You can't leave|No puedes dejar
7094432|You can't put signs on the island!|En la isla no se ponen carteles.
7094468|in your own village!|en tu pueblo.
7094488|You can put signs up only|Solo se ponen carteles
7094516|You can't put a sign up here!|Aquí no se ponen carteles.
7094548|You can't plant anything here!|Aquí no puedes plantar nada.
7094580|for three more items!|para tres objetos.
7094604|unless you have room|la bolsa sin sitio
7094624|You can't open a bag|No puedes abrir
7094644|any more items here!|más objetos aquí.
7094664|You can't drop|No se dejan
7094680|There's already music in there!|Ya hay música dentro.
7094712|You can't pull anything out|No puedes sacar nada
7094740|This diary is locked!|Diario bajo llave.
7094764|any more items there!|más objetos ahí.
7094788|any more items out!|más objetos fuera.
7094808|You can't put|No se ponen
7094824|an exercise card!|la ficha de EF.
7094844|so you can't use a pattern!|no puedes usar un diseño.
7094872|Your item screen is full,|No te queda sitio,
7094900|so you can't write a new one!|no puedes escribir otra.
7094932|any more letters,|más cartas,
7094952|a wrapped present!|regalos envueltos.
7094972|someone else's belongings!|cosas de otra persona.
7095000|turnips or living things!|nabos ni seres vivos.
7095028|You can't mail|No se envían
7095044|more than 99,999 Bells!|más de 99.999 bayas.
7095068|You can't carry|No puedes tener
7095084|when your item screen is full!|con los bolsillos llenos.
7095116|You can't pull out a present|No puedes sacar un regalo
7095148|Yes|Sí
7095152|throw away some old ones?|tirar alguna antigua?
7095180|any more letters! Want to|más cartas. ¿Quieres
7095208|You can't hold|No caben
`;
for(const row of rows.trim().split(/\r?\n/)){
 const [i,en,es]=row.split('|');put(Number(i),en,es);
}
const categories=['Muebles','Paredes','Alfombras','Ropa','Objetos','Papel','Giroides','Fósiles','Música'];
'Furniture Wallpaper Carpet    Clothing  Items     StationeryGyroids   Fossils   Music     '.match(/.{10}/g).forEach((s,i)=>put(7089080+i*10,s,categories[i]));
const sets='exótica|corazón|clásica|rústica|cabaña|azul|moderna|regia|verde|troncos|calabaza|navideña|infantil|jardín|jardín de rocas|japonesa|obras|espacio|baños|escuela|ajedrez|bonsáis|escritura|jarrones|expendedoras|Nintendo|daruma|cactus|osos|figuras|tótems|guitarras|percusión|cuerda|oficina|triceratops|tiranosaurio|brontosaurio|estegosaurio|pteranodón|plesiosaurio|mamut|robot|manzana|cítricos|melón|pera|suerte|pino|rana|iris|tulipán|narciso|otros|muñeco de nieve|oeste|patio|cosecha|boxeo|Mario'.split('|');
assert.equal(sets.length,60);
sets.forEach((s,j)=>{
 const pos=7067196+j*16;
 const en=b.toString('latin1',pos,pos+16);
 assert(/^[a-zA-Z]+ +$/.test(en));
 put(pos,en,s);
});
for(let i=0;i<b.length;i++)if(b[i]!==original[i])assert(allowed.has(i));
fs.writeFileSync(dest,b,{flag:'wx'});
assert(fs.readFileSync(dest).equals(b));
console.log('Campos revisados',count,'SHA256',hash(b));
