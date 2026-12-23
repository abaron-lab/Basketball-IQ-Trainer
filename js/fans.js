// Leben in der Halle (neuer Look): ein paar Zuschauer auf den Tribünen der Vereinshalle und zwei Mannschaftsbänke mit Trainer.
// Teil des Spiels: Alle Dateien in js/ sind normale Skripte (kein Build), Reihenfolge wie in index.html.
// Figuren aus publikum.glb (tools/blender_fans.py): sechs Netze, je ein Zeichenaufruf für alle Zuschauer dieses Typs. Die fertigen
// Haltungen liegen in einer Textur, der Vertex-Shader blendet zwischen zweien. Kein Skelett, keine Clips, kaum Rechenzeit.
// Verhalten: im Anlauf ruhig (atmen, Köpfe folgen dem Ball), im Entscheidungsbild steht alles still, Jubel erst nach dem Korb.
// Verliert das Kind den Ball, klatscht die eigene Seite aufmunternd. Niemand zeigt Enttäuschung über das Kind.
const FANS={list:[],sets:[],pose:{},event:null,want:NEU};
const FAN_LOOK={
  shirt:[0x5f7ba6,0xb8683f,0xd8c9ad,0x4d7378,0x7d5b73,0x34477a,0x8f9aa6,0xa98a4a],
  pants:[0x2c3a5c,0x474d58,0x857660,0x39424c],
  shoe:[0xd9d5cc,0x3a3f4a,0x8a4a34]
};
// Plätze auf den Tribünen: [Block, Reihe, Platz in der Reihe]. Bewusst locker besetzt, damit nichts vom Spielzug ablenkt;
// an der Seite nur hinten, vorn stünde die Kamera im Querformat dicht dahinter (tools/fans_test.py).
const FAN_SEATS=[[1,0,1],[1,0,3],[1,1,0],[1,1,2],[1,1,3],[1,2,1],[1,2,4],[2,0,0],[2,0,2],[2,0,3],[2,1,1],[2,1,4],[2,2,2],[2,2,3],
  [3,0,0],[3,1,1],[4,0,0],[4,1,0],[4,1,1]];
const FAN_BENCH={x:8.92,z:[1.45,2.1,2.8,3.5],coach:[8.7,.62],seat:.33};

function fanBake(geo,poses,names){ // Haltungen ausrechnen: je Haltung eine Zeile Orte und eine Zeile Normalen
  const P=geo.attributes.position,N=geo.attributes.normal,J=geo.attributes.skinIndex,S=geo.attributes.skinWeight,n=P.count,w=n+1,h=names.length*2;
  const data=new Uint16Array(w*h*4),half=T3.DataUtils.toHalfFloat,neck=[0,1.4,0],m=new Float32Array(12);
  names.forEach((name,k)=>{const M=poses[name];
    for(let i=0;i<=n;i++){m.fill(0);
      if(i<n)for(let c=0;c<4;c++){const q=S.array[i*4+c]/255,b=J.array[i*4+c]*12;if(q)for(let e=0;e<12;e++)m[e]+=M[b+e]*q;}
      else for(let e=0;e<12;e++)m[e]=M[4*12+e]; // letzte Spalte: Drehpunkt des Kopfs am Hals
      const x=i<n?P.getX(i):neck[0],y=i<n?P.getY(i):neck[1],z=i<n?P.getZ(i):neck[2],a=(k*2*w+i)*4,b=((k*2+1)*w+i)*4;
      for(let r=0;r<3;r++){data[a+r]=half(m[r*4]*x+m[r*4+1]*y+m[r*4+2]*z+m[r*4+3]);
        data[b+r]=i<n?half(m[r*4]*N.getX(i)+m[r*4+1]*N.getY(i)+m[r*4+2]*N.getZ(i)):0;}}});
  const t=new T3.DataTexture(data,w,h,T3.RGBAFormat,T3.HalfFloatType);t.minFilter=t.magFilter=T3.NearestFilter;t.needsUpdate=true;return t;
}
function fanMaterial(poses,colours,w,h,rows){
  return new T3.ShaderMaterial({uniforms:{poses:{value:poses},colours:{value:colours},size:{value:new T3.Vector3(w,h,rows)}},
    vertexShader:`attribute vec3 info;attribute vec4 mixer;attribute float row;uniform sampler2D poses,colours;uniform vec3 size;
      varying vec3 vCol,vNor,vPos;varying vec3 vRest;varying float vSkin;
      vec3 at(float k,float i,float l){return texture2D(poses,(vec2(i,k*2.+l)+.5)/size.xy).xyz;}
      void main(){
        vec3 p=mix(at(mixer.x,info.x,0.),at(mixer.y,info.x,0.),mixer.z),n=mix(at(mixer.x,info.x,1.),at(mixer.y,info.x,1.),mixer.z);
        vec3 c=mix(at(mixer.x,size.x-1.,0.),at(mixer.y,size.x-1.,0.),mixer.z);
        float a=mixer.w*info.z,s=sin(a),k=cos(a);mat3 turn=mat3(k,0.,-s,0.,1.,0.,s,0.,k);
        p=turn*(p-c)+c;n=turn*n;
        vec4 q=texture2D(colours,(vec2(info.y,row)+.5)/vec2(8.,size.z));vCol=q.rgb;vSkin=q.a<.75?1.:0.;vRest=vec3(position.y,info.y,q.a);
        vec4 wp=modelMatrix*instanceMatrix*vec4(p,1.);vPos=wp.xyz;vNor=mat3(modelMatrix)*mat3(instanceMatrix)*n;
        gl_Position=projectionMatrix*viewMatrix*wp;}`,
    // Gleiche Zwei-Ton-Rechnung wie neuShader, aber etwas matter: Die Zuschauer gehören zur Halle, nicht zum Spiel
    fragmentShader:`varying vec3 vCol,vNor,vPos;varying vec3 vRest;varying float vSkin;
      void main(){
        vec3 n=normalize(vNor),base=vCol;float up=.5+.5*n.y,lit=smoothstep(-.03,.12,dot(n,normalize(vec3(-8.5,12.5,8.))));
        if(vRest.y<1.5&&vRest.y>.5&&vRest.z>.93&&vRest.z<.97)base=mix(base,vec3(.86,.80,.70),smoothstep(.004,.0,abs(vRest.x-1.13)-.035));
        vec3 dark=base*mix(mix(vec3(.47,.40,.56),vec3(.60,.53,.65),up),mix(vec3(.60,.47,.50),vec3(.74,.62,.63),up),vSkin);
        vec3 c=mix(dark,base*mix(.95,1.03,up),lit);
        c=mix(c,vec3(.46,.47,.56),.04+.24*smoothstep(8.,30.,length(vPos-cameraPosition)));
        gl_FragColor=vec4(c,1.);
        #include <encodings_fragment>
      }`});
}
function fanPeople(seats){ // wer wo sitzt; fester Zufall, damit Bilder und Wiederholungen gleich bleiben
  const r=mulberry(71),pick=a=>a[(r()*a.length)|0],list=[];
  const add=(o,shirt,sleeve,pants,shin)=>{const skin=(r()*SKINC.length)|0;
    list.push({ph:r()*9,keen:r(),yaw:0,scale:.93+r()*.1,...o,shirt,sleeve:sleeve??SKINC[skin],pants,shin:shin??SKINC[skin],skin:SKINC[skin],shoe:pick(FAN_LOOK.shoe),
      hair:HAIRC[skin<1||skin===4?0:(r()*HAIRC.length)|0]});};
  for(const [block,row,place] of FAN_SEATS){
    const s=seats.filter(q=>q.section===block&&q.row===row).sort((a,b)=>block>2?a.z-b.z:a.x-b.x)[place];if(!s)continue;
    const side=block>2,shirt=pick(FAN_LOOK.shirt),pants=pick(FAN_LOOK.pants),long=r()<.75;
    add({kind:'fan',x:s.x,z:s.z,y:s.y+.11-FANS.seat,rot:side?-Math.sign(s.x)*Math.PI/2:-Math.sign(s.x)*.22,stripe:r()<.35},shirt,r()<.85?shirt:undefined,pants,long?pants:undefined);
  }
  // Bänke: gedämpfte Aufwärmshirts statt Trikots, damit niemand einen Bankspieler für einen freien Mitspieler in der Ecke hält.
  // Die eigene Mannschaft sitzt links.
  for(const side of [-1,1]){const rot=-side*(Math.PI/2+.35),top=side<0?0x8e99b2:0x3d4568,low=side<0?0x33426f:0x2b3040;
    FAN_BENCH.z.forEach(z=>add({kind:'bench',side,x:side*FAN_BENCH.x,y:0,z,rot,scale:.95+r()*.07},top,top,low,undefined));
    add({kind:'coach',side,x:side*FAN_BENCH.coach[0],y:0,z:FAN_BENCH.coach[1],rot,scale:1.06},side<0?0x34477a:0x474d58,side<0?0x34477a:0x474d58,0x2b3040,0x2b3040);
  }
  return list;
}
function installFans({scene:src}){
  const names=Object.keys(src.userData.poses),n=src.children.length;FANS.seat=src.userData.seat;names.forEach((k,i)=>FANS.pose[k]=i);
  const list=FANS.list=fanPeople(clubSeats),rows=Math.max(1,list.length),group=FANS.group=new T3.Group();group.name='Zuschauer';
  const paint=new Uint8Array(8*rows*4),col=new T3.Color();
  list.forEach((f,i)=>{f.i=i;f.set=(i*5+(i/7|0))%n;
    [f.skin,f.shirt,f.sleeve,f.pants,f.shin,f.shoe,f.hair,0x120d0b].forEach((c,k)=>{col.setHex(c);
      const skin=k===0||c===f.skin;paint.set([col.r*255,col.g*255,col.b*255,skin?128:k===1&&f.stripe?242:255],(i*8+k)*4);});});
  const colours=new T3.DataTexture(paint,8,rows,T3.RGBAFormat);colours.minFilter=colours.magFilter=T3.NearestFilter;colours.needsUpdate=true;
  src.children.forEach((o,k)=>{const who=list.filter(f=>f.set===k);if(!who.length)return;
    const g=o.geometry,C=g.attributes.color,J=g.attributes.skinIndex,S=g.attributes.skinWeight,count=g.attributes.position.count;g.computeVertexNormals();
    const info=new Float32Array(count*3);
    for(let i=0;i<count;i++){let head=0;for(let c=0;c<4;c++)head+=S.array[i*4+c]/255*[0,0,0,0,.45,1][Math.min(5,J.array[i*4+c])]*(J.array[i*4+c]<6);
      info.set([i,C.array[i*C.itemSize],head],i*3);}
    const geo=new T3.InstancedBufferGeometry();geo.setIndex(g.index);geo.setAttribute('position',g.attributes.position);geo.setAttribute('info',new T3.BufferAttribute(info,3));
    const mixer=new T3.InstancedBufferAttribute(new Float32Array(who.length*4),4).setUsage(T3.DynamicDrawUsage);
    geo.setAttribute('mixer',mixer);geo.setAttribute('row',new T3.InstancedBufferAttribute(new Float32Array(who.map(f=>f.i)),1));
    const mesh=new T3.InstancedMesh(geo,fanMaterial(fanBake(g,src.userData.poses,names),colours,count+1,names.length*2,rows),who.length);
    mesh.frustumCulled=false;mesh.name='Zuschauer '+k;group.add(mesh);FANS.sets.push({mesh,mixer,who});
    const m=new T3.Matrix4(),q=new T3.Quaternion(),s=new T3.Vector3();
    who.forEach((f,i)=>mesh.setMatrixAt(i,m.compose(V(f.x,f.y,f.z),q.setFromAxisAngle(UPV,f.rot),s.setScalar(f.scale))));});
  // Sitzbänke der Mannschaften
  const wood=neuMat(new T3.MeshStandardMaterial({color:0xf0a868}),'holz'),legs=neuMat(new T3.MeshStandardMaterial({color:0x27459c}),'matte');
  for(const side of [-1,1]){const zs=FAN_BENCH.z,mid=(zs[0]+zs[zs.length-1])/2,len=zs[zs.length-1]-zs[0]+.6;
    const box=(w,h,d,y,z,m)=>{const b=new T3.Mesh(new T3.BoxGeometry(w,h,d),m);b.position.copy(V(side*(FAN_BENCH.x+.03),y,z));group.add(b);};
    box(.34,.05,len,FANS.seat-.025,mid,wood);for(const s of [-1,1])box(.28,FANS.seat-.05,.06,(FANS.seat-.05)/2,mid+s*(len/2-.25),legs);}
  scene.add(group);fansTick(gclock,0);
}
// Ablauf einer Reaktion als Liste [Zeit, Haltung], dazwischen wird weich überblendet
function fanPlan(f,e){
  const own=e.winner===HTEAM,wave=G.wave>=e.at-.01&&G.wave<=e.at+.01,jitter=.06+(f.ph*.37%1)*.3;
  let how='';
  if(f.kind==='fan')how=own?(wave||f.keen>.42?'jump':'clap'):f.keen>.45?'cheerUp':'';
  else if(f.side<0)how=own?(f.kind==='coach'?'fist':'jump'):'cheerUp';
  else how=own?(f.kind==='coach'?'':'slump'):f.kind==='coach'||f.keen>.5?'clap':'jump';
  if(stillCam&&how==='jump')how='clap'; // weniger Bewegung eingestellt: sitzen bleiben
  if(!how)return null;
  const coach=f.kind==='coach',rest=coach?'stand':'sit',keys=[[jitter,rest]];let t=jitter;
  const to=(d,k)=>keys.push([t+=d,k]);
  if(how==='jump'){to(.2,'rise');to(.24,'up');for(let i=0,n=3+((f.ph*3)|0)%3;i<n;i++){to(.2,'up2');to(.2,'up');}to(.35,'rise');to(.35,rest);}
  else if(how==='slump'){to(.5,'slump');to(1.1,'slump');to(.7,rest);}
  else if(how==='fist'){to(.22,'fist');to(.16,'coachA');to(.16,'fist');to(.7,'fist');to(.4,rest);}
  else{const [a,b]=coach?['coachA','coachB']:['clapA','clapB'],beat=how==='clap'?.12:.17,n=how==='clap'?8:5;
    to(.28,a);for(let i=0;i<n;i++){to(beat,b);to(beat,a);}to(.4,rest);}
  return keys;
}
function fansTick(t,dt){
  if(!FANS.sets.length)return;
  FANS.group.visible=clubHallVisible; // die Arena hat ihr eigenes Publikum
  if(!clubHallVisible)return;
  if(FANS.event!==hallEvent){FANS.event=hallEvent;for(const f of FANS.list)f.keys=hallEvent&&fanPlan(f,hallEvent);}
  const ease=1-Math.exp(-dt*3.2),P=FANS.pose;
  for(const {mixer,who} of FANS.sets){who.forEach((f,i)=>{
      let a=f.kind==='coach'?P.stand:P.sit,b=f.kind==='coach'?P.coachA:P.sit2,m;
      const age=hallEvent?t-hallEvent.at:0,K=f.keys;
      // Grundhaltung: jeder etwas anders vorgebeugt, dazu ruhiges Atmen
      const calm=(f.kind==='coach'?.10:.15+.55*f.keen)+.05*Math.sin(t*(.9+.3*f.keen)+f.ph);
      if(K&&age<K[K.length-1][0]){
        if(age<K[0][0])m=calm*(1-smooth(age/K[0][0]));
        else{let j=1;while(K[j][0]<=age)j++;a=P[K[j-1][1]];b=P[K[j][1]];m=smooth((age-K[j-1][0])/(K[j][0]-K[j-1][0]));}
      }else m=calm*(K?smooth(clamp((age-K[K.length-1][0])/.6,0,1)):1);
      // Der Kopf folgt dem Ball, höchstens so weit, wie es im Sitzen bequem ist
      let d=Math.atan2(ball.x-f.x,-(ball.z-f.z))-f.rot;d=Math.atan2(Math.sin(d),Math.cos(d));
      f.yaw+=(clamp(d,-1.05,1.05)-f.yaw)*(dt?ease:1);
      mixer.setXYZW(i,a,b,m,f.yaw);});
    mixer.needsUpdate=true;}
}
if(FANS.want)Promise.all([clubLoader,hallReady]).then(([module])=>module&&new module.GLTFLoader().loadAsync('publikum.glb')).then(g=>{if(g)installFans(g);})
  .catch(e=>console.warn('publikum.glb nicht geladen, Halle ohne Zuschauer',e));
