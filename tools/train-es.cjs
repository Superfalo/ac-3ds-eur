// Experimental Spanish text for the USA revision 0 disc. Node 20+, DolphinTool.
// node train-es.cjs DolphinTool.exe USA.iso Europe.rvz Spanish.iso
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
    if (['forest_1st.arc','forest_2nd.arc'].includes(name)) {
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
  const data=32+b.readUInt32BE(36);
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
    assert(end>old && end<=data.length);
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
// PAL 10950..10982 correspond to US 1124..1156. Keep US choice IDs,
// jumps, keyboard requests and exits. PAL timing and animation are approximate.
function train(src,b,id) {
  const out=[];
  const emit=s=>out.push(...hex(s));
  function tail(code) {
    const pos=src.lastIndexOf(hex(code));
    assert(pos>=0,id+' missing '+code);
    return Buffer.concat([Buffer.from(out),src.subarray(pos)]);
  }
  const ops={
    '050000':'7f04','010003':'7f02','040000':'7f1a','040005':'7f2f','040012':'7f24',
    '04000b':'7f21','04000c':'7f22','040009':'7f1f','04000a':'7f1e','040008':'7f20','040007':'7f1d',
    '090005':'7f09090001','090006':'7f09090002','050001':'7f55',
    '05000d':'7f090900017f090000fe','ff0001003c':'7f0328',
    '0a0006':'7f5100','0a0007':'7f5101','050004':'7f06',
    '05000e':'','ff00000f':'','060000':'7f090000ff'
  };
  for(let j=0;j<b.length;) {
    const c=b[j++];
    if(c!==128) {assert(c!==127);out.push(c);continue;}
    const size=b[j++], end=j+size-2;
    assert(size>=5 && end<=b.length);
    const k=b.toString('hex',j,end);
    j=end;
    if(k.startsWith('020000')||k.startsWith('020001')) {
      const cmd=k.startsWith('020001')?'7f17':'7f16';
      const refs=id===1155?'00c600de':k.slice(6);
      return tail(cmd+refs);
    }
    if(k==='050005') {
      // Retain the US phone animation, closing page and event transition.
      emit('7f077f04cd7f027f090900017f51007f05969696');
      out.push(...Buffer.from('Listo. Todo arreglado.'));
      emit('7f5101cd7f031e');
      out.push(...Buffer.from('Ya he vuelto!'));
      return tail('7f0e046f');
    }
    if(k==='010001'||k==='010002'||k==='0c00002ad4') {
      if([1132,1133,1137,1146,1147].includes(id))return tail('7f0e');
      return tail([1136,1138].includes(id)?'7f00':'7f01');
    }
    if(k.startsWith('01000400')) emit('7f03'+k.slice(-2));
    else if(k==='0100090084') continue;
    else if(k.startsWith('0600') && k!=='060000') {
      const emote=parseInt(k.slice(-2),16);
      assert(emote>=2 && emote<=33);
      emit('7f090000'+(emote===25?'fe':(emote<25?emote:emote-2).toString(16).padStart(2,'0')));
    } else {
      assert(Object.hasOwn(ops,k),id+' unknown '+k);
      emit(ops[k]);
    }
  }
  throw Error('Missing terminator at '+id);
}
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ac3ds-es-'));
try {
  function extract(file,name) {
    execFileSync(tool,['extract','-i',path.resolve(file),'-s',name,'-o',tmp,'-q']);
    return path.join(tmp,'files',name);
  }
  const tgc=extract(eur,'tgc');
  const sp=path.join(tgc,'forest_Spn_Final_PAL50.tgc');
  const opts=european(fs.readFileSync(extract(sp,'forest_1st_script.arc')),'select',607);
  const msg=european(fs.readFileSync(extract(sp,'forest_msg.arc')),'msg',16273);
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
  assert.equal(repack(files['forest_2nd.arc'].bytes,'message',16273,(v,i)=>
    i>=1124&&i<=1156?train(v,msg[i+9826],i):v),33);
  fs.copyFileSync(usa,dest,fs.constants.COPYFILE_EXCL);
  const output=fs.openSync(dest,'r+');
  try {
    for(const {offset,bytes} of Object.values(files)){
      assert.equal(fs.writeSync(output,bytes,0,bytes.length,offset),bytes.length);
      assert(read(output,offset,bytes.length).equals(bytes));
    }
  } finally { fs.closeSync(output); }
  console.log('Verified:',dest);
} finally {fs.rmSync(tmp,{recursive:true,force:true});}

