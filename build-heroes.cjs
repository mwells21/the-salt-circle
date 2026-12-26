// node build-heroes.cjs clean.gba "Sacred Heroes.gba" combined.gba
// Standalone variant of build.cjs. See Sacred Heroes Credits.txt for the imported roster.
const fs=require('fs'),assert=require('assert')
const basePath=process.argv[2] || 'base.gba'
let b=fs.readFileSync(basePath)
assert.equal(require('crypto').createHash('sha1').update(b).digest('hex'),'c25b145e37456171ada4b0d440bf88a19f4d509f')
const p=i=>b.readUInt32LE(i)-0x8000000,h=i=>i.toString(16)
const r=i=>b.readUInt16LE(i),tree=0x15a72c,root=0x15d484,tt=0x15d48c
function decode(id){let a=p(tt+id*4),o=[],t=root;for(let j=0;j<50000;j++){t=tree+4*r(t+2*((b[a+(j>>3)]>>(j%8))&1));if(r(t+2)==65535){let v=r(t);if(!v)return Buffer.from(o);o.push(v&255);if(v>>8)o.push(v>>8);t=root}}throw Error(id)}
function show(id){console.log(h(id),decode(id).toString('latin1').replace(/[^ -~]/g,x=>'['+h(x.charCodeAt())+']').slice(0,230))}

let cursor=0xff0000
function alloc(bytes){let a=cursor; cursor+=(bytes.length+3)&~3; assert(cursor<=b.length&&b.subarray(a,cursor).every(x=>x==255));b.set(bytes,a);return a}
function ptr(a,v){b.writeUInt32LE(v+0x8000000,a)}
const codes={}
function walk(t,s){if(r(t+2)==65535)codes[r(t)]=s;else for(let i=0;i<2;i++)walk(tree+4*r(t+2*i),s+i)}
walk(root,'')
function text(id,str){
 const data=Buffer.from(str,'latin1')
 let bits=''
 for(let i=0;i<data.length;i++){
 let two=data[i]+256*(data[i+1]||0)
 if(two>255&&codes[two]){bits+=codes[two];i++}
 else if(codes[data[i]+7936])bits+=codes[data[i]+7936]
 else {assert(codes[data[i]],'missing '+data[i]);bits+=codes[data[i]]}}
 bits+=codes[0]
 const packed=Buffer.alloc(Math.ceil(bits.length/8))
 for(let j=0;j<bits.length;j++)packed[j>>3]|=Number(bits[j])<<(j%8)
 ptr(tt+id*4,alloc(packed));assert(decode(id).toString('latin1').replaceAll('\x1f','')===str)
}
const chr=id=>0x803d30+52*id
function actor(id,name,face,desc,cl,rank){
 let a=chr(id); text(r(a),name);text(r(a+2),desc.replaceAll('|','\x01'));b[a+6]=face
 if(cl){b[a+5]=cl;b.fill(0,a+20,a+28);b[a+20+rank]=71}
}
actor(1,'Misty',25,'A young witch who fled|the summoning circle.',0x26,5)
actor(12,'Aurora',16,'A witch who knows the|true name of Barca.',0x2e,7)
actor(21,'Amber',28,'A witch who drew the|circle around Kiran.',0x26,5)
actor(4,'Cade',6,'Seth\'s squire from the|Duchy of Azeroth.')
actor(2,'Seth',4,'A knight in service to|the Duchy of Azeroth.')

for(let [face,colors] of [[16,[0x39ac,0x24e7,0x1063]],[28,[0x14de,0x0c56,0x082d]],[25,[0x37ff,0x1f7c,0x1234]]]){
let a=p(0x8acbc4+face*28+8);colors.forEach((v,i)=>b.writeUInt16LE(v,a+14+2*i))}
const c=String.fromCharCode
function scene(id,left,right,lines){
 let str=c(9,16,left,1,12,16,right,1)
 for(let line of lines){str+=c(line[0]=='<'?9:12)+line.slice(1).replaceAll('|',c(1))+c(3)}
 text(id,str)
}
scene(0x903,16,28,[
'<Amber, close the circle.|Leave room for his hands.',
'>Aurora, look at the salt.|It keeps turning black.',
'<Then he hears us. Barca!|Ancient lord of the maze!',
'>By horn and hoof, by blood|and bone, we summon you!'
])
scene(0x904,25,233,[
'<Kiran? You said the spell|would only take a moment.',
'>It will, Misty. Count to ten.|Like we practiced.',
'<One... two...|Why are you crying?',
'>I can hear him breathing.|Misty, break the circle!'
])
scene(0x905,16,233,[
'<Kiran! Take my hand!',
'>Kiran is still in here.|He can hear you.',
'<Barca... We bound you!|No beast can cross that line!',
'>I once split a mountain|with a single horn.',
'<Amber, get Misty out!',
'>Such a little ring of salt.'
])
scene(0x906,25,28,[
'<His shadow has horns!|Amber, what did we do?',
'>The minotaur took Kiran.|Run, Misty! Into the woods!',
'<I... I cannot leave him!',
'>The dead are climbing out|of their graves. Run!'
])
scene(0x90d,25,4,[
'<Help! Please, help me!',
'>What is your name, child?',
'<Misty. I came from the old|chapel, across the ridge.',
'>Easy. I am Seth, a knight|of the Duchy of Azeroth.',
'<Three of them followed me.|They were dead. I saw...',
'>Cade! Get your lance.|Guard the trail behind us!'
])
scene(0x90e,6,4,[
'<Sir, I see two witches|behind the dead!',

'>Then we have help. Hold|the trail with me, squire.',
'<And the girl?',
'>Misty stays behind me.|Put all three to rest!'
])
scene(0x918,25,4,[
'>All three are down.|Can you stand, Misty?',
'<I ran. Kiran called for me|and I just kept running.',
'>You brought us to them.|That took courage.',
'<Seth... I can still hear him.|He is counting down.',
'>We ride for the abbey.|Gabriel is a paladin crusader.',
'<Can he bring Kiran back?',
'>I do not know. But he can|give you his blessing.',
'<Nine... eight...|Please, let us hurry.'
])
// Unit records use packed six-bit map coordinates.
function unit(id,cl,x,y,items,enemy=false){
 let a=Buffer.alloc(20);a.set([id,cl,0,enemy?0x14:8]);a.writeUInt16LE(x+y*64,4);a.set(items,12);return a}
let allies=alloc(Buffer.concat([unit(12,46,10,5,[69,108]),unit(21,38,10,6,[56,108]),unit(1,38,3,5,[56,108]),unit(2,7,4,5,[1,20,108]),unit(4,5,4,6,[20,108]),Buffer.alloc(20)]))
let foes=alloc(Buffer.concat([4,5,6].map(y=>unit(0xba,82,7,y,[173],true)).concat(Buffer.alloc(20))))
const word=v=>{let a=Buffer.alloc(4);a.writeUInt32LE(v);return a}
const addr=v=>word(v+0x8000000)
function talk(id,bg){return Buffer.concat([word(0x20540),word(bg),word(0x0a40),addr(0x9ee310-0x28),word(id*65536+0x1b20),word(0x1d20),word(0xa40),addr(0x9ee2c4)])}
const load=a=>Buffer.concat([word(0x12c40),addr(a),word(0x3020)])
let begin=alloc(Buffer.concat([load(allies),load(foes),...([0x903,0x904,0x905,0x906,0x90d,0x90e].map((id,i)=>talk(id,i<4?17:35))),word(0x120)]))
ptr(0x9e8684,begin);ptr(0x9e8664,allies);ptr(0x9e8668,allies)
b.writeUInt32LE(0,0x9e858c);b.fill(0,0x9e85fc,0x9e863c)
b[0x9e85d0]=6;b.copy(b,0x9e85d4,0x9e85e0,0x9e85f0)
b[0x9ef16c]=35;b[0x8b091c]=1;b.writeUInt16LE(0x1a6,0x8b0918);b.writeUInt16LE(0x19e,0x8b091a)
text(0x160,'The Salt Circle')
text(0x8db,'In the Duchy of Azeroth, two witches\x01prepare a circle of salt.\x03\x01Aurora knows the words. Amber has\x01drawn the seal.\x03\x01Kiran has agreed to lend an ancient\x01power his voice for ten heartbeats.\x03\x01Only Misty, the youngest witch, hears\x01a second heartbeat in the room.\x03')
const glade=[
'123F.123F..F123',
'456.F456.F..456',
'789..789...F789',
'.F....F..F....F',
'...F.......F...',
'...............',
'FF...F...F...FF',
'123....F....123',
'456.F123..F.456',
'789.F456F.F.789']
let tiles=Buffer.alloc(302);tiles.set([15,10])
glade.join('').split('').forEach((v,i)=>tiles.writeUInt16LE(4*(v==='F'?0x2d0:v==='.'?[0x63,0x66,0x67,0x63,0x63,0x2c,0x63][(i*17+(i>>3))%7]:[0,0x2d1,0x2d2,0x2d3,0x2f1,0x2f2,0x2f3,0x312,0x313,0x332][v]),2+i*2))
let data=[16,46,1,0]
for(let i=0;i<302;i+=8)data.push(0,...tiles.subarray(i,i+8))
ptr(0x8b364c,alloc(data))
b=Buffer.concat([b,Buffer.alloc(0x1000000,255)]);cursor=0x1000000
module.exports=b
const hero=fs.readFileSync(process.argv[3])
assert.equal(require('crypto').createHash('sha1').update(hero).digest('hex'),'6697fc6130a1844b25ba79689cef8488a1375bb3')
const names=['Alfonse', 'Anna', 'Fjorm', 'Hrid', 'Gunnthra', 'Eir', 'Ylgr', 'Dagr', 'Nott', 'Helbindi', 'Ash', 'Heidr', 'Loki', 'Hraesvelgr', 'Sharena', 'Reginn', 'Otr', 'Eitr', 'Seidr', 'Hodr', 'Mirabilis', 'Baldr', 'Thorr', 'Rune', 'Peony', 'Bruno', 'Anna', 'Nidhoggr', 'Gustav', 'Nidavellir', 'Veronica', 'Laevatein', 'Henriette', 'Ratatoskr', 'Kiran', 'Peony', 'Laegjarn', 'Thrasir', 'Elm', 'Letizia', 'Lif']
const slots=Array.from({length:45},(_,i)=>i+1).filter(i=>![1,2,4,12,21,27].includes(i))
const table=alloc(b.subarray(0x8acbc4,0x8acbc4+256*28))
ptr(0x5524,table)
const cells=[]
for(let x of [0,14,1,13,2,12,3,11,4,10,5,9,6,8,7])for(let y of [5,4,6,3,7,2,8,1,9,0]){
 if(glade[y][x]==='.'&&![[3,5],[4,5],[4,6],[10,5],[10,6],[7,4],[7,5],[7,6]].some(([a,c])=>x===a&&y===c))cells.push([x,y])
}
const extra=[]
for(let i=1;i<=41;i++){
 if(i===27||i===36)continue
 const j=extra.length,id=slots[j],a=chr(id),src=chr(i),face=200+j,name=names[i-1]
 const rec=0x153a060+28*hero.readUInt16LE(src+6),dest=table+face*28
 hero.copy(b,dest,rec,rec+28)
 for(const [k,len] of [[0,4100],[4,584],[8,32],[12,1536]]){
 const off=hero.readUInt32LE(rec+k)-0x8000000
 if(off<0){assert.equal(k,12);continue}
 assert(off+len<=hero.length)
 ptr(dest+k,alloc(hero.subarray(off,off+len)))}
 const cl=({2:63,7:19,29:53,33:12,35:49})[i]||hero[src+5]
 if(id===45)b.writeUInt16LE(0x235,a)
 text(r(a),name)
 b.writeUInt16LE(0,a+2)
 b[a+5]=cl;b.writeUInt16LE(face,a+6); b.fill(0,a+8,a+52)
 hero.copy(b,a+9,src+9,src+35)
 b[a+40+1]=hero[src+41]&64
 const rank=({1:0,2:2,3:1,4:1,5:4,6:1,7:0,8:2,9:1,10:2,11:2,12:6,13:4,14:1,15:1,16:0,17:1,18:0,19:5,20:3,22:0,23:2,24:5,25:5,26:5,28:7,29:1,30:3,31:7,32:0,33:1,35:7,37:1,38:7,39:1,40:5,41:0})[i]
 const items=[108]
 if(rank!==undefined){b[a+20+rank]=Math.max(31,b[a+20+rank]);items.unshift([1,20,31,45,75,56,63,69][rank])}
 if(i===34)items.unshift(177)
 const [x,y]=cells[j]
 const entry=unit(id,cl,x,y,items);entry[3]=8*Math.min(20,Math.max(1,b[a+11]))
 extra.push(entry);console.log(name,id,x,y)
}
assert.equal(extra.length,39)
const roster=alloc(Buffer.concat([b.subarray(allies,allies+100),...extra,Buffer.alloc(20)]))

// Slot 6 starts at gUnitArrayBlue + 5 * sizeof(Unit). Mark the 39
// new recruits hidden and undeployed, clearing their map positions.
// Set the preparation flag so FE8 retains deployment states.
// Thumb loop: state |= 9, x = y = -1, advance 72 bytes.
const hide=alloc(Buffer.from('084827210923c2681a43c2600022013a028248300139f6d1034801780122114301707047b4bf02023abd0202','hex'))
const start=alloc(Buffer.concat([load(roster),word(0xd40),addr(hide+1),b.subarray(begin+12,begin+12*2+32*6+4)]))
ptr(0x9e8684,start)
assert.equal(names[34],'Kiran')
// Chapter one: six deployment tiles, independent of the opening cutscene.
const places=[[12,9],[13,8],[13,9],[12,8],[11,9],[11,8]]
const deployment=alloc(Buffer.concat([...places.map(([x,y],i)=>unit([1,2,4,12,21,3][i],5,x,y,[])),Buffer.alloc(20)]))
for(const loc of [0x9e87c4,0x9e87c8])ptr(loc,deployment)
const ch1=p(0x9e87e4)
assert.equal(r(0x9efa24),0x120)
const chapter=alloc(Buffer.concat([b.subarray(ch1,0x9efa20),word(0xa40),addr(0x591fd8),word(0x101720),word(0x70228),word(0x120)]))
ptr(0x9e87e4,chapter)
// Chapter 1 already has both reinforcement units on the roster. Keep
// their text and camera cue without forcing benched allies onto the map.
assert.equal(p(0x9efa70),0x8b417c)
for(const offset of [0x9efa6c,0x9efa70,0x9efa74])b.writeUInt32LE(0x20,offset)
b.writeUInt32LE(0x01053b20,0x9efa78)
// Use the chapter's own final movement coordinates for preparations in
// Chapters 2 and 3. The normal engine provides preparations from 4 on.
for(const [location,end] of [[0x9e895c,0x9f0480],[0x9e8a60,0x9f1348]]){
 const defs=[]
 for(let a=p(location);b[a];a+=20){
  assert.equal(b[a+7],1)
  const pos=r(p(a+8))
  defs.push(unit(b[a],b[a+1],pos&63,(pos>>6)&63,[]))
 }
 const list=alloc(Buffer.concat([...defs,Buffer.alloc(20)]))
 ptr(location,list);ptr(location+4,list)
 assert.equal(b.readUInt32LE(end),0x120)
 const script=alloc(Buffer.concat([b.subarray(p(location+32),end-4),word(0xa40),addr(0x591fd8),word(0x101720),word(0x70228),word(0x120)]))
 ptr(location+32,script)
}
// Share idle sprites across variants to stay within FE8's map sprite budget.
for(const [to,from] of [[41,42],[37,38],[19,20]])b[0x807110+84*to+6]=b[0x807110+84*from+6]
fs.writeFileSync(process.argv[4],b,{flag:'wx'})
