from PIL import Image, ImageDraw
S='/tmp/claude-0/s/897452299331/scratchpad/shots/'
U='/root/.claude/uploads/4c15dd5a-b429-5212-ada0-511a918f5251/'
OUT='/home/user/stylists-center/docs/play-store/'
BG=(0,0,0)
# Icon: wordmark only, large, centred
wm=Image.open(S+'wordmark.png').convert('RGBA')
w=440; wm2=wm.resize((w,round(wm.height*w/wm.width)),Image.LANCZOS)
ic=Image.new('RGBA',(512,512),BG+(255,))
ic.alpha_composite(wm2,((512-w)//2,(512-wm2.height)//2))
ic.save(OUT+'play-icon-512.png')
# Feature graphic: logo left, two app screens right
fg=Image.new('RGBA',(1024,500),BG+(255,))
mk=Image.open(S+'mark.png').convert('RGBA'); mw=470
mk=mk.resize((mw,round(mk.height*mw/mk.width)),Image.LANCZOS)
fg.alpha_composite(mk,(45,(500-mk.height)//2))
def card(name,top,cw,y0,stop=3000):
    im=Image.open(U+name).convert('RGB').crop((0,top,1440,min(top+int(1440*1.9),stop)))
    im=im.resize((cw,round(im.height*cw/1440)),Image.LANCZOS)
    m=Image.new('L',im.size,0); ImageDraw.Draw(m).rounded_rectangle((0,0,im.width-1,im.height-1),26,fill=255)
    c=Image.new('RGBA',(cw+12,im.height+12),(0,0,0,0)); ImageDraw.Draw(c).rounded_rectangle((0,0,cw+11,im.height+11),32,fill=(236,48,19,255))
    c.paste(im,(6,6),m); return c
a=card('07351c93-image.jpg',125,220,0,2547); b=card('1ff95dc2-image.jpg',125,220,0)
fg.alpha_composite(a,(560,70)); fg.alpha_composite(b,(790,30))
fg.convert('RGB').save(OUT+'feature-graphic-1024x500.png')
