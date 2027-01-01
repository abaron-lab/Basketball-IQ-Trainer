// Standard-Look: gemalter Zwei-Ton-Look wie in gezeichneten Erklärfilmen. Zwei Lichtstufen mit harter Schattenkante,
// keine Umrisse, kräftige Vereinsfarben (Weiß, Orange, Marineblau), Figur aus player_neu.glb (tools/blender_build_neu.py).
// Teil des Spiels: Alle Dateien in js/ sind normale Skripte (kein Build), Reihenfolge wie in index.html.

// Die früheren Darstellungen gibt es nur noch zum Vergleich: ?look=stil, ?look=comic, ?look=klassisch
const NEU=!/[?&]look=(stil|comic|klassisch)\b/i.test(location.search);
const PLAYER_GLB=NEU?'player_neu.glb':'player.glb';
// Gepackte Fassung (tools/pack_player.mjs) für die Übertragung; ohne Entpacker oder bei einem Fehler lädt js/rig.js das Original
const PLAYER_PACK=NEU?'player_neu.pack.glb':'';
// Der Sprungwurf aus der Aufnahme braucht etwas mehr Zeit zum Hochgehen als der alte Clip (Faktor auf die Spielzeit)
const SHOT_K=NEU?1.3:1;
// Auf dem Handy eine Spur größere Figuren: Die Breite des Halbfelds bestimmt dort den Maßstab.
const NEU_BIG=NEU&&Math.min(screen.width,screen.height)<500?1.1:1;
const NEU_COL={
  // Vereinsfarben Weiß, Orange und Marineblau (im Zwei-Ton-Stil etwas heller als #19274a, sonst wird der Schatten schwarz).
  // Petrol gehört nur Zone und Rand: Auf Marineblau wären die Gegner nicht zu erkennen.
  hall:0x9ccbd6,cream:'#fbf7ef',orange:'#ff6f14',navy:'#22366f',floor:'#e59a66',floorOut:'#1f7d8c',zone:'#2b8599',
  skin:[0x8f5f41,0xb57f55,0xcd9d74,0xdbb08a,0x5f3f2e,0xe6c3a2],
  hair:[0x1d1816,0x33241b,0x5a3f2c,0xb08d58,0x8f4b2a,0x141110],
  // Materialnamen aus vereinshalle.glb (Anfang genügt) → Farbe und Art der Fläche
  venue:[['Schieferblau',0xf0dfc2,'wand'],['Vereinsblau',0x27459c,'holz'],['Petrol',0x27459c,'matte'],['Vereinsorange',0xff8434,'holz'],
    ['Warmweiß',0xfaecd4,'wand'],['Betongrau',0xe6d3b4,'wand'],['Honigholz',0xf0a868,'holz'],['Kühlweiß',0xa9dfec,'glas']]
};
// Oberfläche: Marineblau aus css/app.css bleibt und wird etwas heller, knallige Töne leicht gedämpft; Formen und Abstände bleiben.
// Gelb, Lila und Türkis bleiben erkennbar, weil Texte sie nennen. Sonderregeln stehen in css/neu.css.
function neuTone(r,g,b){
  r/=255;g/=255;b/=255;const M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m;let l=(M+m)/2,s=d?d/(1-Math.abs(2*l-1)):0,h=0;
  if(d<.012)return null;
  h=M===r?((g-b)/d+6)%6:M===g?(b-r)/d+2:(r-g)/d+4;h*=60;
  if(h>192&&h<246){if(l<.36){h=223;s=Math.min(s,.58);l=l*1.16+.03;}else if(l>.66||s<.42){h=220;s*=.6;}else{h=188;s*=.62;l*=.86;}}
  else if(h>=246&&h<300){s*=.5;l=l*.94+.02;}
  else if(h>165&&h<=192){s*=.55;l*=.94;}
  else if(h>95&&h<=165){h=h*.55+138*.45-6;s*=.55;l*=.92;}
  else if(h>=36&&h<=58){h-=3;s*=.95;l*=.97;}
  else if(h<20||h>340){h=h>340?h+12:h+8;s*=.9;l*=.97;}
  else{s*=.88;l*=.97;}
  h=(h+360)%360;const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs(h/60%2-1)),o=l-c/2,q=[[c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x]][h/60|0];
  return q.map(v=>Math.round(255*clamp(v+o,0,1)));
}
function neuPaint(t){return t
  .replace(/rgba?\((\d+), ?(\d+), ?(\d+)/g,(a,r,g,b)=>{const q=neuTone(+r,+g,+b);return q?a.slice(0,a.indexOf('('))+'('+q.join(', '):a;})
  .replace(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi,(a,x)=>{if(x.length===3)x=[...x].map(c=>c+c).join('');const q=neuTone(...[0,2,4].map(i=>parseInt(x.slice(i,i+2),16)));return q?`rgb(${q})`:a;});}
if(NEU){
  document.documentElement.classList.add('neu');document.querySelector('meta[name="theme-color"]').content='#101c42';
  const walk=rules=>{for(const r of rules){if(r.cssRules&&!r.style)walk(r.cssRules);
    if(!r.style||/\.neu|tcard|pstrip|medal|\.sw\b/.test(r.selectorText||''))continue;
    for(const k of[...r.style]){const v=r.style.getPropertyValue(k);if(!/#|rgb/.test(v))continue;const n=/^--/.test(k)||!/^#/.test(v)?neuPaint(v):v;if(n!==v)r.style.setProperty(k,n,r.style.getPropertyPriority(k));}}};
  for(const s of document.styleSheets)if(/app\.css/.test(s.href||''))try{walk(s.cssRules);}catch(e){}
}
const NEU_NOISE=`
  float nh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`;
// Weiches Rauschen für den gemalten Boden und die Wände: aus einem kleinen Bild gelesen statt je Bildpunkt aus acht Sinuswerten
// berechnet (auf dem iPhone SE 2 spürbar). Die Karte glättet zwischen den Feldern, f*f*(3-2f) macht den Übergang weich.
const NEU_TEX=(()=>{const n=128,d=new Uint8Array(n*n*4),r=mulberry(4711);for(let i=0;i<n*n;i++){d[i*4]=d[i*4+1]=d[i*4+2]=r()*256;d[i*4+3]=255;}
  const t=new T3.DataTexture(d,n,n);t.wrapS=t.wrapT=T3.RepeatWrapping;t.minFilter=t.magFilter=T3.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;})();
const NEU_SOFT=`
  uniform sampler2D noiseT;
  float nn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return texture2D(noiseT,(i+f+.5)/128.).r;}`;
// Art: 'figur' (kräftige Schattenstufe), 'ding' (Korb, Ball), 'boden', sonst Halle (ruhiger, gemalt).
function neuShader(sh,art){
  const hall=!/figur|haut|gesicht|ding|boden/.test(art);
  sh.uniforms.noiseT={value:NEU_TEX};
  sh.vertexShader='varying vec3 nPos;varying vec3 nNor;\n'+sh.vertexShader
    .replace('#include <project_vertex>','#include <project_vertex>\nnPos=(modelMatrix*vec4(transformed,1.)).xyz;nNor=normalize(mat3(modelMatrix)*normal);');
  let f=sh.fragmentShader;
  // Umgebungsverdeckung aus dem grünen Farbkanal verschiebt die Schattenkante, statt die Farbe grau zu machen
  const kit=f.includes('diffuseColor.rgb*=vColor.g;');
  f=f.replace('diffuseColor.rgb*=vColor.g;','nAO=vColor.g;');
  f='varying vec3 nPos;varying vec3 nNor;float nAO=1.;\n'+NEU_NOISE+NEU_SOFT+'\n'+f
    .replace('#include <gradientmap_pars_fragment>','vec3 getGradientIrradiance(vec3 n,vec3 l){return vec3(smoothstep(-.04,.10,dot(n,l)));}')
    .replace('#include <lights_toon_fragment>','#include <lights_toon_fragment>\nmaterial.diffuseColor=vec3(1.);')
    .replace(/vec3 outgoingLight = [^;]+;/,`
      float lit=clamp(reflectedLight.directDiffuse.r,0.,1.);vec3 base=diffuseColor.rgb;vec3 outgoingLight;
      ${/figur|haut|gesicht|ding/.test(art)?`
      lit=smoothstep(.40,.60,lit)*${kit?'smoothstep(.36,.46,nAO)':'1.'};
      ${art==='gesicht'?`// Gesicht: Licht nach der Kopfform statt nach jeder Kante, sonst bleiben im Schatten helle Flecken an der Nase.
      // Unter dem Kinn läuft das aus, sonst ist am Hals die Naht zum Körper zu sehen.
      #if NUM_DIR_LIGHTS > 0
      lit*=mix(1.,smoothstep(-.06,.10,dot((viewMatrix*vec4(normalize(nPos-headC),0.)).xyz,directionalLights[0].direction)),smoothstep(-.125,-.075,nPos.y-headC.y));
      #endif
`:''}
      float up=.5+.5*nNor.y;
      // Haut im Schatten heller und wärmer: Von vorn liegen Gesichter meist im Schatten, die Mimik soll lesbar bleiben
      vec3 dark=base*${/haut|gesicht/.test(art)?'mix(vec3(.60,.47,.50),vec3(.74,.62,.63),up)':'mix(vec3(.47,.40,.56),vec3(.60,.53,.65),up)'};
      outgoingLight=mix(dark,base*mix(.95,1.03,up),lit);`:
      art==='boden'?`
      lit=smoothstep(.35,.65,lit);
      float brush=nn(vec2(nPos.x*.55+nPos.z*.18,nPos.z*.10))*.6+nn(vec2(nPos.x*2.3+nPos.z*.5,nPos.z*.35))*.4;
      base*=.90+.20*brush;
      // Tageslicht aus den Oberlichtern links: breite, weiche Bahnen
      float beam=smoothstep(.35,.95,sin((nPos.z+nPos.x*.55)*1.18)*.5+.5)*smoothstep(9.,-3.,nPos.x)*.16;
      outgoingLight=base*(1.+beam*lit)*mix(vec3(.64,.52,.60),vec3(1.),lit);`:`
      lit=smoothstep(.30,.70,lit);
      vec2 q=abs(nNor.x)>.5?nPos.zy:abs(nNor.y)>.5?nPos.xz:nPos.xy;
      float brush=nn(q*vec2(.35,1.1))*.6+nn(q*vec2(1.7,4.))*.4;
      ${art==='glas'?`
      vec2 cell=q/vec2(1.02,.72);float pick=nh(floor(cell));vec2 e=abs(fract(cell)-.5);
      base=mix(base*vec3(.72,.80,.80),base*vec3(1.22,1.20,1.10),floor(pick*4.)/3.);
      base*=.93+.14*smoothstep(-.4,.5,fract(cell.y)-.3*fract(cell.x));
      base=mix(base,vec3(.055,.075,.066),smoothstep(.465,.475,max(e.x,e.y)));
      outgoingLight=base;`:`
      // Orange Deckenbalken blasser: Hochkant füllen sie das halbe Bild und lenken sonst vom Feld ab
      base=mix(base,vec3(.66,.47,.31),smoothstep(5.6,6.6,nPos.y)*step(base.b,base.r)*.8);
      ${art==='holz'?'base*=.90+.22*nn(q*vec2(.8,14.));':'base*=.92+.16*brush;'}
      base*=mix(.80,1.,smoothstep(-.2,3.0,nPos.y))*mix(1.,.88,smoothstep(5.2,8.5,nPos.y));
      float corner=smoothstep(0.,3.2,10.6-abs(nPos.x));base*=mix(.90,1.,corner);
      outgoingLight=base*mix(vec3(.80,.76,.76),vec3(1.),lit)*(nNor.y>.6?1.14:1.);`}
      // Luftperspektive: Fernes wird heller, ruhiger und weniger bunt
      float far=smoothstep(10.,34.,length(nPos-cameraPosition));
      outgoingLight=mix(outgoingLight,vec3(.42,.52,.72),far*.26);`}
      outgoingLight+=totalEmissiveRadiance;`);
  sh.fragmentShader=f;
}
// Je Material-Objekt gemerkt, nicht je UUID: three.js bildet UUIDs aus Math.random, das Tests zurücksetzen.
const neuC=new WeakMap();
function neuMat(m,art){
  if(!m||!m.isMeshStandardMaterial)return m;
  art=m.userData.neu||art;const known=neuC.get(m)||{};if(known[art])return known[art];
  const t=new T3.MeshToonMaterial({map:m.map,emissiveMap:m.emissiveMap,alphaMap:m.alphaMap,transparent:m.transparent,alphaTest:m.alphaTest,side:m.side,depthWrite:m.depthWrite,vertexColors:m.vertexColors,fog:false});
  t.name=m.name;t.color=m.color;t.emissive=m.emissive;
  for(const k of['opacity','emissiveIntensity','visible'])Object.defineProperty(t,k,{get:()=>m[k],set:v=>{m[k]=v;},configurable:true});
  const own=m.onBeforeCompile,id=m.customProgramCacheKey!==T3.Material.prototype.customProgramCacheKey?m.customProgramCacheKey():'';
  t.onBeforeCompile=(sh,r)=>{own.call(m,sh,r);neuShader(sh,art);};
  t.customProgramCacheKey=()=>'neu:'+art+':'+id;
  known[art]=t;neuC.set(m,known);return t;
}
function neuify(o,art='ding'){
  o.traverse(x=>{if(!x.material)return;const a=x.isSkinnedMesh?'figur':art;x.material=Array.isArray(x.material)?x.material.map(m=>neuMat(m,a)):neuMat(x.material,a);});
  return o;
}
// Arena: kaltes Blau wird zum Marineblau des Vereins, Schriftbänder und Banner werden als Bild umgefärbt.
function neuArena(root){
  const hsl={},seen=new Set(),tint=c=>{c.getHSL(hsl);if(hsl.h>.52&&hsl.h<.74)c.setHSL(.62,Math.min(hsl.s,.56),hsl.l*.95);};
  const paint=t=>{const cv=t.userData.canvas||t.image;if(!cv?.getContext||seen.has(t))return;seen.add(t);
    const g=cv.getContext('2d'),d=g.getImageData(0,0,cv.width,cv.height),p=d.data;
    for(let i=0;i<p.length;i+=4){const r=p[i],gg=p[i+1],b=p[i+2];
      if(b>r*1.15&&b>gg*1.02&&r<150){const l=(r+gg+b)/3;p[i]=l*.58;p[i+1]=l*.88;p[i+2]=l*1.75;}
      else{p[i]=r*.93;p[i+1]=gg*.88;p[i+2]=b*.78;}}
    g.putImageData(d,0,0);t.needsUpdate=true;};
  root.traverse(o=>{for(const m of[o.material].flat()){if(!m||seen.has(m))continue;seen.add(m);if(m.color)tint(m.color);if(m.map)paint(m.map);}
    if(o.isSprite||o.material?.blending===T3.AdditiveBlending)o.visible=false;});
}
function neuHall(hall){
  hall.traverse(x=>{const m=x.material;if(!m)return;
    const e=NEU_COL.venue.find(([n])=>m.name.startsWith(n));if(!e)return;
    m.color.setHex(e[1]).convertSRGBToLinear();m.emissive.setHex(0);m.userData.neu=e[2];x.receiveShadow=false;x.castShadow=false;});
}
// Schatten folgen dem Geschehen: Halbfeld bleibt scharf (20×20 m), lange Pässe/Fastbreaks erweitern nahtlos ohne Abschneiden.
const NEU_SUN_OFF={x:-8.5,y:12.5,z:8};
const NEU_SUN_DIR=new T3.Vector3(NEU_SUN_OFF.x,NEU_SUN_OFF.y,NEU_SUN_OFF.z).normalize();
const NEU_SUN_EX=new T3.Vector3(0,1,0).cross(NEU_SUN_DIR).normalize();
const NEU_SUN_EY=new T3.Vector3().crossVectors(NEU_SUN_DIR,NEU_SUN_EX).normalize();
function neuSun(list,light){
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  const include=(px,pz)=>{if(px<minX)minX=px;if(px>maxX)maxX=px;if(pz<minZ)minZ=pz;if(pz>maxZ)maxZ=pz;};
  if(list)for(const p of list)include(p.x,p.z);
  const hasBall=typeof ball!=='undefined'&&typeof ballMesh!=='undefined'&&ballMesh&&ballMesh.visible;
  if(hasBall){
    include(ball.x,ball.z);
    // Projizierter Boden-Schattenpunkt des Balls entlang der Lichtrichtung (-8.5, 12.5, 8)
    const s=Math.max(0,ball.y)/NEU_SUN_OFF.y;
    include(ball.x-NEU_SUN_OFF.x*s,ball.z+NEU_SUN_OFF.z*s);
  }
  const hasPts=minX<=maxX;
  let cx=hasPts?(minX+maxX)*.5:0,cz=hasPts?(minZ+maxZ)*.5:0;
  let rawNeed=hasPts?Math.max((maxX-minX)*.5+2.2,(maxZ-minZ)*.5+2.2):0;
  if(hasPts){
    let maxUV=0;
    const fitUV=(gx,gy,gz)=>{
      const dx=gx-cx,dz=cz-gz;
      const u=Math.abs(dx*NEU_SUN_EX.x+dz*NEU_SUN_EX.z);
      const v=Math.abs(dx*NEU_SUN_EY.x+gy*NEU_SUN_EY.y+dz*NEU_SUN_EY.z);
      if(u>maxUV)maxUV=u;if(v>maxUV)maxUV=v;
    };
    if(list)for(const p of list){fitUV(p.x,0,p.z);fitUV(p.x,2+(p.jy||0),p.z);}
    if(hasBall)fitUV(ball.x,Math.max(0,ball.y),ball.z);
    rawNeed=Math.max(rawNeed,maxUV+1.2);
  }
  const sc=light.shadow.camera,cur=sc.right||10;
  let ext=cur;
  if(rawNeed>cur)ext=Math.min(18.5,Math.ceil(rawNeed));
  else if(cur>10&&rawNeed<cur-1.35)ext=Math.max(10,Math.ceil(rawNeed));
  const distScale=ext>12?ext/12:1;
  if(ext!==cur){
    sc.left=-ext;sc.right=ext;sc.top=ext;sc.bottom=-ext;
    sc.far=ext>12?Math.ceil(17.11*distScale+ext*1.4+4):40;
    sc.updateProjectionMatrix();
    light.shadow.needsUpdate=true;
  }
  const step=(2*ext)/light.shadow.mapSize.x*8;
  cx=Math.round(cx/step)*step;cz=Math.round(cz/step)*step; // in Rastern, sonst flimmern die Kanten
  light.target.position.set(cx,0,-cz);
  light.position.set(cx+NEU_SUN_OFF.x*distScale,NEU_SUN_OFF.y*distScale,-cz+NEU_SUN_OFF.z*distScale);
  light.target.updateMatrixWorld();
}
// Letzter Schritt: Farbraum, ganz leichte Vignette und Papierkorn
const NEU_FX={uniforms:{tDiffuse:{value:null},res:{value:new T3.Vector2(1,1)}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D tDiffuse;uniform vec2 res;varying vec2 vUv;${NEU_NOISE}
  vec3 px(vec2 o){return sqrt(max(texture2D(tDiffuse,vUv+o/res).rgb,0.));} // Wurzel statt genauer Umrechnung: fast gleich hell, viel billiger
  vec3 enc(vec3 q){vec3 c=q*q;return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
  float lu(vec3 c){return dot(c,vec3(.35,.5,.15));}
  void main(){vec3 c=px(vec2(0.));
    // Kantenglättung (FXAA) nach der Farbumrechnung: MSAA erfasst nur Umrisse, nicht die harten Farbkanten auf Trikot und Haut
    float a=lu(px(vec2(-1.,-1.))),b=lu(px(vec2(1.,-1.))),d0=lu(px(vec2(-1.,1.))),e=lu(px(vec2(1.,1.))),m=lu(c);
    float lo=min(m,min(min(a,b),min(d0,e))),hi=max(m,max(max(a,b),max(d0,e)));
    if(hi-lo>max(.035,hi*.09)){
      vec2 g=vec2((d0+e)-(a+b),(a+d0)-(b+e));
      g=clamp(g/(min(abs(g.x),abs(g.y))+max((a+b+d0+e)*.03125,.0078)),-2.,2.);
      vec3 s=.5*(px(g*(1./3.-.5))+px(g*(2./3.-.5))),w=s*.5+.25*(px(g*-.5)+px(g*.5));float l=lu(w);
      c=l<lo||l>hi?s:w;}
    c=enc(c);
    vec2 d=(vUv-.5)*vec2(1.,.9);c*=1.-.20*smoothstep(.22,.75,dot(d,d)*1.9);
    c+=(nh(floor(gl_FragCoord.xy*.5))-.5)*.012;gl_FragColor=vec4(clamp(c,0.,1.),1.);}`};
