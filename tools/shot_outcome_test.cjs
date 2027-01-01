// node tools/shot_outcome_test.cjs (three r149 im Verzeichnis package)
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const grid = JSON.parse(fs.readFileSync('net_nodes.json'));
const context = vm.createContext({grid, assert, performance, console});
const read = file => fs.readFileSync(file, 'utf8');
vm.runInContext(read(process.env.THREE || 'package/build/three.min.js'),context);
const state=read('js/state.js');
vm.runInContext(read('js/rig.js').match(/const BALL_RADIUS=[^;]+;/)[0],context);
vm.runInContext(state.match(/const BALLF=[^;]+;/)[0],context);
vm.runInContext(`
const T3=THREE,ball={spinAxis:new THREE.Vector3(1,0,0)},players=[],G={phase:'outcome',slowT:0};
const RIM_BASE_Y=3.05,rimG=new T3.Group();rimG.position.y=RIM_BASE_Y;
const sfx={rim(){},bounce(){}},FX={on:true},LITE=false;
let height, scores, calls, verdict,cordNet;
function rimHeight(){return height;}
function score(){scores++;}
function rimHit(){rimG.rotation.x=.07;}
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b)),smooth=v=>v*v*(3-2*v),lerp=(a,b,t)=>a+(b-a)*t;
`, context);
vm.runInContext(read('js/hoop.js'), context);
vm.runInContext(state.match(/function setRollAxis[\s\S]*?\n}/)[0],context);
vm.runInContext(state.slice(state.indexOf('function bounceBall')),context);
vm.runInContext(`
function run(x,z,y,d,h,make,bank,alter){
  Object.assign(ball,{x,z,y,free:null,spin:0});scores=0;calls=0;
  const geometry=new T3.BufferGeometry();
  for(const key of ['position','normal','_nodea','_nodeb','_t'])
    geometry.setAttribute(key,new T3.Float32BufferAttribute([],key==='position'||key==='normal'?3:1));
  cordNet=new CordNet(new T3.Mesh(geometry),grid);
  const end=made=>{calls++;verdict=made;};
  const f={shot:true,d,h,make,t:0,remainder:0,end};
  f.motion=chooseShot(f,make,bank);ball.fl=f;
  if(alter)alter(f);
  for(let i=0;i<600;i++){
    const dt=1/60;
    updBall(dt);
    cordNet.update(dt);
    if(ball.free?.inNet){
      const center=new T3.Vector3(ball.x,ball.y-height,-ball.z).applyQuaternion(rimG.quaternion.clone().invert());
      for(const [a,b] of grid.edges){
        const line=new T3.Line3(cordNet.p[a],cordNet.p[b]);
        const gap=line.closestPointToPoint(center,true,new T3.Vector3()).distanceTo(center)-BALL_RADIUS-.0025;
        assert.ok(gap>=-.002,'Schnur schneidet den Ball: '+gap);
      }
    }
    if(!make&&f.motion.inside)throw Error('Fehlwurf im Ring');
    if(calls&&i>240)break;
  }
  if(make&&!alter)assert.ok(f.netAge>0&&f.netAge<.6,'Netzfrist bei normalem Treffer');
  assert.deepEqual([scores,calls,verdict],[+make,1,make],JSON.stringify({height,x,z,y,d,h,make,bank}));
}
let count=0;
for(height of [2.6,3.05])for(const distance of [.65,1.3,3,5,8])
 for(const angle of [-1.4,-.7,0,.7,1.4])for(const y of [1.65,2.36])
 for(const make of [false,true])for(const bank of [false,true]){
   const lay=distance<1.4;
   run(distance*Math.sin(angle),-distance*Math.cos(angle),y,lay?.3:.75+distance*.04,
     lay?.28:1.1+distance*.13,make,bank);count++;
 }
for(const make of [true,false]){
  run(0,-.7,height+.004,.3,.28,make,false,f=>{
    Object.assign(f.motion,{x:.234,y:BALL_RADIUS+.009,z:0,vx:0,vy:0,vz:0,hits:1});
    f.firstHit=0;
  });
}
run(0,0,height+.001,.3,.001,true,false,f=>Object.assign(f.motion,{vx:0,vy:0,vz:0}));
run(0,0,height-.15,.3,.28,true,false,f=>{
  ball.fl=null;f.netAge=.599;
  ball.free={vx:0,vy:0,vz:0,inNet:true,entry:f,flight:f};
});
// Mittiger Swish ohne seitlichen Anflug: Kontakt, freier Austritt, Nachschwingen.
Object.assign(ball,{fl:null,x:0,z:0,y:height,free:{vx:0,vy:-4,vz:0,inNet:true}});
cordNet.p.forEach((v,i)=>{v.copy(cordNet.rest[i]);cordNet.prev[i].copy(v);});
rimG.rotation.set(0,0,0);
let pressure=0;
for(let i=0;i<72&&ball.free.inNet;i++){
  cordNet.update(1/120);pressure=Math.max(pressure,cordNet.contact);
}
assert.ok(!ball.free.inNet&&pressure>0);
assert.ok(cordNet.p.some((v,i)=>v.distanceTo(cordNet.rest[i])>.005));
console.log(count+' Würfe mit gezählten score- und end-Aufrufen');
`,context);
// Freier Ball prallt an Beinen ab und bleibt außerhalb der Figur
vm.runInContext(`
players.push({x:0,z:-3,jy:0});Object.assign(ball,{x:0,y:.3,z:-3.25});
const bf={vx:0,vy:0,vz:3};bodyBounce(bf);
assert(bf.vz<0&&Math.hypot(ball.x,ball.z+3)>=BALL_RADIUS+.169);
ball.y=1.6;ball.z=-3.1;bf.vz=3;bodyBounce(bf);assert.equal(bf.vz,3);
`,context);
console.log('Abprallen an Figuren geprüft');
