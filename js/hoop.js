// Geplanter Flug und Vorschau verwenden dieselbe ruhende Ringebene.
const ringFrame={x:0,y:1,z:0,r:.234,tube:.009};
function rimFrame(){return ringFrame;}
// Glasscheibe in Spielkoordinaten, relativ zur Ringmitte (1,80 × 1,05 m).
function boardImpact(s,dx,dy,dz){
  if(!dz)return 1;
  const front=dz>0, plane=front?.36-BALL_RADIUS:.39+BALL_RADIUS;
  const t=(plane-s.z)/dz;
  if(t<0||t>=1)return 1;
  const x=s.x+dx*t,y=s.y+dy*t;
  return Math.abs(x)<=.90&&y>=-.15&&y<=.90?t:1;
}
// Conservative advancement along the chord. The distance to the expanded torus
// is a lower bound on travel to impact, including grazing and high-speed shots.
function moveAtRim(s,h,g,r){
  let hits=0;
  s.lastImpact=0;s.lastBoardImp=0;
  for(let impact=0;impact<4&&h>1e-8;impact++){
    const dx=s.vx*h,dy=(s.vy-.5*g*h)*h,dz=s.vz*h;
    const board=boardImpact(s,dx,dy,dz);
    let u=0;
    if(Math.min(s.y,s.y+dy)>.16||Math.max(s.y,s.y+dy)<-.16||
        Math.hypot(s.x,s.z)>.4+Math.hypot(dx,dz))u=1;
    const length=Math.hypot(dx,dy,dz);
    while(u<board){
      const x=s.x+dx*u,y=s.y+dy*u,z=s.z+dz*u;
      const axial=x*r.x+y*r.y+z*r.z,px=x-axial*r.x,py=y-axial*r.y,pz=z-axial*r.z;
      const radius=Math.hypot(px,py,pz),dist=Math.hypot(radius-r.r,axial);
      const gap=dist-r.tube-BALL_RADIUS;
      if(gap>.00003){u=Math.min(1,u+gap/(length||1));continue;}
      const k=1-r.r/(radius||1),nx=(px*k+axial*r.x)/dist,ny=(py*k+axial*r.y)/dist,nz=(pz*k+axial*r.z)/dist;
      const separation=.00012-gap;
      s.x=x+nx*separation;s.y=y+ny*separation;s.z=z+nz*separation;
      s.vy-=g*h*u;
      const vn=s.vx*nx+s.vy*ny+s.vz*nz;
      if(vn<0){
        // Restitution normal to the steel and Coulomb-limited tangential friction.
        const tx=s.vx-vn*nx,ty=s.vy-vn*ny,tz=s.vz-vn*nz;
        const retain=Math.max(0,1+.28*1.65*vn/(Math.hypot(tx,ty,tz)||1));
        s.vx=retain*tx-.65*vn*nx;s.vy=retain*ty-.65*vn*ny;s.vz=retain*tz-.65*vn*nz;
        if(vn<-.09){hits++;s.lastImpact=Math.max(s.lastImpact,-vn);}
      }
      h*=1-u;
      break;
    }
    if(board<1&&u>=board){
      s.x+=dx*board;s.y+=dy*board;s.z+=dz*board-Math.sign(dz)*.0001;
      s.lastBoardImp=Math.max(s.lastBoardImp,Math.abs(s.vz));
      s.vy=(s.vy-g*h*board)*.9;s.vx*=.9;s.vz*=-.48;
      s.boards=(s.boards||0)+1;h*=1-board;continue;
    }
    if(u>=1){s.x+=dx;s.y+=dy;s.z+=dz;s.vy-=g*h;break;}
  }
  return hits;
}
function stepShot(s,dt,r){
  const before=s.y;
  const hits=moveAtRim(s,dt,s.hits?BALLF.g:s.gravity,r);
  s.hits+=hits;s.time+=dt;
  if(hits&&s.vy>.8){
    s.bouncedUp=true;
    if(s.bank)s.vy=Math.min(s.vy,2.8); // Gesteuerter Ring-Ein: Scheitel höchstens 40 cm über Kontakt.
  }
  if(before>=0&&s.y<=0)s.inside=Math.hypot(s.x,s.z)<r.r-r.tube;
  // Erst wenn die ganze Kugel unter dem Rohr ist, steht der Treffer fest.
  if(s.y<-(BALL_RADIUS+r.tube+.02)&&s.vy<0)return s.inside?'score':'miss';
  return '';
}
function shotLaunch(target,d,h){
  return {x:ball.x,y:ball.y-rimHeight(),z:ball.z,vx:(target.x-ball.x)/d,
    vy:(rimHeight()-ball.y+4*h)/d,vz:(target.z-ball.z)/d,
    gravity:8*h/(d*d),time:0,hits:0,inside:false};
}
function forecast(s){
  const trial={...s};
  for(let i=0;i<960;i++){
    const result=stepShot(trial,1/240,ringFrame);
    if(result)return {result,hits:trial.hits,boards:trial.boards,bounced:trial.bouncedUp,time:trial.time};
  }
  return {};
}
function chooseShot(f,make,bank){
  const distance=Math.hypot(ball.x,ball.z),ux=distance?-ball.x/distance:0,uz=distance?-ball.z/distance:1;
  const launch=(offset,height=f.h)=>shotLaunch({x:offset*ux,z:offset*uz},f.d,height);
  // Beim Brettleger den Weg nach dem Glas mit dem Rücksprungfaktor aus
  // moveAtRim spiegeln. Nur Bahnen übernehmen, die das Brett wirklich berühren.
  if(f.layup&&bank&&ball.z<0){
    const glass=.36-BALL_RADIUS,side=Math.sign(ball.x)||1;
    let best=null,bestScore=Infinity;
    for(const h of [f.h,.32,.44,.58]){
      for(const depth of [.9,.78,1.05,.65,.55,1.18]){
        const shot=shotLaunch({x:side*(make?-.025:.24),z:glass*(1+depth/.48)},f.d,h);
        const trial=forecast(shot);
        if(trial.boards&&trial.result===(make?'score':'miss')&&(make||trial.hits)){
          shot.expectedTime=trial.time;
          if(!make)return shot;
          const score=trial.hits*10+trial.time;
          if(score<bestScore){bestScore=score;best=shot;if(trial.hits===0&&trial.time<f.d+.5)return best;}
        }
      }
    }
    if(best)return best;
  }
  if(!make&&f.spread){
    for(const offset of [-.25,-.28,-.31,-.34]){
      const shot=shotLaunch({x:offset*ux+f.spread*uz,z:offset*uz-f.spread*ux},f.d,f.h);
      const trial=forecast(shot);
      if(trial.result==='miss'&&trial.hits){shot.expectedTime=trial.time;return shot;}
    }
  }
  if(!make){
    for(const offset of [-.29,-.32,-.35,-.38,-.41]){
      const shot=launch(offset),trial=forecast(shot);
      if(trial.result==='miss'&&trial.hits){shot.expectedTime=trial.time;return shot;}
    }
    return launch(-.48);
  }
  if(bank){
    for(let i=0;i<=100;i++){
      const shot=launch(.19+i*.002);shot.bank=true;
      const trial=forecast(shot);
      if(trial.result==='score'&&trial.bounced){shot.expectedTime=trial.time;return shot;}
    }
  }
  // Ein flacher Korbleger braucht bei großer seitlicher Reichweite mehr Höhe.
  for(const height of [f.h,Math.max(f.h,.6),Math.max(f.h,1+distance*.22)]){
    const shot=launch(0,height),trial=forecast(shot);
    if(trial.result==='score'){shot.expectedTime=trial.time;return shot;}
  }
  return launch(0,1.3+distance*.55);
}
// Nur zur Korrektur einer abweichenden Bahn: erst über das Rohr heben,
// dort nach innen bzw. außen führen und anschließend mit leichtem Versatz fallen lassen.
function guideShot(s,make){
  const radius=Math.hypot(s.x,s.z),target=make?.04:.46;
  const safe=make?radius<.055:radius>.405;
  if(!make&&radius>=target){
    // Bereits außerhalb des Rings: natürliche Abprall-Geschwindigkeit beibehalten, nie zum Ring zurückreißen.
    s.vy=Math.min(-.9,s.vy);
    return;
  }
  if(s.y>.19||safe){
    const ux=radius>1e-4?s.x/radius:1,uz=radius>1e-4?s.z/radius:0;
    const dx=ux*target-s.x,dz=uz*target-s.z;
    const len=Math.hypot(dx,dz),spd=Math.min(3.5,len*15);
    s.vx=len?dx/len*spd:0;s.vz=len?dz/len*spd:0;
  }else{s.vx=0;s.vz=0;}
  s.vy=safe?Math.min(make?-1.2:-.9,s.vy):Math.max(.4,(.25-s.y)*12);
}
// Alle Koordinaten im Ringraum (Y nach oben). Die 12 Aufhängungen erben rimG.
class CordNet {
  constructor(mesh,grid){
    this.mesh=mesh;
    this.rest=grid.nodes.map(v=>new T3.Vector3(...v));
    this.p=this.rest.map(v=>v.clone());
    this.prev=this.rest.map(v=>v.clone());
    this.drawA=new T3.Vector3();this.drawB=new T3.Vector3();this.ahead=0;
    this.free=this.p.map(()=>1);
    grid.fixed.forEach(i=>this.free[i]=0);
    this.edges=grid.edges;
    this.ballPos=new T3.Vector3();
    this.lastBall=new T3.Vector3();
    this.center=new T3.Vector3();
    this.delta=new T3.Vector3();
    this.direction=new T3.Vector3();
    this.ballTravel=new T3.Vector3();
    this.predicted=new T3.Vector3();
    this.friction=new T3.Vector3();
    this.offset=new T3.Vector3();
    this.rotation=new T3.Quaternion();
    this.rimInverse=new T3.Quaternion();
    const g=mesh.geometry,attrs=g.attributes;
    this.orig=g.attributes.position.clone();
    this.normals=g.attributes.normal.clone();
    this.groups=[];
    const segments=new Map();
    for(let i=0;i<this.orig.count;i++){
      const a=attrs._nodea.getX(i),b=attrs._nodeb.getX(i),t=attrs._t.getX(i);
      const key=a*this.p.length+b;
      if(!segments.has(key)){
        const segment={a,b,axis:this.direction.subVectors(this.rest[b],this.rest[a]).clone().normalize(),vertices:[]};
        segments.set(key,segment);this.groups.push(segment);
      }
      this.orig.setXYZ(i,this.orig.getX(i)-lerp(this.rest[a].x,this.rest[b].x,t),
        this.orig.getY(i)-lerp(this.rest[a].y,this.rest[b].y,t),this.orig.getZ(i)-lerp(this.rest[a].z,this.rest[b].z,t));
      segments.get(key).vertices.push(i);
    }
    attrs.position.setUsage(T3.DynamicDrawUsage);attrs.normal.setUsage(T3.DynamicDrawUsage);
    mesh.frustumCulled=false;
    this.elapsed=0;this.quiet=2;this.contact=0;
    this.frames=0;this.totalMs=0;this.lastMs=0;
  }
  kick(vx,vz,lift){
    this.quiet=0;
    for(let i=0;i<this.p.length;i++)if(this.free[i]){
      const weight=-this.rest[i].y/120;
      this.prev[i].x-=weight*vx;this.prev[i].z-=weight*vz;this.prev[i].y+=weight*lift;
    }
  }
  step(h,iterations,near,coupled){
    const p=this.p,prev=this.prev,rest=this.rest,d=this.delta;
    const recover=smooth(clamp((this.quiet-.45)/.85,0,1));
    for(let i=0;i<p.length;i++)if(this.free[i]){
      const point=p[i];
      d.subVectors(point,prev[i]).multiplyScalar(.982);
      prev[i].copy(point);
      d.addScaledVector(this.direction.subVectors(rest[i],point),(54+recover*150)*h*h);
      d.y-=9.81*h*h*(1-recover);
      point.add(d);
    }
    let pressure=0;
    // Inverse Masse des Balls relativ zu einem beweglichen Seilknoten.
    const ballInv=coupled ? .11 : 0;
    for(let k=0;k<iterations;k++){
      for(let j=0;j<this.edges.length;j++){
        const edge=this.edges[k%2?this.edges.length-1-j:j],a=edge[0],b=edge[1],A=p[a],B=p[b];
        d.subVectors(B,A);
        const length2=d.lengthSq(),limit=edge[2]*1.012;
        if(length2>limit*limit){
          const correction=(1-limit/Math.sqrt(length2))/(this.free[a]+this.free[b]);
          A.addScaledVector(d,correction*this.free[a]);B.addScaledVector(d,-correction*this.free[b]);
        }
        // Closest point of the entire cord protects gaps between widely spaced knots.
        if(near){
          d.subVectors(B,A);
          const n=this.offset.subVectors(this.center,A);
          const t=clamp(n.dot(d)/(d.lengthSq()||1),0,1);
          n.multiplyScalar(-1).addScaledVector(d,t);
          const r=BALL_RADIUS+.006,dist2=n.lengthSq();
          if(dist2>=r*r||dist2<1e-14)continue;
          const wa=(1-t)*this.free[a],wb=t*this.free[b],weight=wa*(1-t)+wb*t;
          if(weight<.02)continue;
          const distance=Math.sqrt(dist2),depth=r-distance;
          n.multiplyScalar(1/distance);
          const correction=Math.min(.025,depth/(weight+ballInv));
          A.addScaledVector(n,wa*correction);B.addScaledVector(n,wb*correction);
          if(coupled){
            this.center.addScaledVector(n,-ballInv*correction);
            // Reibung zieht die Schnur in Fallrichtung mit. Beim Austritt trägt
            // ihre Verlet-Geschwindigkeit die untere Öffnung weiter nach unten.
            const drag=this.friction.copy(this.ballTravel);
            drag.addScaledVector(this.direction.subVectors(A,prev[a]),t-1);
            drag.addScaledVector(this.direction.subVectors(B,prev[b]),-t);
            drag.addScaledVector(n,-drag.dot(n));
            drag.clampLength(0,.52*correction);
            A.addScaledVector(drag,wa);B.addScaledVector(drag,wb);
            this.center.addScaledVector(drag,-ballInv);
          }
          pressure+=depth;
        }
      }
    }
    return pressure;
  }
  deform(){
    const attrs=this.mesh.geometry.attributes,v=this.offset;
    for(const segment of this.groups){
      const {a,b,axis,vertices}=segment,k=this.ahead||0,
        A=this.drawA.copy(this.p[a]).lerp(this.prev[a],-k),B=this.drawB.copy(this.p[b]).lerp(this.prev[b],-k);
      if(a!==b)this.rotation.setFromUnitVectors(axis,this.direction.subVectors(B,A).normalize());
      for(const i of vertices){
        const t=attrs._t.getX(i);
        v.fromBufferAttribute(this.orig,i);
        if(a!==b)v.applyQuaternion(this.rotation);
        attrs.position.setXYZ(i,v.x+lerp(A.x,B.x,t),v.y+lerp(A.y,B.y,t),v.z+lerp(A.z,B.z,t));
        if(a!==b){
          v.fromBufferAttribute(this.normals,i).applyQuaternion(this.rotation);
          attrs.normal.setXYZ(i,v.x,v.y,v.z);
        }
      }
    }
    attrs.position.needsUpdate=attrs.normal.needsUpdate=true;
  }
  update(dt){
    if(dt<=0)return;
    const by=ball.y-rimHeight();
    const near=!!ball.free?.inNet||by<.18&&by>-.68&&ball.x*ball.x+ball.z*ball.z<.39*.39;
    if(!near&&this.quiet>=1.6){this.contact=0;return;}
    const start=performance.now(),h=1/120;
    const rimDy=rimG.position.y-RIM_BASE_Y,rimDz=rimG.position.z;
    this.ballPos.set(ball.x,by-rimDy,-ball.z-rimDz).applyQuaternion(this.rimInverse.copy(rimG.quaternion).invert());
    if(this.quiet>=1.6)this.lastBall.copy(this.ballPos);
    this.quiet=near?0:this.quiet+dt;
    this.elapsed+=dt;
    let steps=0,pressure=0;
    const dropping=ball.free?.inNet;
    while(this.elapsed+1e-10>=h){
      this.elapsed-=h;
      this.center.lerpVectors(this.lastBall,this.ballPos,clamp(1-this.elapsed/dt,0,1));
      const f=ball.free;
      const coupled=f?.inNet&&!(f.netDelay>0);
      if(f?.netDelay>0)f.netDelay=Math.max(0,f.netDelay-h);
      if(coupled){
        if(f.flight){
          const flight=f.flight;
          flight.netAge=(flight.netAge||0)+h;flight.motion.time+=h;
          const releaseCutoff=Math.max((flight.firstHit??flight.d)+1.5,(flight.expectedTime||flight.d)+.85);
          if(flight.netAge>=.6||flight.motion.time>=releaseCutoff){
            releaseShot(flight);break;
          }
        }
        if(f.entry){
          const s=f.entry.motion;
          s.x=ball.x;s.y=ball.y-rimHeight();s.z=ball.z;
          s.vx=f.vx;s.vy=f.vy;s.vz=f.vz;
          const b0=s.boards||0,preVz=s.vz;
          const hits=moveAtRim(s,h,BALLF.g,rimFrame());
          if((s.boards||0)>b0)sfx.board?.(clamp((s.lastBoardImp||Math.abs(preVz))/5.5,.3,1));
          if(hits){
            const imp=s.lastImpact||Math.hypot(f.vx,f.vy,f.vz)*.65;
            f.entry.firstHit??=s.time;s.hits+=hits;
            sfx.rim(clamp((imp-.1)/4.5,.28,1));rimHit(imp);
          }
          ball.x=s.x;ball.y=s.y+rimHeight();ball.z=s.z;
          f.vx=s.vx;f.vy=s.vy;f.vz=s.vz;
        }else{
          ball.x+=f.vx*h;ball.z+=f.vz*h;
          f.vy-=BALLF.g*h;ball.y+=f.vy*h;
        }
        ball.spin-=11*h;
        this.ballTravel.set(f.vx*h,f.vy*h,-f.vz*h).applyQuaternion(this.rimInverse);
        this.center.set(ball.x,ball.y-rimHeight()-rimDy,-ball.z-rimDz).applyQuaternion(this.rimInverse);
        this.predicted.copy(this.center);
      }else if(dropping&&f&&!f.inNet){
        bounceBall(f,h);
        this.center.set(ball.x,ball.y-rimHeight()-rimDy,-ball.z-rimDz).applyQuaternion(this.rimInverse);
      }
      const load=this.step(h,(LITE||!FX.on)?5:8,near,coupled);
      pressure+=load;
      if(coupled){
        const correction=this.delta.subVectors(this.center,this.predicted).applyQuaternion(rimG.quaternion);
        ball.x+=correction.x;ball.y+=correction.y;ball.z-=correction.z;
        f.vx+=correction.x/h;f.vy+=correction.y/h;f.vz-=correction.z/h;
        // Die gegenüberliegende Netzwand nimmt seitlichen Schwung auf.
        // Der Druck am Seil bestimmt die Dämpfung auch beim schrägen Einwurf.
        const lateral=Math.exp(-Math.min(load,.16)*8);
        f.vx*=lateral;f.vz*=lateral;
        const hspd=Math.hypot(f.vx,f.vz);
        if(hspd>6.5){const sc=6.5/hspd;f.vx*=sc;f.vz*=sc;}
        if(f.entry){
          const flight=f.entry,s=flight.motion;
          if(ball.y>rimHeight()&&f.vy>0){
            Object.assign(s,{x:ball.x,y:ball.y-rimHeight(),z:ball.z,vx:f.vx,vy:f.vy,vz:f.vz,inside:false});
            ball.fl=flight;ball.free=null;
          }else if(ball.y<rimHeight()-BALL_RADIUS-.025){
            f.entry=null;flight.scored=true;score();
          }
        }
        if(ball.y<rimHeight()-.46-BALL_RADIUS){
          f.inNet=false;
          if(f.flight){f.afterScore=null;finishShot(f.flight);}
        }
      }
      steps++;
    }
    this.lastBall.copy(this.ballPos);
    if(steps)this.contact=pressure/steps;
    if(this.quiet>=1.6){
      this.p.forEach((v,i)=>{v.copy(this.rest[i]);this.prev[i].copy(v);});this.elapsed=0;
    }
    // Wie beim Ballflug: Netz und Ball im Netz um den Rest bis zum nächsten Schritt weiterschieben.
    this.ahead=this.elapsed/h;
    const f=ball.free;
    if(f&&(f.inNet||dropping)&&ball.fl==null)ball.vis={x:f.vx*this.elapsed,y:f.vy*this.elapsed,z:f.vz*this.elapsed};
    this.deform();
    this.lastMs=performance.now()-start;this.totalMs+=this.lastMs;this.frames++;
  }
}

// Entfernt die alte, starr mit dem Ring verschmolzene Platte/Flansch (z < -0,245) aus hoop.glb,
// damit Ring + 12 Netz-Ösen erhalten bleiben und die neue Breakaway-Halterung bündig am Scharnier sitzt.
function stripOldRimBracket(rimGroup){
  rimGroup.traverse(o=>{
    if(!o.isMesh||!o.geometry)return;
    const g=o.geometry,pos=g.attributes.position,idx=g.index;
    if(!pos||!idx)return;
    const arr=idx.array,keep=[];
    for(let i=0;i<arr.length;i+=3){
      const a=arr[i],b=arr[i+1],c=arr[i+2];
      const za=pos.getZ(a),zb=pos.getZ(b),zc=pos.getZ(c);
      if(Math.min(za,zb,zc)<-.245)continue;
      // Vorderseite des alten Flanschs bei z = -0,230 innerhalb |x| <= 0,072 ebenfalls entfernen
      if(Math.abs(za+.23)<.002&&Math.abs(zb+.23)<.002&&Math.abs(zc+.23)<.002&&
          Math.max(Math.abs(pos.getX(a)),Math.abs(pos.getX(b)),Math.abs(pos.getX(c)))<.075)continue;
      keep.push(a,b,c);
    }
    if(keep.length&&keep.length<arr.length){
      const g2=g.clone();g2.setIndex(keep);o.geometry=g2;
    }
  });
}

async function loadHoopKit(loader){
  try{
    const [basketball,hoop,net,grid]=await Promise.all([
      ...['ball','hoop','net'].map(n=>loader.loadAsync(n+'.glb')),
      fetch('net_nodes.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json();})
    ]);
    const model=basketball.scene.getObjectByName('Basketball'),mesh=net.scene.getObjectByName('Netz');
    const parts=['rim','board','arm'].map(n=>hoop.scene.getObjectByName(n));
    if(!model?.isMesh||!mesh?.isMesh||parts.some(o=>!o))throw Error('Modellknoten fehlen');
    const sim=new CordNet(mesh,grid);
    if(NEU){model.material.normalMap=null;model.material.color.setHex(0xffc27a);
      hoop.scene.traverse(o=>{const m=o.material;if(!m)return;const c={pad:0x22366f,metal:0x34466b,frame:0xefe6d3,rim:0xe8762c}[m.name];if(c!==undefined)m.color.setHex(c).convertSRGBToLinear();});
    }else if(SPORT){
      model.material.color.multiply(new T3.Color(0xffe5d0));
      model.material.roughness=.57;
      model.material.envMapIntensity=.55;
    }
    // Glas & Rahmenleisten bereinigen: kein 8-mm-Schweben vor der Scheibe und kein milchiges Überdecken von Ring/Zielfeld
    let rimMat=null,steelMat=null;
    hoop.scene.traverse(o=>{
      if(!o.isMesh||!o.material)return;
      if(o.material.name==='rim')rimMat=o.material;
      if(o.material.name==='metal')steelMat=o.material;
      if(o.material.name==='glass'){
        o.material.depthWrite=false;
        o.material.opacity=NEU?.15:.20;
        o.renderOrder=1;
      }
      if(o.name==='Längsleiste002')o.position.z-=.008;
      if(o.name==='Längsleiste')o.position.z-=.002;
    });
    stripOldRimBracket(parts[0]);
    const boltMat=new T3.MeshStandardMaterial({color:NEU?0x1f2840:0x363e4e,roughness:.4,metalness:.55});
    // Beweglicher Ring-Hals (kippt mit dem Ring sauber um den Scharnierbolzen bei z = -RIM_HINGE_Z)
    const neckMat=rimMat||new T3.MeshStandardMaterial({color:0xe8762c,roughness:.45});
    const neck=new T3.Group();neck.name='RimNeck';parts[0].add(neck);
    const web=new T3.Mesh(new T3.BoxGeometry(.112,.024,.044),neckMat);web.position.set(0,-.004,-.250);neck.add(web);
    for(const sx of[-.056,.056]){
      const guss=new T3.Mesh(new T3.BoxGeometry(.012,.026,.042),neckMat);
      guss.position.set(sx,-.008,-.250);neck.add(guss);
    }
    bakeParts(neck);
    toonify(basketball.scene);toonify(hoop.scene);toonify(net.scene);
    mesh.material.emissive.setHex(0x60605c);
    // Erst umschalten, wenn alle Modelle und die Knotenbelegung bereit sind.
    basketMount.children.slice().forEach(o=>{if(o!==rimG)basketMount.remove(o);});
    rimG.clear();
    parts[0].position.set(0,0,0);
    rimG.add(parts[0],mesh);basketMount.add(parts[1],parts[2]);
    // Feste FIBA-Montageplatte + Breakaway-Federgehäuse + rückseitiger Stahl-H-Rahmen (schließt 10-mm-Luftspalt!)
    const hwSteel=steelMat?toonify(new T3.Mesh(new T3.BufferGeometry(),steelMat)).material:new T3.MeshStandardMaterial({color:0x28324a,roughness:.5});
    const hwRim=rimMat?toonify(new T3.Mesh(new T3.BufferGeometry(),rimMat)).material:neckMat;
    const hwBolt=toonify(new T3.Mesh(new T3.BufferGeometry(),boltMat)).material;
    addHoopHardware(basketMount,hwRim,hwSteel,hwBolt);
    parts.forEach(group=>group.traverse(o=>{if(o.isMesh&&!o.material.transparent)o.castShadow=true;}));
    ballMesh.geometry=model.geometry;ballMesh.material=model.material;ballMesh.scale.setScalar(BALL_RADIUS);
    sim.deform();buildFarHoop();
    cordNet=sim;warmGL();
  }catch(e){console.warn('Ersatzmodelle für Ball, Korb und Netz werden verwendet.',e);}
}
