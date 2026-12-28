#import <Cocoa/Cocoa.h>
#import <AVFoundation/AVFoundation.h>
#import <QuartzCore/QuartzCore.h>
#include <sys/file.h>
typedef unsigned char U;
struct Game {const char *path;const void *data;size_t size;const char *meta;};
struct AV {unsigned w,h,mw,mh;float aspect;double fps,rate;};
extern void retro_init(void),retro_run(void),retro_get_system_av_info(struct AV*);
extern void retro_set_environment(bool(*)(unsigned,void*)),retro_set_video_refresh(void(*)(const void*,unsigned,unsigned,size_t)),retro_set_audio_sample_batch(size_t(*)(const short*,size_t)),retro_set_audio_sample(void(*)(short,short)),retro_set_input_poll(void(*)(void)),retro_set_input_state(short(*)(unsigned,unsigned,unsigned,unsigned));
extern bool retro_load_game(struct Game*);
extern void *retro_get_memory_data(unsigned);
extern size_t retro_get_memory_size(unsigned);
static NSData *rom,*last;
static NSString *file;
static U *ram,*sram;
static const U *b;
static unsigned keys,fmt;
static BOOL paused,muted,testing,failed,fastForward;
static int speed(void){return paused?0:fastForward?4:1;}
static NSBitmapImageRep *screen;
static AVAudioEngine *engine;
static AVAudioPlayerNode *player;
static AVAudioFormat *audio;
static int pending;
static int rd(const U*p){return p[0]+256*p[1];}
static unsigned d(const U*p){return rd(p)+65536u*rd(p+2);}
static unsigned ptr(const U*p){return d(p)-0x8000000;}
static bool env(unsigned c,void*v){if(c==10){fmt=*(unsigned*)v;return fmt==2;}return false;}
static void poll(void){}
static short input(unsigned p,unsigned dev,unsigned i,unsigned id){return !p&&id<16&&((keys>>id)&1);}
static NSBitmapImageRep *bitmap(int w,int h){return [[NSBitmapImageRep alloc]initWithBitmapDataPlanes:NULL pixelsWide:w pixelsHigh:h bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES isPlanar:NO colorSpaceName:NSDeviceRGBColorSpace bytesPerRow:w*4 bitsPerPixel:32];}
static void video(const void*data,unsigned w,unsigned h,size_t pitch){
 if(!data||w!=240||h!=160||fmt!=2)return;
 U *q=screen.bitmapData;
 for(int y=0;y<160;y++){const unsigned short *s=(const unsigned short*)((const U*)data+y*pitch);
 for(int x=0;x<240;x++){int v=s[x];*q++=(v>>11)*255/31;*q++=((v>>5)&63)*255/63;*q++=(v&31)*255/31;*q++=255;}}}
static size_t sound(const short*s,size_t n){
 if(!player||muted||fastForward||!n||__atomic_load_n(&pending,__ATOMIC_RELAXED)>6)return n;
 AVAudioPCMBuffer *buf=[[AVAudioPCMBuffer alloc]initWithPCMFormat:audio frameCapacity:(unsigned)n];buf.frameLength=(unsigned)n;
 for(int c=0;c<2;c++)for(int i=0;i<n;i++)buf.floatChannelData[c][i]=s[2*i+c]/32768.f;
 __atomic_add_fetch(&pending,1,__ATOMIC_RELAXED);
 [player scheduleBuffer:buf completionHandler:^{__atomic_sub_fetch(&pending,1,__ATOMIC_RELAXED);}];return n;}
static void single(short l,short r){short v[]={l,r};sound(v,1);}
static void save(void){
 if(testing||!sram||!memcmp(sram,last.bytes,32768))return;
 NSData *now=[NSData dataWithBytes:sram length:32768];
 failed=![now writeToFile:file atomically:YES];if(!failed)last=now;}
static NSString *label(int id){
 static NSMutableDictionary *cache;if(!cache)cache=[NSMutableDictionary new];
 if(cache[@(id)])return cache[@(id)];
 unsigned a=ptr(b+0x15d48c+4*id),t=0x15d484;char buf[65]={0};int n=0;
 for(int j=0;j<1024&&n<62&&a+(j>>3)<rom.length;j++){
 t=0x15a72c+4*rd(b+t+2*((b[a+(j>>3)]>>(j%8))&1));
 if(rd(b+t+2)==65535){int v=rd(b+t);if(!v)break;
 for(int k=v;k;k>>=8)if((k&255)==1)buf[n++]=32;else if((k&255)>=32&&(k&255)<127)buf[n++]=k;
 t=0x15d484;}}
 return cache[@(id)]=n?[NSString stringWithUTF8String:buf]:@"—";}
static NSBitmapImageRep *face(int id){
 static NSMutableDictionary *cache;if(!cache)cache=[NSMutableDictionary new];if(cache[@(id)])return cache[@(id)];
 unsigned f=ptr(b+0x5524)+id*28;if(f>rom.length-28)return nil;
 unsigned p=ptr(b+f+4),pal=ptr(b+f+8);
 if(p>rom.length-600||pal>rom.length-32||d(b+p)!=0x20010)return nil;
 p+=4;U tiles[512];int n=0;
 while(n<512){int flags=b[p++];for(int m=128;m&&n<512;m>>=1){
 if(flags&m){int a=b[p++],off=(a%16)*256+b[p++]+1;if(off>n)return nil;
 for(int j=0;j<(a>>4)+3&&n<512;j++,n++)tiles[n]=tiles[n-off];}else tiles[n++]=b[p++];}}
 NSBitmapImageRep *im=bitmap(32,32);U *q=im.bitmapData;
 for(int y=0;y<32;y++)for(int x=0;x<32;x++){int i=(tiles[(y/8*4+x/8)*32+y%8*4+x%8/2]>>(x%2*4))&15,v=rd(b+pal+i*2);
 for(int j=0;j<3;j++)*q++=i?((v>>(j*5))&31)*255/31:0;*q++=i?255:0;}
 return cache[@(id)]=im;}
#define F(...) [NSString stringWithFormat:__VA_ARGS__]
#define white 0xf4efdf
#define gold 0xeac27e
#define dim 0xabbaC4
#define mint 0x79dac1
#define panel 0x17222c
static NSColor *col(int c){return [NSColor colorWithSRGBRed:(c>>16)/255. green:(c>>8&255)/255. blue:(c&255)/255. alpha:1];}
static void box(int x,int y,int w,int h,int r,int c){[col(c)setFill];[[NSBezierPath bezierPathWithRoundedRect:NSMakeRect(x,y,w,h) xRadius:r yRadius:r]fill];}
static void txt(NSString*s,int x,int y,int sz,int color){
 NSFont *font=sz>=25?[NSFont fontWithName:@"Georgia-Bold" size:sz]:[NSFont systemFontOfSize:sz weight:sz<14?NSFontWeightMedium:NSFontWeightSemibold];
 [s drawAtPoint:NSMakePoint(x,y) withAttributes:@{NSFontAttributeName:font,NSForegroundColorAttributeName:col(color)}];}
static void img(NSBitmapImageRep*i,int x,int y,int w,int h){[i drawInRect:NSMakeRect(x,y,w,h) fromRect:NSZeroRect operation:NSCompositingOperationSourceOver fraction:1 respectFlipped:YES hints:nil];}
static int slots[62],count,sel,top;
static U *unit(int i){return ram+0x2be4c+i*72;}
static BOOL valid(U*u){return ptr(u)>=0x803d64&&ptr(u)<0x807110&&ptr(u+4)>=0x807110&&ptr(u+4)<0x809b10&&u[18]&&u[18]<=120;}
static NSString *name(U*u){return label(rd(b+ptr(u)));}
static NSString *job(U*u){return label(rd(b+ptr(u+4)));}
static void portrait(U*u,int x,int y,int size){img(face(rd(b+ptr(u)+6)),x,y,size,size);}
static void hp(U*u,int x,int y,int w){box(x,y,w,5,2,0x344452);int v=w*MIN(u[19],u[18])/u[18];if(v)box(x,y,v,5,2,v*3<w?0xeb907c:mint);}
// FE8U party + 100 shared convoy slots. Count physical copies, never charges.
typedef struct { int bag[256],supply[256]; } Stock;
static Stock inventory,candidate;
static int seen[256],stable,items[256],amount,first,chosen;
static BOOL tracking,showItems;
static NSString *ledger;
static void commitStock(Stock next){
 for(int k=1;k<256;k++){
  int old=inventory.bag[k]+inventory.supply[k];
  int total=next.bag[k]+next.supply[k];
  seen[k]+=MAX(0,total-old);
 }
 inventory=next;amount=0;
 for(int k=1;k<256;k++)if(seen[k])items[amount++]=k;
 if(!chosen||!seen[chosen])chosen=items[0];
 if(!testing&&ledger){
  NSMutableData *record=[NSMutableData dataWithBytes:seen length:sizeof seen];
  [record appendBytes:&inventory length:sizeof inventory];
  if(![record writeToFile:ledger atomically:YES])NSLog(@"Could not write item history");
 }
}
static void sampleStock(void){
 U*run=ram+0x2bcf0;
 if(run[12]>2||run[14]>9||run[14]==5||(!rd(run+16)&&!(run[20]&16))){stable=0;return;}
 Stock next={0};int members=0;BOOL leader=NO;
 for(int j=0;j<62;j++){
  U*u=unit(j);if(!valid(u))continue;
  if(b[ptr(u)+4]==1)leader=YES;
  members++;
  for(int i=0;i<5;i++){int k=u[30+2*i];if(k&&k<206)next.bag[k]++;}
 }
 if(!leader||members<3){stable=0;return;}
 for(int i=0;i<100;i++){int k=ram[0x3a81c+2*i];if(k&&k<206)next.supply[k]++;}
 if(memcmp(&candidate,&next,sizeof next)){candidate=next;stable=0;}
 if(stable<45)stable++;if(stable<45)return;
 NSString *key=F(@"%@/Items-%d-%d.dat",file.stringByDeletingLastPathComponent,run[12],run[24]);
 if(![ledger isEqual:key]){
  ledger=key;tracking=NO;chosen=first=amount=0;
  memset(&inventory,0,sizeof inventory);memset(seen,0,sizeof seen);
  NSData *data=testing?nil:[NSData dataWithContentsOfFile:key];
  if(data.length==sizeof inventory+sizeof seen){
   memcpy(seen,data.bytes,sizeof seen);
   memcpy(&inventory,(const U*)data.bytes+sizeof seen,sizeof inventory);
  }
 }
 if(!tracking||memcmp(&inventory,&next,sizeof next)){commitStock(next);tracking=YES;}
}
static NSString *itemName(int k){return label(rd(b+0x809b10+k*36));}
static NSString *effect(int k){
 switch(k){
 case 105:return @"Opens a locked chest. Consumed on use.";
 case 106:return @"Opens an adjacent locked door. Consumed on use.";
 case 107:return @"Opens locked doors and chests for a unit with lockpicking skills.";
 case 136:return @"Promotes eligible unpromoted units at level 10 or higher. Special classes can trade it.";
 case 170:return @"Lets Ashley transform and fight as a dragon. Each attack uses one charge.";
 case 108:return @"Restores 10 HP to the user. A fresh Vulnerary has three uses.";
 case 109:return @"Restores all of the user's HP.";
 case 110:return @"Raises resistance by 7. The bonus fades by one point each turn.";
 case 75:return @"Heals an adjacent ally for 10 HP plus the caster’s Magic.";
 case 76:return @"Heals an adjacent ally for 20 HP plus the caster’s Magic.";
 }
 const U*a=b+0x809b10+36*k;
 NSString *desc=rd(a+2)?[label(rd(a+2)) stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet]:@"";
 if([desc isEqual:@"—"])desc=@"";
 if((d(a+8)&1)&&a[25]){
  int lo=a[25]>>4,hi=a[25]&15;
  NSArray *types=@[@"Sword",@"Lance",@"Axe",@"Bow",@"Staff",@"Anima magic",@"Light magic",@"Dark magic"];
  return F(@"%@  ·  %d might  ·  %d hit  ·  Range %@. %@",a[7]<8?types[a[7]]:@"Weapon",a[21],a[22],lo==hi?F(@"%d",lo):F(@"%d–%d",lo,hi),desc);
 }
 return desc.length?desc:@"View the in-game item help for use restrictions.";
}
static void tracker(void){
 if(!amount){txt(@"Reading party and Supply…",786,455,15,white);return;}
 first=MAX(0,MIN(first,amount-6));
 txt(@"ITEM",786,435,11,dim);txt(@"PARTY",1016,435,11,dim);txt(@"SUPPLY",1092,435,11,dim);txt(@"FOUND",1186,435,11,gold);
 for(int i=first;i<MIN(first+6,amount);i++){
  int k=items[i],y=453+28*(i-first);
  if(k==chosen)box(778,y,476,27,5,0x304353);
  txt(itemName(k),786,y+4,14,white);txt(F(@"%d",inventory.bag[k]),1027,y+4,14,dim);
  txt(F(@"%d",inventory.supply[k]),1109,y+4,14,dim);txt(F(@"%d",seen[k]),1201,y+4,14,gold);
 }
 if(amount>6)box(1261,453+168*first/amount,3,168*6/amount,1,dim);
 txt(itemName(chosen),786,629,16,mint);
 [effect(chosen) drawInRect:NSMakeRect(786,652,470,58) withAttributes:@{NSFontAttributeName:[NSFont systemFontOfSize:14],NSForegroundColorAttributeName:col(white)}];
 txt(@"Found = starting copies + observed gains. Scroll to see more.",786,718,12,dim);
}
static NSImage *art[3];
static void sister(int k,CGFloat x,CGFloat y,CGFloat height,CGFloat opacity){
 NSImage *im=art[k];if(!im)return;
 [im drawInRect:NSMakeRect(x,y,height*im.size.width/im.size.height,height) fromRect:NSZeroRect operation:NSCompositingOperationSourceOver fraction:opacity respectFlipped:YES hints:@{NSImageHintInterpolation:@(NSImageInterpolationHigh)}];
}
static NSArray *houses;
static NSMutableDictionary *membership;
static NSImage *flags[7];
static int houseFor(U *v){return [membership[name(v)] intValue];}
static void flag(int h,int x,int y,int w,int height){
 [flags[h] drawInRect:NSMakeRect(x,y,w,height) fromRect:NSZeroRect operation:NSCompositingOperationSourceOver fraction:1 respectFlipped:YES hints:@{NSImageHintInterpolation:@(NSImageInterpolationHigh)}];
}
static void backdrop(int which,int h){
 [NSGraphicsContext saveGraphicsState];
 [[NSBezierPath bezierPathWithRoundedRect:NSMakeRect(766,66,510,304) xRadius:12 yRadius:12]addClip];
 int tint[]={0x48315f,0x622638,0x173e62,0x624523,0x184538,0x134252,0x502340};
 box(766,66,510,304,0,tint[h]);
 if(which>=0)sister(which,905,69,300,1);
 [[[NSGradient alloc]initWithColors:@[[col(panel) colorWithAlphaComponent:.98],[col(panel) colorWithAlphaComponent:.86],[col(panel) colorWithAlphaComponent:.08]] atLocations:(CGFloat[]){0,.52,1} colorSpace:NSColorSpace.deviceRGBColorSpace]drawInRect:NSMakeRect(766,66,363,304) angle:0];
 flag(h,1131,78,132,207);
 NSString *title=houses[h];
 txt(@"HOUSE",1175,290,12,gold);
 CGFloat width=[title sizeWithAttributes:@{NSFontAttributeName:[NSFont systemFontOfSize:19 weight:NSFontWeightSemibold]}].width;
 txt(title,1197-width/2,309,19,white);
 [NSGraphicsContext restoreGraphicsState];
}
static void draw(void){
 [NSGraphicsContext currentContext].imageInterpolation=NSImageInterpolationNone;
 box(0,0,1300,768,0,0x0e161e);
 txt(@"The Salt Circle",26,15,27,white);txt(@"TOWER OF VALNI",260,26,12,gold);
 [NSGraphicsContext saveGraphicsState];NSRectClip(NSMakeRect(430,0,460,60));
 sister(1,501,3,213,.88);sister(2,701,2,213,.88);sister(0,607,7,190,1);
 [[[NSGradient alloc]initWithStartingColor:[col(0x0e161e) colorWithAlphaComponent:0] endingColor:col(0x0e161e)] drawInRect:NSMakeRect(430,40,460,21) angle:90];
 [NSGraphicsContext restoreGraphicsState];
 txt(failed?@"Save failed":paused?@"Ⅱ   PAUSED":fastForward?@"▶▶  4×":@"●   LIVE",931,26,12,failed?0xff9988:mint);
 box(1022,15,118,36,8,0x263642);txt(paused?@"Resume  ␣":@"Pause  ␣",1043,24,14,white);
 box(1150,15,126,36,8,0x263642);txt(muted?@"Unmute   M":@"Mute   M",1175,24,14,white);
 box(22,66,728,488,8,0x364655);img(screen,26,70,720,480);
 U *run=ram+0x2bcf0;
 int active=0,dead=0,enemies=0,lv=0,index=0;count=0;
 for(int j=0;j<62;j++){U*u=unit(j);if(!valid(u))continue;
 if(b[ptr(u)+4]==sel)index=count;
 slots[count++]=j;if(u[12]&4)dead++;else{lv+=u[8];if(!(u[12]&8))active++;}}
 U *hunters[2]={0};int threats=0;
 for(int j=62;j<112;j++){
  U*u=unit(j);if(!valid(u)||(u[12]&13)||!u[19])continue;
  enemies++;
  int id=b[ptr(u)+4];if(id>=128&&id<136&&threats<2)hunters[threats++]=u;
 }
 int ch=run[14],floor=ch>5?ch-1:ch;
 BOOL live=count&&ch<=9&&ch!=5;
 box(24,570,724,126,12,panel);
 txt(@"RUN SUMMARY",42,585,12,gold);
 NSArray *boss=@[@"Venn",@"Rusk",@"Halvor",@"Sable",@"Fang",@"Torin",@"Graves",@"Vesper",@"Barca"];
 txt(!live?@"Choose a save":floor?F(@"Floor %d of 8",floor):@"Prologue",42,606,24,white);
 for(int j=0;j<8;j++)box(42+j*22,652,17,5,2,!live||j>=floor?0x374957:j==floor-1?gold:mint);
 txt(live?F(@"Boss   %@",boss[floor]):@"Use Restart or Resume",42,667,13,dim);
 NSArray *caps=@[@"TURN",@"GOLD",@"FOES",@"DEPLOYED"];
 NSArray *vals=@[@(rd(run+16)),@(d(run+8)),@(enemies),F(@"%d / %d",active,count-dead)];
 for(int j=0;j<4;j++){int x=254+j*121;txt(caps[j],x,590,12,dim);txt(live?[vals[j] description]:@"—",x,610,23,white);}
 txt(live?F(@"%@    ·    %d fallen    ·    Party level %.1f",run[20]&16?@"Preparations":run[15]==128?@"Enemy phase":run[15]==64?@"Ally phase":@"Player phase",dead,(double)lv/MAX(1,count-dead)):@"Run details appear when the chapter loads.",254,644,14,mint);
 if(live&&threats){
  txt(@"HUNTERS",254,671,11,0xffab8c);
  for(int i=0;i<threats;i++){
   U *v=hunters[i];int x=324+i*206;
   portrait(v,x,664,28);txt(F(@"%@   %d/%d HP",name(v),v[19],v[18]),x+33,669,13,white);
  }
 }else if(live)txt(@"Select a unit → Armory   ·   New stock each turn",254,670,13,dim);
 txt(@"Arrows  Move     X  Confirm     Z  Back     Return  Start     Shift  Select     A/S  L/R     Hold Tab  4×",26,720,14,dim);
 box(766,66,510,304,12,panel);box(766,384,510,362,12,panel);
 int who=live?b[ptr(unit(slots[index]))+4]:1;
 backdrop(who==12?1:who==21?2:who==1?0:-1,live?houseFor(unit(slots[index])):0);
 txt(@"CHARACTER",786,82,12,gold);
 box(showItems?891:777,393,108,30,7,0x31434e);
 txt(F(@"Party   %d",live?count:0),793,399,14,showItems?dim:gold);
 txt(F(@"Items   %d",live?amount:0),907,399,14,showItems?gold:dim);
 if(!live){txt(@"Waiting for a chapter",786,130,21,white);txt(@"Choose your save in the game.",786,170,15,dim);txt(@"Select a party member here to see",786,449,15,dim);txt(@"their stats and inventory.",786,472,15,dim);return;}
 top=MAX(0,MIN(top,count-6));
 U*u=unit(slots[index]);sel=b[ptr(u)+4];
 portrait(u,784,106,64);txt(name(u),861,103,24,white);txt(F(@"%@   ·   Lv %d",job(u),u[8]),861,134,15,dim);
 txt(F(@"HP  %d / %d",u[19],u[18]),786,180,14,mint);hp(u,887,186,112);txt(u[9]>99?@"MAX":F(@"%d XP",u[9]),1020,180,14,gold);
 NSArray *stats=@[@"POW",@"SKL",@"SPD",@"DEF",@"RES",@"LCK"];
 for(int j=0;j<6;j++){txt(stats[j],786+52*j,211,11,dim);txt(F(@"%d",u[20+j]),786+52*j,227,17,white);}
 txt(@"INVENTORY",786,260,11,gold);
 for(int j=0;j<5;j++){int k=u[30+2*j];if(k)txt(label(rd(b+0x809b10+36*k)),786+154*(j%2),280+j/2*24,14,white);}
 txt(@"Scroll  ·  Click to inspect",1112,400,12,dim);
 if(showItems){tracker();return;}
 for(int j=top;j<MIN(count,top+6);j++){int y=426+(j-top)*52;U*v=unit(slots[j]);
 if(j==index){box(776,y,486,49,7,0x293f49);box(776,y+6,3,37,1,mint);}
 flag(houseFor(v),959,y+4,28,41);
 if(v[30])txt(itemName(v[30]),999,y+15,13,dim);
 portrait(v,784,y+4,40);txt(name(v),833,y+4,15,white);
 txt(F(@"Lv %d  %@",v[8],v[12]&4?@"Fallen":v[12]&8?@"Reserve":job(v)),833,y+25,12,dim);
 txt(F(@"%d / %d",v[19],v[18]),1170,y+6,13,white);hp(v,1168,y+30,70);}
 if(count>6)box(1267,427+310*top/count,3,310*6/count,1,dim);
}
@interface Board:NSView<NSWindowDelegate>
@end
@implementation Board
-(BOOL)isFlipped{return YES;}
-(BOOL)acceptsFirstResponder{return YES;}
-(void)drawRect:(NSRect)r{NSAffineTransform*t=[NSAffineTransform transform];[t scaleXBy:self.bounds.size.width/1300 yBy:self.bounds.size.height/768];[t concat];draw();}
-(void)windowWillClose:(NSNotification*)note{save();[NSApp terminate:nil];}
-(void)windowDidResignKey:(NSNotification*)note{keys=0;fastForward=NO;paused=YES;[self setNeedsDisplay:YES];}
-(void)scrollWheel:(NSEvent*)e{static double accum;accum+=e.scrollingDeltaY;double step=e.hasPreciseScrollingDeltas?28:1;if(fabs(accum)>=step){if(showItems)first=MAX(0,MIN(amount-6,first-(int)(accum/step)));else top=MAX(0,MIN(count-6,top-(int)(accum/step)));accum=0;[self setNeedsDisplay:YES];}}
-(void)mouseDown:(NSEvent*)e{NSPoint p=[self convertPoint:e.locationInWindow fromView:nil];double x=p.x*1300/self.bounds.size.width,y=p.y*768/self.bounds.size.height;
 if(y>=15&&y<52&&x>1022&&x<1141){paused=!paused;fastForward=NO;}
 if(y>=15&&y<52&&x>1150&&x<1276)muted=!muted;
 if(x>=777&&x<1000&&y>=390&&y<425)showItems=x>=889;
 if(showItems&&x>=778&&x<1262&&y>=453&&y<621){int row=first+(int)(y-453)/28;if(row<amount)chosen=items[row];}
 if(count&&x>=786&&x<1094&&y>=280&&y<352){int n=(int)((y-280)/24)*2+(x>=940);for(int i=0;i<count&&n<5;i++){U*u=unit(slots[i]);if(b[ptr(u)+4]==sel)for(int j=0;j<amount;j++)if(items[j]==u[30+2*n]){chosen=items[j];first=j;showItems=YES;}}}
 if(!showItems&&x>=776&&x<1264&&y>=426&&y<738){int j=top+(int)(y-426)/52;if(j<count)sel=b[ptr(unit(slots[j]))+4];}
 [self setNeedsDisplay:YES];}
-(void)keyDown:(NSEvent*)e{if(e.isARepeat)return;
 if(e.modifierFlags&NSEventModifierFlagCommand){if(e.keyCode==12||e.keyCode==13)[NSApp terminate:nil];return;}
 if(e.keyCode==48){fastForward=!paused;[self setNeedsDisplay:YES];return;}
 if(e.keyCode==49){paused=!paused;fastForward=NO;}
 if(e.keyCode==46)muted=!muted;
 [self handle:e down:YES];[self setNeedsDisplay:YES];}
-(void)keyUp:(NSEvent*)e{if(e.keyCode==48){fastForward=NO;[self setNeedsDisplay:YES];return;}[self handle:e down:NO];}
-(void)flagsChanged:(NSEvent*)e{if(e.modifierFlags&NSEventModifierFlagShift)keys|=4;else keys&=~4;}
-(void)handle:(NSEvent*)e down:(BOOL)down{int map[]={6,-1,-1,36,126,125,123,124,7,-1,0,1};for(int i=0;i<12;i++)if(e.keyCode==map[i]){if(down)keys|=1<<i;else keys&=~(1<<i);}}
@end
static void quit(CFNotificationCenterRef center,void *o,CFStringRef name,const void *object,CFDictionaryRef info){save();}
static void snap(NSString *path){
 NSBitmapImageRep *out=bitmap(1300,768);
 [NSGraphicsContext saveGraphicsState];NSGraphicsContext *ctx=[NSGraphicsContext graphicsContextWithBitmapImageRep:out];[NSGraphicsContext setCurrentContext:[NSGraphicsContext graphicsContextWithCGContext:ctx.CGContext flipped:YES]];
 NSAffineTransform *t=[NSAffineTransform transform];[t translateXBy:0 yBy:768];[t scaleXBy:1 yBy:-1];[t concat];draw();[NSGraphicsContext restoreGraphicsState];
 [[out representationUsingType:NSBitmapImageFileTypePNG properties:@{}]writeToFile:path atomically:YES];}
int main(int argc,char**argv){@autoreleasepool{
 testing=argc>1&&!strcmp(argv[1],"--test");
 [NSApplication sharedApplication];[NSApp setActivationPolicy:testing?NSApplicationActivationPolicyProhibited:NSApplicationActivationPolicyRegular];
 NSString *folder=[NSBundle mainBundle].resourcePath;
 houses=@[@"Moonveil",@"Emberfall",@"Frostpeak",@"Dawnspire",@"Ironhart",@"Stormwing",@"Nightthorn"];
 NSDictionary *map=[NSJSONSerialization JSONObjectWithData:[NSData dataWithContentsOfFile:[folder stringByAppendingPathComponent:@"houses.json"]] options:0 error:nil];
 membership=[NSMutableDictionary new];
 for(int i=0;i<7;i++){
  flags[i]=[[NSImage alloc]initWithContentsOfFile:[folder stringByAppendingPathComponent:[houses[i] stringByAppendingString:@".png"]]];
  if(!flags[i]||![map[houses[i]] count])return 5;
  for(NSString *member in map[houses[i]])membership[member]=@(i);
 }
 if(membership.count!=36)return 6;
 for(int i=0;i<3;i++)art[i]=[[NSImage alloc]initWithContentsOfFile:[folder stringByAppendingPathComponent:@[@"Ashley.png",@"Aurora.png",@"Amber.png"][i]]];
 NSString *path=[folder stringByAppendingPathComponent:@"Valni.gba"];
 rom=[NSData dataWithContentsOfFile:path];if(rom.length!=33554432)return 1;b=rom.bytes;
 NSString*dir=[NSHomeDirectory() stringByAppendingPathComponent:@"Library/Application Support/Valni Companion"];
 BOOL fresh=[NSBundle.mainBundle.bundleIdentifier hasSuffix:@".rare"];
 if(fresh)dir=[dir stringByAppendingPathComponent:@"Rare Start"];
 if(!testing){
 [[NSFileManager defaultManager]createDirectoryAtPath:dir withIntermediateDirectories:YES attributes:nil error:nil];
 int fd=open([[dir stringByAppendingPathComponent:@"lock"]fileSystemRepresentation],O_CREAT|O_RDWR,0600);
 if(fd<0||flock(fd,LOCK_EX|LOCK_NB))return 2;}
 file=[dir stringByAppendingPathComponent:@"Valni.sav"];
 last=testing?nil:[NSData dataWithContentsOfFile:file];
 if(!last)last=[NSData dataWithContentsOfFile:[folder stringByAppendingPathComponent:@"Initial.sav"]];
 if(last.length!=32768)return 3;
 screen=bitmap(240,160);
 retro_set_environment(env);retro_set_video_refresh(video);retro_set_audio_sample_batch(sound);retro_set_audio_sample(single);retro_set_input_poll(poll);retro_set_input_state(input);retro_init();
 struct Game game={path.fileSystemRepresentation,b,rom.length,NULL};if(!retro_load_game(&game)||retro_get_memory_size(0)<32768)return 4;
 ram=retro_get_memory_data(2);sram=retro_get_memory_data(0);memcpy(sram,last.bytes,32768);
 if(testing){
 Board *probe=[[Board alloc]initWithFrame:NSMakeRect(0,0,1300,768)];
 NSEvent *(^tab)(NSEventType)=^NSEvent *(NSEventType kind){
 return [NSEvent keyEventWithType:kind location:NSZeroPoint modifierFlags:0 timestamp:0 windowNumber:0 context:nil characters:@"\t" charactersIgnoringModifiers:@"\t" isARepeat:NO keyCode:48];};
 assert(speed()==1);[probe keyDown:tab(NSEventTypeKeyDown)];assert(speed()==4);
 [probe keyUp:tab(NSEventTypeKeyUp)];assert(speed()==1);
 [probe keyDown:tab(NSEventTypeKeyDown)];[probe windowDidResignKey:[NSNotification notificationWithName:NSWindowDidResignKeyNotification object:probe]];assert(!fastForward&&speed()==0);paused=NO;
 fprintf(stderr,"Tab press, release, and focus loss passed.\n");
 for(int i=2;i<argc;i++){if(*argv[i]=='^'){sel=atoi(argv[i]+1);showItems=NO;continue;}if(*argv[i]=='#'){sel=atoi(argv[i]+1);showItems=YES;chosen=136;for(int i=0;i<amount;i++)if(items[i]==chosen)first=i;continue;}if(*argv[i]=='@'){snap([NSString stringWithUTF8String:argv[i]+1]);continue;}
 int k=-1,n=0;sscanf(argv[i],"%d:%d",&n,&k);for(int j=0;j<n;j++){keys=k>=0&&j<5?1<<k:0;retro_run();sampleStock();}}
 if(tracking){
 int k=170,base=seen[k];Stock t=inventory;
 if(t.bag[k]){
 t.bag[k]--;t.supply[k]++;commitStock(t);assert(seen[k]==base);
 t.supply[k]++;commitStock(t);assert(seen[k]==base+1);
 t.supply[k]--;commitStock(t);assert(seen[k]==base+1);
 fprintf(stderr,"Transfer, gain, consumption passed.\n");
 }}
 fprintf(stderr,"chapter %d, units %d\n",ram[0x2bcfe],count);return 0;}
 struct AV av;retro_get_system_av_info(&av);
 engine=[AVAudioEngine new];player=[AVAudioPlayerNode new];[engine attachNode:player];
 audio=[[AVAudioFormat alloc]initStandardFormatWithSampleRate:av.rate channels:2];
 [engine connect:player to:engine.mainMixerNode format:audio];if([engine startAndReturnError:nil])[player play];else player=nil;
 NSRect area=NSScreen.mainScreen.visibleFrame;double scale=MIN(1.0,MIN((area.size.width-24)/1300,(area.size.height-50)/768));
 NSRect bounds=NSMakeRect(0,0,1300*scale,768*scale);
 NSWindow*w=[[NSWindow alloc]initWithContentRect:bounds styleMask:NSWindowStyleMaskTitled|NSWindowStyleMaskClosable|NSWindowStyleMaskMiniaturizable|NSWindowStyleMaskResizable backing:NSBackingStoreBuffered defer:NO];
 w.title=fresh?@"The Salt Circle  ·  Valni Rare Start":@"The Salt Circle  ·  Valni Companion";w.releasedWhenClosed=NO;w.contentAspectRatio=NSMakeSize(1300,768);w.contentMinSize=NSMakeSize(910,538);w.appearance=[NSAppearance appearanceNamed:NSAppearanceNameDarkAqua];
 Board *view=[[Board alloc]initWithFrame:bounds];w.contentView=view;w.delegate=view;
 [w center];[w makeKeyAndOrderFront:nil];[w makeFirstResponder:view];[NSApp activateIgnoringOtherApps:YES];
 [[NSNotificationCenter defaultCenter]addObserverForName:NSApplicationWillTerminateNotification object:nil queue:nil usingBlock:^(NSNotification*n){save();}];
 __block double then=CACurrentMediaTime(),acc=0;__block int ticks=0;
 [NSTimer scheduledTimerWithTimeInterval:1./60 repeats:YES block:^(NSTimer*timer){
 double now=CACurrentMediaTime();acc+=MIN(.08,now-then)*av.fps*speed();then=now;
 if(paused){acc=0;return;}while(acc>=1){retro_run();sampleStock();acc--;if(++ticks%60==0)save();}[view setNeedsDisplay:YES];}];
 [NSApp run];return 0;}}
