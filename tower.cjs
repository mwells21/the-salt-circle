// The eight floors occupy story chapters 1..9 (skip the 5x party swap) so clearing a floor saves
// directly into the next one without returning to the overworld.
module.exports=function({b,alloc,word,ptr,p,addr,load,unit,text,scene,talk,chr,actor,hero,table,r}){
const assert=require('node:assert')
const fs=require('node:fs')
// Supply is normally locked through chapter 1. Valni starts in the prologue.
assert.equal(b.readUInt32LE(0x3161c),0x4806b500)
b.set([1,0x20,0x70,0x47],0x3161c) // HasConvoyAccess: return true
const cat=(...parts)=>Buffer.concat(parts.flat(Infinity).map(v=>Buffer.isBuffer(v)?v:word(v>>>0)))
const script=(...parts)=>alloc(cat(parts,0x120))
const op=(code,arg)=>word(((arg<<16)|code)>>>0)
const set=(n,value)=>[op(0x540,n),value]
const list=(...units)=>alloc(cat(units,Buffer.alloc(20)))
const M=38,S=16,E=17,K=233
const stone=0x88
text(r(0x809b10+36*stone),'Class Stone')
const forest=[[],[]]
function ally(id,name,face,cl,role,rank,female,level=6){
 const a=chr(id)
 text(r(a),name)
 b.fill(0,a+5,a+52)
 b.writeUInt16LE(0x9b0+id,a+2)
 text(0x9b0+id,role+'\x01Climber of Valni.')
 b[a+5]=cl;b[a+6]=face;b[a+11]=level
 const magic=rank>=4
 b.set(magic?[5,5,4,4,2,4,6]:[7,5,4,4,4,2,5],a+12)
 b.set(magic?[55,50,40,45,20,45,45]:[75,45,45,45,35,25,40],a+28)
 b[a+20+rank]=121
 if(female)b[a+41]=64
 b[a+48]=7
 const equip=[1,20,31,45,75,56,63,69][rank]
 const entry=unit(id,cl,0,0,[equip,108,stone])
 entry[3]=level*8
 return entry
}
const bishop=ally(3,'Elin',E,44,'Bishop of the abbey.',4,true,1)
bishop.set([75,76,63,stone],12);bishop.writeUInt16LE(6+64*17,4)
b[chr(3)+26]=71
const pool=[
 // Name, face (negative means Sacred Heroes source slot), class, role, rank, gender.
 ['Wren',10,26,'Abbey lookout',3,1],
 ['Gabriel',37,7,'Paladin crusader',1,0],
 ['Corin',12,13,'Locksmith',0,0],
 ['Iona',8,72,'Sky courier',1,1],
 ['Bram',14,63,'Woodcutter',2,0],
 ['Rina',30,20,'Duelist',0,1],
 ['Silas',26,68,'Wandering monk',6,0],
 ['Tamsin',34,75,'Field medic',4,1],
 ['Orin',41,45,'Rune keeper',7,0],
 ['Isla',44,6,'Border rider',1,1],
 ['Nell',25,26,'River scout',3,1],
 ['Garran',5,9,'Gate warden',1,0],
 ['Perrin',33,37,'Apprentice',5,0],
 ['Dane',19,31,'Wyvern rider',1,0],
 ['Maeve',43,73,'Wind knight',0,1],
 ['Bryn',27,15,'Mercenary',0,0],
 ['Alfonse',-1,15,'Prince of Askr',0,0],
 ['Anna',-2,63,'Commander',2,1],
 ['Fjorm',-3,55,'Ice princess',1,1],
 ['Hrid',-4,5,'Northern rider',0,0],
 ['Gunnthra',-5,42,'Frost mage',5,1],
 ['Eir',-6,72,'Quiet wing',1,1],
 ['Dagr',-8,63,'Giant warrior',2,1],
 ['Nott',-9,10,'Shield maiden',1,1],
 ['Helbindi',-10,64,'Fire warrior',2,0],
 ['Heidr',-12,44,'Light keeper',6,1],
 ['Loki',-13,75,'Trickster',4,1],
 ['Sharena',-15,55,'Lance bearer',1,1],
 ['Thorr',-23,63,'War bringer',2,1],
 ['Peony',-25,38,'Dream mage',5,1],
 ['Veronica',-31,46,'Dark princess',7,1],
 ['Lif',-41,19,'Fallen swordsman',0,0]
]
const ids=Array.from({length:40},(_,j)=>j+5).filter(i=>![12,21,27].includes(i))
const candidates=pool.map(([name,face,cl,role,rank,female],i)=>{
 if(face<0){
  const source=0x153a060+28*hero.readUInt16LE(chr(-face)+6)
  face=46+i-16
  const dest=table+28*face
  hero.copy(b,dest,source,source+28)
  for(const [k,len] of [[0,4100],[4,584],[8,32],[12,1536]]){
   const off=hero.readUInt32LE(source+k)-0x8000000
   if(off<0){assert.equal(k,12);continue}
   assert(off+len<=hero.length)
   ptr(dest+k,alloc(hero.subarray(off,off+len)))
  }
 }
 const entry=ally(ids[i],name,face,cl,role,rank,female)
 if(cl===13)entry[15]=107
 for(let j=0;j<2;j++){
  const intro=0xa00+j*32+i
  const friend=Buffer.from(entry)
  friend[3]=(j?6:12)*8
  friend.writeUInt16LE(4+64*(5+j),4)
  forest[j].push(cat(friend,intro))
  scene(intro,M,face,j?
   ['>I am '+name+'.|I will guard the trail.', '<There! Through the trees!', '>Venn leads them.|Put all three to rest!']:
   ['<Help! My name is Ashley.|The dead followed me!', '>I am '+name+'.|Stay close, Ashley.', '<I can fight too!'])
 }
 const msg=0x960+i
 scene(msg,M,face,['<The door opened! Who are you?', '>I am '+name+'.|I will climb with you.', '<A gift for each of us!|Check our packs and convoy.'])
 return cat(entry,msg)
})
assert.equal(candidates.length,32)
const draws=alloc(cat(candidates,Buffer.alloc(24)))
const rewards=alloc(Buffer.from(fs.readFileSync(__dirname+'/tower-rewards.hex','utf8').trim(),'hex'))
// Replace the fixed pair with two runtime draws before the first turn.
const old=p(0x9e8684),foes=p(old+16)
function sister(...args){
 const entry=unit(...args)
 entry[3]=3<<3 // FE8 UnitDefinition level, preserving blue allegiance
 return entry
}
const trio=list(sister(12,46,10,5,[69,108,stone]),sister(21,38,10,6,[56,108,stone]),sister(1,60,3,5,[170,108,stone]))
ptr(0x9e8664,trio);ptr(0x9e8668,trio)
const encounters=forest.map((entries,j)=>[
 set(2,35),0xa40,addr(0x9ee2e8),
 set(1,addr(alloc(cat(entries,Buffer.alloc(24))))),set(3,j+1),0xd40,addr(rewards+1),
 op(0x1b20,-1),0x1d20,0xa40,addr(0x9ee2c4)])
ptr(0x9e8684,script(load(trio),[0x903,0x904,0x905,0x906].map(id=>talk(id,17)),encounters,set(3,0),load(foes)))
// Keep the prologue battle. Its last conversation points to Valni.
scene(0x918,M,S,['>All three are down.|Are you hurt, Ashley?',
 '<Kiran is still counting.|Nine... eight...',
 '>Look up. Eight windows lit|in the Tower of Valni.',
 '<One for every heartbeat.|He is calling us there.',
 '>Gabriel sent us a bishop.|She waits at the tower.'])
// Restore the prologue lieutenant without the old chapter chain.
const a=chr(0x7c)
b.copy(b,a,chr(0xba),chr(0xba)+52);b[a+4]=0x7c;b[a+5]=82;b[a+41]|=128
b.writeUInt16LE(0x995,a);text(0x995,'Venn');b[a+12]=6;b[a+13]=2
scene(0x931,E,M,['<Gabriel sent me. I am Elin.|My staff will mend your wounds.',
 '>Can you hear him too?', '<Each time a floor falls,|a prisoner goes free.',
 '>We take them with us.', '<Clear every foe. The tower|will fill each pack as we go.'])
scene(0x932,M,K,['<Eight floors. One beat left.|Kiran, can you hear me?',
 '>Tap twice if you are there.', '<Once for you. Once for me.', '>Two. I can breathe again.'])
scene(0x933,M,S,['<The last window went dark.|We brought them home.',
 '>The tower is clear. Save now.|Climb again if you wish.'])
scene(0x934,M,S,['<All the prisoners are free.', '>The tower still leaves gifts|in our packs and convoy.'])
// Enemy-only identities allow a promoted hunter and the allied version
// to coexist. Class, primary weapon and ranged backup (if applicable).
const hunters=[
 ['Gabriel',7,20,28],['Maeve',73,20,28],['Gunnthra',42,56,0],
 ['Helbindi',64,31,40],['Heidr',44,63,0],['Lif',21,1,0],
 ['Anna',17,1,40],['Veronica',48,69,0]
]
hunters.forEach(([name,cl,main,spare],i)=>{
 const index=pool.findIndex(row=>row[0]===name)
 assert(index>=0 && (b.readUInt32LE(0x807110+84*cl+40)&256))
 const src=chr(ids[index]),dst=chr(128+i)
 b.copy(b,dst,src,src+52)
 b[dst+4]=128+i;b[dst+5]=cl
 b.set([3,1,2,1,1,1,3],dst+12)
 b.fill(0,dst+20,dst+28)
 for(const weapon of [main,spare])if(weapon)b[dst+20+b[0x809b10+36*weapon+7]]=121
 b[dst+50]=main;b[dst+51]=spare
})
const code=require('./tower-extra.json')
const hunt=alloc(Buffer.from(code.HUNT,'hex'))
// Rare drops without shop prices need a price per use (or per accessory).
for(const [id,price] of [[132,50],[48,35],[62,400],[74,400],[135,400],
 [170,60],[129,50],[130,50],[131,50],[113,4500],[124,6000],[137,8000]]){
 const at=0x809b10+36*id+26
 if(!r(at))b.writeUInt16LE(price,at)
}
const goods=alloc([
 4,11,13,14,15,16,17,18, 23,25,26,27,28,29,30,141,
 33,35,36,37,40,41,42,43, 46,47,49,50,52,132,51,48,
 57,58,59,60,62,65,66,67, 70,71,72,73,74,64,135,170,
 76,77,78,79,80,84,85,87, 129,130,131,161,90,7,150,19,
 109,110,105,106,113,124,136,137, 91,92,93,94,95,96,97,98])
function hook(at,kind,expected){
 assert.equal(b.subarray(at,at+8).toString('hex'),expected)
 const bytes=Buffer.from(code[kind],'hex'),where=bytes.indexOf(word(0x09abcdef))
 assert(where>=0);addr(goods).copy(bytes,where)
 b.set([0,0x4b,0x18,0x47],at);ptr(at+4,alloc(bytes)+1)
}
hook(0x99e48,'PREP','10b5041c2b300078')
hook(0x24014,'FIELD','00b5064801681020')
// Keep Phantom and post-action restrictions. No shop tile required.
assert.equal(r(0x23ff8),0x2010)
b.set([1,0x20,2,0xbc,8,0x47],0x23ff8)
text(0x6cf,'Buy rare goods. Stock|changes each turn.'.replace('|','\x01'))

const names=['Rusk','Halvor','Sable','Fang','Torin','Graves','Vesper','Barca']
const stage=n=>n<5?n:n+1
for(let floor=1;floor<=8;floor++){
 const source=0x8b0890+148*(35+floor),dest=0x8b0890+148*stage(floor)
 b.copy(b,dest,source,source+148)
 ptr(0xbd088+stage(floor)*4,p(0xbd088))
 const g=p(0x8b363c+b[dest+116]*4)
 const start=p(g+72),end=p(g+76),misc=p(g+12)
 assert.equal(p(misc+4),end)
 const native=Buffer.from(b.subarray(start+(floor===1?8:0),end-4))
 const loadAt=native.indexOf(word(0x12c40))
 assert(loadAt>=0)
 const enemies=native.readUInt32LE(loadAt+4)-0x8000000
 assert.equal(b[enemies],0x5f)
 const id=0x70+floor,record=chr(id)
 b.copy(b,record,chr(0x5f),chr(0x5f)+52)
 b[record+4]=id;b[record+5]=b[enemies+1];b[enemies]=id
 b.writeUInt16LE(0x980+floor,record)
 text(0x980+floor,names[floor-1])
 // First entrance only. A repeat climb preserves the party.
 const entrance=floor===1?[op(0x321,0x97),op(0xc41,1),12,op(0x229,0x97),
    load(list(bishop)),talk(0x931,10),op(0x820,1)]:[]
 const prep=native.indexOf(addr(0x591fd8))-4
 assert(prep>0)
 ptr(g+72,script(native.subarray(0,prep),entrance,native.subarray(prep),0xd40,addr(hunt+1),op(0x1720,16),0x70228))
 // Set up the background, then allow the routine to choose the speaker.
 const ending=script(op(0x540,2),10,0xa40,addr(0x9ee2e8),
   set(3,0),set(1,addr(draws)),set(2,0x934),0xd40,addr(rewards+1),
   op(0x1b20,-1),0x1d20,0xa40,addr(0x9ee2c4),
   floor===8?[talk(0x932,17),talk(0x933,35)]:[],
   op(0x229,3),op(0x1721,16),op(0x2a22,floor===8?1:stage(floor+1)))
 ptr(g+76,ending);ptr(misc+4,ending)
 b.writeUInt16LE(3,misc+2)
}
// Each card uses 32 x 2 hardware tiles, also displayed on the save screen.
require('./titles.json').slice(0,1).forEach((src,id)=>{
 const alpha=require('node:zlib').inflateSync(Buffer.from(src,'base64'))
 const image=Buffer.alloc(2048)
 for(let y=0;y<16;y++)for(let x=0;x<256;x++){
   image[(y>>3)*1024+(x>>3)*32+(y%8)*4+((x%8)>>1)]|=alpha[y*256+x]<<((x%2)*4)
 }
 const bytes=[16,0,8,0]
 for(let j=0;j<2048;j+=8)bytes.push(0,...image.subarray(j,j+8))
 ptr(0xa01208+id*12,alloc(bytes))
})
// Thumb: add round(XP / 5) before the engine stores XP and checks level-ups.
// r0 = award, r1 = remainder. Preserve zero awards and the 100 XP cap.
const boost=[
 0x1c81, // adds r1,r0,#2
 0x2905, // cmp r1,#5
 0xdb02, // blt cap
 0x3905, // subs r1,#5
 0x3001, // adds r0,#1
 0xe7fa, // b cmp
 0x2864,0xdd00,0x2064 // cap at 100
]
function xpHook(at,expected,code){
 assert.equal(b.subarray(at,at+8).toString('hex'),expected)
 const bytes=Buffer.alloc(code.length*2)
 code.forEach((v,i)=>bytes.writeUInt16LE(v,2*i))
 b.set([0,0x49,8,0x47],at) // ldr r1,[pc,#0] / bx r1
 ptr(at+4,alloc(bytes)+1)
}
// Combat epilogue, including the original register restores.
xpHook(0x2c5b0,'30bc02bc08470000',[...boost,0xbc30,0xbc02,0x4708])
// Staff XP: retain the original promoted class penalty before scaling.
xpHook(0x2c684,'49000840002802d0',[
 0x2140,0x0089, // restore r1 = 0x100
 0x4008,0xd002,0x0fd0,0x1810,0x1042,
 0x1c10,...boost,0xbc10,0xbc02,0x4708
])
}
