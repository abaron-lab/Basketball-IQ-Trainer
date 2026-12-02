// Alle Koordinaten im Ringraum (Y nach oben). Die 12 Aufhängungen erben rimG.
class CordNet {
  constructor(mesh,grid){
    this.mesh=mesh;
    this.rest=grid.nodes.map(v=>new T3.Vector3(...v));
    this.p=this.rest.map(v=>v.clone());
    this.prev=this.rest.map(v=>v.clone());
    this.free=this.p.map(()=>1);
    grid.fixed.forEach(i=>this.free[i]=0);
    this.edges=grid.edges;
    this.ballPos=new T3.Vector3();
    this.lastBall=new T3.Vector3();
    this.center=new T3.Vector3();
    this.delta=new T3.Vector3();
    this.direction=new T3.Vector3();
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
  step(h,iterations,near){
    const p=this.p,prev=this.prev,rest=this.rest,d=this.delta;
    const recover=smooth(clamp((this.quiet-.45)/.85,0,1));
    for(let i=0;i<p.length;i++)if(this.free[i]){
      const point=p[i];
      d.subVectors(point,prev[i]).multiplyScalar(.962);
      prev[i].copy(point);
      d.addScaledVector(this.direction.subVectors(rest[i],point),(160+recover*240)*h*h);
      d.y-=9.81*h*h*(1-recover);
      point.add(d);
    }
    let pressure=0;
    for(let k=0;k<iterations;k++){
      for(let j=0;j<this.edges.length;j++){
        const edge=this.edges[j],a=edge[0],b=edge[1],A=p[a],B=p[b];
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
          const r=BALL_RADIUS+.0025,dist2=n.lengthSq();
          if(dist2>=r*r||dist2<1e-14)continue;
          const wa=(1-t)*this.free[a],wb=t*this.free[b],weight=wa*(1-t)+wb*t;
          if(weight<.02)continue;
          const distance=Math.sqrt(dist2),depth=r-distance;
          n.multiplyScalar(depth/(distance*weight));
          A.addScaledVector(n,wa);B.addScaledVector(n,wb);
          pressure+=depth;
        }
      }
    }
    return pressure;
  }
  deform(){
    const attrs=this.mesh.geometry.attributes,v=this.offset;
    for(const segment of this.groups){
      const {a,b,axis,vertices}=segment,A=this.p[a],B=this.p[b];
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
    const near=by<.18&&by>-.68&&ball.x*ball.x+ball.z*ball.z<.39*.39;
    if(!near&&this.quiet>=1.6){this.contact=0;return;}
    const start=performance.now(),h=1/120;
    this.ballPos.set(ball.x,by,-ball.z).applyQuaternion(this.rimInverse.copy(rimG.quaternion).invert());
    if(this.quiet>=1.6)this.lastBall.copy(this.ballPos);
    this.quiet=near?0:this.quiet+dt;
    this.elapsed+=dt;
    let steps=0,pressure=0;
    const dropping=ball.free?.inNet;
    while(this.elapsed+1e-10>=h){
      this.elapsed-=h;
      this.center.lerpVectors(this.lastBall,this.ballPos,clamp(1-this.elapsed/dt,0,1));
      const f=ball.free;
      if(f?.inNet){
        f.vy-=BALLF.g*h;ball.y+=f.vy*h;ball.spin-=11*h;
        this.center.set(ball.x,ball.y-rimHeight(),-ball.z).applyQuaternion(this.rimInverse);
      }else if(dropping&&f){
        bounceBall(f,h);
        this.center.set(ball.x,ball.y-rimHeight(),-ball.z).applyQuaternion(this.rimInverse);
      }
      const load=this.step(h,(LITE||!FX.on)?4:6,near);
      pressure+=load;
      if(f?.inNet){
        // Aufwärtsimpuls nur solange die Schnüre tatsächlich weggedrückt werden.
        if(load>0)f.vy=Math.min(-.65,f.vy+Math.min(62*h,load*4));
        if(ball.y<rimHeight()-.46-BALL_RADIUS){
          f.inNet=false;f.vx=rand(-.65,.65);f.vz=-1.65;
        }
      }
      steps++;
    }
    this.lastBall.copy(this.ballPos);
    if(steps)this.contact=pressure/steps;
    if(this.quiet>=1.6){
      this.p.forEach((v,i)=>{v.copy(this.rest[i]);this.prev[i].copy(v);});this.elapsed=0;
    }
    if(steps||this.quiet>=1.6)this.deform();
    this.lastMs=performance.now()-start;this.totalMs+=this.lastMs;this.frames++;
  }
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
    toonify(basketball.scene);toonify(hoop.scene);toonify(net.scene);
    mesh.material.emissive.setHex(0x60605c);
    // Erst umschalten, wenn alle Modelle und die Knotenbelegung bereit sind.
    basketMount.children.slice().forEach(o=>{if(o!==rimG)basketMount.remove(o);});
    rimG.clear();
    parts[0].position.set(0,0,0);
    rimG.add(parts[0],mesh);basketMount.add(parts[1],parts[2]);
    parts.forEach(group=>group.traverse(o=>{if(o.isMesh&&!o.material.transparent)o.castShadow=true;}));
    ballMesh.geometry=model.geometry;ballMesh.material=model.material;ballMesh.scale.setScalar(BALL_RADIUS);
    cordNet=sim;warmGL();
  }catch(e){console.warn('Ersatzmodelle für Ball, Korb und Netz werden verwendet.',e);}
}
