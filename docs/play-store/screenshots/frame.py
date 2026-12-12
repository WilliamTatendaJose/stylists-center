from PIL import Image, ImageDraw, ImageFont
U='/root/.claude/uploads/4c15dd5a-b429-5212-ada0-511a918f5251/'
F='/home/user/stylists-center/node_modules/@expo-google-fonts/archivo/900Black/Archivo_900Black.ttf'
OUT='/home/user/stylists-center/docs/play-store/screenshots/'
import os; os.makedirs(OUT,exist_ok=True)
TOP=125  # status bar
def src(name, bands):
    im=Image.open(U+name).convert('RGB')
    parts=[im.crop((0,a,im.width,b)) for a,b in bands]
    h=sum(p.height for p in parts); out=Image.new('RGB',(im.width,h)); y=0
    for p in parts: out.paste(p,(0,y)); y+=p.height
    return out
shots=[
 ('01-map','Find stylists\nnear you','07351c93-image.jpg',[(TOP,2547)]),
 ('02-profile','See their work\nand ratings','1ff95dc2-image.jpg',[(TOP,3000)]),
 ('03-reviews','Clear prices,\nreal reviews','b566e2c9-image.jpg',[(TOP,3000)]),
 ('04-slot','Book in\na few taps','16ee7e24-image.jpg',[(TOP,3000)]),
 ('05-confirm','Know the full\nprice up front','44628eb5-image.jpg',[(TOP,1720)]),
 ('06-directions','Directions to\nyour stylist','2f19a6b5-image.jpg',[(TOP,2240)]),
 ('07-market','Shop beauty\nproducts nearby','57621622-image.jpg',[(TOP,2177)]),
 ('08-earnings','Track your\nearnings','ddc0972a-image.png',[(TOP,1088),(1545,3000)]),
]
W,H=1080,1920; CW=900; X=(W-CW)//2; Y=430; R=44
font=ImageFont.truetype(F,82)
for slug,cap,name,bands in shots:
    s=src(name,bands); s=s.resize((CW,round(s.height*CW/s.width)),Image.LANCZOS)
    c=Image.new('RGB',(W,H),'#ec3013'); d=ImageDraw.Draw(c)
    d.multiline_text((X,110),cap,font=font,fill='white',spacing=14)
    h=min(s.height,H-Y+R)
    s=s.crop((0,0,CW,h))
    m=Image.new('L',(CW,h),0); ImageDraw.Draw(m).rounded_rectangle((0,0,CW-1,h-1+(R if s.height>H-Y else 0)),R,fill=255)
    d.rounded_rectangle((X-8,Y-8,X+CW+7,Y+h+7+(R if s.height>H-Y else 0)),R+8,fill='#0b0b0b')
    c.paste(s,(X,Y),m)
    c.save(OUT+slug+'.png',optimize=True)
print('ok')
