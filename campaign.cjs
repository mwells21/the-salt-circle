// FE8U campaign events. Coordinates start at the upper left, zero based.
module.exports=function({b,alloc,word,ptr,p,addr,load,unit,text,scene,talk,chr,actor}){
const assert=require('node:assert')
const cat=(...parts)=>Buffer.concat(parts.flat(Infinity).map(v=>Buffer.isBuffer(v)?v:word(v>>>0)))
const script=(...parts)=>alloc(cat(parts,0x120))
const op=(code,arg)=>word(((arg<<16)|code)>>>0)
const flag=f=>op(0x229,f),unset=f=>op(0x221,f),label=n=>op(0x820,n)
const test=(f,n,skipIfSet=false)=>[op(0x321,f),op(skipIfSet?0xc41:0xc40,n),12]
const call=a=>[0xa40,addr(a)],asm=a=>[0xd40,addr(a+1)]
const give=item=>[op(0x540,3),item,op(0x3720,-1)]
const change=id=>op(0x2720,id)
const list=(...units)=>alloc(cat(units,Buffer.alloc(20)))
const visit=(x,y,id,...s)=>[op(5,id),addr(script(s)),x+y*256+0x100000]
const turn=(n,...s)=>[2,addr(script(s)),n]
const empty=alloc(word(0))
const matrix=(w,h,f)=>Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>f(x,y)))
const rect=(grid,x,y,w,h,tile)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)grid[j][i]=tile}
function tiles(rows){
 const bytes=Buffer.alloc(rows.flat().length*2)
 rows.flat().forEach((v,i)=>bytes.writeUInt16LE(v*4,i*2))
 return bytes
}
function mapChange(id,x,y,rows){
 return [Buffer.from([id,x,y,rows[0].length,rows.length,0,0,0]),addr(alloc(tiles(rows)))]
}
function map(n,grid,changes=[]){
 const a=0x8b0890+n*148,mt=0x8b363c
 if(n===2){b.copy(b,a+4,a+152,a+156);b[a+9]=b[a+157]}
 const raw=Buffer.concat([Buffer.from([grid[0].length,grid.length]),tiles(grid)])
 const data=[16,raw.length&255,raw.length>>8,0]
 for(let i=0;i<raw.length;i+=8)data.push(0,...raw.subarray(i,i+8))
 ptr(mt+b[a+8]*4,alloc(data))
 ptr(mt+b[a+11]*4,alloc(cat(changes,255,0,0)))
}
// A duplicate throne tile with house terrain supports the Visit command.
// Use a spare house tile in the chapter 3 tileset.
function unpack(a){
 const n=b.readUInt32LE(a)>>>8,out=[]
 let i=a+4
 while(out.length<n){
  const mask=b[i++]
  for(let bit=128;bit&&out.length<n;bit>>=1){
   if(!(mask&bit)){out.push(b[i++]);continue}
   const v=b[i++]*256+b[i++],d=(v&4095)+1
   for(let j=0;j<(v>>12)+3;j++)out.push(out[out.length-d])
  }
 }
 return Buffer.from(out)
}
const village=0x324,shrine=0x3e4,pillar=0x3b0,floor=0x206,rug=0x1c4
// Each card uses 32 x 2 hardware tiles, also displayed on the save screen.
require('./titles.json').forEach((src,id)=>{
 const alpha=require('node:zlib').inflateSync(Buffer.from(src,'base64'))
 const image=Buffer.alloc(2048)
 for(let y=0;y<16;y++)for(let x=0;x<256;x++){
   image[(y>>3)*1024+(x>>3)*32+(y%8)*4+((x%8)>>1)]|=alpha[y*256+x]<<((x%2)*4)
 }
 const bytes=[16,0,8,0]
 for(let j=0;j<2048;j+=8)bytes.push(0,...image.subarray(j,j+8))
 ptr(0xa01208+id*12,alloc(bytes))
})
// Recolor stone and masonry while keeping painted objectives conspicuous.
const palette=Buffer.from(b.subarray(0x1aeab0,0x1aebf0))
for(const bank of [0,3]){
 for(let i=1;i<=15;i++){
   const a=bank*32+i*2,c=palette.readUInt16LE(a)
   const y=((c&31)*2+((c>>5)&31)*5+(c>>10))>>3
   const l=Math.max(2,Math.floor((y-11)*0.88)+(bank===0?6:3))
   palette.writeUInt16LE((l-1)|((l+1)<<5)|(Math.min(l+6,31)<<10),a)
 }
}
for(let i=0;i<16;i++){
 const tone=Math.max(2,palette.readUInt16LE(i*2)&31)
 palette.writeUInt16LE((tone+5)+((tone>>1)<<5)+((tone-1)<<10),224+2*i)
}
ptr(0x8b363c+15*4,alloc(palette))
const indoor=unpack(0x1aa140)
indoor.copy(indoor,shrine*8,0x81*8,0x81*8+8)
for(let j=0;j<4;j++)indoor.writeUInt16LE((indoor.readUInt16LE(rug*8+2*j)&4095)|0x7000,rug*8+2*j)
const pack=[16,0,36,0]
for(let i=0;i<indoor.length;i+=8)pack.push(0,...indoor.subarray(i,i+8))
ptr(0x8b363c+16*4,alloc(pack))
const woods=0x2d0,water=0x1db,bridge=0x02
const ferry=matrix(18,14,(x,y)=>x===8||x===9?water:[0x63,0x63,0x66,0x67,0x2c,0x63][(x*5+y*7+x*y)%6])
for(const [x,y] of [[0,0],[4,0],[11,0],[15,0],[0,6],[4,5],[12,6],[15,11],[10,11],[0,11]]){
 for(let j=0;j<3;j++)for(let i=0;i<3;i++)ferry[y+j][x+i]=0x2d1+j*32+i
}
for(const [x,y] of [[3,3],[5,4],[7,6],[2,5],[11,8],[13,3],[15,4],[14,8],[6,12],[12,5]])ferry[y][x]=woods
for(const y of [3,10,11])rect(ferry,8,y,2,1,bridge)
ferry[2][2]=village;ferry[8][16]=village;ferry[1][2]=0x304;ferry[7][16]=0x304
map(1,ferry,[mapChange(0,8,7,[[bridge,bridge]])])
function interior(w,h){
 return matrix(w,h,(x,y)=>!x||x===w-1?0x2af:!y||y===h-1?0x26e:y===1?0x210:floor)
}
const abbey=interior(17,15)
rect(abbey,7,2,3,12,rug)
for(let x of [5,11]){rect(abbey,x,6,1,4,0x2af);for(let y of [2,4,11])abbey[y][x]=pillar}
for(let x of [1,15])abbey[6][x]=shrine
abbey[3][8]=0x81;abbey[4][3]=pillar
for(let x of [2,3,4,12,13,14])abbey[9][x]=0x26e
abbey[14][8]=rug
map(2,abbey,[mapChange(0,3,4,[[shrine]]),mapChange(1,1,6,[[0x2af]]),mapChange(2,15,6,[[0x2af]])])
const crypt=interior(20,18)
for(const x of [5,14]){
 for(const y of [3,4,5,7,8,9,10,11,13])crypt[y][x]=0x2af
 for(let y=5;y<=12;y++)crypt[y][x===5?3:16]=rug
}
for(let x of [1,2,4,6,7,12,13,15,17,18])crypt[9][x]=0x26e
for(let x of [7,12])for(let y of [4,7,12,14])crypt[y][x]=pillar
rect(crypt,8,1,3,3,0x26e)
crypt[2][9]=shrine
crypt[4][9]=shrine
for(const x of [2,17])crypt[2][x]=shrine
map(3,crypt,[mapChange(0,2,2,[[rug]]),mapChange(1,17,2,[[rug]]),
 mapChange(2,3,5,matrix(1,8,()=>floor)),mapChange(3,16,5,matrix(1,8,()=>floor)),mapChange(4,9,3,[[floor]])])
// Use chapter-local text slots from the replaced introductions.
let tid=0x931
const M=38,S=4,A=16,B=28,C=6,K=233,G=37,E=17,W=10
// Each chapter can add one unit before preparations. Omit a row for a quiet chapter.
function recruit(id,name,face,desc,cl,level,bases,growths,ranks,items){
 const a=chr(id)
 actor(id,name,face,desc)
 b.fill(0,a+5,a+52)
 b[a+5]=cl;b[a+6]=face;b[a+11]=level
 b.set(bases,a+12);b.set(ranks,a+20);b.set(growths,a+28)
 if(cl===44||cl===26)b[a+41]=64
 b[a+48]=Math.min(20,level+4)
 return (x,y)=>{
  const entry=unit(id,cl,x,y,items)
  entry[3]=level*8
  return entry
 }
}
const joins={
 1:recruit(3,'Elin',E,'A bishop sent by Gabriel.|Heals with Heal and Mend.',44,1,
 [3,3,1,2,1,1,6],[55,45,40,40,20,55,50],[0,0,0,0,121,0,71,0],[75,76,63,108]),
 2:recruit(5,'Wren',W,'Abbey lookout. Her bow|covers both gates.',26,5,
 [5,4,4,5,2,2,5],[65,45,55,50,20,25,45],[0,0,0,71],[45,51,108]),
 3:recruit(6,'Gabriel',G,'Paladin of the abbey.|Keeper of the seals.',7,3,
 [9,5,5,3,6,5,9],[80,40,45,35,35,35,25],[121,121],[20,28,1,108])
}
// Separate IDs prevent the original bosses' death dialogues from firing.
function boss(n,name,desc,cl,stats){
 const id=0x7c+n,a=chr(id)
 b.fill(0,a,a+52)
 for(const [i,str] of [name,desc].entries()){
  const tid=0x980+2*n+i
  b.writeUInt16LE(tid,a+i*2);text(tid,str.replace('|','\x01'))
 }
 b[a+4]=id;b[a+5]=cl;b[a+11]=1
 b.set(stats,a+12);b[a+41]=128
 return id
}
const bosses=[
 boss(0,'Venn','First of the risen.|Hunts the living.',82,[6,2,2,1,1,1,1]),
 boss(1,'Brann','The drowned ferryman.|Guards the winch.',84,[12,4,4,3,4,4,3]),
 boss(2,'Morcant','The fallen bell keeper.|Seeks the altar.',83,[7,3,6,4,4,4,3]),
 boss(3,'Barca','A shadow of the beast.|Guards the salt bowl.',90,[12,4,5,1,1,6,5])
]
function chief(n,x,y,item,mobile=false){
 const id=bosses[n],e=unit(id,b[chr(id)+5],x,y,[item],true)
 e[3]=8*(n+3)+4
 e[17]=mobile?13:3
 return e
}
function dialog(bg,left,right,...lines){
 const id=tid++
 scene(id,left,right,lines)
 return talk(id,bg)
}
const shore=(...s)=>dialog(7,...s),church=(...s)=>dialog(10,...s),vault=(...s)=>dialog(17,...s)
const after=(...s)=>dialog(35,...s)
const enemy=(x,y,cl=82,level=2,ai=0,item=0)=>{
 const e=unit(0xba,cl,x,y,[item||({84:1,85:45}[cl]||173)],true)
 e[3]=level*8+4;e[17]=ai
 if(ai===3)e[16]=3
 return e
}
const siege=(x,y,cl=82)=>enemy(x,y,cl,3,13)
const wave=(...units)=>load(list(units))
const defeat=[1,addr(0x592104),101]
const chapter=(n,title,obj,short,places,enemies,intro,ending,locations,turns=[],misc=[])=>{
 const group=[0,0x9e879c,0x9e8934,0x9e8a38][n],a=0x8b0890+148*n
 text(0x160+n,title);text(0x1a2+n,obj.replace('|','\x01'))
 // Each chapter uses its own short objective instead of changing shared strings.
 const shortId=0x970+n;text(shortId,short);b.writeUInt16LE(shortId,a+138)
 b[a+140]=n===2?2:0;b[a+141]=n===2?7:0
 const dep=list(places.map(([x,y],i)=>unit([1,2,4,12,21,3,5,6][i],5,x,y,[])))
 for(const index of [0,1,2,3,4,5,6,7])ptr(group+index*4,empty)
 ptr(group,alloc(cat(turns,0)))
 ptr(group+8,alloc(cat(locations,0)))
 ptr(group+12,alloc(cat(defeat,misc,0)))
 for(const index of [40,44])ptr(group+index,dep)
 const join=joins[n]?load(list(joins[n](...places[places.length-1]))):[]
 const start=script(load(list(enemies)),join,intro,call(0x591fd8),op(0x1720,16),0x70228)
 ptr(group+72,start);ptr(group+76,ending)
}
const next=n=>[op(0x1721,16),op(0x2a22,n)]
// Direct chapter transitions bypass the world-map unit. Use the same
// story-mode dispatch as the prologue for the abbey, crypt and exit.
for(const ch of [2,3,4])ptr(0xbd088+ch*4,p(0xbd088))
const millFlag=0x89
const ferryEnd=script(0x311220,
 shore(M,C,'<Seven... six. The bridge!','>Two blows. Both piers gone.','<I hear him under the river.'),
 test(millFlag,1),shore(C,S,'<Everyone aboard, sir.','>Even the miller?','<He is steering.'),label(1),
 after(M,A,'<You knew Kiran was in pain.','>Yes.','<Why keep reading?','>The last line was supposed|to bring him home.'),next(2))
chapter(1,'The Last Ferry','Visit east house|to turn the winch','Visit east',
 [[3,10],[4,10],[2,10],[3,11],[4,11],[2,11]],
 [enemy(6,10),enemy(6,12),enemy(3,3),enemy(12,4),enemy(11,10,85),enemy(13,9,84),enemy(14,6,84),chief(1,16,8,28)],
 [shore(E,M,'<Ashley? I am Bishop Elin.|Gabriel sent me to find you.', '>How did he know?', '<The abbey bell rang twice.|Stay close. I can heal you.'),
 shore(E,S,'<Brann drowned last winter.|He still guards the winch.', '>Mind his javelin. Get close|before you strike.'),
 shore(S,C,'<The ferry rope is cut.','>Sir, the miller is trapped!|I can see his lantern.',
 '<How many can you get across?','>On a horse? Two.','<I meant with that boat.','>Oh. Everyone.'),
 shore(M,S,'<The bell keeps ringing twice.|That was our signal.','>Eight beats left. Take the|winch at the eastern house.',
 '<What about the miller?','>Visit the northwest house.|He can rig a third crossing.')],
 ferryEnd,[
 visit(2,2,9,flag(millFlag),change(0),shore(C,S,'<The miller ran out a raft!|We can cross in the middle.','>Keep his medicine. We may|need it at the abbey.'),give(108)),
 visit(16,8,3,call(ferryEnd))])
// Predicate for event type 0E. Check all fifty red slots at (8,3).
const breached=alloc(Buffer.from('0a4832210268002a09d0027b0d231a4205d1027c082a02d1427c032a04d048300139efd10020704701207047bccf0202','hex'))
const abbeyEnd=script(0x311220,
 church(G,M,'<By the light, be blessed.|Tell me what you hear.','>Five. Four. Three. Two voices!|Only one is tapping.'),
 church(B,A,'<I left a gap in the salt.|I gave him a way out.','>You gave the beast a way out.'),
 church(M,G,'<Kiran says, below the bell.|Bring the bowl.','>Help me lift the altar.|There are stairs beneath it.'),next(3))
const bar=(x,f)=>visit(x,6,f,flag(11),flag(12),flag(f+2),church(C,S,'<The beam is in place!','>They will come round south.|Buy us another turn.'))
const giant=chief(2,8,12,0xad,true)
giant[13]=0x6e
giant[5]|=0x20
chapter(2,'A Bell Without a Rope','Hold the altar|for six turns','Hold altar',
 [[8,4],[7,5],[9,5],[6,5],[10,5],[8,6],[8,5]],
 [siege(3,8),siege(13,8),siege(7,11),siege(9,11),siege(6,12,84),siege(10,12,84)],
 [church(W,E,'<Elin! Morcant is at the gate.','>Our bell keeper? He died|when the rope was cut.','<I saw him from the tower.|My bow is yours.','>Good to have you, Wren.'),
 church(G,M,'<I am Gabriel. Give me your|stone for the blessing.','>Gabriel, the bell is ringing.','<The rope was cut thirty|years ago. Listen closely.','>Kiran wants the door open.','<Then we keep it shut.'),
 church(S,C,'<Guard the top center throne|for six turns. Lose it, we fall.','>One beam. Visit a side throne|to bar that gate.','<West wave on turn three.|East on four. Hurry.'),
 test(millFlag,1),change(0),church(C,M,'<The miller left medicine.|Visit the inner west throne.'),label(1)],
 abbeyEnd,[bar(1,11),bar(15,12),visit(3,4,15,test(millFlag,1),give(108),label(1))],
 [turn(3,flag(11),wave(giant),test(13,1,true),wave(siege(1,7),siege(2,7)),label(1)),
 turn(4,flag(12),test(13,1),wave(siege(7,13),siege(9,13)),label(1),test(14,2,true),wave(siege(15,7,85),siege(14,7,84)),label(2),
 church(S,C,'<Morcant wants the altar.|Keep him off it!')),
 turn(5,test(14,1),wave(siege(6,13,85),siege(10,13,84)),label(1)),
 turn(7,flag(3),call(abbeyEnd))],
 [[14,addr(0x592104),addr(breached+1)]])
// Nonlethal lane attack. Slot 1 supplies the column. Ignore benched units.
const strike=alloc(Buffer.from('30b40e483e210e4c24680268002a10d0027b0d231a420cd1027ca24209d1427c052a06d30c2a04d8c27c053a00dc0122c27448300139e8d130bc70474cbe0202bc040003','hex'))

const cryptEnd=script(0x311220,vault(A,B,'<Leave the gap open.','>You saw what came through!','<This time we stand in it.'),
 vault(M,K,'<Two taps. I hear you.|Feel my stone, Kiran.','>Ashley?','<We start again. One.','>Two. I can breathe!'),
 vault(G,M,'<The shadow is in the bowl.|I sealed the crack with wax.','>Where is the other horn?','<That bell... Azeroth. Someone|in the capital knows the spell.'),
 change(4),vault(K,G,'<I cannot hold a sword.','>Rest, Kiran. Let us carry|you home.'),next(4))
const seal=(x,f,other,id)=>visit(x,2,f,change(id),change(id+2),test(other,1,true),
 vault(K,M,'<Two...','>One horn left. Keep going!'),0x120,label(1),
 vault(K,M,'<One...','>Both horns are gone!|Visit the center throne.'))
const pulse=(f,x)=>[test(f,1,true),op(0x540,1),x,asm(strike),label(1)]
chapter(3,'The Tenth Heartbeat','Visit both horns|then the center','Seal horns',
 [[9,14],[10,14],[8,14],[11,14],[8,15],[9,15],[10,15],[11,15]],
 [enemy(3,12),enemy(16,12),enemy(8,10),enemy(11,10),enemy(6,7,85,4),enemy(13,7,85,4),
 enemy(2,6,84,4),enemy(17,6,84,4),enemy(2,2,83,4,3),enemy(17,2,83,4,3),chief(3,9,4,40)],
 [vault(G,S,'<My vigil is over, Seth.|I ride with you.', '>Gabriel, your lance is as|welcome as your blessing.', '<Barca guards the center.|Beware his throwing axe.'),
 vault(G,M,'<This crypt was built to|hold the minotaur.','>His shadow has Kiran! The|horns go through the wall.'),
 vault(K,M,'<Strike me, Ashley. Please!','>No. Kiran taps twice before|he speaks. Where is he?'),
 vault(S,M,'<Give me a better target.','>Visit both outer thrones.|Set the bowl in the middle.','<And the red lanes?','>Five damage each turn.|Left first, then right.','<Break a horn to stop its lane.')],
 cryptEnd,[seal(2,9,10,0),seal(17,10,9,1),visit(9,4,11,test(9,1),test(10,1),flag(3),call(cryptEnd),0x120,label(1),unset(11),vault(M,S,'<The horns still hold him!'))],
 [[2,addr(script(test(12,2,true),flag(12),pulse(9,3),0x120,label(2),unset(12),test(10,3,true),op(0x540,1),16,asm(strike),label(3))),0xff02]])
}
