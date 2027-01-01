// Spielzüge in der Abwehr: Positionen A/B/C (mkSpots), Ergebnisse (defRun) und Builder.
// Teil des Spiels: Alle Dateien in js/ sind normale Skripte (kein Build), Reihenfolge wie in index.html.

// ================= VERTEIDIGUNG (Mann-Mann, nach DBB-Miniregeln und MMV-Kriterien) =================
// Du bist Verteidiger H, dein Gegenspieler ist M. Im Entscheidungsmoment tippst du eine von drei Positionen an.
const unitV=(x,z)=>{const d=Math.hypot(x,z)||1;return[x/d,z/d];};
function mkSpots(list){const a=list.slice();for(let i=a.length-1;i>0;i--){const j=(R()*(i+1))|0;[a[i],a[j]]=[a[j],a[i]];}a.forEach((p,i)=>p.id='ABC'[i]);return a;}
function others(list,ref){list.forEach(([r,num,dn,x,z])=>{const o=addP(r,'off',num,{sel:false}),d=addP('d'+r,'def',dn),h=homeOf(pt(x,z),1.2,ref);
  setPath(o,[[0,x,z-1.2],[1.2,x,z]]);setPath(d,[[0,h.x,h.z-1.0],[1.3,h.x,h.z]]);});}
// Doppeln: Die Miniregeln verbieten es (U10/U12). Ab U13/U14 gelten die MMV-Kriterien, dort zählt vor allem, dass dein Gegenspieler frei ist.
function dblNote(t){return t+(PROFILE.age==='U14'?' Dabei war dein Gegenspieler ganz frei.':' Das ist im Minibasketball verboten, und dein Gegenspieler war ganz frei.');}
function defRet(good,spots,o){return Object.assign({ans:'spot:'+good.id,spots,def:true,helper:null,fake:false,labels:{drive:null,shot:null},prompt:'Wo stellst du dich hin?',
  outcome:defOutcome,rel:['M','B'],notes:{}},o);}
// --------- Abwehr 1: Gegenspieler mit Ball ---------
function buildDBall(v,T,L,M5){
  const s=R()<.5?-1:1,top=v==='top',corner=v==='corner';
  const H=addP('H','def',5),Mp=addP('M','off',top?1:corner?4:(s<0?3:2),{sel:false}),B=addP('B','off',top||corner?(s<0?3:2):1,{sel:false}),dB=addP('dB','def',6);
  const m=top?pt(s*rand(.6,1.1),rand(-7.9,-7.4)):corner?pt(s*rand(6.4,6.7),rand(.0,.4)):pt(s*rand(5.0,5.4),rand(-5.0,-4.4));
  const b=top?pt(-s*rand(5.2,5.6),rand(-5.0,-4.4)):corner?pt(s*rand(4.6,5.0),rand(-6.6,-6.0)):pt(-s*rand(.6,1.1),rand(-8.6,-8.0));
  setPath(Mp,[[0,m.x+(top?0:corner?-s*.5:s*.6),m.z-(top?1.4:corner?1.9:2.2)],[T*.55,m.x,m.z]]);setPath(B,[[0,b.x,b.z-1.2],[T*.3,b.x,b.z]]);
  const hb=homeOf(b,1.1,m);setPath(dB,[[0,hb.x,hb.z-1.1],[T*.3,hb.x,hb.z]]);
  const h0=top?pt(m.x*.6,-4.4):corner?pt(s*3.9,-1.9):pt(s*2.7,-2.8),h1=top?pt(m.x*.7,-4.7):corner?pt(s*4.3,-1.6):pt(s*3.0,-3.1);setPath(H,[[0,h0.x,h0.z],[T,h1.x,h1.z]]);
  if(corner)others(M5===5?[['C',5,9,-s*2.9,-.5],['O',1,8,-s*1.0,-8.0],['K',7,10,-s*5.4,-4.6]]:[['C',5,9,-s*2.9,-.5],['O',1,8,-s*1.0,-8.0]],m);
  else others(M5===5?[['C',5,9,-s*2.9,-.5],['K',7,10,top?s*6.6:-s*6.6,.3],['O',top?(s<0?2:3):4,8,top?s*5.4:-s*5.2,top?-4.6:-4.8]]:[['C',5,9,-s*2.9,-.5],['O',top?(s<0?2:3):4,8,top?s*5.4:s*6.5,top?-4.6:.2]],m);
  const[u0,u1]=unitV(-m.x,-m.z),px=-u1*s,pz=u0*s;
  const good={x:m.x+u0*1.05,z:m.z+u1*1.05,name:'zwischen ihm und dem Korb',res:'stopDrive'},far={x:m.x+u0*3.6,z:m.z+u1*3.6,name:'weit weg in der Zone',res:'openShot',note:'Du warst zu weit weg. Dein Gegenspieler konnte in Ruhe werfen.'},
    side={x:m.x+u0*.15+px*1.25,z:m.z+u1*.15+pz*1.25,name:'neben ihm',res:'driveM',note:'Du standest neben ihm, nicht zwischen ihm und dem Korb. Der Weg zum Korb war frei.'};
  const spots=mkSpots([good,far,side]);
  return defRet(good,spots,{ballAt:'B',give:{to:'M',t0:T*.42,t1:T*.68},slowRes:'openShot',camFix:corner?{x:s*3.2,z:-10.2,dx:s*.196,dz:.98}:{x:m.x*.45,z:-10.2,dx:m.x*.012,dz:1},q:{t:'Wer hatte den Ball?',r:'M'},
    why:corner?'Dein Gegenspieler hat den Ball in der Ecke. Stell dich zwischen ihn und den Korb, etwa eine Armlänge entfernt. Dann ist auch der Weg an der Grundlinie zu.':'Dein Gegenspieler hat den Ball. Stell dich zwischen ihn und den Korb, etwa eine Armlänge entfernt: nah genug, um einen Wurf zu stören, weit genug, um einen Durchbruch zu verhindern.',
    rule:'Am Ball: zwischen Gegenspieler und Korb, eine Armlänge Abstand.'});
}
// --------- Abwehr 2: Ein Pass entfernt ---------
function buildDPass(v,T,L,M5){
  const s=R()<.5?-1:1,top=v==='top',post=v==='post';
  const H=addP('H','def',5),Mp=addP('M','off',post?5:top?1:(s<0?3:2),{sel:false}),B=addP('B','off',top||post?(s<0?3:2):1,{sel:false}),dB=addP('dB','def',6);
  const m=post?pt(s*rand(2.5,2.8),rand(-1.5,-1.0)):top?pt(-s*rand(.3,.7),rand(-8.0,-7.5)):pt(s*rand(5.2,5.6),rand(-5.0,-4.4));
  const b=top||post?pt(s*rand(5.1,5.5),rand(-5.0,-4.4)):pt(s*rand(.4,.9),rand(-8.4,-7.8));
  setPath(Mp,[[0,m.x,m.z-1.0],[T*.6,m.x,m.z]]);setPath(B,[[0,b.x-s*.4,b.z-1.6],[T*.7,b.x,b.z]]);
  const hb=homeOf(b,1.1,m);setPath(dB,[[0,hb.x-s*.3,hb.z-1.5],[T*.7,hb.x,hb.z]]);
  const[u0,u1]=unitV(-m.x,-m.z),[b0,b1]=unitV(b.x-m.x,b.z-m.z);
  const h0=pt(m.x+u0*.6-b0*.4,m.z+u1*.6-b1*.4);setPath(H,[[0,h0.x,h0.z-1.0],[T*.8,h0.x,h0.z]]);
  if(post)others(M5===5?[['T',1,9,-s*.8,-8.0],['O',s<0?2:3,8,-s*5.4,-4.6],['K',7,10,-s*6.6,.3]]:[['T',1,9,-s*.8,-8.0],['O',s<0?2:3,8,-s*5.4,-4.6]],b);
  else others(M5===5?[['C',5,9,-s*2.9,-.5],['K',7,10,-s*6.6,.3],['O',4,8,top?-s*5.4:-s*5.3,top?-4.6:-4.8]]:[['C',5,9,-s*2.9,-.5],['O',4,8,top?-s*5.4:-s*5.3,top?-4.6:-4.8]],b);
  const good=post?{x:m.x+u0*.25+b0*.9,z:m.z+u1*.25+b1*.9,name:'seitlich vor ihm, Hand im Passweg',res:'steal'}:{x:m.x+u0*.85+b0*.95,z:m.z+u1*.85+b1*.95,name:'Hand im Passweg',res:'steal'},
    far=post?{x:m.x+u0*.95,z:m.z+u1*.95,name:'hinter ihm, zum Korb hin',res:'passDrive',note:'Hinter ihm war der Passweg offen. Er hat den Ball am Brett bekommen und sich zum Korb gedreht.'}
      :{x:m.x+u0*3.7,z:m.z+u1*3.7,name:'tief in der Zone',res:'passShot',note:'Ein Pass vom Ball entfernt darfst du nur etwa zwei Schritte weg. Du warst zu weit weg, und er hat in Ruhe geworfen.'},
    wrong={x:m.x-b0*1.05+u0*.35,z:m.z-b1*1.05+u1*.35,name:'auf der falschen Seite',res:'passDrive',note:'Du standest auf der Seite weg vom Ball. Der Passweg war offen, und er ist gleich zum Korb gezogen.'};
  const spots=mkSpots([good,far,wrong]);
  return defRet(good,spots,{ballAt:'B',slowRes:'passDrive',camFix:post?{x:s*2.2,z:-9.6,dx:0,dz:1}:{x:(m.x+b.x)*.3,z:-10.2,dx:(m.x+b.x)*.008,dz:1},q:{t:'Wo war der Ball?',r:'B'},
    why:post?'Dein Gegenspieler steht am Brett, der Ball ist am Flügel. Er ist nur einen Pass entfernt. Stell dich seitlich vor ihn, zum Ball hin, mit einer Hand im Passweg. Stehst du hinter ihm, bekommt er den Ball und dreht sich zum Korb.':'Dein Gegenspieler ist einen Pass vom Ball entfernt. Stell dich etwas zum Ball hin und zwischen ihn und den Korb, mit einer Hand im Passweg. So siehst du Ball und Gegenspieler.',
    rule:'Ein Pass weg: Ball, du, Gegenspieler. Eine Hand im Passweg, höchstens zwei Schritte weg.'});
}
// --------- Abwehr 3: Zwei Pässe entfernt (Helfer) ---------
function buildDHelp(v,T,L,M5){
  const s=R()<.5?-1:1,corner=v==='corner',top=v==='top'; // top: Ball in der Ecke auf der anderen Seite, Gegenspieler oben
  const H=addP('H','def',5),Mp=addP('M','off',top?1:corner?4:(s<0?3:2),{sel:false}),B=addP('B','off',top?4:corner?(s<0?3:2):1,{sel:false}),dB=addP('dB','def',6);
  const m=top?pt(s*rand(2.8,3.2),rand(-7.8,-7.3)):corner?pt(s*rand(6.4,6.8),rand(.0,.5)):pt(s*rand(5.3,5.7),rand(-4.8,-4.2)),b=top?pt(-s*rand(6.4,6.7),rand(.0,.4)):pt(-s*rand(5.0,5.4),rand(-5.0,-4.4));
  setPath(Mp,[[0,m.x,m.z-1.2],[T*.6,m.x,m.z]]);setPath(B,top?[[0,-s*5.2,-5.0],[T*.75,b.x,b.z]]:[[0,-s*1.6,-8.6],[T*.75,b.x,b.z]]);
  const hb=homeOf(b,1.1,b);setPath(dB,top?[[0,-s*4.6,-4.4],[T*.75,hb.x,hb.z]]:[[0,-s*1.4,-7.4],[T*.75,hb.x,hb.z]]);
  const[u0,u1]=unitV(-m.x,-m.z),h0=pt(m.x+u0*.8,m.z+u1*.8);setPath(H,[[0,h0.x,h0.z-.8],[T*.7,h0.x,h0.z]]);
  if(top)others(M5===5?[['W',s<0?2:3,8,-s*5.4,-4.8],['C',5,9,s*2.8,-.4],['K',7,10,s*5.6,-4.4]]:[['W',s<0?2:3,8,-s*5.4,-4.8],['C',5,9,s*2.8,-.4]],b);
  else others(M5===5?[['C',5,9,-s*2.8,-.4],['T',corner?1:(s<0?2:3),8,s*.8,-8.0],['K',7,10,-s*6.6,.3]]:[['C',5,9,-s*2.8,-.4],['T',corner?1:4,8,s*.9,-8.0]],b);
  const good={x:top?-s*.3:corner?s*1.0:s*1.3,z:top?-3.5:corner?-1.4:-2.9,name:'Helfer in der Zone',res:'stopDrive'},
    glued={x:m.x+u0*.7,z:m.z+u1*.7,name:'direkt bei ihm',res:'driveB',note:'Zwei Pässe vom Ball entfernt wirst du als Helfer gebraucht. Weil du außen bei deinem Gegenspieler warst, hatte der Ballführer freie Bahn.'},
    dbl={x:b.x+s*1.1,z:top?b.z-.6:b.z+.7,name:'beim Ballführer',res:'passShot',note:dblNote('Zu zweit auf den Ballführer gehen heißt Doppeln.')};
  const spots=mkSpots([good,glued,dbl]);
  return defRet(good,spots,{ballAt:'B',slowRes:'driveB',camFix:{x:0,z:top?-11.4:-10.4,dx:0,dz:1},q:{t:'Wo war der Ball?',r:'B'},
    why:top?'Der Ball ist in der Ecke auf der anderen Seite. Dein Gegenspieler oben ist zwei Pässe vom Ball entfernt. Dann stellst du dich als Helfer in die Zone. Zieht der Ballführer zum Korb, bist du schon da.':'Dein Gegenspieler ist zwei Pässe vom Ball entfernt. Dann stellst du dich als Helfer in die Zone. Zieht der Ballführer zum Korb, bist du schon da.',
    rule:'Zwei Pässe weg: ab in die Zone, Ball und Gegenspieler im Blick.'});
}
// --------- Abwehr 4: Aushelfen, wenn der Ballführer durch ist ---------
function buildDRot(v,T,L,M5){
  if(v==='base')return buildDRotBase(T,L,M5);
  const s=R()<.5?-1:1,mid=v==='mid';
  const H=addP('H','def',5),Mp=addP('M','off',s<0?3:2,{sel:false}),B=addP('B','off',1,{sel:false}),dB=addP('dB','def',6);
  const m=pt(s*rand(5.2,5.6),rand(-5.0,-4.4)),b0=mid?pt(-s*1.4,-8.4):pt(s*.4,-8.6),b=mid?pt(s*rand(.0,.4),rand(-3.9,-3.5)):pt(s*rand(1.2,1.5),rand(-4.1,-3.7));
  setPath(Mp,[[0,m.x,m.z-1.0],[T*.6,m.x,m.z]]);setPath(B,[[0,b0.x,b0.z],[T*.35,lerp(b0.x,b.x,.3),lerp(b0.z,b.z,.3)],[T,b.x,b.z]],true);
  setPath(dB,[[0,b0.x,b0.z+1.1],[T*.35,lerp(b0.x,b.x,.3)-s*.2,lerp(b0.z,b.z,.3)+.9],[T,b.x-s*.3,b.z-1.4]]);
  const[u0,u1]=unitV(-m.x,-m.z),h0=pt(m.x+u0*1.4-s*.6,m.z+u1*1.4-.3);setPath(H,[[0,h0.x,h0.z-.8],[T*.6,h0.x,h0.z]]);
  others(M5===5?[['C',5,9,-s*2.8,-.4],['O',4,8,-s*5.4,-4.6],['K',7,10,-s*6.6,.3]]:[['C',5,9,-s*2.8,-.4],['O',4,8,-s*5.4,-4.6]],b);
  const[v0,v1]=unitV(-b.x,-b.z);
  const good={x:b.x+v0*1.3,z:b.z+v1*1.3,name:'dem Ballführer in den Weg',res:'stopDrive'},
    stay={x:m.x+u0*.8,z:m.z+u1*.8,name:'bei deinem Gegenspieler',res:'driveB',note:'Der Ballführer war an seinem Verteidiger vorbei. Weil keiner ausgeholfen hat, hatte er freie Bahn zum Korb.'},
    chase={x:b.x-v0*1.0+s*.7,z:b.z-v1*1.0,name:'hinter dem Ballführer',res:'driveB',note:'Hinter dem Ballführer kannst du ihn nicht mehr stoppen. Stell dich vor ihn, zwischen ihn und den Korb.'};
  const spots=mkSpots([good,stay,chase]);
  // mid: Kamera schräg hinter dir von der Seite deines Gegenspielers. Von hinten (Mittellinie) lagen „in den Weg“ und
  // „hinter dem Ballführer“ im Bild fast übereinander, der Ballführer stand am Rand und hinter seinem Verteidiger.
  const cf=mid?{x:s*3.2,z:-6.5,dx:-s*Math.SQRT1_2,dz:Math.SQRT1_2}:{x:s*.8,z:-10.2,dx:0,dz:1};
  return defRet(good,spots,{ballAt:'B',slowRes:'driveB',camFix:cf,q:{t:'Wer war durch?',r:'B'},
    why:'Der Ballführer ist an seinem Verteidiger vorbeigezogen. Jetzt hilfst du aus: Stell dich ihm in den Weg, bevor er am Korb ist. Danach schnell zurück zu deinem Gegenspieler.',
    rule:'Ist der Ballführer durch, hilf aus und stell dich in den Weg!'});
}
// Aushelfen an der Grundlinie: Der Ballführer zieht vom Flügel an der Grundlinie vorbei. Du bist der Helfer unten auf der anderen Seite.
function buildDRotBase(T,L,M5){
  const s=R()<.5?-1:1; // Ball auf Seite s, dein Gegenspieler auf der anderen Seite (4 gegen 4 am Flügel, 5 gegen 5 in der Ecke)
  const H=addP('H','def',5),Mp=addP('M','off',M5===5?4:(s<0?2:3),{sel:false}),B=addP('B','off',s<0?3:2,{sel:false}),dB=addP('dB','def',6);
  const m=M5===5?pt(-s*rand(6.4,6.7),rand(.0,.4)):pt(-s*rand(5.2,5.6),rand(-5.0,-4.4));
  const b0=pt(s*rand(5.1,5.5),rand(-5.4,-4.8)),b=pt(s*rand(3.0,3.3),rand(-.8,-.5));
  setPath(Mp,[[0,m.x,m.z-1.0],[T*.6,m.x,m.z]]);
  setPath(B,[[0,b0.x,b0.z],[T*.35,lerp(b0.x,b.x,.25),lerp(b0.z,b.z,.25)],[T,b.x,b.z]],true);
  setPath(dB,[[0,b0.x-s*.9,b0.z+.6],[T*.35,lerp(b0.x,b.x,.25)-s*.7,lerp(b0.z,b.z,.25)+.1],[T,b.x+s*.2,b.z-1.6]]); // auf der hohen Seite geschlagen
  const h0=M5===5?pt(-s*1.3,-1.4):pt(-s*1.2,-2.5);setPath(H,[[0,h0.x-s*.4,h0.z-.8],[T*.6,h0.x,h0.z]]);
  // Kein anderer Verteidiger steht unten: Der Center ist oben an der Freiwurflinie.
  others(M5===5?[['C',5,9,-s*1.4,-5.0],['O',1,8,s*.4,-8.4],['K',7,10,-s*5.4,-4.6]]:[['C',5,9,-s*1.4,-5.0],['O',1,8,s*.4,-8.4]],b0);
  const[u0,u1]=unitV(-m.x,-m.z),[v0,v1]=unitV(-b.x,-b.z);
  const good={x:b.x+v0*1.3,z:b.z+v1*1.3,name:'an der Grundlinie in den Weg',res:'stopDrive'},
    stay={x:m.x+u0*.8,z:m.z+u1*.8,name:'bei deinem Gegenspieler',res:'driveB',note:'Der Ballführer war an der Grundlinie an seinem Verteidiger vorbei. Weil keiner ausgeholfen hat, hatte er freie Bahn zum Korb.'},
    chase={x:b.x-v0*.6,z:b.z-1.3,name:'hinter dem Ballführer',res:'driveB',note:'Hinter dem Ballführer kannst du ihn nicht mehr stoppen. Stell dich vor ihn, zwischen ihn und den Korb.'};
  const spots=mkSpots([good,stay,chase]);
  return defRet(good,spots,{ballAt:'B',slowRes:'driveB',camFix:{x:s*.6,z:-10.2,dx:0,dz:1},q:{t:'Wer war durch?',r:'B'},
    why:'Der Ballführer ist an der Grundlinie an seinem Verteidiger vorbeigezogen. Du warst der Helfer unten auf der anderen Seite. Stell dich ihm an der Grundlinie in den Weg, bevor er am Korb ist. Danach schnell zurück zu deinem Gegenspieler.',
    rule:'Ist der Ballführer durch, hilf aus und stell dich in den Weg!'});
}
// --------- Abwehr 5: Zurück zum Gegenspieler (Close-out) ---------
function buildDClose(v,T,L,M5){
  const s=R()<.5?-1:1,corner=v==='corner',top=v==='top'; // top: Gegenspieler oben, der Ball kommt vom Flügel auf der anderen Seite
  const H=addP('H','def',5),Mp=addP('M','off',top?1:corner?4:(s<0?3:2),{sel:false}),B=addP('B','off',top?(s<0?2:3):corner?(s<0?3:2):1,{sel:false}),dB=addP('dB','def',6);
  const m=top?pt(s*rand(.6,1.0),rand(-8.6,-8.1)):corner?pt(s*rand(6.4,6.8),rand(.0,.4)):pt(s*rand(5.2,5.6),rand(-5.0,-4.4));
  const b=top?pt(-s*rand(5.0,5.4),rand(-5.0,-4.4)):corner?pt(s*rand(4.6,5.0),rand(-6.6,-6.0)):pt(-s*rand(.4,.9),rand(-8.4,-7.8));
  setPath(Mp,[[0,m.x,m.z-1.0],[T*.5,m.x,m.z]]);setPath(B,[[0,b.x,b.z-1.4],[T*.4,b.x,b.z]]);
  const hb=homeOf(b,1.0,b);setPath(dB,[[0,hb.x,hb.z-1.3],[T*.4,hb.x,hb.z]]);
  const h0=top?pt(-s*.2,-3.6):corner?pt(s*1.5,-1.6):pt(s*1.6,-2.6);setPath(H,[[0,h0.x+s*.3,h0.z-.6],[T*.5,h0.x,h0.z]]);
  if(top)others(M5===5?[['C',5,9,-s*2.8,-.4],['O',s<0?3:2,8,s*5.4,-4.6],['K',7,10,-s*6.6,.3]]:[['C',5,9,-s*2.8,-.4],['O',s<0?3:2,8,s*5.4,-4.6]],b);
  else others(M5===5?[['C',5,9,-s*2.8,-.4],['O',corner?1:4,8,corner?-s*1.0:-s*5.4,corner?-8.0:-4.6],['K',7,10,-s*6.6,.3]]:[['C',5,9,-s*2.8,-.4],['O',corner?1:4,8,corner?-s*1.0:-s*5.4,corner?-8.0:-4.6]],b);
  const[u0,u1]=unitV(-m.x,-m.z),px=-u1*s,pz=u0*s;
  const good={x:m.x+u0*1.1,z:m.z+u1*1.1,name:'eine Armlänge vor ihm',res:'goodClose'},
    stay={x:h0.x,z:h0.z,name:'in der Zone bleiben',res:'openShot',note:'Der Ball war bei deinem Gegenspieler, und du warst noch in der Zone. Er konnte frei werfen.'},
    over={x:m.x-u0*.35+px*1.0,z:m.z-u1*.35+pz*1.0,name:'zu weit, an ihm vorbei',res:'driveM',note:'Du bist zu weit gelaufen. Er musste nur an dir vorbei zum Korb ziehen.'};
  const spots=mkSpots([good,stay,over]);
  return defRet(good,spots,{ballAt:'B',give:{to:'M',t0:T*.5,t1:T*.78},slowRes:'openShot',camFix:top?{x:s*.4,z:-13.4,dx:0,dz:1}:{x:s*1.2,z:-10.2,dx:0,dz:1},q:{t:'Wohin ging der Pass?',r:'M'},
    why:'Der Ball ging zu deinem Gegenspieler. Lauf schnell zurück und stopp eine Armlänge vor ihm, zwischen ihm und dem Korb. Hände hoch!',
    rule:'Ball zu deinem Gegenspieler? Zurück, abstoppen, Hände hoch!'});
}
// --------- Abwehr 6: Mitgehen beim Pass (FIBA: jump to the ball) ---------
// Der Ball wird gepasst. Danach ist dein Gegenspieler weiter weg vom Ball (ab in die Zone) oder näher dran (zurück in den Passweg).
function buildDJump(v,T,L,M5){
  const s=R()<.5?-1:1,away=v==='away';
  const H=addP('H','def',5),Mp=addP('M','off',s<0?3:2,{sel:false}),B=addP('B','off',away?1:(s<0?2:3),{sel:false}),dB=addP('dB','def',6);
  const O=addP('O','off',away?(s<0?2:3):1,{sel:false}),dO=addP('dO','def',8);
  const m=pt(s*rand(5.2,5.6),rand(-5.0,-4.4));
  const b=away?pt(s*rand(.3,.8),rand(-8.2,-7.7)):pt(-s*rand(5.2,5.6),rand(-5.0,-4.4));
  const o=away?pt(-s*rand(5.2,5.6),rand(-5.0,-4.4)):pt(s*rand(.4,.9),rand(-8.2,-7.7));
  setPath(Mp,[[0,m.x,m.z-1.0],[T*.5,m.x,m.z]]);setPath(B,[[0,b.x,b.z-1.2],[T*.35,b.x,b.z]]);setPath(O,[[0,o.x,o.z-1.0],[T*.45,o.x,o.z]]);
  const hb=homeOf(b,1.1,b),sag=pt(lerp(b.x,o.x,.3),lerp(b.z,o.z,.3)+1.5);setPath(dB,[[0,hb.x,hb.z-1.1],[T*.35,hb.x,hb.z],[T*.55,hb.x,hb.z],[T*.95,sag.x,sag.z]]);
  const[ob0,ob1]=unitV(b.x-o.x,b.z-o.z),[ou0,ou1]=unitV(-o.x,-o.z),oDeny=pt(o.x+ou0*.7+ob0*.9,o.z+ou1*.7+ob1*.9),oHome=pt(o.x+ou0*1.1,o.z+ou1*1.1);
  setPath(dO,[[0,oDeny.x,oDeny.z-1],[T*.4,oDeny.x,oDeny.z],[T*.55,oDeny.x,oDeny.z],[T*.88,oHome.x,oHome.z]]);
  const[u0,u1]=unitV(-m.x,-m.z),[b0,b1]=unitV(b.x-m.x,b.z-m.z),[n0,n1]=unitV(o.x-m.x,o.z-m.z);
  const hDen=pt(m.x+u0*.85+b0*.95,m.z+u1*.85+b1*.95),hHelp=pt(s*rand(1.1,1.4),rand(-3.1,-2.7)),h0=away?hDen:hHelp;
  setPath(H,[[0,h0.x,h0.z-.8],[T*.4,h0.x,h0.z]]);
  others(M5===5?[['C',5,9,-s*2.8,-.4],['K',7,10,-s*6.6,.3]]:[['C',5,9,-s*2.8,-.4]],o);
  let good,spots;
  if(away){good={x:s*rand(.8,1.0),z:-2.7,name:'Helfer in der Zone',res:'stopDrive'};
    spots=mkSpots([good,{x:hDen.x,z:hDen.z,name:'im alten Passweg',res:'driveB',note:'Der Ball war auf der anderen Seite. Du standest noch im alten Passweg, und in der Zone hat keiner geholfen.'},
      {x:o.x+s*1.1,z:o.z+.7,name:'beim Ballführer',res:'passShot',note:dblNote('Zu zweit auf den Ballführer gehen heißt Doppeln.')}]);}
  else{good={x:m.x+u0*.85+n0*.95,z:m.z+u1*.85+n1*.95,name:'Hand im Passweg',res:'steal'};
    spots=mkSpots([good,{x:hHelp.x,z:hHelp.z,name:'in der Zone bleiben',res:'passShot',note:'Der Ball war jetzt nur noch einen Pass entfernt. In der Zone warst du zu weit weg, und dein Gegenspieler hat in Ruhe geworfen.'},
      {x:m.x-n0*1.05+u0*.35,z:m.z-n1*1.05+u1*.35,name:'auf der falschen Seite',res:'passDrive',note:'Du standest auf der Seite weg vom Ball. Der Passweg war offen, und er ist gleich zum Korb gezogen.'}]);}
  return defRet(good,spots,{ballAt:'B',give:{to:'O',t0:T*.5,t1:T*.78},rel:['M','B','O'],slowRes:away?'driveB':'passShot',camFix:{x:away?0:s*1.3,z:-10.4,dx:0,dz:1},q:{t:'Wohin ging der Pass?',r:'O'},
    why:away?'Der Ball ging auf die andere Seite. Jetzt ist dein Gegenspieler zwei Pässe vom Ball entfernt. Geh mit: ab in die Zone als Helfer. Zieht der neue Ballführer zum Korb, bist du schon da.'
      :'Der Ball kam zu dem Spieler neben deinem Gegenspieler. Jetzt ist er nur noch einen Pass entfernt. Raus aus der Zone und zurück in den Passweg: Ball, du, Gegenspieler.',
    rule:'Bei jedem Pass mitgehen: Geht der Ball weg, ab in die Zone. Kommt er näher, zurück in den Passweg.'});
}
// --------- Abwehr 7: Zurück in die Abwehr (Umschalten nach Ballverlust) ---------
// DBB-Spielkonzeption (Transition-Verteidigung) und FIBA: erst den Korb sichern, dann den Ball stoppen, dann den Gegenspieler finden.
function buildDBack(v,T,L,M5){
  const s=R()<.5?-1:1;
  const H=addP('H','def',5),Mp=addP('M','off',s<0?3:2,{sel:false}),B=addP('B','off',1,{sel:false}),dB=addP('dB','def',6);
  const O=addP('O','off',s<0?2:3,{sel:false}),dO=addP('dO','def',8),C=addP('C','off',5,{sel:false}),dC=addP('dC','def',9);
  const K=M5===5?addP('K','off',7,{sel:false}):null,dK=M5===5?addP('dK','def',10):null;
  [C,dC,K,dK].forEach(p=>p&&(p.trail=true));
  setPath(C,[[0,-s*1.6,-25],[T,-s*1.4,-15.6]],true);setPath(dC,[[0,-s*2.2,-25.6],[T,-s*2.0,-16.4]],true);
  if(K){setPath(K,[[0,s*1.0,-26],[T,s*1.2,-16.6]],true);setPath(dK,[[0,s*1.6,-26.6],[T,s*1.8,-17.4]],true);}
  let good,spots,slowRes,q,why,rel=['M','B','dB','dO'];
  if(v==='first'){
    const b=pt(-s*rand(.6,.9),-10.0),m=pt(s*rand(3.8,4.1),rand(-8.4,-8.0));
    setPath(B,[[0,s*.4,-21.5],[T,b.x,b.z]],true);setPath(dB,[[0,s*.2,-23.4],[T,b.x+s*.5,b.z-3.0]],true);dB.trail=true;
    setPath(Mp,[[0,s*3.6,-21],[T,m.x,m.z]],true);setPath(H,[[0,s*2.0,-20.4],[T,s*1.2,-7.0]],true);
    setPath(O,[[0,-s*4.2,-21.5],[T,-s*4.6,-11.4]],true);setPath(dO,[[0,-s*3.6,-23.4],[T,-s*3.9,-13.6]],true);dO.trail=true;
    good={x:s*.35,z:-1.9,name:'unter dem Korb',res:'stopDrive'};
    spots=mkSpots([good,{x:b.x+s*.9,z:b.z+.9,name:'beim Ballführer',res:'driveM',note:'Du bist zum Ball gelaufen. Der Ballführer hat einfach nach vorne gepasst, und unter dem Korb war keiner.'},
      {x:m.x-s*.7,z:m.z+.9,name:'bei deinem Gegenspieler',res:'driveB',note:'Du bist mit deinem Gegenspieler an die Seite gelaufen. Der Korb war leer, und der Ballführer hatte freie Bahn.'}]);
    slowRes='driveB';q={t:'Wo war der Ballführer?',r:'B'};rel=['M','B'];
    why='Ballverlust! Du warst als Erster zurück, und unter eurem Korb stand noch keiner. Dann sicherst du zuerst den Korb: Sprint unter den Korb. Um Ball und Gegenspieler kümmerst du dich danach.';}
  else if(v==='ball'){
    const b=pt(s*rand(.1,.4),-9.4);
    setPath(B,[[0,s*.3,-21.6],[T,b.x,b.z]],true);setPath(dB,[[0,-s*.4,-23],[T,b.x+s*.5,-12.2]],true);dB.trail=true;
    setPath(O,[[0,-s*4.0,-19.8],[T,-s*4.6,-5.6]],true);setPath(dO,[[0,-s*1.8,-15.5],[T,-s*.7,-1.9]],true);
    setPath(H,[[0,s*3.6,-19.5],[T,s*2.3,-8.3]],true);setPath(Mp,[[0,s*4.3,-23.2],[T,s*4.6,-10.6]],true);
    good={x:b.x*.5,z:b.z+1.7,name:'vor dem Ballführer',res:'stopDrive'};
    spots=mkSpots([good,{x:s*.8,z:-1.7,name:'unter dem Korb',res:'pullB',note:'Unter dem Korb stand schon dein Mitspieler. Der Ballführer konnte ungestört bis zur Freiwurflinie dribbeln und werfen.'},
      {x:s*4.0,z:-10.0,name:'bei deinem Gegenspieler',res:'driveB',note:'Dein Gegenspieler war noch hinten. Vor dem Ballführer stand keiner, und er ist bis zum Korb durchgezogen.'}]);
    slowRes='pullB';q={t:'Wer sicherte schon euren Korb?',r:'dO'};
    why='Unter eurem Korb stand schon ein Mitspieler. Vor dem Ballführer war aber keiner, sein Verteidiger war noch hinten. Dann stoppst du den Ball: Stell dich ihm in den Weg. Das ist kein Doppeln, denn du bist der Einzige am Ball.';}
  else{
    const b=pt(-s*rand(.3,.5),-8.6),m=pt(s*rand(4.8,5.1),rand(-5.6,-5.1));
    setPath(B,[[0,-s*.5,-20],[T*.8,b.x,b.z-.4],[T,b.x,b.z]],true);setPath(dB,[[0,-s*.2,-17.8],[T*.8,b.x+s*.1,b.z+.9],[T,b.x+s*.1,b.z+1.25]],true);
    setPath(O,[[0,-s*4.2,-19],[T,-s*4.8,-5.0]],true);setPath(dO,[[0,-s*1.5,-14],[T,-s*1.2,-2.4]],true);
    setPath(H,[[0,s*1.6,-17.6],[T,s*1.0,-3.0]],true);setPath(Mp,[[0,s*4.0,-20.5],[T,m.x,m.z]],true);
    const[u0,u1]=unitV(-m.x,-m.z);
    good={x:m.x+u0*1.1,z:m.z+u1*1.1,name:'eine Armlänge vor ihm',res:'goodClose'};
    spots=mkSpots([good,{x:b.x+s*1.0,z:b.z+.7,name:'auch beim Ballführer',res:'passShot',note:dblNote('Der Ballführer war schon gestoppt. Zu zweit auf ihn gehen heißt Doppeln.')},
      {x:s*1.0,z:-3.0,name:'unter dem Korb bleiben',res:'openShot',note:'Unter dem Korb stand schon dein Mitspieler. Dein Gegenspieler war allein außen und konnte frei werfen.'}]);
    slowRes='openShot';q={t:'Wo war dein Gegenspieler?',r:'M'};
    why='Der Korb war gesichert, und der Ballführer wurde von seinem Verteidiger gestoppt. Jetzt suchst du deinen Gegenspieler: Lauf zu ihm und stopp eine Armlänge vor ihm, zwischen ihm und dem Korb.';}
  return defRet(good,spots,{ballAt:'B',rel,slowRes,camFix:{x:0,z:-14.6,dx:0,dz:1},q,why,prompt:'Zurück in die Abwehr! Wohin läufst du?',
    rule:'Zurück in die Abwehr: erst den Korb sichern, dann den Ball stoppen, dann deinen Gegenspieler finden.'});
}
// --------- Abwehr 8: Backdoor verteidigen ---------
// Du stehst mit der Hand im Passweg. cut: Dein Gegenspieler schneidet hinter deinem Rücken zum Korb, du gehst mit und bleibst
// zwischen ihm und dem Ball. fake: Er täuscht den Schnitt nur an und kommt zurück zum Ball, du gehst zurück in den Passweg.
function buildDCut(v,T,L,M5){
  const s=R()<.5?-1:1,cut=v==='cut';
  const H=addP('H','def',5),Mp=addP('M','off',s<0?3:2,{sel:false}),B=addP('B','off',1,{sel:false}),dB=addP('dB','def',6);
  const m=pt(s*rand(5.2,5.6),rand(-5.0,-4.4)),b=pt(s*rand(.4,.9),rand(-8.4,-7.8));
  setPath(B,[[0,b.x-s*.3,b.z-1.6],[T*.6,b.x,b.z]]);const hb=homeOf(b,1.1,m);setPath(dB,[[0,hb.x-s*.3,hb.z-1.5],[T*.6,hb.x,hb.z]]);
  const[u0,u1]=unitV(-m.x,-m.z),[b0,b1]=unitV(b.x-m.x,b.z-m.z),deny=pt(m.x+u0*.85+b0*.95,m.z+u1*.85+b1*.95);
  let me,good,spots;
  if(cut){me=pt(s*rand(2.6,2.9),rand(-2.6,-2.2));
    setPath(Mp,[[0,m.x,m.z-1.0],[T*.42,m.x,m.z],[T*.55,m.x-s*.15,m.z-.35],[T,me.x,me.z]]); // ein Schritt zum Ball, dann hinten rum zum Korb
    setPath(H,[[0,deny.x,deny.z-.8],[T*.42,deny.x,deny.z],[T*.6,deny.x-s*.05,deny.z-.25],[T,deny.x,deny.z-.15]]); // geht auf die Täuschung ein
    const[c0,c1]=unitV(b.x-me.x,b.z-me.z),[r0,r1]=unitV(-me.x,-me.z);
    good={x:me.x+c0*1.0+r0*.55,z:me.z+c1*1.0+r1*.55,name:'mitlaufen, zwischen ihm und dem Ball',res:'steal'};
    spots=mkSpots([good,{x:deny.x,z:deny.z-.15,name:'im alten Passweg',res:'passDrive',note:'Dein Gegenspieler war schon hinter dir. Im alten Passweg warst du zu weit weg, und er hat den Pass in den Lauf bekommen.'},
      {x:me.x-c0*.9-r0*.5,z:me.z-c1*.9-r1*.5,name:'hinter ihm her',res:'passDrive',note:'Hinter ihm hast du den Ball nicht gesehen. Der Pass ging an dir vorbei zu ihm.'}]);}
  else{me=pt(m.x+s*.1,m.z-.5);const low=pt(m.x-s*1.4,m.z+1.8);
    setPath(Mp,[[0,m.x,m.z-1.0],[T*.38,m.x,m.z],[T*.68,low.x,low.z],[T,me.x,me.z]]); // täuscht den Schnitt an und kommt zurück
    const sag=pt(s*3.0,-2.7);setPath(H,[[0,deny.x,deny.z-.8],[T*.38,deny.x,deny.z],[T*.8,sag.x,sag.z],[T,sag.x,sag.z]]);
    const[r0,r1]=unitV(-me.x,-me.z),[n0,n1]=unitV(b.x-me.x,b.z-me.z);
    good={x:me.x+r0*.85+n0*.95,z:me.z+r1*.85+n1*.95,name:'zurück in den Passweg',res:'steal'};
    spots=mkSpots([good,{x:sag.x-s*.3,z:sag.z+.2,name:'in der Zone bleiben',res:'passShot',note:'Dein Gegenspieler ist zurück nach außen gelaufen. In der Zone warst du zu weit weg, und er hat in Ruhe geworfen.'},
      {x:me.x-n0*1.05+r0*.35,z:me.z-n1*1.05+r1*.35,name:'auf der falschen Seite',res:'passDrive',note:'Du standest auf der Seite weg vom Ball. Der Passweg war offen, und er ist gleich zum Korb gezogen.'}]);}
  others(M5===5?[['C',5,9,-s*2.9,-.5],['K',7,10,-s*6.6,.3],['O',4,8,-s*5.3,-4.8]]:[['C',5,9,-s*2.9,-.5],['O',4,8,-s*5.3,-4.8]],b);
  return defRet(good,spots,{ballAt:'B',slowRes:cut?'passDrive':'passShot',camFix:{x:m.x*.4,z:-10.2,dx:m.x*.01,dz:1},q:{t:'Wo war dein Gegenspieler?',r:'M'},
    why:cut?'Dein Gegenspieler ist hinter deinem Rücken zum Korb geschnitten: Backdoor! Lauf sofort mit, bleib zwischen ihm und dem Ball und schau zum Ball. Mit der Hand im Passweg fängst du den Pass ab.'
      :'Dein Gegenspieler hat den Schnitt zum Korb nur angetäuscht und ist zurück nach außen gelaufen. Geh mit ihm zurück in den Passweg: Ball, du, Gegenspieler.',
    rule:'Bei jedem Schnitt mitgehen und den Ball sehen. Hand in den Passweg!'});
}
// --------- Abwehr 9: Unterzahl 1 gegen 2 ---------
// Schnellangriff gegen dich: Ballführer und dein Gegenspieler (Läufer außen) gegen dich allein, deine Mitspieler laufen hinterher.
// early: Der Ballführer ist noch weit weg: Korb schützen, zwischen beiden stehen. late: Er zieht schon zum Korb: jetzt in den Weg.
function buildDTwo(v,T,L,M5){
  const s=R()<.5?-1:1,early=v==='early'; // dein Gegenspieler läuft auf Seite s
  const H=addP('H','def',5),Mp=addP('M','off',s<0?3:2,{sel:false}),B=addP('B','off',1,{sel:false}),dB=addP('dB','def',6);
  const O=addP('O','off',s<0?2:3,{sel:false}),dO=addP('dO','def',8),C=addP('C','off',5,{sel:false}),dC=addP('dC','def',9);
  const K=M5===5?addP('K','off',4,{sel:false}):null,dK=M5===5?addP('dK','def',10):null;
  [dB,O,dO,C,dC,K,dK].forEach(p=>p&&(p.trail=true));
  let b,m,good,spots;
  // Ab Mittel liegen „noch weit weg“ und „schon an der Freiwurflinie“ näher beieinander: genau hinschauen, wie weit der Ballführer ist.
  const nb=L===3?1.0:L===2?.5:0;
  if(early){b=pt(-s*rand(.3,.6),rand(-9.8,-9.3)+nb);m=pt(s*rand(4.6,5.0),rand(-7.6,-7.0));
    setPath(B,[[0,-s*.2,-21],[T,b.x,b.z]],true);setPath(Mp,[[0,s*4.4,-20.5],[T,m.x,m.z]],true);
    setPath(H,[[0,s*.9,-11.5],[T,s*.8,-4.6]],true);
    good={x:lerp(b.x,m.x,.42)*.5,z:-3.4,name:'zwischen beiden vor dem Korb',res:'delay'};
    spots=mkSpots([good,{x:b.x+s*.2,z:b.z+1.4,name:'beim Ballführer',res:'passDrive',note:'Du bist zu früh zum Ballführer gelaufen. Ein Pass zu deinem Gegenspieler, und er hatte freie Bahn zum Korb.'},
      {x:m.x-s*.6,z:m.z+1.1,name:'bei deinem Gegenspieler',res:'driveB',note:'Du warst außen bei deinem Gegenspieler. Vor dem Korb stand keiner, und der Ballführer hatte freie Bahn.'}]);}
  else{b=pt(-s*rand(.2,.5),rand(-5.6,-5.2)-nb*.5);m=pt(s*rand(4.7,5.1),rand(-4.0,-3.4));
    setPath(B,[[0,-s*.3,-17.5],[T*.55,-s*.4,-9.6],[T,b.x,b.z]],true);setPath(Mp,[[0,s*4.4,-17],[T,m.x,m.z]],true);
    setPath(H,[[0,s*1.0,-7.0],[T*.6,s*.9,-3.4],[T,s*.8,-3.0]]);
    const[v0,v1]=unitV(-b.x,-b.z);
    good={x:b.x+v0*1.25,z:b.z+v1*1.25,name:'dem Ballführer in den Weg',res:'stopDrive'};
    spots=mkSpots([good,{x:s*.25,z:-.9,name:'unter dem Korb',res:'pullB',note:'Du bist unter dem Korb geblieben. Der Ballführer stand frei an der Freiwurflinie und konnte in Ruhe werfen.'},
      {x:m.x-s*.7,z:m.z+.8,name:'bei deinem Gegenspieler',res:'driveB',note:'Du warst außen bei deinem Gegenspieler. Der Ballführer war schon an der Freiwurflinie und hatte freie Bahn zum Korb.'}]);}
  const zb=b.z-(early?9:8);setPath(dB,[[0,b.x-s*.6,zb-6],[T,b.x-s*.5,zb]],true);
  setPath(O,[[0,-s*4.2,zb-7.5],[T,-s*4.4,zb-1.5]],true);setPath(dO,[[0,-s*3.6,zb-8.5],[T,-s*3.8,zb-2.6]],true);
  setPath(C,[[0,s*1.6,zb-9],[T,s*1.5,zb-3]],true);setPath(dC,[[0,s*2.2,zb-10],[T,s*2.1,zb-4]],true);
  if(K){setPath(K,[[0,-s*1.4,zb-10.5],[T,-s*1.3,zb-4.5]],true);setPath(dK,[[0,-s*1.9,zb-11.5],[T,-s*1.8,zb-5.5]],true);}
  return defRet(good,spots,{ballAt:'B',slowRes:'driveB',camFix:early?{x:s*1.0,z:-12.6,dx:0,dz:1}:{x:s*1.6,z:-10.6,dx:0,dz:1},q:{t:'Wo war der Ballführer?',r:'B'},
    prompt:'Allein gegen zwei! Wo stellst du dich hin?',
    why:early?'Zwei Angreifer gegen dich allein, und der Ballführer war noch weit weg. Dann schützt du zuerst den Korb und stellst dich zwischen beide. So störst du beide und gewinnst Zeit, bis deine Mitspieler zurück sind.'
      :'Zwei Angreifer gegen dich allein. Du hast zwischen beiden gewartet, und jetzt ist der Ballführer bis zur Freiwurflinie gekommen. Jetzt ist es Zeit: Stell dich ihm in den Weg. Das ist kein Doppeln, denn du bist der Einzige am Ball.',
    rule:'Allein gegen zwei: Korb schützen, zwischen beiden stehen, erst spät zum Ball.'});
}
// --------- Abwehr 10: Ausblocken (Defensiv-Rebound) ---------
// Der Ballführer wirft, im Entscheidungsmoment ist der Ball in der Luft (shotUp). Richtig: den eigenen Gegenspieler suchen,
// zwischen ihn und den Korb stellen (ausblocken), dann den Ball holen. Falsch: nur zum Ball schauen oder zum Werfer laufen.
// wing: Gegenspieler am Flügel auf der anderen Seite läuft zum Korb (du bist Helfer). post: Gegenspieler ist der Center am Brett.
// top: Gegenspieler oben, der lange Rebound springt bis zur Freiwurflinie.
function buildDBox(v,T,L,M5){
  const s=R()<.5?-1:1,post=v==='post',top=v==='top'; // Werfer auf Seite s
  const H=addP('H','def',5),Mp=addP('M','off',post?5:top?1:(s<0?2:3),{sel:false}),B=addP('B','off',s<0?3:2,{sel:false}),dB=addP('dB','def',6);
  const b=pt(s*rand(5.2,5.6),rand(-5.0,-4.4)),[c0,c1]=unitV(-b.x,-b.z);
  setPath(B,[[0,b.x,b.z-1.2],[T*.35,b.x,b.z]]);
  const hb=homeOf(b,1.6,b),cl=pt(b.x+c0*.85,b.z+c1*.85);setPath(dB,[[0,hb.x,hb.z-1.0],[T*.3,hb.x,hb.z],[T*.55,cl.x,cl.z]]); // läuft zum Werfer, Hände hoch
  const m0=post?pt(-s*rand(1.9,2.2),rand(-1.3,-.9)):top?pt(-s*rand(2.2,2.7),rand(-7.9,-7.4)):pt(-s*rand(5.2,5.6),rand(-5.0,-4.4));
  const[u0,u1]=unitV(-m0.x,-m0.z),[b0,b1]=unitV(b.x-m0.x,b.z-m0.z),tS=T*.58; // tS: Abwurf
  const mE=post?pt(m0.x+u0*.25+s*.25,m0.z+u1*.25):pt(m0.x+u0*(top?1.6:1.4),m0.z+u1*(top?1.6:1.4)); // läuft nach dem Wurf zum Korb
  setPath(Mp,[[0,m0.x,m0.z-1.0],[T*.45,m0.x,m0.z],[Math.max(tS,Math.min(tS+.25,T-.85)),m0.x,m0.z],[T,mE.x,mE.z]]);
  const h0=post?pt(m0.x+b0*1.2+u0*.1,m0.z+b1*1.2+u1*.1):top?pt(-s*rand(.7,1.0),rand(-3.8,-3.4)):pt(-s*rand(1.2,1.5),rand(-3.1,-2.7)); // post: seitlich vor ihm zum Ball hin; top: Helfer in der Zone
  setPath(H,[[0,h0.x,h0.z-.8],[T*.5,h0.x,h0.z]]);
  others(post?(M5===5?[['W',s<0?2:3,8,-s*5.4,-4.6],['T',1,9,s*1.7,-8.6],['K',4,10,s*6.5,.2]]:[['W',s<0?2:3,8,-s*5.4,-4.6],['T',1,9,s*1.7,-8.6]])
    :top?(M5===5?[['C',5,9,s*2.7,-.6],['W',s<0?2:3,8,-s*5.6,-3.6],['K',4,10,s*6.5,.2]]:[['C',5,9,s*2.7,-.6],['W',s<0?2:3,8,-s*5.6,-3.6]])
    :(M5===5?[['C',5,9,s*2.7,-.6],['T',1,8,s*.6,-8.0],['K',4,10,s*6.5,.2]]:[['C',5,9,s*2.7,-.6],['T',1,8,s*.6,-8.0]]),b);
  const[e0,e1]=unitV(-mE.x,-mE.z);
  const good={x:mE.x+e0*(post?.6:.8),z:mE.z+e1*(post?.6:.8),name:'zwischen ihm und dem Korb',res:'boxOut'},
    shooter={x:b.x+c0*1.0,z:b.z+c1*1.0+.3,name:'zum Werfer',res:'offReb',note:'Der Ball war schon unterwegs. Beim Werfer konntest du nichts mehr machen, und dein Gegenspieler war allein am Korb.'},
    watch=post?{x:s*.5,z:-3.1,name:'in die Mitte, Blick zum Ball',res:'offReb',note:'Du hast nur zum Ball geschaut und deinen Gegenspieler aus den Augen verloren. Er stand allein am Korb und hat den Rebound geholt.'}
      :{x:-s*.4,z:-.8,name:'unter den Korb, Blick zum Ball',res:'offReb',note:top?'Unter dem Korb warst du zu weit weg. Der Ball ist weit abgesprungen, und dein Gegenspieler hat den Rebound an der Freiwurflinie geholt.':'Du bist unter den Korb gelaufen und hast nur zum Ball geschaut. Dein Gegenspieler ist vor dich gelaufen und hat den Rebound geholt.'};
  const spots=mkSpots([good,shooter,watch]);
  const rebAt=post?pt(m0.x+u0*.9,m0.z+u1*.9):top?pt(-s*rand(.4,.8),rand(-5.0,-4.6)):pt(-s*rand(1.8,2.1),rand(-2.4,-2.0)); // wohin der Ball abprallt
  return defRet(good,spots,{ballAt:'B',hold:true,shotUp:{t0:tS-.24,by:'dB'},rebAt,rebFar:top,slowRes:'offReb',camFix:post?{x:m0.x*.35,z:-10.0,dx:0,dz:1}:{x:0,z:top?-11.6:-10.4,dx:0,dz:1},q:{t:'Wo war dein Gegenspieler?',r:'M'},
    prompt:'Der Ball fliegt zum Korb! Wo stellst du dich hin?',
    why:post?'Der Werfer hat geworfen, und dein Gegenspieler steht direkt am Brett. Dreh dich zu ihm, stell dich zwischen ihn und den Korb und halt ihn mit dem Rücken weg. Dann holst du den Ball.'
      :top?'Der Werfer hat geworfen, und dein Gegenspieler ist von oben zum Korb gelaufen. Lange Würfe springen weit ab. Stell dich ihm vor der Freiwurflinie in den Weg, dann holst du den Ball.'
      :`Der Werfer hat geworfen, und dein Gegenspieler ist vom ${sideAdj(-s)} Flügel zum Korb gelaufen. Fehlwürfe springen oft auf diese Seite. Stell dich zwischen ihn und den Korb, dann holst du den Ball.`,
    rule:'Wurf! Such deinen Gegenspieler, stell dich zwischen ihn und den Korb, dann hol den Ball.'});
}
// --------- Abwehr 11: Dribbling beendet ---------
// Dein Gegenspieler dribbelt auf dich zu und nimmt den Ball auf (pickUp: ab dieser Zeit hält er ihn, siehe feedBall).
// Dann kann er nicht mehr ziehen: eng ran, Hände hoch (smother). Mit Armlänge Abstand hat er Zeit und findet einen
// Mitspieler, der zum Korb schneidet (pickPass). live: Er dribbelt noch, dann bleibt es bei einer Armlänge (wie dball).
function buildDPick(v,T,L,M5){
  const s=R()<.5?-1:1,live=v==='live',top=v==='top'||(live&&R()<.5);
  const H=addP('H','def',5),Mp=addP('M','off',top?1:(s<0?3:2),{sel:false});
  const m=top?pt(s*rand(.7,1.2),rand(-7.6,-7.1)):pt(s*rand(4.9,5.3),rand(-5.6,-5.0));
  const m0=top?pt(-s*1.5,-9.8):pt(s*2.9,-8.2),tP=live?T:T*.62; // tP: Ball aufgenommen bzw. dribbelt bis zum Schluss
  const mm=pt(lerp(m0.x,m.x,.5),lerp(m0.z,m.z,.5));
  setPath(Mp,live?[[0,m0.x,m0.z],[T*.55,mm.x,mm.z],[T,m.x,m.z]]:[[0,m0.x,m0.z],[tP,m.x,m.z]]);
  const[u0,u1]=unitV(-m.x,-m.z),arm=a=>{const[a0,a1]=unitV(-a.x,-a.z);return pt(a.x+a0*1.1,a.z+a1*1.1);};
  const h0=arm(m0),h1=arm(mm),h2=arm(m);setPath(H,live?[[0,h0.x,h0.z],[T*.55,h1.x,h1.z],[T,h2.x,h2.z]]:[[0,h0.x,h0.z],[tP+.1,h2.x,h2.z]]);
  const cx=top?-s*2.7:-s*2.9;
  others(top?(M5===5?[['C',5,9,cx,-.6],['W',s<0?3:2,8,s*5.5,-4.4],['O',s<0?2:3,10,-s*5.4,-4.6]]:[['C',5,9,cx,-.6],['W',s<0?3:2,8,s*5.5,-4.4]])
    :(M5===5?[['C',5,9,cx,-.6],['T',1,8,s*.4,-8.4],['O',s<0?2:3,10,-s*5.4,-4.6]]:[['C',5,9,cx,-.6],['T',1,8,s*.4,-8.4]]),m);
  const px=-u1*s,pz=u0*s;
  const tight={x:m.x+u0*.5,z:m.z+u1*.5,name:'ganz eng, Hände hoch',res:live?'driveM':'smother',note:live?'Er hat noch gedribbelt. So nah dran ist er einfach an dir vorbeigezogen.':''},
    armL={x:m.x+u0*1.35+px*.35,z:m.z+u1*1.35+pz*.35,name:'eine Armlänge vor ihm',res:live?'stopDrive':'pickPass',note:live?'':'Er konnte nicht mehr dribbeln, ein Durchbruch ging also nicht mehr. Mit so viel Abstand hatte er Zeit, sich umzuschauen, und hat den freien Mitspieler gefunden.'},
    zone={x:m.x+u0*3.6,z:m.z+u1*3.6,name:'zurück in die Zone',res:'openShot',note:live?'Du warst zu weit weg. Dein Gegenspieler konnte in Ruhe werfen.':'Er konnte nicht mehr dribbeln, aber du bist weggelaufen. So konnte er in Ruhe werfen.'};
  const good=live?armL:tight,spots=mkSpots([tight,armL,zone]);
  // Querformat: Kamera schräg von der Seite, damit die Abstände zu ihm nebeneinander statt hintereinander zu sehen sind.
  // Hochformat: Die Kamera steht dort höher, die Abstände sind auch von hinten untereinander zu sehen; etwas seitlich versetzt, damit er dich nicht verdeckt.
  const wide=W>H*1.1,cd=unitV(u0*.7+s*u1*.7,u1*.7-s*u0*.7);
  return defRet(good,spots,{ballAt:'M',pickUp:live?null:tP,cutter:'C',cutTo:pt(s*.5,-1.5),slowRes:live?'openShot':'pickPass',
    camFix:wide?{x:m.x+u0*1.2-cd[0],z:m.z+u1*1.2-cd[1],dx:cd[0],dz:cd[1]}:top?{x:-s*1.0,z:-11.4,dx:s*.1,dz:.995}:{x:m.x*.8,z:-10.6,dx:-s*.1,dz:.995},camSide:wide?-s:1,q:{t:'Wer hatte den Ball?',r:'M'},rel:['M'],
    prompt:'Dein Gegenspieler hat den Ball. Wo stellst du dich hin?',
    why:live?'Dein Gegenspieler dribbelt noch und kann jederzeit an dir vorbeiziehen. Bleib zwischen ihm und dem Korb, eine Armlänge entfernt. Erst wenn er den Ball aufnimmt, gehst du ganz eng ran.'
      :'Dein Gegenspieler hat den Ball aufgenommen und kann nicht mehr dribbeln. Ein Durchbruch geht jetzt nicht mehr. Geh ganz eng ran und nimm die Hände hoch: Dann kann er weder werfen noch gut passen.',
    rule:live?'Am Ball: zwischen Gegenspieler und Korb, eine Armlänge Abstand.':'Dribbling vorbei? Ganz eng ran und Hände hoch!'});
}
// --------- Abwehr 12: Gegenspieler läuft zum Ball (Flash-Cut verteidigen) ---------
// Du bist Helfer, zwei Pässe vom Ball weg. Dein Gegenspieler läuft zum Ball. Geh mit und bleib auf der Ballseite.
// high: Er kommt von unten hoch zur Freiwurflinie (Flash-Cut), noch weit weg vom Korb: zwischen ihn und den Ball, Hand im Passweg.
// mid: Er läuft vom Flügel auf der anderen Seite quer durch die Zone zum Brett auf der Ballseite. Gefragt wird mitten im Schnitt:
// Stell dich ihm in den Weg, bevor er am Brett ist (nie einen Schnitt von der Gegenseite frei durch die Zone lassen).
// Steht er erst einmal am Brett, liegen Ball, er und der Korb auf einer Linie, und es gibt nur noch knifflige Lösungen (¾-Deny).
function buildDFlash(v,T,L,M5){
  const s=R()<.5?-1:1,high=v==='high'; // Ball am Flügel auf Seite s
  const H=addP('H','def',5),Mp=addP('M','off',high?5:(s<0?2:3),{sel:false}),B=addP('B','off',s<0?3:2,{sel:false}),dB=addP('dB','def',6);
  const b=pt(s*rand(5.2,5.6),rand(-5.0,-4.4));setPath(B,[[0,b.x,b.z-1.2],[T*.3,b.x,b.z]]);
  const hb=homeOf(b,1.1,b);setPath(dB,[[0,hb.x,hb.z-1.0],[T*.3,hb.x,hb.z]]);
  const m0=high?pt(-s*rand(2.5,2.8),rand(-1.0,-.6)):pt(-s*rand(5.2,5.6),rand(-5.0,-4.4));
  const mE=high?pt(s*rand(1.2,1.5),rand(-5.4,-5.0)):pt(s*rand(2.2,2.5),rand(-2.0,-1.6)); // mid: Ziel am Brett auf der Ballseite
  const mM=high?mE:pt(lerp(m0.x,mE.x,.55),lerp(m0.z,mE.z,.55)); // mid: hier steht er im Entscheidungsmoment, mitten in der Zone
  const tC=T*.4;setPath(Mp,high?[[0,m0.x,m0.z-.6],[tC,m0.x,m0.z],[T,mE.x,mE.z]]:[[0,m0.x,m0.z-.6],[tC,m0.x,m0.z],[T,mM.x,mM.z],[T+.7,mE.x,mE.z]],true);
  const h0=high?pt(-s*rand(.6,.9),rand(-1.9,-1.5)):pt(-s*rand(.1,.4),rand(-1.2,-.9)); // Helfer in der Zone (mid: unter dem Korb, damit der Weg zu ihm ein deutlicher Pfeil ist)
  setPath(H,[[0,h0.x,h0.z-.6],[tC,h0.x,h0.z],[T,h0.x+(high?s*.15:0),h0.z]]); // schaut erst noch zum Ball
  if(high)others(M5===5?[['T',1,9,-s*.9,-8.0],['O',s<0?2:3,8,-s*5.4,-4.6],['K',7,10,-s*6.6,.3]]:[['T',1,9,-s*.9,-8.0],['O',s<0?2:3,8,-s*5.4,-4.6]],b);
  else others(M5===5?[['T',1,9,-s*1.2,-8.6],['C',5,8,-s*2.6,-5.8],['K',4,10,s*6.6,.3]]:[['T',1,9,-s*1.2,-8.6],['C',5,8,-s*2.6,-5.8]],b); // Center oben auf der Gegenseite, damit unten nur ihr zwei seid
  let good,spots;
  if(high){
    const[u0,u1]=unitV(-mE.x,-mE.z),[b0,b1]=unitV(b.x-mE.x,b.z-mE.z);
    good={x:mE.x+u0*.45+b0*.95,z:mE.z+u1*.45+b1*.95,name:'zwischen ihm und dem Ball, Hand im Passweg',res:'steal'};
    spots=mkSpots([good,{x:mE.x+u0*1.0-b0*.25,z:mE.z+u1*1.0-b1*.25,name:'hinter ihm, zum Korb hin',res:'passShot',note:'Hinter ihm war der Passweg offen. Er hat den Ball an der Freiwurflinie bekommen und in Ruhe geworfen.'},
      {x:h0.x+s*.15,z:h0.z,name:'in der Zone bleiben',res:'passShot',note:'Du bist unten geblieben, aber dein Gegenspieler ist zum Ball gelaufen. Er war an der Freiwurflinie ganz frei.'}]);}
  else{
    const[w0,w1]=unitV(mE.x-mM.x,mE.z-mM.z); // seine Laufrichtung
    good={x:mM.x+w0*1.0,z:mM.z+w1*1.0,name:'ihm in den Weg, auf der Ballseite',res:'steal'};
    spots=mkSpots([good,{x:h0.x,z:h0.z,name:'in der Zone bleiben',res:'passDrive',note:'Du bist stehen geblieben. Er ist an dir vorbei ans Brett gelaufen, hat den Ball bekommen und den Korbleger gemacht.'},
      {x:b.x-s*1.1,z:b.z+.7,name:'zum Ballführer',res:'passDrive',note:dblNote('Zu zweit auf den Ballführer gehen heißt Doppeln.')}]);}
  return defRet(good,spots,{ballAt:'B',slowRes:high?'passShot':'passDrive',camFix:high?{x:s*.6,z:-10.4,dx:s*.03,dz:1}:{x:s*.3,z:-5.2,dx:s*.04,dz:1},q:{t:'Wo war dein Gegenspieler?',r:'M'},
    prompt:'Dein Gegenspieler läuft zum Ball. Wo stellst du dich hin?',
    why:high?'Du warst Helfer in der Zone. Dann ist dein Gegenspieler hoch zur Freiwurflinie gelaufen, zum Ball hin. Jetzt ist er nur noch einen Pass entfernt: Geh mit, stell dich zwischen ihn und den Ball und nimm eine Hand in den Passweg.'
      :'Du warst Helfer in der Zone. Dann ist dein Gegenspieler losgelaufen, quer durch die Zone zum Ball hin. Stell dich ihm in den Weg, auf der Seite zum Ball, bevor er am Brett ist. Dann bekommt er den Ball nicht nah am Korb.',
    rule:'Bei jedem Schnitt mitgehen und den Ball sehen. Hand in den Passweg!'});
}
// --------- Abwehr 13: Einwurf verteidigen ---------
// Die anderen werfen an der Seitenlinie ein (5 Sekunden, kein Dribbling). Du deckst den Flügel auf der Einwurfseite.
// come: Er kommt zum Ball zurück → zwischen ihn und den Ball, Hand im Passweg. cut: Er läuft hinter dir zum Korb → mitlaufen.
// Zum Einwerfer laufen ist falsch: Den deckt schon einer, zu zweit wäre es Doppeln.
function buildDInb(v,T,L,M5){
  const s=R()<.5?-1:1,cut=v==='cut';
  const H=addP('H','def',5),Mp=addP('M','off',s<0?3:2,{sel:false}),B=addP('B','off',1,{sel:false}),dB=addP('dB','def',6);
  const zI=rand(-5.1,-4.7),b=pt(s*7.75,zI);setPath(B,[[0,b.x,b.z],[T,b.x,b.z]]);
  setPath(dB,[[0,s*6.5,zI],[T,s*6.5,zI+.2]]);dB.armsUp=30;
  let good,spots,mE;
  if(!cut){const m0=pt(s*rand(3.6,4.0),rand(-1.6,-1.2));mE=pt(s*rand(5.3,5.6),zI+rand(1.9,2.2));
    setPath(Mp,[[0,m0.x,m0.z],[T*.3,m0.x-s*.3,m0.z+.3],[T,mE.x,mE.z]]);
    setPath(H,[[0,m0.x-s*.6,m0.z-.5],[T*.35,m0.x-s*.7,m0.z-.1],[T,lerp(m0.x,mE.x,.5)-s*.6,lerp(m0.z,mE.z,.5)+.3]]); // hängt hinterher
    const[c0,c1]=unitV(b.x-mE.x,b.z-mE.z),[r0,r1]=unitV(-mE.x,-mE.z);
    good={x:mE.x+c0*.85+r0*.35,z:mE.z+c1*.85+r1*.35,name:'zwischen ihm und dem Ball',res:'steal'};
    spots=mkSpots([good,{x:mE.x+r0*1.1,z:mE.z+r1*1.1,name:'hinter ihm, zum Korb hin',res:'passShot',note:'Hinter ihm war der Passweg offen. Er hat den Einwurf bekommen und in Ruhe geworfen.'},
      {x:s*6.3,z:zI-.9,name:'zum Einwerfer, Hände hoch',res:'passDrive',note:dblNote('Den Einwerfer hat schon dein Mitspieler gedeckt. Zu zweit wäre das Doppeln.')}]);}
  else{const w0=pt(s*5.0,zI-2.3),w1=pt(s*5.5,zI-1.6);mE=pt(s*rand(2.5,2.8),rand(-1.8,-1.5));
    setPath(Mp,[[0,w0.x,w0.z],[T*.45,w1.x,w1.z],[T*.55,w1.x,w1.z],[T,mE.x,mE.z]]); // ein Schritt zum Ball, dann hinten rum zum Korb
    const d1=denyOf(w1,b,.95);setPath(H,[[0,w0.x-s*.4,w0.z+.9],[T*.45,d1.x,d1.z],[T,d1.x-s*.1,d1.z+.1]]); // geht auf die Täuschung ein
    const[c0,c1]=unitV(b.x-mE.x,b.z-mE.z),[r0,r1]=unitV(-mE.x,-mE.z);
    good={x:mE.x+c0*1.0+r0*.5,z:mE.z+c1*1.0+r1*.5,name:'mitlaufen, zwischen ihm und dem Ball',res:'steal'};
    spots=mkSpots([good,{x:d1.x-s*.1,z:d1.z+.1,name:'im alten Passweg',res:'passDrive',note:'Dein Gegenspieler war schon hinter dir. Im alten Passweg warst du zu weit weg, und er hat den Ball in den Lauf bekommen.'},
      {x:s*6.3,z:zI-.9,name:'zum Einwerfer, Hände hoch',res:'passDrive',note:dblNote('Den Einwerfer hat schon dein Mitspieler gedeckt. Zu zweit wäre das Doppeln.')}]);}
  others(M5===5?[['C',5,9,-s*1.8,-1.0],['O',s<0?2:3,8,-s*5.4,-5.0],['K',4,10,-s*6.6,.3]]:[['C',5,9,-s*1.8,-1.0],['O',s<0?2:3,8,-s*5.4,-5.0]],b);
  return defRet(good,spots,{ballAt:'B',hold:true,slowRes:'passDrive',camFix:{x:s*3.0,z:-10.8,dx:-s*.12,dz:.993},wideMini:true,q:{t:'Wo war dein Gegenspieler?',r:'M'},
    prompt:'Einwurf für die anderen! Wo stellst du dich hin?',
    why:cut?'Dein Gegenspieler hat einen Schritt zum Ball gemacht und ist dann hinter deinem Rücken zum Korb gelaufen: Backdoor! Lauf sofort mit, bleib zwischen ihm und dem Ball. Dann kommt der Einwurf nicht durch.'
      :'Dein Gegenspieler kommt zum Ball, um den Einwurf zu fangen. Stell dich zwischen ihn und den Ball, mit einer Hand im Passweg. Den Einwerfer deckt schon dein Mitspieler.',
    rule:cut?'Bei jedem Schnitt mitgehen und den Ball sehen. Hand in den Passweg!':'Ein Pass weg: Ball, du, Gegenspieler. Eine Hand im Passweg, höchstens zwei Schritte weg.'});
}
// --------- Abwehr 14: Unterzahl 2 gegen 3 (Issue 106) ---------
// Schnellangriff 3 gegen 2, du und ein Mitspieler (dT) seid zurück. Kein Doppeln: einer stoppt den Ball, einer schützt den Korb.
// top: Du bist vorne, dein Mitspieler steht unter dem Korb → dem Ballführer vor der Freiwurflinie in den Weg.
// back: Du bist hinten, dein Mitspieler hat vorne den Ball gestoppt, der Pass geht zum Flügel → du nimmst den ersten Pass,
// dein Mitspieler rückt unter den Korb nach. Der Flügel heißt M (für defRun), ist aber nicht markiert (noMark): Es gibt
// keinen festen Gegenspieler, und die Markierung würde verraten, wohin der Pass geht.
function buildDThree(v,T,L,M5){
  const s=R()<.5?-1:1,top=v==='top'; // Flügel M auf Seite s
  const H=addP('H','def',5),B=addP('B','off',1,{sel:false}),dT=addP('dT','def',6);
  const Mp=addP(top?'W':'M','off',s<0?3:2,{sel:false}),O=addP('O','off',s<0?2:3,{sel:false});
  const dB=addP('dB','def',8),C=addP('C','off',5,{sel:false}),dC=addP('dC','def',9);
  const K=M5===5?addP('K','off',4,{sel:false}):null,dK=M5===5?addP('dK','def',10):null;
  [dB,C,dC,K,dK].forEach(p=>p&&(p.trail=true));
  const nb=L===3?.8:L===2?.4:0; // ab Mittel ist der Ballführer schon etwas näher an der Freiwurflinie
  let b,m,good,spots,o;
  if(top){b=pt(-s*rand(.2,.5),rand(-9.0,-8.6)+nb);m=pt(s*rand(4.7,5.1),rand(-7.6,-7.0));
    setPath(B,[[0,-s*.2,-21],[T,b.x,b.z]],true);setPath(Mp,[[0,s*4.4,-20.5],[T,m.x,m.z]],true);setPath(O,[[0,-s*4.4,-20.2],[T,-m.x,m.z+rand(-.3,.3)]],true);
    setPath(H,[[0,s*1.2,-12.5],[T,s*1.1,-6.2]],true);setPath(dT,[[0,-s*1.0,-10.5],[T*.8,-s*.3,-1.9],[T,-s*.3,-1.7]],true);
    const[v0,v1]=unitV(-b.x,-b.z);
    good={x:b.x+v0*1.3,z:b.z+v1*1.3,name:'dem Ballführer in den Weg',res:'stopDrive'};
    spots=mkSpots([good,{x:s*.6,z:-2.2,name:'zurück unter den Korb',res:'pullB',note:'Unter dem Korb stand schon dein Mitspieler. Ihr wart beide hinten, und der Ballführer konnte bis zur Freiwurflinie dribbeln und frei werfen.'},
      {x:m.x-s*.7,z:m.z+1.0,name:'zum Flügel',res:'pullB',note:'Du bist zum Flügel gelaufen. Vor dem Ballführer stand keiner, und er konnte bis zur Freiwurflinie dribbeln und frei werfen.'}]);
    o={slowRes:'pullB',camFix:{x:s*1.0,z:-13.2,dx:0,dz:1},q:{t:'Wo war der Ballführer?',r:'B'},rel:['B','W','O','dT'],
      why:'Drei Angreifer gegen euch zwei. Dein Mitspieler schützt schon den Korb. Du bist vorne: Stell dich dem Ballführer vor der Freiwurflinie in den Weg, damit er nicht frei werfen oder zum Korb ziehen kann. Das ist kein Doppeln, denn du bist der Einzige am Ball.'};}
  else{b=pt(-s*rand(.2,.5),rand(-7.6,-7.2));m=pt(s*rand(4.8,5.2),rand(-5.0,-4.4));
    setPath(B,[[0,-s*.3,-18.5],[T*.5,b.x,b.z]],true);setPath(Mp,[[0,s*4.5,-18],[T*.7,m.x,m.z]],true);setPath(O,[[0,-s*4.5,-17.6],[T*.75,-s*rand(4.8,5.2),rand(-5.2,-4.6)]],true);
    const[v0,v1]=unitV(-b.x,-b.z);setPath(dT,[[0,-s*.4,-11.5],[T*.5,b.x+v0*1.2,b.z+v1*1.2]],true);
    const h0=pt(s*rand(.2,.5),rand(-2.2,-1.8));setPath(H,[[0,s*.8,-9.5],[T*.55,h0.x,h0.z]],true);
    const[u0,u1]=unitV(-m.x,-m.z);
    good={x:m.x+u0*1.1,z:m.z+u1*1.1,name:'eine Armlänge vor dem Flügel',res:'goodClose'};
    spots=mkSpots([good,{x:h0.x,z:h0.z,name:'unter dem Korb bleiben',res:'openShot',note:'Unter dem Korb hast du gewartet, aber der Ball war schon beim Flügel. Der Flügel konnte frei werfen.'},
      {x:b.x+s*.9,z:b.z+.8,name:'zum Passgeber',res:'passShot',note:'Beim Passgeber stand schon dein Mitspieler. Zu zweit zu ihm laufen heißt Doppeln'+(PROFILE.age==='U14'?'.':', und das ist im Minibasketball verboten.')+' Der Flügel konnte frei werfen.'}]);
    o={give:{to:'M',t0:T*.55,t1:T*.85},slowRes:'openShot',camFix:{x:s*1.0,z:-11.6,dx:0,dz:1},q:{t:'Wohin ging der Pass?',r:'M'},rel:['B','M','O','dT'],noMark:true,
      outcome:(c,ok,f)=>{if(c==='spot:'+good.id)later(.25,()=>goTo(dT,[[.9,-s*.3,-1.8]]));defOutcome(c,ok,f);}, // dein Mitspieler rückt unter den Korb nach
      why:'Drei Angreifer gegen euch zwei. Dein Mitspieler hat vorne den Ball gestoppt, und der Ballführer hat zum Flügel gepasst. Du bist hinten, also nimmst du den ersten Pass: Lauf zum Flügel und stopp eine Armlänge vor ihm. Dein Mitspieler rückt unter den Korb nach.'};}
  const zb=b.z-7.5;setPath(dB,[[0,b.x-s*.6,zb-6],[T,b.x-s*.5,zb]],true);
  setPath(C,[[0,s*1.6,zb-8],[T,s*1.5,zb-2]],true);setPath(dC,[[0,s*2.2,zb-9],[T,s*2.1,zb-3]],true);
  if(K){setPath(K,[[0,-s*1.4,zb-9.5],[T,-s*1.3,zb-3.5]],true);setPath(dK,[[0,-s*1.9,zb-10.5],[T,-s*1.8,zb-4.5]],true);}
  return defRet(good,spots,Object.assign({ballAt:'B',prompt:'Zu zweit gegen drei! Wo stellst du dich hin?',
    rule:'Zu zweit gegen drei: Vorne stoppt den Ball, hinten schützt den Korb und nimmt den ersten Pass.'},o));
}
function defCheer(){
  hallReaction('def');
  sfx.crowd();
  players.forEach(p=>{
    const roll=moodRoll(p,1);
    // Fangclip und Dribbling behalten. Wer noch läuft, reagiert erst nach dem Auslaufen (react in js/flow.js).
    if(p===ball.owner)return;
    if(p.team==='def')react(p,'cheer',2.2,{dl:roll*.3});
    else if(roll<.6)react(p,'sad',2.2);
  });
}
function defOutcome(choice,ok,finish){const sc=G.sc,sp=sc.spots.find(p=>'spot:'+p.id===choice);
  const res=sp.res,Hb=ball.owner||role('B'),Mp=role('M');
  const activePath=p=>p?.path&&p.path[p.path.length-1][0]-p.pt>.08;
  const bad=()=>{flash('Korb für die anderen',TRY_COL);sfx.bad();finish(.7);};
  const keepLane=(P,dur)=>{
    if(!P||P.spd<=1.5||activePath(P))return;
    const vx=P.ivx??P.vx,vz=P.ivz??P.vz,sp0=Math.hypot(vx,vz)||P.spd;
    const v=Math.max(1.8,sp0-.3),adv=v*dur;
    const nx=clamp(P.x+vx/sp0*adv,-6.7,6.7),nz=clamp(P.z+vz/sp0*adv,-24,.6);
    const d=Math.hypot(nx-P.x,nz-P.z);
    if(d>.2){goTo(P,[[Math.max(.18,d/v),nx,nz]],true);P.path.rollOut=true;}
  };
  const hdx=sp.x-Hd.x,hdz=sp.z-Hd.z,hdDist=Math.hypot(hdx,hdz);
  const dropStep=Hd.spd<1.2&&hdDist>2.2&&(hdx*Math.sin(Hd.ang)-hdz*Math.cos(Hd.ang))<-.3*hdDist;
  let du;
  if(dropStep){
    const leadD=Math.min(.92,hdDist*.38);
    du=goTo(Hd,[[.26,Hd.x+hdx/hdDist*leadD,Hd.z+hdz/hdDist*leadD],[.45,sp.x,sp.z]],true);
  }else du=goTo(Hd,[[.45,sp.x,sp.z]],Hd.spd>1.8);
  // Laufende Angreifer während du nicht im Strafraum abbremsen lassen: Fahrt/Cut nahtlos fortsetzen
  if(res==='driveB'&&Hb&&Hb.spd>1.2&&!activePath(Hb)){
    if(ball.owner===Hb)ball.hold=false;
    if(Mp&&Mp!==Hb)keepLane(Mp,Math.min(du,.6));
    const sx=Math.sign(Hb.x)||1,tx=sx*.6,tz=-.9,rem=Math.hypot(tx-Hb.x,tz-Hb.z),v=clamp(Hb.spd,4.5,6.3);
    runLay(Hb,tx,tz,()=>layShot(Hb,bad),Math.min(du,rem/Math.max(v,3)),v);return;}
  if(res==='pullB'&&Hb&&Hb.spd>1.2&&!activePath(Hb)){
    if(ball.owner===Hb)ball.hold=false;
    if(Mp&&Mp!==Hb)keepLane(Mp,Math.min(du,.6));
    const tx=Hb.x*.4,tz=Hb.z>-6?Math.min(-3.9,Hb.z+1.2):-5.3,rem=Math.hypot(tx-Hb.x,tz-Hb.z);
    const tPull=goTo(Hb,[[Math.max(du,rem/clamp(Hb.spd,4,6)),tx,tz]],true);
    later(tPull,()=>shootFrom(Hb,true,bad));return;}
  if(res==='driveM'&&ball.owner===Mp&&Mp.spd>1.2&&!activePath(Mp)){
    ball.hold=false;
    const sx=Math.sign(Mp.x)||1,tx=sx*.6,tz=-.9,rem=Math.hypot(tx-Mp.x,tz-Mp.z),v=clamp(Mp.spd,4.2,6.3);
    runLay(Mp,tx,tz,()=>layShot(Mp,bad),Math.min(du,rem/Math.max(v,3)),v);return;}
  if(res==='stopDrive'){
    if(Hb&&Hb.spd>1.2&&!activePath(Hb)){
      if(ball.owner===Hb)ball.hold=false;
      const gap0=Math.hypot(sp.x-Hb.x,sp.z-Hb.z),vCont=clamp(Hb.spd-.25,1.9,5.8);
      if(gap0-1.25>=vCont*du){
        const adv=vCont*du,[ux,uz]=unitV(sp.x-Hb.x,sp.z-Hb.z);
        goTo(Hb,[[du,Hb.x+ux*adv,Hb.z+uz*adv]],true);Hb.path.rollOut=true;
      }else{
        const[ux,uz]=unitV(-Hb.x,-Hb.z),maxAdv=Math.max(.55,Math.hypot(Hb.x,Hb.z)-1.85);
        let adv=clamp(vCont*du,.55,maxAdv);
        let mx=Hb.x+ux*(adv+.9),mz=Hb.z+uz*(adv+.9);
        du=goTo(Hd,[[.45,mx,mz]],Hd.spd>1.8||Math.hypot(mx-Hd.x,mz-Hd.z)>1.6);
        adv=clamp(vCont*du,.55,maxAdv);
        mx=Hb.x+ux*(adv+.9);mz=Hb.z+uz*(adv+.9);
        du=goTo(Hd,[[.45,mx,mz]],Hd.spd>1.8||Math.hypot(mx-Hd.x,mz-Hd.z)>1.6);
        goTo(Hb,[[du,Hb.x+ux*adv,Hb.z+uz*adv]],true);Hb.path.rollOut=true;
      }
    }
    if(Mp&&Mp!==Hb)keepLane(Mp,du);
  }else if(res==='delay'){
    if(Hb&&Hb.spd>1.2&&!activePath(Hb)){
      if(ball.owner===Hb)ball.hold=false;
      const gap0=Math.hypot(sp.x-Hb.x,sp.z-Hb.z),vCont=clamp(Hb.spd-.25,2.2,5.4);
      const adv=Math.min(vCont*du,Math.max(.4,gap0-2)),[ux,uz]=unitV(Hb.ivx??Hb.vx,Hb.ivz??Hb.vz);
      goTo(Hb,[[du,Hb.x+ux*adv,Hb.z+uz*adv]],true);Hb.path.rollOut=true;
    }
    if(Mp&&Mp!==Hb)keepLane(Mp,du);
  }else if((res==='driveM'||res==='passDrive')&&Mp){
    if(Hb&&Hb!==Mp&&Hb.spd>1.2&&!activePath(Hb)){
      if(ball.owner===Hb)ball.hold=false;
      const[bx,bz]=unitV(Hb.ivx??Hb.vx,Hb.ivz??Hb.vz),vB=clamp(Hb.spd-.3,2,5.4),distSp=Math.hypot(sp.x-Hb.x,sp.z-Hb.z);
      const advB=Math.min(vB*du,Math.max(.4,Math.min(Math.hypot(Hb.x,Hb.z)-2.2,distSp>1.4?distSp-.9:2.5)));
      goTo(Hb,[[du,clamp(Hb.x+bx*advB,-6.7,6.7),clamp(Hb.z+bz*advB,-25,.6)]],true);Hb.path.rollOut=true;
    }
    if(Mp.spd>1.2&&!activePath(Mp)){
      const sx=Math.sign(Mp.x)||1,tx=sx*.6,tz=-.9,rem=Math.hypot(tx-Mp.x,tz-Mp.z);
      const tp=Hb?PASS_SET+passT(Math.hypot(Mp.x-Hb.x,Mp.z-Hb.z)):.35;
      const tot=du+Math.min(.42,tp),vM=clamp(Mp.spd-.25,2,5.4),advM=Math.min(vM*tot,Math.max(0,rem-2.1));
      if(advM>.35){const[ux,uz]=unitV(tx-Mp.x,tz-Mp.z);goTo(Mp,[[advM/vM,Mp.x+ux*advM,Mp.z+uz*advM]],true);Mp.path.rollOut=true;}
    }
  }else if(res==='steal'||res==='goodClose'||res==='openShot'||res==='passShot'){
    if(Mp&&Mp.spd>1.2&&!activePath(Mp)){
      const[mx,mz]=unitV(Mp.ivx??Mp.vx,Mp.ivz??Mp.vz),vM=res==='steal'?Math.max(1.8,Mp.spd-.25):clamp(Mp.spd-.35,1.8,4.6);
      const maxM=res==='steal'?Math.min(1.6,Math.max(.5,Math.hypot(Mp.x,Mp.z)-1.35)):1.2;
      const advM=Math.min(vM*du,maxM);
      if(advM>.25){const nx=clamp(Mp.x+mx*advM,-6.6,6.6),nz=clamp(Mp.z+mz*advM,-24,.5);
        if(Math.hypot(nx-sp.x,nz-sp.z)>.75){goTo(Mp,[[Math.max(.2,advM/vM),nx,nz]],true);Mp.path.rollOut=true;}}
    }
    if(Hb&&Hb!==Mp&&Hb.spd>1.2&&!activePath(Hb)){
      if(ball.owner===Hb)ball.hold=false;
      const[bx,bz]=unitV(Hb.ivx??Hb.vx,Hb.ivz??Hb.vz),vB=clamp(Hb.spd-.35,1.8,4.8);
      const advB=Math.min(vB*du,Math.max(.3,Math.hypot(Hb.x,Hb.z)-2.5));
      if(advB>.25){goTo(Hb,[[du,clamp(Hb.x+bx*advB,-6.6,6.6),clamp(Hb.z+bz*advB,-24,.5)]],true);Hb.path.rollOut=true;}
    }
  }
  later(du,()=>defRun(res,finish));}
function defRun(res,finish){const Mp=role('M'),Hb=ball.owner||role('B'),H=Hd;
  const bad=()=>{flash('Korb für die anderen',TRY_COL);sfx.bad();finish(.7);},good=t=>{flash(t,'#7ff0ad');sfx.good();defCheer();};
  const withM=fn=>ball.owner===Mp?fn():passTo(Mp,fn);
  const dribble=P=>{if(ball.owner===P)ball.hold=false;}; // wer mit dem Ball läuft, dribbelt
  if(res==='stopDrive'){const D=Hb;dribble(D);const gap=Math.hypot(H.x-D.x,H.z-D.z),k=Math.max(0,1-.9/(gap||1)),tx=lerp(D.x,H.x,k),tz=lerp(D.z,H.z,k),rem=Math.hypot(tx-D.x,tz-D.z);
    const vx=D.ivx??D.vx,vz=D.ivz??D.vz,sp0=Math.hypot(vx,vz);
    let t;
    if(sp0>1.5&&rem<sp0*.28){
      const[ux,uz]=unitV(rem>.05?tx-D.x:vx,rem>.05?tz-D.z:vz);
      const dc=Math.max(rem,Math.min(.65,sp0*.14)),tCoast=2*dc/sp0;
      setPath(D,[[0,D.x,D.z],[tCoast,D.x+ux*dc,D.z+uz*dc]],true);D.path.coast=true;
      t=Math.max(.14,tCoast);
    }else if(rem>.05){
      const du=Math.max(.35,rem/clamp(sp0||D.spd||5.5,3.5,6.5));
      t=goTo(D,[[du,tx,tz]],true);
    }else{
      t=.16;
      if(D.spd>.8){const[ux,uz]=unitV(H.x-D.x,H.z-D.z),dc=Math.min(.28,D.spd*.1);setPath(D,[[0,D.x,D.z],[.22,D.x+ux*dc,D.z+uz*dc]],true);D.path.coast=true;}
    }
    later(Math.max(.05,t-.05),()=>{G.slowT=.45;fly({x:H.x,y:1.15,z:H.z},.16,.03,()=>{act(H,'catch',.45);ball.owner=H;ball.hold=true;good('Gestoppt!');finish(1.2);},{receiver:H});});}
  else if(res==='steal'){const ix=lerp(Hb.x,Mp.x,.6),iz=lerp(Hb.z,Mp.z,.6);const du=goTo(H,[[.32,ix,iz-.1]],true);
    // Nach dem Ballgewinn dribbelt er nach vorn (nicht mit dem Ball an der Brust laufen)
    passTo(H,()=>{G.slowT=.45;good('Abgefangen!');ball.hold=false;goTo(H,[[1.6,ix*.4,-12]],true);finish(1.2);},Math.max(.4,du-PASS_SET),true,.4,Mp);}
  else if(res==='stopShot'||res==='goodClose')withM(()=>{H.armsUp=1.2;act(H,'block',.8);shootFrom(Mp,false,()=>{good('Gut verteidigt!');finish(.7);});});
  else if(res==='openShot')withM(()=>shootFrom(Mp,true,bad));
  else if(res==='passShot')withM(()=>shootFrom(Mp,true,bad));
  else if(res==='driveM'||res==='passDrive')withM(()=>layup(Mp,bad));
  else if(res==='delay'){const D=Hb;dribble(D);const sx=D.x,sz=Math.min(H.z-1.5,D.z+Math.max(1.1,D.spd*.5));
    const dTot=Math.max(.4,sz-D.z),d1=D.spd>2.4?Math.min(dTot*.62,D.spd*.35*.88):0;
    goTo(D,d1>.35?[[.35,sx,D.z+d1],[.9,sx,sz]]:[[.9,sx,sz]],true); // Ballführer bremst weich ab, deine Mitspieler kommen zurück
    goTo(H,[[.6,lerp(H.x,sx,.25),lerp(H.z,sz,.25)]]);
    players.forEach(p=>{if(p.team!=='def'||p===H)return;const tx=p.role==='dB'?sx-Math.sign(sx||1)*.3:p.x*.8,tz=p.role==='dB'?sz+1.2:Math.min(-2.5,p.z+6.5);goTo(p,[[1.1,tx,tz]]);});
    players.forEach(p=>{if(p.team==='off'&&p!==D&&p!==Mp)goTo(p,[[1.1,p.x,p.z+4.5]]);});
    later(1.0,()=>{G.slowT=.4;good('Zeit gewonnen!');finish(1.1);});}
  else if(res==='boxOut'||res==='offReb'){const sc=G.sc,box=res==='boxOut',reb=fn=>{if(sc.rimDone)fn();else sc.reb=fn;};
    if(box){const[u0,u1]=unitV(-H.x,-H.z);goTo(Mp,[[.5,H.x-u0*.74,H.z-u1*.74]]); // läuft in dich hinein und bleibt hinter dir
      reb(()=>{const d=.68,h=BALLF.g*d*d/8;later(d-.34,()=>{H.armsUp=1;act(H,'block',.62);});fly({x:H.x+u0*.15,y:2.05,z:H.z+u1*.15},d,h,()=>{ball.owner=H;ball.hold=true;lowerBall(H,ball.y,.06,.36);if(!(H.jy>.04))act(H,'catch',.3);sfx.catch(H);G.slowT=.4;good('Rebound!');finish(1.2);},{receiver:H});});}
    else{const P=sc.rebAt;goTo(Mp,[[.45,P.x,P.z]],true); // ist vor dem Ball dort
      reb(()=>{const d=.72,h=BALLF.g*d*d/8;later(d-.34,()=>{Mp.armsUp=1;act(Mp,'block',.62);});fly({x:P.x,y:2.05,z:P.z},d,h,()=>{ball.owner=Mp;ball.hold=true;lowerBall(Mp,ball.y,.04,.26);if(!(Mp.jy>.04))act(Mp,'catch',.3);sfx.catch(Mp);
        later(.32,()=>sc.rebFar?shootFrom(Mp,true,bad):layup(Mp,bad));},{receiver:Mp});});}}
  else if(res==='smother'){// kein Dribbling mehr: Der Pass prallt an deinen Händen ab
    H.armsUp=1.4;act(H,'block',.7);later(.16,()=>passTo(H,()=>{G.slowT=.45;good('Ball erobert!');ball.hold=false;goTo(H,[[1.6,H.x*.4,-12]],true);finish(1.2);},.2,true,.25,role(G.sc.cutter)||Mp));}
  else if(res==='pickPass'){const sc=G.sc,C=role(sc.cutter),dC=role('d'+sc.cutter),P=sc.cutTo; // Zeit zum Umschauen: Pass zum Mitspieler, der zum Korb schneidet
    if(dC)goTo(dC,[[1.0,lerp(dC.x,P.x,.5),lerp(dC.z,P.z,.5)-.8]]);
    // Wie passOk: erst fangen, dann aus dem Lauf abspringen
    let caught=false,ready=false;const go=()=>{if(caught&&ready)layShot(C,bad);};
    runLay(C,P.x,P.z,()=>{ready=true;go();},.3+PASS_SET+passT(Math.hypot(C.x-Hb.x,C.z-Hb.z))+.2);
    later(.3,()=>passTo(C,()=>later(.05,()=>{caught=true;go();}),undefined,false));}
  else if(res==='pullB'){const D=Hb;dribble(D);const tx=D.x*.4,tz=-5.3,du=Math.max(.5,Math.hypot(tx-D.x,tz-D.z)/6),t=goTo(D,[[du,tx,tz]],true);later(t,()=>shootFrom(D,true,bad));}
  else layup(Hb,bad);}

const POS={pg:{name:'Aufbau (Point Guard)',short:'Aufbau',num:1,at:[30,37]},wing:{name:'Flügel',short:'Flügel',num:3,at:[11,27]},center:{name:'Center',short:'Center',num:5,at:[14.5,12.5]},def:{name:'Verteidigung',short:'Abwehr',num:'V',at:[30,26],red:true},mix:{name:'Trainingsthema',short:'Thema',num:'T',at:[30,26]}};

// Hilfe beim zweiten Durchbruch. Der Startwert bestimmt, wie früh die
// Verteidiger den Ball sehen. Ob sie helfen können, entscheidet der Laufweg.
function reactToDrive(sc){
  const read=sc.driveRead;
  if(!read||read.done||ball.owner!==Hd||G.t<sc.T*.22)return;
  const [ux,uz]=unitV(-Hd.x,-Hd.z);
  if(Hd.vx*ux+Hd.vz*uz<.6)return;
  read.done=true;
  const end=pathEnd(Hd),spot=pt(end.x+ux*1.05,end.z+uz*1.05);
  const time=sc.T-Hd.pt;
  let best=null;
  for(const p of players){
    const D=GUARD[p.role];
    if(!p.sel||!D||D===role('dH'))continue;
    const dist=Math.hypot(D.x-spot.x,D.z-spot.z);
    const turn=Math.max(0,(D.vx*(D.x-spot.x)+D.vz*(D.z-spot.z))/(dist||1));
    const wait=Math.max(.01,read.look[D.role]-Hd.pt);
    const need=wait+.15+dist/4.5+turn*.06;
    if(!best||need<best.need)best={D,need,wait};
  }
  if(!best)return;
  const {D,need,wait}=best;
  const path=[[0,D.x,D.z],[wait,D.x,D.z]];
  // Eine knappe Verspätung bleibt im Standbild sichtbar. Bei großem
  // Rückstand lohnt sich der volle Lauf nicht mehr.
  if(need<=time+.06){
    // Wer erst spät ankommt, stoppt seitlich statt in den Ballführer zu laufen.
    const side=Math.sign((D.x-spot.x)*uz-(D.z-spot.z)*ux);
    const gap=side*clamp((need-time+.18)*5,0,1.15);
    path.push([need,spot.x+uz*gap,spot.z-ux*gap]);
    sc.helper=D.role;
  }else{
    // Bei zu wenig Zeit kurz Hilfe antäuschen und die Zuordnung halten.
    const left=time-wait;
    if(left<.45)return;
    const u=Math.min(.35,.38*left/(need-wait));
    path.push([wait+left*.42,lerp(D.x,spot.x,u),lerp(D.z,spot.z,u)],[time,D.x,D.z]);
    sc.fake=true;
  }
  setPath(D,path,true);
}

// Im Standbild zählt der tatsächlich geschlossene Weg, auch nach Ausweichen.
// Breite in Metern quer zur Verbindung vom Ballführer zum Korb.
function readDrive(sc){
  const [ux,uz]=unitV(-Hd.x,-Hd.z);
  const defenders=players.filter(p=>p.team==='def');
  const lane=D=>{
    const x=D.x-Hd.x,z=D.z-Hd.z,along=x*ux+z*uz;
    return along>.12&&along<Math.hypot(Hd.x,Hd.z)?Math.abs(x*uz-z*ux):Infinity;
  };
  const width=Math.min(...defenders.map(lane));
  const targets=players.filter(p=>p.sel&&GUARD[p.role]).map(p=>{
    const [dx,dz]=unitV(p.x-Hd.x,p.z-Hd.z),length=Math.hypot(p.x-Hd.x,p.z-Hd.z);
    let room=Infinity,gap=Infinity;
    for(const D of defenders){
      room=Math.min(room,Math.hypot(p.x-D.x,p.z-D.z));
      const x=D.x-Hd.x,z=D.z-Hd.z,t=x*dx+z*dz;
      if(t>.4&&t<length-.25)gap=Math.min(gap,Math.abs(x*dz-z*dx));
    }
    return {p,room,gap,help:lane(GUARD[p.role]),choice:'pass:'+p.role};
  });
  const open=targets.filter(t=>t.room>1.65&&t.gap>.42&&t.help<1.35);
  open.sort((a,b)=>a.help-b.help);
  const choices=open.map(t=>t.choice);
  if(width>=.9)choices.push('drive');
  // Ist der direkte Weg zu und die Hilfe abgesichert, den Angriff außen neu aufbauen.
  const reset=!choices.length;
  if(reset){
    const safety=t=>Math.min(t.gap/.42,t.room/1.65);
    const best=Math.max(...targets.map(safety));
    for(const t of targets)if(safety(t)>=best-.05)choices.push(t.choice);
  }
  sc.driveRead.choices=choices;
  sc.driveRead.reset=reset;
  sc.notes={};
  for(const t of targets)if(t.gap<=.42)sc.notes[t.choice]='Der Passweg war zugestellt. Schau auch zwischen dich und deinen Mitspieler.';
  const primary=width>1.05?'drive':choices[0];
  setFollowAnswer(sc,primary);
  sc.rule=reset?VOICE.r_ptrail_hold:sc.ans==='drive'?RULE_LAY:RULE_KICK;
  sc.why=reset?'Die Abwehr ist zurück. Über '+choiceName(sc.ans)+' kannst du neu aufbauen.':
    sc.ans==='drive'?'Die Hilfe ist nicht rechtzeitig im Weg. Du kannst direkt zum Korb ziehen.':
    'Die Hilfe schließt den Weg zum Korb. Frei bleibt '+role(sc.ans.slice(5)).name+'.';
  if(choices.length>1){
    if(!reset)sc.rule=VOICE.r_backdoor_gap;
    sc.why='Hier gibt es mehrere gute Lösungen. '+choices.map(choiceName).join(' oder ')+'.';
  }
}

// Nach dem Abspiel zählt, ob dein Verteidiger die ersten Schritte zum Korb versperrt.
function readCut(sc){
  const D=role('dH'),[ux,uz]=unitV(-Hd.x,-Hd.z);
  const x=D.x-Hd.x,z=D.z-Hd.z,along=x*ux+z*uz;
  const gap=along>0&&along<2.8?Math.abs(x*uz-z*ux):Infinity;
  sc.cutRead.choices=gap<.8?['shot']:gap>1.05?['drive']:['drive','shot'];
  setFollowAnswer(sc,gap<.95?'shot':'drive');
  const cut=sc.ans==='drive';
  sc.why=cut?'Dein Verteidiger lässt dir den Weg zum Korb. Schneide hinter ihm zum Korb und biete dich an.':
    'Dein Verteidiger bleibt zwischen dir und dem Korb. Zieh ihn nach außen und mach Platz für deinen Mitspieler.';
  if(sc.cutRead.choices.length>1){
    sc.why='Dein Verteidiger steht seitlich versetzt. Du kannst an ihm vorbeischneiden oder ihn nach außen ziehen.';
  }
}

function setFollowAnswer(sc,choice){
  const options=sc.driveRead||sc.cutRead;
  if(!options?.choices.includes(choice))return;
  sc.ans=choice;
  if(sc.cutRead){
    sc.lz=lzOf('give',choice==='drive'?'cut':'stay',choice,true);
    sc.rule=choice==='drive'?VOICE.r_give_cut:VOICE.r_give_stay;
  }else{
    sc.lz=lzOf('dkick',choice==='drive'?'lay':'kickL',choice,false);
    sc.helper=choice==='drive'||options.reset?null:GUARD[choice.slice(5)].role;
  }
}

// Erst Strecke gutmachen, dann vor dem Werfer mit kurzen Schritten abbremsen.
function closeOut(D,X,delay){
  const e=pathEnd(X),[ux,uz]=unitV(-e.x,-e.z);
  const end=pt(e.x+ux*1.1,e.z+uz*1.1);
  const d=Math.hypot(end.x-D.x,end.z-D.z);
  if(d<.15)return;
  const steps=[[delay,D.x,D.z]];
  const run=Math.max(0,d-.95);
  if(run>.1)steps.push([delay+run/5.2,lerp(D.x,end.x,run/d),lerp(D.z,end.z,run/d)]);
  steps.push([delay+run/5.2+Math.min(.42,d/2.3),end.x,end.z]);
  goTo(D,steps,true);
}
// Close-out nach dem richtigen Pass: Der Verteidiger reagiert erst, wenn der Ball unterwegs ist, und kommt knapp zu spät.
// Beim Abwurf (release, Sekunden ab jetzt) fehlen ihm noch OPEN_GAP Meter, sonst wäre der freie Mitspieler wieder gedeckt.
const OPEN_GAP=2.4;
function lateCloseOut(D,X,release){
  const e=pathEnd(X),react=.34+.12*ownPace(D,3),k=react*.5;
  const vx=D.ivx??D.vx,vz=D.ivz??D.vz;
  const a=pt(D.x+vx*k,D.z+vz*k),[ux,uz]=unitV(-e.x,-e.z),end=pt(e.x+ux*1.1,e.z+uz*1.1);
  const d=Math.hypot(a.x-e.x,a.z-e.z),steps=[[react,a.x,a.z]];
  let vIn=0,from=a;
  if(d>OPEN_GAP+.1){
    const f=OPEN_GAP/d,b=pt(lerp(e.x,a.x,f),lerp(e.z,a.z,f));
    const distS=Math.hypot(b.x-a.x,b.z-a.z),dtS=Math.max(.18,release-react);
    const vAvg=distS/dtS,chopT=.26;
    if(dtS>chopT+.22&&vAvg>3.3){
      const dChop=clamp(chopT*lerp(2.7,vAvg,.42),.55,distS*.45),d1=distS-dChop,dt1=dtS-chopT;
      const need1=Math.max(d1/RUN_MAX+.145,d1*4/3/RUN_MAX),need2=Math.max(dChop/RUN_MAX+.145,dChop*4/3/RUN_MAX);
      if(dt1>=need1&&chopT>=need2){
        const frac=d1/distS;
        steps.push([release-chopT,lerp(a.x,b.x,frac),lerp(a.z,b.z,frac)]);
        vIn=dChop/chopT;
      }
    }
    if(!vIn)vIn=distS/Math.max(dtS,Math.max(distS/RUN_MAX+.14,distS*4/3/RUN_MAX));
    steps.push([release,b.x,b.z]);
    from=b;
  }else steps.push([release,a.x,a.z]);
  const distEnd=Math.hypot(end.x-from.x,end.z-from.z);
  const minPost=Math.max(.26,distEnd/RUN_MAX+.145);
  const tPost=vIn>2.2?clamp(distEnd/Math.max(2.2,vIn*.82),minPost,.55):.5;
  steps.push([release+tPost,end.x,end.z]);
  goTo(D,steps,true);
  later(release-.05,()=>{D.armsUp=.5;});
}
