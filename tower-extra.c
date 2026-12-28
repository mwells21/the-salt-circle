// FE8U Thumb event routines. Built as independent position-independent blobs.
// All addresses refer to the US FE8 engine. No save-format changes.
typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
#define AT(t,a) (*(t*)(a))
#define PLAY ((u8*)0x0202bcf0)
#define UNIT(i) ((u8*)(0x0202be4c+72*(i)))
#define RAND(n) ((int(*)(int))0x08000c81)(n)
#ifdef HUNT
// Enter after preparations have placed the chosen party. Search outward
// through traversable terrain to keep each hunter on a reachable tile.
void hunt(void){
 int w=AT(u16,0x0202e4d4),h=AT(u16,0x0202e4d6);
 if(w<2||h<2||w*h>1500)return;
 u8 **terrain=AT(u8**,0x0202e4dc);
 u8 *dist=(u8*)0x02020188, *occupied=dist+1500;
 u16 *queue=(u16*)(dist+3000);
 unsigned mask=0;
 for(int i=0;i<w*h;i++)occupied[i]=0;
 for(int j=0;j<112;j++){
  u8 *u=UNIT(j);
  if(!AT(u32,u)||(u[12]&13))continue;
  if(u[16]<w&&u[17]<h)occupied[u[17]*w+u[16]]=j<62?1:2;
 }
 for(int n=0;n<2;n++){
  int pick=RAND(8);
  if(mask&(1u<<pick))pick=(pick+1+RAND(7))&7;
  mask|=1u<<pick;
  int id=128+pick;
  const u8 *person=(u8*)(0x08803d30+52*id);
  const signed char *cost=AT(const signed char*,0x08807110+person[5]*84+56);
  int head=0,tail=0;
  for(int y=0;y<h;y++)for(int x=0;x<w;x++){
   int index=y*w+x;
   dist[index]=0xff;
   if(occupied[index]==1){dist[index]=0;queue[tail++]=y*256+x;}
  }
  int best=-1,score=0;
  int target=9+n*2;
  while(head<tail){
   int pos=queue[head++],x=pos&255,y=pos>>8,i=y*w+x;
   int steps=dist[i];
   if(!occupied[i]&&steps>0){
    int delta=steps-target;
    if(delta<0)delta=-delta;
    int weight=1024-delta*64+RAND(64);
    if(weight>score){score=weight;best=pos;}
   }
   if(steps>=14)continue;
   for(int k=0;k<4;k++){
    int a=x+(k==0)-(k==1),b=y+(k==2)-(k==3);
    if((unsigned)a>=(unsigned)w||(unsigned)b>=(unsigned)h)continue;
    int z=b*w+a;
    if(dist[z]!=255||cost[terrain[b][a]]<=0)continue;
    dist[z]=steps+1;queue[tail++]=b*256+a;
   }
  }
  if(best<0)continue;
  unsigned x=best&255,y=best>>8;
  occupied[y*w+x]=2;
  u32 def[5];
  unsigned floor=PLAY[14]-(PLAY[14]>5);
  def[0]=id+(person[5]<<8)+((4+8*floor)<<24);
  def[1]=x+64*y;def[2]=0;
  def[3]=person[50]+256*person[51];
  def[4]=0; // AI A00 attack in range, B00 immediately pursue
  u8 *u=((u8*(*)(u32*))0x08017ac5)(def);
  if(!u)continue;
  u[18]+=floor;u[19]=u[18];u[20]+=floor>>1;u[21]+=floor>>1;u[22]+=floor>>2;
 }
}
#else
// Inventory is copied synchronously into the shop process. A local PRNG
// avoids changing the combat RNG by opening and closing the armory.
int armory(u8 *proc){
#ifdef PREP
 void *unit=((void*(*)(int))0x08095355)(proc[43]);
#else
 void *unit=AT(void*,0x03004e50);
#endif
 u32 turn=AT(u16,PLAY+16);
 if(turn<1||(PLAY[20]&16))turn=1;
 u32 rng=AT(u32,PLAY+4)^(PLAY[24]<<16)^(PLAY[14]<<24)^(turn*0x9e3779b9u);
 if(!rng)rng=1;
 u16 stock[21];
 stock[0]=108;stock[1]=75;stock[2]=56;stock[3]=69;
 // Shop table patched into ROM by tower.cjs. First eight rows are weapon
 // families. Last two rows provide two utility and two booster rolls.
 const u8 *table=(u8*)0x09abcdef;
 for(int n=0;n<12;n++){
  rng^=rng<<13;rng^=rng>>17;rng^=rng<<5;
  int row=n<8?n:8+((n-8)>>1);
  int index=rng&7;
  int id=table[row*8+index];
  if(n>=8&&(n&1)&&stock[3+n]==id)id=table[row*8+((index+1)&7)];
  stock[n+4]=id;
 }
 for(int j=16;j<21;j++)stock[j]=0;
#ifdef PREP
 ((void(*)(void*,u16*,void*))0x080b41e1)(unit,stock,proc);
#else
 ((void(*)(void*,u16*))0x080b41d1)(unit,stock);
#endif
 return 0x17;
}
#endif
