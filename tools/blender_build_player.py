"""Teen basketball kit. Body source: Quaternius, Universal Base Characters Standard, CC0 1.0.
https://quaternius.com/packs/universalbasecharacters.html
blender -b -Y --factory-startup --python-exit-code 1 -P tools/blender_build_player.py -- --source /path/to/standard.zip
"""
import math
import sys
import tempfile
from pathlib import Path
import bpy
import bmesh
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from math import sin, cos, pi, exp, sqrt
sys.path.insert(0,str(Path(__file__).resolve().parent))
from blender_retarget import Player, ROOT
from blender_base import load_source,rebind
import argparse

bpy.ops.wm.read_factory_settings(use_empty=True)
args=argparse.ArgumentParser()
args.add_argument('--source',required=True,type=Path)
opts=args.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
base_rig,base_body=load_source(opts.source)
asset = Player()
surfaces = []
TAU = 2*pi
HEAD = 'DEF-head'
def clamp(x):
    return min(1,max(0,x))

def weights(z, levels):
    if z <= levels[0][0]:
        return {levels[0][1]:1}
    for (a,lo),(b,hi) in zip(levels,levels[1:]):
        if z <= b:
            f = clamp((z-a)/(b-a))
            return {lo:1-f,hi:f} if lo != hi else {hi:1}
    return {levels[-1][1]:1}

def torso(z):
    return weights(z,[(.96,'DEF-hips'),(1.075,'DEF-spine.001'),(1.20,'DEF-spine.002'),(1.36,'DEF-spine.003')])

def gl(v):
    return (v[0],v[2],-v[1])

class Surface:
    def __init__(self,name,mat):
        self.name,self.mat=name,mat
        self.v,self.faces,self.w,self.uv,self.color,self.delta=[],[],[],[],[],[]

    def loft(self,n,rows,point):
        if self.name.startswith('Far'):
            n=max(5,round(n*.84))
            rows=list(rows)
            if len(rows)>5:
                rows=rows[::2]+([rows[-1]] if len(rows)%2==0 else [])
        start=len(self.v)
        for j,row in enumerate(rows):
            for i in range(n):
                p,w,uv,col,delta=point(row,TAU*i/n,i)
                self.v.append((p[0],-p[2],p[1]))
                self.w.append({w:1} if isinstance(w,str) else w)
                self.uv.append(uv)
                self.color.append(col)
                self.delta.append(delta)
                if j:
                    a=start+(j-1)*n+i
                    b=start+(j-1)*n+(i+1)%n
                    self.faces.append((a,b,b+n,a+n))
        self.faces += [tuple(reversed(range(start,start+n))),tuple(range(len(self.v)-n,len(self.v)))]

    def finish(self):
        if self.mat in ('hair','face'):
            # Head/chin height ratio 1:6.8, hair pivots use the same rest transform.
            self.v=[(x*.94,y*.94,1.565+(z-1.565)*.93) for x,y,z in self.v]
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.v,[],self.faces)
        bm=bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        mesh.calc_loop_triangles()
        obj=bpy.data.objects.new(self.name,mesh)
        bpy.context.collection.objects.link(obj)
        if any(any(d) for d in self.delta):
            obj.shape_key_add(name='Basis')
            key=obj.shape_key_add(name='girl')
            for pt,d in zip(key.data,self.delta):
                pt.co+=Vector((d[0],-d[2],d[1]))
        joints=[]; wt=[]
        for i,w in enumerate(self.w):
            w=sorted(((b,k) for b,k in w.items() if k>0),key=lambda p:-p[1])
            assert 0<len(w)<=4
            ids=[asset.joint[b] for b,k in w]
            ws=[round(255*k/sum(x[1] for x in w)) for b,k in w]
            ws[0]+=255-sum(ws)
            joints.append(tuple((ids+[0]*4)[:4]))
            wt.append(tuple((ws+[0]*4)[:4]))
        attrs=dict(POSITION=asset.attribute([gl(v.co) for v in mesh.vertices],'VEC3',bounds=True),
                   NORMAL=asset.attribute([gl(v.normal) for v in mesh.vertices],'VEC3'),
                   JOINTS_0=asset.attribute(joints,'VEC4',5121),WEIGHTS_0=asset.attribute(wt,'VEC4',5121,True),
                   TEXCOORD_0=asset.attribute(self.uv,'VEC2'),COLOR_0=asset.attribute([tuple(round(255*clamp(c)) for c in (*col,1)) for col in self.color],'VEC4',5121,True))
        surfaces.append((self,mesh,attrs))
        asset.mesh(self.name,self.mat,attrs,[i for t in mesh.loop_triangles for i in t.vertices],self.delta if obj.data.shape_keys else None)

WHITE=(1,1,1)
ZERO=(0,0,0)
def ball(s,c,r,b,n=14,k=7,color=WHITE,uv=(0,0)):
    def at(j,a,i):
        t=-pi/2+.015+(pi-.03)*j/k
        p=(c[0]+r[0]*cos(t)*sin(a),c[1]+r[1]*sin(t),c[2]+r[2]*cos(t)*cos(a))
        return p,b,uv,color,ZERO
    s.loft(n,range(k+1),at)

def build(lod):
    tag='Near' if lod==0 else 'Far'
    def surface(part,mat=None):
        return Surface(tag+'_'+part,mat or part)
    n=24 if not lod else 14
    skin=surface('skin'); jersey=surface('jersey'); shorts=surface('shorts'); sock=surface('sock'); shoe=surface('shoe')
    head=surface('Head','face')
    def chest_dims(y):
        levels=[(.96,.155,.118),(1.05,.153,.116),(1.16,.145,.105),(1.30,.174,.117),(1.39,.191,.117),(1.445,.180,.098),(1.48,.142,.074),(1.505,.056,.054)]
        for (z,w,d),(zz,ww,dd) in zip(levels,levels[1:]):
            if y<=zz:
                f=clamp((y-z)/(zz-z));return w+(ww-w)*f,d+(dd-d)*f
        return levels[-1][1:]
    def shoulder(y,x):
        influence=.72*clamp((abs(x)-.067)/.115)*clamp((y-1.355)/.105)
        b={k:v*(1-influence) for k,v in torso(y).items()}
        if influence:
            b['DEF-shoulder'+('.L' if x>0 else '.R')]=influence
        return b
    rebind(skin,lod,asset,base_rig,base_body)
    def neck(row,a,i):
        y,r=row
        return (r*sin(a),y,-.005+r*.91*cos(a)),weights(y,[(1.48,'DEF-spine.003'),(1.525,'DEF-neck'),(1.60,HEAD)]),(0,0),WHITE,ZERO
    skin.loft(n,[(1.475,.068),(1.50,.057),(1.53,.048),(1.59,.05),(1.62,.061)],neck)
    # Front and back sewn together at the sides and over the two straps.
    # Above the armpit their outer edges diverge, leaving an actual armhole.
    columns=25 if not lod else 17
    steps=[0,.035,.28,.53,.69,.78,.86,.93,.975,.983,1] if not lod else [0,.28,.56,.69,.82,.966,.98,1]
    panels=[]
    for front in (True,False):
        grid=[]
        for t in steps:
            row=[]
            for col in range(columns):
                a=(col/(columns-1)-.5)*pi
                u=sin(a);v=abs(u)
                neck=clamp(1-(v/.58)**2)**.72
                top=1.505-.017*v*v-(.104 if front else .054)*neck
                y=.972+(top-.972)*t
                w,d=chest_dims(min(y,1.396))
                pit=clamp((t-.69)/.31)
                w=(w+.014+.008*(1-t))*(1-pit)+.150*pit
                x=w*u
                depth=((d+.014)*cos(a)+.0025*cos(6*a+t)*(1-t))
                end=.043+.062*neck+.012*cos(a)
                shell=depth*(1-pit)+end*pit
                if pit>0:
                    chest_w,chest_d=chest_dims(y)
                    skin_depth=chest_d*sqrt(max(0,1-(x/chest_w)**2))
                    shell=max(shell,skin_depth+.009)
                z=-.021+(1 if front else -1)*shell
                # Sew side points below the opening; rounded straps cross the shoulder.
                if not front and t<=.69 and col in (0,columns-1):
                    row.append(panels[0][len(grid)][col]);continue
                idx=len(jersey.v);row.append(idx)
                jersey.v.append((x,-z,y));jersey.w.append(shoulder(y,x))
                jersey.uv.append((.25+.85*x if front else .75-.85*x,(y-.965)/.54))
                binding=(t>=.982 and v<.59) or (t>.69 and col in (0,columns-1))
                ao=.9+.1*t
                # Blue marks distance from the side seam. End the panel at the armhole.
                side_panel=abs(a)/(pi/2)*(1-clamp((t-.75)/.22))
                jersey.color.append((.24 if binding else ao,ao,1-side_panel))
                jersey.delta.append((x*(.065-.13*clamp(t/.46)),0,(z+.021)*(.035-.08*clamp(t/.46))))
            if grid:
                for k in range(columns-1):
                    jersey.faces.append((grid[-1][k],grid[-1][k+1],row[k+1],row[k]))
            grid.append(row)
        panels.append(grid)
    for k in range(columns-1):
        u=abs(sin(((k+.5)/(columns-1)-.5)*pi))
        if u>=.58:
            jersey.faces.append((panels[0][-1][k],panels[0][-1][k+1],panels[1][-1][k+1],panels[1][-1][k]))
    for sign,side in [(1,'.L'),(-1,'.R')]:
        thigh='DEF-thigh'+side;shin='DEF-shin'+side;foot='DEF-foot'+side;toe='DEF-toe'+side
        def hose(row,a,i):
            y,w,d,blend=row
            # Above the crotch each leg smoothly becomes one half of the waistband.
            x=sign*(.09+w*sin(a));z=d*cos(a)
            hx=sign*(.158*max(0,sin(a))+.006*max(0,-sin(a)))
            x=x*(1-blend)+hx*blend
            z=(z*(1-blend)+.118*cos(a)*blend)-.015
            folds=1+.025*cos(5*a+.6*y)*(1-blend)
            x*=folds;z*=folds
            b=weights(y,[(.77,thigh),(.975,'DEF-hips')])
            # Only the outside of each leg carries the stripe (a = pi/2).
            side_panel=max(0,1-abs(a-pi/2)/(pi/2))
            return (x,y,z),b,(0,0),((.3 if .559<=y<=.57 or y>.977 else 1),1,1-side_panel),(.055*x*blend,0,0)
        shorts.loft(22 if not lod else 14,[(.547,.084,.093,0),(.558,.085,.094,0),(.56,.085,.094,0),(.57,.085,.094,0),(.572,.084,.094,0),(.64,.082,.097,0),(.75,.084,.104,0),(.82,.085,.11,.14),(.89,.088,.12,.69),(.94,.088,.12,1),(.977,.088,.12,1),(.984,.088,.12,1),(1.007,.086,.117,1)],hose)
        def stocking(row,a,i):
            y,w,d=row
            # Follow the swept calf, then bend with the shoe below the ankle.
            rise=clamp((y-.14)/.17)
            center_x=sign*(.089+.007*rise)
            center_z=-.025-.030*rise
            influence=weights(y,[(.10,foot),(.187,shin)])
            return (center_x+w*sin(a),y,center_z+d*cos(a)),influence,(1,0),((.58 if .28<y<.301 else 1),1,1),ZERO
        sock.loft(16 if not lod else 10,[(.074,.039,.043),(.12,.044,.048),(.17,.045,.049),(.23,.049,.054),(.282,.058,.062),(.293,.059,.063),(.306,.06,.065),(.316,.061,.065)],stocking)
        def sneaker(row,a,i):
            y,w,front,back,mask=row
            c=cos(a);s=sin(a)
            z=(front+back)/2+(front-back)/2*math.copysign(abs(c)**.84,c)
            x=sign*.089+w*math.copysign(abs(s)**.78,s)*(1+.13*c)
            return (x,y,z),weights(z,[(.07,foot),(.141,toe)]),(0,0),(mask,1,1),ZERO
        shoe.loft(20 if not lod else 14,[(.009,.055,.174,-.103,.2),(.016,.065,.182,-.11,.2),(.029,.066,.181,-.111,.36),(.034,.066,.18,-.11,.36),(.036,.063,.176,-.106,1),(.054,.064,.173,-.108,1),(.072,.059,.155,-.106,1),(.09,.057,.101,-.102,1),(.122,.053,.041,-.096,1),(.15,.051,.025,-.091,.63),(.153,.047,.019,-.086,.63)],sneaker)
        for j in range(3 if not lod else 2):
            ball(shoe,(sign*.089,.098+.013*j,.092-.025*j),(.038,.0045,.006),foot,10,3,(.35,1,1))
    # Head profile: broad temples, soft cheeks, narrower jaw, tucked chin.
    profile=[(1.565,.030,.047,.014),(1.579,.063,.080,.016),(1.606,.093,.106,.017),(1.638,.115,.120,.014),(1.679,.132,.131,.010),(1.724,.138,.136,.004),(1.77,.135,.134,-.002),(1.805,.12,.119,-.006),(1.831,.088,.092,-.008),(1.85,.044,.05,-.008),(1.853,.012,.014,-.008)]
    def face(row,a,i):
        y,w,d,zc=row
        # All eight styles cover the crown. Recess the hidden scalp so the
        # flat facets of either LOD cannot expose skin through the hair.
        inset=1-.32*clamp((y-1.752)/.064)
        x=w*inset*sin(a);z=zc+d*inset*cos(a)
        y-=.012*clamp((y-1.79)/.04)
        # Texture origin is the upper left in glTF.
        uv=(clamp(.5+x/.266),clamp((1.845-y)/.277)) if cos(a)>.28 else (0,0)
        return (x,y,z),HEAD,uv,WHITE,ZERO
    head.loft(36 if not lod else 22,profile,face)
    for sign in (-1,1):
        ball(head,(sign*.131,1.682,-.004),(.024,.037,.023),HEAD,12 if not lod else 8,6)
    def nose(row,a,i):
        y,w,z,d=row
        return (w*sin(a),y,z+d*cos(a)),HEAD,(0,0),WHITE,ZERO
    head.loft(12 if not lod else 8,[(1.647,.008,.130,.009),(1.653,.019,.136,.013),(1.661,.021,.140,.015),(1.670,.017,.138,.014),(1.689,.011,.133,.008)],nose)
    for s in [skin,jersey,shorts,sock,shoe,head]:
        s.finish()
    for style in range(8):
        hair=surface('Hair'+str(style),'hair')
        def cap(t,a,i):
            fringe=.018*sin(a*3+.4)+.007*cos(a*7)
            bottom=1.684+.070*cos(a)+fringe*max(0,cos(a))
            y=bottom+(1.872-bottom)*sin(t*pi/2)
            rr=sqrt(max(.002,1-((y-1.715)/.158)**2))
            ridge=(1+.024*cos(9*a+2*t)*sin(pi*t))
            return (.150*rr*sin(a)*ridge,y,-.003+.150*rr*cos(a)*ridge),HEAD,(0,0),WHITE,ZERO
        hair.loft(32 if not lod else 20,[0,.07,.24,.46,.68,.85,.98],cap)
        if style in (0,4):
            for j in range(5):
                x=(j-2)*.036
                def lock(t,a,i):
                    # Swept ribbon with a tapered tip on the forehead.
                    ang=(j-2)*.24+.32*(1-t)+.13*sin(t*pi)
                    yy=1.849-.102*t+.011*j/4
                    spread=.105*(.12+.88*sin(pi*t)**.65)
                    ang+=spread*sin(a)
                    rr=.150*sqrt(max(.001,1-((yy-1.715)/.158)**2))
                    rr+=.0025+.0045*cos(a)*sin(pi*t)
                    return (rr*sin(ang),yy,-.003+rr*cos(ang)),HEAD,(0,0),WHITE,ZERO
                hair.loft(10 if not lod else 7,[0,.2,.4,.6,.8,1],lock)
        if style==1:
            for j in range(16 if not lod else 15):
                t=(j+.5)/(16 if not lod else 15);a=j*2.399963
                r=sqrt(1-t*t)
                ball(hair,(.132*r*sin(a),1.732+.135*t+.027*r*cos(a),-.008+.126*r*cos(a)),(.039,.039,.037),HEAD,9 if not lod else 7,4)
        if style==4:
            def band(t,a,i):
                y=1.715+.05*cos(a)+t*.022
                rr=sqrt(1-((y-1.715)/.158)**2)
                return (.157*rr*sin(a),y,-.003+.157*rr*cos(a)),HEAD,(1,0),WHITE,ZERO
            hair.loft(32 if not lod else 20,[0,.12,.88,1],band)
        if style==3:
            ball(hair,(0,1.835,-.082),(.068,.070,.062),HEAD,18,8)
            ball(hair,(0,1.805,-.082),(.055,.016,.051),HEAD,16,5,WHITE,(1,0))
        if style in (2,5,6,7):
            for side in ((-1,1) if style==5 else (0,)):
                x=.111*side;y=1.72 if style in (5,6,7) else 1.79
                z=-.08 if side else -.124
                bone='HairPivot'+str(style)+('L' if side>0 else 'R' if side<0 else '')
                asset.add_hinge(bone,(x*.94,1.565+(y-1.565)*.93,z*.94))
                length={2:.215,5:.168,6:.233,7:.266}[style]
                def tail(t,a,i):
                    r=(.044 if not side else .03)*(1-.69*t)*(.78+.36*sin(t*pi))
                    if style==7 or side:
                        r*=1+.145*cos(t*9*pi+2*a)
                    if style==6:
                        r=.119*(1-.29*t)
                    return (x+side*.022*t+r*sin(a),y-t*length,z-.036*sin(t*pi*.75)+r*(.39 if style==6 else .83)*cos(a)),bone,(0,0),WHITE,ZERO
                hair.loft(18 if not lod else 10,[j/14 for j in range(15)],tail)
                if style!=6:
                    ball(hair,(x,y-.012,z-.006),(.037 if not side else .028,.014,.033 if not side else .026),bone,12,5,WHITE,(1,0))
        hair.finish()

def face_atlas():
    # Four transparent ink cells: two expressions for each set of brows/lashes.
    N=512
    y,x=np.mgrid[0:N,0:N]
    im=np.zeros((N,N,4),dtype=np.float32)
    u=(x%256+.5)/256;v=(y%256+.5)/256
    girl=y>=256;alt=x>=256
    def paint(distance,color):
        alpha=np.clip(.5-distance*256,0,1)
        old=im[:,:,3].copy()
        total=alpha+old*(1-alpha)
        for i,c in enumerate(color):
            im[:,:,i]=np.divide(c*alpha+im[:,:,i]*old*(1-alpha),total,out=np.zeros_like(total),where=total>0)
        im[:,:,3]=total
    def oval(cx,cy,rx,ry,c):
        paint((np.sqrt(((u-cx)/rx)**2+((v-cy)/ry)**2)-1)*min(rx,ry),c)
    for side in [-1,1]:
        X=.5+side*.188
        oval(X,.501,.083,.045,(.14,.086,.072))
        oval(X,.505,.078,.040,(1,.968,.90))
        oval(X-side*.005,.504,.034,.039,(.31,.18,.093))
        oval(X-side*.005,.501,.021,.031,(.082,.054,.045))
        oval(X-.014,.487,.012,.011,(1,1,1))
        t=(u-X)/.084
        paint(np.maximum(abs(v-(.398+.017*t*t+.008*side*t-.012*alt))-(.010-.003*girl), (abs(t)-1)*.08),(.20,.125,.095))
        t=(side*(u-X)-.064)/.038
        paint(np.maximum(abs(v-(.482-.026*t))-.006,np.maximum(-t,t-1)*.04)+np.where(girl,0,1),(.16,.09,.07))
    t=(u-.5)/(.116+.018*alt)
    paint(np.maximum(abs(v-(.793-.043*t*t))-.008,(abs(t)-1)*.11),(.34,.13,.104))
    img=bpy.data.images.new('Gesichter',width=N,height=N,alpha=True)
    img.pixels.foreach_set(im[::-1].ravel())
    with tempfile.TemporaryDirectory() as d:
        path=Path(d)/'faces.png'
        img.filepath_raw=str(path);img.file_format='PNG';img.save()
        g=asset.doc
        g['images']=[dict(name='Gesichtsatlas',mimeType='image/png',bufferView=asset.view(path.read_bytes()))]
        g['textures']=[dict(source=0)]
        g['materials'][asset.materials['face']]['pbrMetallicRoughness']['baseColorTexture']=dict(index=0)

def bake_occlusion():
    # Deterministic short hemisphere rays. Inactive hairstyles never cast onto the face.
    rays=[Vector((cos(i*2.39996)*sqrt(1-h*h),sin(i*2.39996)*sqrt(1-h*h),h))
          for i,h in enumerate((.18,.32,.45,.58,.70,.81,.9,.98))]
    for tier in ('Near','Far'):
        parts=[item for item in surfaces if item[0].name.startswith(tier)]
        verts=[];faces=[]
        for part,mesh,_ in parts:
            if '_Hair' in part.name:
                continue
            start=len(verts)
            verts.extend(v.co.copy() for v in mesh.vertices)
            faces.extend(tuple(i+start for i in tri.vertices) for tri in mesh.loop_triangles)
        body=BVHTree.FromPolygons(verts,faces,all_triangles=True)
        for part,mesh,attrs in parts:
            trees=[body]
            if '_Hair' in part.name:
                trees.append(BVHTree.FromPolygons([v.co for v in mesh.vertices],
                             [tri.vertices[:] for tri in mesh.loop_triangles],all_triangles=True))
            colors=[]
            for v,(r,g,b) in zip(mesh.vertices,part.color):
                n=v.normal;start=v.co+n*.0015
                q=Vector((0,0,1)).rotation_difference(n)
                occ=0
                for ray in rays:
                    hits=[tree.ray_cast(start,q@ray,.095)[3] for tree in trees]
                    dist=min((v for v in hits if v is not None),default=.095)
                    occ+=1-dist/.095
                colors.append((round(r*255),round(g*255*(1-.23*occ/len(rays))),round(b*255),255))
            attrs['COLOR_0']=asset.attribute(colors,'VEC4',5121,True)

for lod in range(2):
    build(lod)
bake_occlusion()
asset.fit_grips(*next((s,m) for s,m,_ in surfaces if s.name=='Near_skin'))
face_atlas()
asset.save(ROOT/'player.glb')
