// node build-heroes.cjs clean.gba "Sacred Heroes.gba" combined.gba
// Add --tower for the Valni route. Without it, build the three-chapter route.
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
 else {assert(codes[data[i]],'missing '+data[i]+' in '+str);bits+=codes[data[i]]}}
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
actor(1,'Ashley',38,'A dragon witch who fled|the summoning circle.',0x3c,5)
// Preserve Myrrh's bases and growths before importing the reserve roster.
b.copy(b,chr(1)+12,chr(30)+12,chr(30)+35)
b[chr(1)+41]|=0x20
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
scene(0x904,38,233,[
'<Kiran? You said the spell|would only take a moment.',
'>Feel your Dragonstone.|Two taps. Who is it?',
'<You, Kiran. I know that|knock anywhere.',
'>Good. Count to ten.|Like we practiced.',
'<One... two...|Why are you crying?',
'>I can hear him breathing.|Ashley, break the circle!'
])
scene(0x905,16,233,[
'<Kiran! Take my hand!',
'>Kiran is still in here.|He can hear you.',
'<Barca... We bound you!|No beast can cross that line!',
'>I once split a mountain|with a single horn.',
'<Amber, get Ashley out!',
'>Such a little ring of salt.'
])
scene(0x906,38,28,[
'<His shadow has horns!|Amber, what did we do?',
'>The minotaur took Kiran.|Run, Ashley! Into the woods!',
'<I can turn into a dragon!|Let me fight him!',
'>And burn Kiran with him?|Take your stone and run!'
])
scene(0x90d,38,4,[
'<Help! Please, help me!',
'>What is your name, child?',
'<Ashley. I came from the old|chapel, across the ridge.',
'>Easy. I am Seth, a knight|of the Duchy of Azeroth.',
'<Three of the dead followed|me here. I can fight!',
'>Use your Dragonstone.|Stay within reach.',
'<There! Through the trees!',
'>Cade! Get your lance.|Guard the trail behind us!'
])
scene(0x90e,6,4,[
'<Sir, I see two witches|behind the dead!',

'>Then we have help. Hold|the trail with me, squire.',
'<And the girl?',
'>Venn leads them. Watch his|claws! Put all three to rest!'
])
scene(0x918,38,4,[
'>All three are down.|Can you stand, Ashley?',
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
let allies=alloc(Buffer.concat([unit(12,46,10,5,[69,108]),unit(21,38,10,6,[56,108]),unit(1,60,3,5,[170,108]),unit(2,7,4,5,[1,20,108]),unit(4,5,4,6,[20,108]),Buffer.alloc(20)]))
let foes=alloc(Buffer.concat([4,5,6].map(y=>unit(y===5?0x7c:0xba,82,7,y,[173],true)).concat(Buffer.alloc(20))))
const word=v=>{let a=Buffer.alloc(4);a.writeUInt32LE(v);return a}
const addr=v=>word(v+0x8000000)
function talk(id,bg){return Buffer.concat([word(0x20540),word(bg),word(0x0a40),addr(0x9ee310-0x28),word(id*65536+0x1b20),word(0x1d20),word(0xa40),addr(0x9ee2c4)])}
const load=a=>Buffer.concat([word(0x12c40),addr(a),word(0x3020)])
let begin=alloc(Buffer.concat([load(allies),load(foes),...([0x903,0x904,0x905,0x906,0x90d,0x90e].map((id,i)=>talk(id,i<4?17:35))),word(0x120)]))
ptr(0x9e8684,begin);ptr(0x9e8664,allies);ptr(0x9e8668,allies)
b.writeUInt32LE(0,0x9e858c);b.fill(0,0x9e85fc,0x9e863c)
b[0x9e85d0]=6;b.copy(b,0x9e85d4,0x9e85e0,0x9e85f0)
b[0x9ef16c]=35;b[0x8b091c]=1;b.writeUInt16LE(0x1a6,0x8b0918);b.writeUInt16LE(0x19e,0x8b091a)
text(0x160,'A Beast Awakens')
text(0x8db,'In the Duchy of Azeroth, two witches\x01prepare a circle of salt.\x03\x01Aurora knows the words. Amber has\x01drawn the seal.\x03\x01Kiran has agreed to lend an ancient\x01power his voice for ten heartbeats.\x03\x01Only Ashley, the youngest witch,\x01hears a second heartbeat in the room.\x03')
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
// The original five are the only units loaded by the opening event.
const table=alloc(b.subarray(0x8acbc4,0x8acbc4+256*28))
ptr(0x5524,table)
const rec=0x153a060+28*hero.readUInt16LE(chr(35)+6),dest=table+233*28
hero.copy(b,dest,rec,rec+28)
for(const [k,len] of [[0,4100],[4,584],[8,32],[12,1536]]){
 const off=hero.readUInt32LE(rec+k)-0x8000000
 if(off<0){assert.equal(k,12);continue}
 assert(off+len<=hero.length)
 ptr(dest+k,alloc(hero.subarray(off,off+len)))
}
const tower=process.argv.includes('--tower')
require(tower?'./tower.cjs':'./campaign.cjs')({b,alloc,word,ptr,p,addr,load,unit,text,scene,talk,chr,actor,hero,table,r})
fs.writeFileSync(process.argv[4],b,{flag:'wx'})
