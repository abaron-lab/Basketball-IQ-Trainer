// Packt player_neu.glb für die Übertragung: node tools/pack_player.mjs [player_neu.glb] [player_neu.pack.glb]
// Braucht @gltf-transform/core, extensions und functions 3.10.1 sowie meshoptimizer (npm i in einem Ordner außerhalb des
// Repositorys, dann mit NODE_PATH bzw. aus diesem Ordner starten). Nach jedem Neubau der Figur wiederholen.
// Maße bleiben in Metern (Stoff, Nummer und Fußkontakte im Spiel rechnen damit), nur überflüssige Nachkommastellen entfallen.
import {createRequire} from 'node:module';
import {statSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const from=createRequire(pathToFileURL((process.env.PACK_MODULES||process.cwd())+'/x.js'));
const load=n=>import(pathToFileURL(from.resolve(n)));
const {NodeIO}=await load('@gltf-transform/core');
const {ALL_EXTENSIONS,EXTMeshoptCompression}=await load('@gltf-transform/extensions');
const {reorder}=await load('@gltf-transform/functions');
const {MeshoptEncoder,MeshoptDecoder}=await load('meshoptimizer');
await MeshoptEncoder.ready;await MeshoptDecoder.ready;
const [src='player_neu.glb',out='player_neu.pack.glb']=process.argv.slice(2);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const doc=await io.read(src),root=doc.getRoot();
const seen=new Set();
const round=(a,step)=>{if(!a||seen.has(a)||a.getComponentType()!==5126)return;seen.add(a);const v=a.getArray().slice();for(let i=0;i<v.length;i++)v[i]=Math.round(v[i]/step)*step;a.setArray(v);};
for(const m of root.listMeshes())for(const p of m.listPrimitives()){
  round(p.getAttribute('POSITION'),1/8192); // 0,12 mm
  for(const t of p.listTargets())round(t.getAttribute('POSITION'),1/8192);
}
for(const a of root.listAnimations())for(const s of a.listSamplers())round(s.getOutput(),1/16384); // Drehungen unter 0,01°
await doc.transform(reorder({encoder:MeshoptEncoder,target:'size'}));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.QUANTIZE});
await io.write(out,doc);
const kb=f=>[statSync(f).size,gzipSync(readFileSync(f)).length].map(n=>Math.round(n/1000)+' KB').join(', komprimiert übertragen ');
console.log(src,kb(src));console.log(out,kb(out));
