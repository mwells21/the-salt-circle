.syntax unified
.cpu arm7tdmi
.thumb
.text
@ Slot 1 points to a terminated array: 20-byte unit, text id, padding.
@ Sample the remaining pool uniformly without keeping a separate save file.
.macro invoke to
 ldr r3, =\to
 mov lr,r3
 .short 0xf800
.endm
push {r4-r7,lr}
sub sp,#4
ldr r7,=0x030004b8
ldr r4,[r7,#4]
@ Slot 3: zero for a floor clear, 1 for the veteran, 2 for the companion.
ldr r0,[r7,#12]
cmp r0,#1
bne draw
@ Mix player timing into the otherwise repeatable new-game RN stream.
invoke 0x08000d29
movs r5,#255
ands r5,r0
beq draw
burn:
 movs r0,#32
 invoke 0x08000c81
 subs r5,#1
 bne burn
draw:
movs r5,#0
movs r6,#0
scan:
 ldrb r0,[r4]
 cmp r0,#0
 beq chosen
 invoke 0x0801829d
 cmp r0,#0
 bne skip
 adds r5,#1
 movs r0,r5
 invoke 0x08000c81
 cmp r0,#0
 bne skip
 movs r6,r4
skip:
 adds r4,#24
 b scan
chosen:
 cmp r6,#0
 beq gifts
 movs r0,r6
 invoke 0x08017ac5
 cmp r0,#0
 beq gifts
 ldrh r1,[r6,#20]
 str r1,[r7,#8]
 ldr r1,[r7,#12]
 cmp r1,#0
 beq gifts
 cmp r1,#1
 beq veteran
 @ Only the second forest draw supplies the party. Never refill on floor 1.
 movs r0,#250
 lsls r0,r0,#2
 invoke 0x08024e05
 movs r5,#10
 b stock
gifts:
 @ Reserve the five rare rewards before personal overflow fills Supply.
 movs r5,#5
stock:
 movs r0,#32
 invoke 0x08000c81
 adr r1,rare
 ldrb r0,[r1,r0]
 invoke 0x08016541
 invoke 0x08031595
 cmp r0,#0
 bge stored
 movs r0,#250
 lsls r0,r0,#1
 invoke 0x08024e21
stored:
 subs r5,#1
 bne stock
 b party
veteran:
 @ Veteran bases: boost max/current HP, power, skill, speed, def, res, luck.
 adr r1,bonus
 adds r0,#18
 movs r2,#7
boost:
 ldrb r3,[r0,r2]
 ldrb r4,[r1,r2]
 adds r3,r4
 strb r3,[r0,r2]
 subs r2,#1
 bpl boost
 b done
party:
 ldr r4,=0x0202be4c
 movs r5,#62
each:
 ldr r0,[r4]
 cmp r0,#0
 beq next
 ldrb r0,[r4,#12]
 movs r1,#4
 tst r0,r1
 bne next
 movs r0,#16
 invoke 0x08000c81
 ldr r1,[r7,#12]
 cmp r1,#2
 bne floorGift
 @ Opening party gets a usable booster, accessory or Dragonstone.
 adr r1,rare
 ldrb r0,[r1,r0]
 b grant
floorGift:
 cmp r0,#10
 blo supplies
 ldr r1,[r4,#4]
 ldrb r1,[r1,#4]
 cmp r1,#60
 bne ranks
 movs r0,#170
 b grant
ranks:
 movs r1,r4
 adds r1,#40
 movs r2,#0
rankloop:
 ldrb r3,[r1,r2]
 cmp r3,#0
 bne weapon
 adds r2,#1
 cmp r2,#8
 blo rankloop
 movs r0,#0
supplies:
 adr r1,loot
 ldrb r0,[r1,r0]
 b grant
weapon:
 adr r1,weapons
 cmp r0,#13
 blo basic
 cmp r3,#31
 blo basic
 adds r2,#8
basic:
 ldrb r0,[r1,r2]
grant:
 invoke 0x08016541
 movs r6,r0
 movs r1,r6
 movs r0,r4
 invoke 0x08017949
 cmp r0,#0
 bne next
 movs r0,r6
 invoke 0x08031595
 cmp r0,#0
 bge next
 @ Even a full convoy cannot destroy an existing item.
 movs r0,#250
 lsls r0,r0,#1
 invoke 0x08024e21
next:
 adds r4,#72
 subs r5,#1
 bne each
done:
add sp,#4
pop {r4-r7,pc}
.align 2
rare:
 @ Stat boosters, protective gear, Metis Tome, Dragonstone and White Gem.
 .byte 91,92,93,94,95,96,97,98,99,113,124,137,170,116,91,92
 @ Brave weapons, Spear, Tomahawk, spellbooks and advanced staves.
 .byte 11,25,35,50,29,41,59,60,66,67,70,71,79,84,85,87
bonus:
 .byte 5,5,3,3,3,2,2,2
loot:
 .byte 108,109,110,105,106,91,92,93,94,96
.align 2
weapons:
 .byte 1,20,31,45,75,56,63,69
 .byte 3,28,40,47,76,57,64,69
.ltorg
