/* ---------- animated ECG rhythm strips ----------
   Usage: <canvas class="ecg" data-r="vt" data-sec="6" data-h="260" data-hr="180" data-lead="II" data-theme="paper"></canvas>
   Synthetic, looping waveforms at 25 mm/s, 10 mm/mV. Monitor-style sweep; only the strip on the active slide animates.
   Print draws a static strip. Rhythm list: see R below.
   Optional: data-sync draws a dashed sync marker on every QRS · data-hrseq="0:180,4.7:---,6.6:71" changes the HR readout as the sweep passes each time (s, within the loop) · data-evt="3:Adenosine" draws a dashed event line with a label. */
(function(){
const FS=250; // samples per second
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function G(a,t,mu,sd,amp){ // add gaussian into array a (periodic)
  const L=a.length,c=Math.round(mu*FS),w=Math.ceil(sd*FS*4);
  for(let i=-w;i<=w;i++){const k=((c+i)%L+L)%L,x=(c+i)/FS-mu;a[k]+=amp*Math.exp(-x*x/(2*sd*sd))}
}
let MRK=null;function QM(t){if(MRK)MRK.push(t)} // QRS peak times, for the sync markers (data-sync)
/* waveform pieces */
function P(a,t,o={}){const amp=(o.amp??.15)*(o.inv?-1:1);G(a,t,t,o.sd??.022,amp);if(o.notch){G(a,t,t+.035,.018,amp*.8)}}
function N(a,t,rr=.8,o={}){ // narrow QRS + T, t = QRS onset
  const k=o.amp??1;QM(t+.04);
  G(a,t,t+.012,.007,-.08*k);G(a,t,t+.04,.009,1.1*k);G(a,t,t+.063,.009,-.25*k);
  if(o.noT)return;
  const qt=Math.min(.42,.39*Math.sqrt(rr)),ta=(o.tAmp??.28)*(o.tInv?-1:1);
  G(a,t,t+qt-.09,.045,ta*.85);G(a,t,t+qt-.03,.03,ta*.45);
}
function W(a,t,rr=.8,o={}){ // wide (ventricular) QRS + discordant T
  const k=(o.amp??1)*(o.neg?-1:1);QM(t+.05);
  G(a,t,t+.05,.026,1.15*k);G(a,t,t+.12,.03,-.5*k);
  if(o.noT)return;
  const qt=Math.min(.46,.42*Math.sqrt(rr));
  G(a,t,t+qt-.08,.06,-.38*k);
}
let SPK=null;function SPIKE(a,t){if(SPK)SPK.push(t)} // pacer spikes are drawn as straight vertical lines (see draw)
function WRS(a,t,rr=.8,o={}){ // wide rS complex: small r, deep S, upright (discordant) T
  const k=o.amp??1;G(a,t,t+.03,.012,.22*k);G(a,t,t+.09,.032,-1.05*k);
  const qt=Math.min(.46,.42*Math.sqrt(rr));G(a,t,t+qt-.07,.065,.42*k)}
function QS(a,t,rr=.8,o={}){ // paced beat: narrow-ish QS (entirely negative) running straight into upright T
  const k=o.amp??1;G(a,t,t+.05,.02,-1.1*k);G(a,t,t+.1,.018,-.2*k);const qt=Math.min(.44,.4*Math.sqrt(rr));G(a,t,t+qt-.08,.055,.42*k)}
function WRT(a,t,rr=.8,o={}){ // wide monophasic R running straight into an inverted T (no S)
  const k=o.amp??1;G(a,t,t+.07,.035,1.15*k);const qt=Math.min(.46,.42*Math.sqrt(rr));G(a,t,t+qt-.1,.075,-.45*k)}
function wander(a,amp,seed){const L=a.length/FS,r=rng(seed),k1=Math.max(1,Math.round(L/4)),k2=k1+1,p1=r()*6.28,p2=r()*6.28;
  for(let i=0;i<a.length;i++){const t=i/FS;a[i]+=amp*(Math.sin(2*Math.PI*k1*t/L+p1)+.5*Math.sin(2*Math.PI*k2*t/L+p2))}}
function noise(a,amp,seed){const r=rng(seed);let v=0;for(let i=0;i<a.length;i++){v=.6*v+.4*(r()-.5);a[i]+=amp*v}}
function fib(a,amp,fLo,fHi,n,seed){ // sum of sinusoids, periodic over L
  const L=a.length/FS,r=rng(seed);
  for(let j=0;j<n;j++){const f=Math.round((fLo+(fHi-fLo)*r())*L)/L,ph=r()*6.28,am=amp*(.5+r()),mk=Math.max(1,Math.round(L/(2+3*r()))),mp=r()*6.28;
    for(let i=0;i<a.length;i++){const t=i/FS;a[i]+=am*(.55+.45*Math.sin(2*Math.PI*mk*t/L+mp))*Math.sin(2*Math.PI*f*t+ph)}}
}
function arr(L){return new Float32Array(Math.round(L*FS))}
function regular(rr,n,beat){const L=rr*n,a=arr(L);for(let i=0;i<n;i++)beat(a,i*rr,rr);return a}
function irregular(mean,spread,L,seed){ // RR list summing exactly to L
  const r=rng(seed),x=[];let s=0;while(s<L){const v=mean*(1-spread+2*spread*r());x.push(v);s+=v}
  const k=L/s;return x.map(v=>v*k)
}

const R={
  nsr:()=>regular(.8,10,(a,t,rr)=>{P(a,t,{});N(a,t+.105,rr)}),
  stemi:()=>regular(.78,10,(a,t,rr)=>{P(a,t,{});N(a,t+.105,rr,{noT:1});G(a,t,t+.19,.03,.5);G(a,t,t+.25,.04,.55);G(a,t,t+.33,.055,.45)}),
  sb:()=>regular(1.25,6,(a,t,rr)=>{P(a,t);N(a,t+.105,rr)}),
  st:()=>regular(.48,16,(a,t,rr)=>{P(a,t);N(a,t+.1,rr)}),
  at:()=>regular(.48,16,(a,t,rr)=>{P(a,t+.02,{amp:.13,inv:true,sd:.017});N(a,t+.13,rr,{tAmp:.2})}),
  mat:()=>{const L=8,a=arr(L),rrs=irregular(.55,.28,L,7);let t=0;const sh=[{},{inv:true,amp:.1},{notch:true,amp:.09},{amp:.22,sd:.018},{inv:true,amp:.14,sd:.03}];
    rrs.forEach((rr,i)=>{P(a,t,sh[i%5]);N(a,t+.1+.03*(i%3),rr);t+=rr});return a},
  psvt:()=>regular(1/3,24,(a,t,rr)=>{N(a,t,rr,{tAmp:.22});P(a,t+.1,{inv:true,amp:.07,sd:.012})}),
  afl41:()=>{const a=regular(.8,10,(a,t,rr)=>N(a,t+.07,rr,{tAmp:.0001,noT:true}));flutter(a);return a},
  afl21:()=>{const a=regular(.4,20,(a,t,rr)=>N(a,t+.07,rr,{noT:true}));flutter(a);return a},
  afl_var:()=>{const fw=.2,seq=[2,3,5,2,4,3,6,2,3,4],L=fw*seq.reduce((x,y)=>x+y,0),a=arr(L);let k=0;seq.forEach(n=>{N(a,k*fw+.07,n*fw,{noT:n<3,tAmp:.15});k+=n});flutter(a);return a},
  af_rvr:()=>afib(.46,.3,8,3),
  af_wpw:()=>{const L=8,a=arr(L),r=rng(41),rrs=irregular(.27,.42,L,41);let t=0; // pre-excited AF: very fast, irregular, wide QRS of varying shape
    rrs.forEach(rr=>{if(r()<.18)N(a,t,rr,{amp:.85,noT:true});else{const k=.65+.65*r();QM(t+.05);G(a,t,t+.05,.02+.014*r(),1.15*k);G(a,t,t+.11,.024,-.35*k);G(a,t,t+.19,.045,-.22*k)}t+=rr});
    fib(a,.02,5,8,4,42);noise(a,.012,43);return a},
  af_irr:()=>afib(.45,.48,8,13), // AF with RVR, more visibly irregular RR (classification slide)
  af_mvr:()=>afib(.75,.35,9,5),
  af_svr:()=>afib(1.3,.25,10.4,11),
  vt:()=>regular(1/3,24,(a,t,rr)=>W(a,t,rr,{amp:1.05})),
  vt_neg:()=>{const L=8,a=arr(L);for(let i=0;i<22;i++)WRS(a,i*8/22,8/22,{amp:.9});for(let t=.2;t<L-1e-6;t+=.8)P(a,t,{amp:.18,sd:.02});return a},
  tdp_sls:()=>{const L=10,a=arr(L);const lq={tAmp:.42};
    // sinus with long QT, PVC (short), compensatory pause (long), sinus beat with longer QT, R-on-T PVC (short) -> TdP run
    P(a,0);N(a,.12,1.1,{tAmp:.42});G(a,0,.12+.52,.07,.18);
    P(a,1.1);N(a,1.22,1.1,{tAmp:.42});G(a,0,1.22+.52,.07,.18);
    W(a,1.85,.6,{amp:1});                  // short: PVC
    P(a,3.05);N(a,3.17,1.4,{tAmp:.5});G(a,0,3.17+.6,.08,.25); // long pause -> long QT
    const s0=3.95;                          // short: R-on-T
    for(let i=0;i<a.length;i++){const t=i/FS-s0;if(t<0||t>4.2)continue;const env=Math.sin(Math.PI*Math.min(t,4)/2)*Math.min(1,t/.3)*(t>4?Math.max(0,1-(t-4)/.2):1);a[i]+=.95*env*Math.sin(2*Math.PI*4.3*t)}
    P(a,8.6);N(a,8.72,1.2,{tAmp:.42});return a},
  vt_slow:()=>regular(.4,20,(a,t,rr)=>W(a,t,rr,{amp:1})),
  vf_coarse:()=>{const a=arr(8);fib(a,.2,2.2,9.5,11,21);fib(a,.08,9,14,5,22);wander(a,.08,2);noise(a,.05,23);return a},
  vf_fine:()=>{const a=arr(8);fib(a,.035,4,9,7,31);wander(a,.025,3);noise(a,.015,4);return a},
  tdp:()=>{const L=8,a=arr(L);for(let i=0;i<a.length;i++){const t=i/FS,env=Math.sin(Math.PI*t/2),c=Math.sin(2*Math.PI*4.25*t);a[i]+=.9*env*(c+.25*Math.sin(4*Math.PI*4.25*t+.6))}return a},
  asystole:()=>{const a=arr(8);wander(a,.03,9);noise(a,.012,10);return a},
  pea:()=>regular(1,8,(a,t,rr)=>{P(a,t,{amp:.08});N(a,t+.12,rr,{amp:.55,tAmp:.12})}),
  ivr:()=>regular(1.7,4,(a,t,rr)=>WRS(a,t,rr)),
  aivr:()=>regular(.75,10,(a,t,rr)=>WRT(a,t,rr)),
  npjt:()=>regular(.57,14,(a,t,rr)=>{N(a,t,rr,{tAmp:.24});P(a,t+.1,{inv:true,amp:.09,sd:.018})}),
  jet:()=>{const L=8.6,a=arr(L);for(let t=0;t<L-1e-6;t+=.4)N(a,t+.05,.4,{tAmp:.18});for(let t=0;t<L-1e-6;t+=.86)P(a,t+.33,{amp:.13});return a},
  junc:()=>regular(1.2,6,(a,t,rr)=>{N(a,t,rr);P(a,t+.1,{inv:true,amp:.08,sd:.018})}),
  avb1:()=>regular(.86,9,(a,t,rr)=>{P(a,t);N(a,t+.26,rr)}),
  wenck:()=>{const pp=.75,L=9,a=arr(L),pr=[.12,.22,.3];for(let c=0;c<3;c++)for(let j=0;j<4;j++){const t=c*3+j*pp;P(a,t);if(j<3)N(a,t+pr[j],pp)}return a},
  mobitz2:()=>{const pp=.75,L=9,a=arr(L);for(let c=0;c<3;c++)for(let j=0;j<4;j++){const t=c*3+j*pp;P(a,t);if(j<3)N(a,t+.12,pp,{})}return a},
  avb3n:()=>{const L=18,a=arr(L);for(let t=0;t<L-1e-6;t+=.72)P(a,t+.1);for(let t=0;t<L-1e-6;t+=1.5)N(a,t+.4,1.5);return a},
  avb3w:()=>{const L=6.8,a=arr(L);for(let t=0;t<L-1e-6;t+=.68)P(a,t+.05);for(let t=0;t<L-1e-6;t+=1.7)WRS(a,t+.5,1.7);return a},
  sb_bbb:()=>regular(1.3,6,(a,t,rr)=>{P(a,t);W(a,t+.12,rr,{amp:.9})}),
  pace_v:()=>regular(.86,9,(a,t,rr)=>{SPIKE(a,t+.02);QS(a,t+.02,rr)}),
  pace_dual:()=>regular(.86,9,(a,t,rr)=>{SPIKE(a,t+.01);P(a,t+.065,{amp:.12});SPIKE(a,t+.19);QS(a,t+.19,rr)}),
  af_fast:()=>afib(.34,.28,8,17),
  psvt_conv:()=>{const L=10,a=arr(L);let t=0;for(let i=0;i<14;i++){N(a,t,1/3,{tAmp:.22});t+=1/3}t+=1.6;while(t<L-.8){P(a,t);N(a,t+.115,.85);t+=.85}return a},
  afl_reveal:()=>{const L=8,a=arr(L);for(let t=.07;t<L;t+=.4){if(t>3.6&&t<6.4)continue;N(a,t,.4,{noT:true})}flutter(a);return a},
  hyperk:()=>regular(.88,9,(a,t,rr)=>{P(a,t+.05,{amp:.38,sd:.032});G(a,t,t+.33,.01,.2);G(a,t,t+.41,.022,-1.35);G(a,t,t+.465,.022,-.45);G(a,t,t+.66,.042,.95);G(a,t,t+.59,.03,.1)}),
  hyperk_sb:()=>regular(1.5,5,(a,t,rr)=>{P(a,t+.05,{amp:.38,sd:.032});G(a,t,t+.33,.01,.2);G(a,t,t+.41,.022,-1.35);G(a,t,t+.465,.022,-.45);G(a,t,t+.66,.042,.95);G(a,t,t+.59,.03,.1)}),
  stemi_sb:()=>regular(1.25,6,(a,t,rr)=>{P(a,t,{});N(a,t+.105,rr,{noT:1});G(a,t,t+.19,.03,.5);G(a,t,t+.25,.04,.55);G(a,t,t+.33,.055,.45)}),
  hyperk_sine:()=>regular(.75,10,(a,t,rr)=>{G(a,t,t+.08,.05,.9);G(a,t,t+.25,.07,-.7);G(a,t,t+.47,.07,.75)}),
  sarrest:()=>{const L=9.9,a=arr(L);[0,1.3,2.6,6,7.3,8.6].forEach(t=>{P(a,t);N(a,t+.105,1.3)});return a},
  avb1_sb:()=>regular(1.3,7,(a,t,rr)=>{P(a,t);N(a,t+.26,rr)}),
  mobitz2_sb:()=>{const pp=1,L=12,a=arr(L);for(let c=0;c<3;c++)for(let j=0;j<4;j++){const t=c*4+j*pp;P(a,t);if(j<3)N(a,t+.14,pp,{})}return a},
  wenck_sb:()=>{const pp=1.1,L=13.2,a=arr(L),pr=[.14,.26,.36];for(let c=0;c<3;c++)for(let j=0;j<4;j++){const t=c*4.4+j*pp;P(a,t);if(j<3)N(a,t+pr[j],pp)}return a},
  apc:()=>{const L=6.1,a=arr(L);[0,.8,1.6,2.9,3.7,4.5,5.3].forEach(t=>{P(a,t);N(a,t+.105,.8)});P(a,2.1,{inv:true,amp:.11,sd:.018});N(a,2.21,.6);return a},
  vpc:()=>{const L=6.4,a=arr(L);[0,.8,1.6,3.2,4.0,4.8,5.6].forEach(t=>{P(a,t);N(a,t+.105,.8)});W(a,2.05,1,{amp:1.1});P(a,2.4);return a},
};
function flutter(a){const fw=.2,n=Math.round(a.length/FS/fw);for(let i=0;i<a.length;i++){const ph=((i/FS)/fw)%1;a[i]+=-.22*(ph<.75?(.5-ph/.75):(-.5+(ph-.75)/.25))}}
function afib(mean,spread,L,seed){const a=arr(L),rrs=irregular(mean,spread,L,seed);let t=0;rrs.forEach(rr=>{N(a,t,rr,{tAmp:.22});t+=rr});fib(a,.035,5,8,5,seed+1);noise(a,.015,seed+2);return a}

const cache={},rng_={},spk={},mrk={};
function range(k){ // robust min/max (ignores single-sample pacer spikes)
  if(!rng_[k]){const d=data(k),n=d.length,m=new Float32Array(n);
    for(let i=0;i<n;i++)m[i]=d[i]; // median-5 drops pacer spikes
    let lo=1e9,hi=-1e9;for(let i=0;i<n;i++){if(m[i]<lo)lo=m[i];if(m[i]>hi)hi=m[i]}const pad=(hi-lo)*.06;rng_[k]=[lo-pad,hi+pad]}return rng_[k]}
function data(k){if(!cache[k]){SPK=[];MRK=[];const a=(R[k]||R.nsr)();spk[k]=SPK;SPK=null;mrk[k]=MRK;MRK=null;if(k!=="asystole"&&!k.startsWith("vf"))noise(a,.008,k.length*13);cache[k]=a}return cache[k]}

function parseSeq(v){return v?v.split(",").map(x=>{const i=x.indexOf(":");return{t:+x.slice(0,i),s:x.slice(i+1).trim()}}):[]}
const THEME={
  monitor:{sync:"rgba(255,255,255,.6)",evt:"#ffc94d",bg:"#0a1322",sm:"rgba(80,220,140,.07)",lg:"rgba(80,220,140,.17)",tr:"#3dff8f",glow:"rgba(61,255,143,.55)",tx:"#3dff8f",tx2:"#7f93b5"},
  paper:{sync:"rgba(20,40,75,.55)",evt:"#a86a00",bg:"#fffafa",sm:"#f5d2d2",lg:"#e3a1a1",tr:"#14284b",glow:null,tx:"#b3122e",tx2:"#8a7f7f"}
};
const strips=[];
function Strip(c){
  this.c=c;this.ctx=c.getContext("2d");this.key=c.dataset.r||"nsr";this.d=data(this.key);
  this.sec=+(c.dataset.sec||6);this.h=+(c.dataset.h||240);this.th=THEME[c.dataset.theme||"monitor"];
  this.k=0;this.t0=null;this.w=0;c.style.height=this.h+"px";c.style.width="100%";c.style.display="block";
}
Strip.prototype.size=function(){
  const w=this.c.clientWidth;if(!w)return false;
  if(w!==this.w){const r=Math.min(3,(window.devicePixelRatio||1)*1.5);this.w=w;this.c.width=Math.round(w*r);this.c.height=Math.round(this.h*r);this.ctx.setTransform(r,0,0,r,0,0)}
  return true
};
Strip.prototype.val=function(t){const a=this.d,L=a.length,i=((Math.floor(t*FS))%L+L)%L;return a[i]};
Strip.prototype.draw=function(mode,el){ /* mode: "static" full strip (print) · "hidden" grid only · "live" sweep frozen or running at elapsed el (s) */
  const stat=mode==="static",hid=mode==="hidden";
  if(!this.size())return;
  const g=this.ctx,W=this.w,H=this.h,th=this.th,mm=W/(this.sec*25),pps=25*mm;
  /* auto-fit: keep 10 mm/mV when the trace fits; otherwise reduce gain so nothing is cut off */
  const [lo,hi]=range(this.key),top=this.c.dataset.lead===" "&&!this.c.dataset.hr&&!this.c.dataset.label?8:38,bot=8,avail=H-top-bot;
  const span=Math.max(.3,hi-lo);let gain=10;if(span*10*mm>avail)gain=avail/(span*mm);
  const base=top+(avail-span*gain*mm)/2+hi*gain*mm;this.gain=gain;
  g.fillStyle=th.bg;g.fillRect(0,0,W,H);
  g.lineWidth=1;
  for(let i=0,x=0;x<=W;i++,x=i*mm){g.strokeStyle=i%5?th.sm:th.lg;g.beginPath();g.moveTo(x+.5,0);g.lineTo(x+.5,H);g.stroke()}
  for(let i=-60;i<=60;i++){const y=base+i*mm;if(y<0||y>H)continue;g.strokeStyle=i%5?th.sm:th.lg;g.beginPath();g.moveTo(0,y+.5);g.lineTo(W,y+.5);g.stroke()}
  const Tw=this.sec;let cur=W;this.k=0;
  const sync=this.c.dataset.sync!==undefined,evt=parseSeq(this.c.dataset.evt);
  if(mode==="live"){this.k=Math.floor(el/Tw);cur=(el%Tw)*pps}
  const y=t=>base-this.val(t)*gain*mm;
  g.lineJoin="round";g.lineCap="round";g.strokeStyle=th.tr;g.lineWidth=2.4;
  if(th.glow){g.shadowColor=th.glow;g.shadowBlur=6}
  const SP=spk[this.key]||[],L=this.d.length/FS;
  const seg=(x0,x1,k)=>{if(x1<=x0)return;g.beginPath();for(let x=x0;x<=x1;x+=.75){const t=k*Tw+x/pps;x===x0?g.moveTo(x,y(t)):g.lineTo(x,y(t))}g.stroke();
    if(SP.length){const t0=k*Tw+x0/pps,t1=k*Tw+x1/pps;g.save();g.lineWidth=2;g.shadowBlur=0;g.beginPath();
      for(let n=Math.floor(t0/L)-1;n<=Math.ceil(t1/L);n++)for(const ts of SP){const tt=n*L+ts;if(tt<t0||tt>t1)continue;const x=(tt-k*Tw)*pps,yb=y(tt);g.moveTo(Math.round(x)+.5,yb);g.lineTo(Math.round(x)+.5,Math.max(6,yb-Math.min(H*.62,26*mm)))}
      g.stroke();g.restore()}
    const t0=k*Tw+x0/pps,t1=k*Tw+x1/pps,at=(list,fn)=>{for(let n=Math.floor(t0/L)-1;n<=Math.ceil(t1/L);n++)for(const it of list){const tt=n*L+(it.t??it);if(tt>=t0&&tt<=t1)fn((tt-k*Tw)*pps,it)}};
    if(sync){g.save();g.shadowBlur=0;g.strokeStyle=th.sync;g.fillStyle=th.sync;g.lineWidth=1.6;g.setLineDash([6,5]);
      at(mrk[this.key]||[],x=>{const X=Math.round(x)+.5;g.beginPath();g.moveTo(X,top+12);g.lineTo(X,H-4);g.stroke();g.setLineDash([]);g.beginPath();g.moveTo(X-6,top);g.lineTo(X+6,top);g.lineTo(X,top+9);g.fill();g.setLineDash([6,5])});g.restore()}
    if(evt.length){g.save();g.shadowBlur=0;g.strokeStyle=th.evt;g.fillStyle=th.evt;g.lineWidth=2;g.setLineDash([3,4]);g.font="700 17px 'Noto Sans TC','Noto Sans CJK TC',sans-serif";g.textAlign="left";
      at(evt,(x,it)=>{const X=Math.round(x)+.5;g.beginPath();g.moveTo(X,top);g.lineTo(X,H-4);g.stroke();g.fillText("↓ "+it.s,X+6,H-12)});g.restore()}
  };
  if(!hid)seg(0,cur,this.k);
  if(mode==="live"){if(this.k>0)seg(Math.min(W,cur+26),W,this.k-1);
    g.shadowBlur=0;g.fillStyle=th.tr;g.beginPath();g.arc(cur,y(this.k*Tw+cur/pps),3.6,0,7);g.fill()}
  g.shadowBlur=0;
  const c=this.c.dataset;g.font="700 18px 'JetBrains Mono',monospace";g.fillStyle=th.tx2;g.textAlign="left";g.fillText(c.lead||"II",14,26);
  if(hid)return;
  let hrv=c.hr;const hs=parseSeq(c.hrseq);
  if(hs.length&&mode==="live"){const tl=((this.k*Tw+cur/pps)%L+L)%L;hrv=hs[0].s;for(const it of hs)if(it.t<=tl)hrv=it.s}
  if(hrv){g.textAlign="right";g.fillStyle=th.tx;g.font="700 15px 'JetBrains Mono',monospace";g.fillText("HR",W-92,26);g.font="700 30px 'JetBrains Mono',monospace";g.fillText(hrv,W-14,32)}
  if(gain<9.5&&c.autoplay===undefined){g.textAlign="right";g.fillStyle=th.tx2;g.font="700 14px 'JetBrains Mono',monospace";g.fillText((gain).toFixed(1)+" mm/mV",W-12,H-10)}
  if(c.label){g.textAlign="left";g.fillStyle=th.tx;g.font="700 18px 'Noto Sans TC','Noto Sans CJK TC',sans-serif";g.fillText(c.label,54,26)}
};
/* play / pause: every strip starts paused (static strip); the button starts the monitor sweep */
const css=document.createElement("style");
css.textContent=".ecgw{position:relative;display:block}.ecgplay{position:absolute;left:10px;bottom:10px;width:44px;height:44px;border-radius:50%;border:2px solid rgba(61,255,143,.75);background:rgba(10,19,34,.82);color:#3dff8f;font:700 18px/40px system-ui,sans-serif;text-align:center;cursor:pointer;padding:0;z-index:2;transition:transform .12s}.ecgplay:hover{transform:scale(1.1)}.ecgplay.paper{border-color:#b3122e;background:rgba(255,250,250,.9);color:#b3122e}.ecgplay.sm{width:34px;height:34px;font-size:14px;line-height:30px;left:6px;bottom:6px}.ecgplay.idle{left:50%;top:50%;bottom:auto;transform:translate(-50%,-62%);width:auto;height:auto;padding:10px 26px;border-radius:999px;font:700 22px/1.2 'Noto Sans TC',system-ui,sans-serif}.ecgplay.idle:hover{transform:translate(-50%,-62%) scale(1.06)}.ecgplay.idle.sm{padding:5px 16px;font-size:16px;transform:translate(-50%,-50%)}@media print{.ecgplay{display:none}}";
document.head.appendChild(css);
function now_(){return performance.now()/1000}
function elapsed(st){return st.acc+(st.playing&&st.t0!==null?now_()-st.t0:0)}
function setPlay(st,on){
  if(on&&!st.playing){st.started=true;st.t0=now_()}
  if(!on&&st.playing){st.acc=elapsed(st);st.t0=null}
  st.playing=on;
  if(st.btn){st.btn.classList.toggle("idle",!st.started);st.btn.textContent=on?"❚❚":(st.started?"▶":"▶ 播放");st.btn.title=on?"暫停":"播放";st.btn.setAttribute("aria-label",st.btn.title)}}
function init(){document.querySelectorAll("canvas.ecg").forEach(c=>{if(c.__s)return;const st=new Strip(c);c.__s=st;strips.push(st);st.playing=false;st.started=false;st.acc=0;st.t0=null;
  if(c.dataset.static!==undefined)return;
  if(c.dataset.autoplay!==undefined){setPlay(st,true);return}
  const w=document.createElement("span");w.className="ecgw";c.parentNode.insertBefore(w,c);w.appendChild(c);
  const b=document.createElement("button");b.type="button";b.className="ecgplay"+(c.dataset.theme==="paper"?" paper":"")+(st.h<130?" sm":"");w.appendChild(b);st.btn=b;setPlay(st,false);
  b.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();setPlay(st,!st.playing)});
  ["pointerdown","touchstart","touchend"].forEach(t=>b.addEventListener(t,e=>e.stopPropagation(),{passive:true}));
})}
let printing=false;
function loop(now){
  if(!printing)strips.forEach(s=>{if(s.c.offsetParent)s.draw(s.c.dataset.static!==undefined?"static":s.started?"live":"hidden",elapsed(s))});
  requestAnimationFrame(loop);
}
addEventListener("beforeprint",()=>{printing=true;strips.forEach(s=>{const sl=s.c.closest(".slide"),pd=sl&&sl.style.display;if(sl)sl.style.display="block";s.w=0;s.draw("static",0);if(sl)sl.style.display=pd})});
addEventListener("afterprint",()=>{printing=false;strips.forEach(s=>s.w=0)});
/* E: play / pause every strip on the current slide */
addEventListener("keydown",e=>{if(e.key!=="e"&&e.key!=="E")return;const vis=strips.filter(s=>s.btn&&s.c.offsetParent);if(!vis.length)return;const on=vis.some(s=>!s.playing);vis.forEach(s=>setPlay(s,on))});
init();requestAnimationFrame(loop);
function set(c,r,hr){const s=c.__s;if(!s)return;s.key=r;s.d=data(r);if(hr!==undefined)c.dataset.hr=hr;s.acc=0;if(s.playing)s.t0=now_()}
/* rhythm switcher buttons: <a class="rbtn" data-for="canvasId" data-r="vf_coarse" data-hr="---" href="#">VF</a> */
document.addEventListener("click",e=>{const b=e.target.closest(".rbtn");if(!b)return;e.preventDefault();e.stopPropagation();
  const c=document.getElementById(b.dataset.for);if(!c)return;
  if(b.dataset.random!==undefined){const pool=b.dataset.random.split(",");let r;do{r=pool[Math.floor(Math.random()*pool.length)]}while(pool.length>1&&r===c.dataset.r);
    c.dataset.r=r;set(c,r,"");const ans=document.getElementById(b.dataset.ans);if(ans){ans.dataset.r=r;ans.classList.remove("shown")}return}
  c.dataset.r=b.dataset.r;set(c,b.dataset.r,b.dataset.hr||"");
  b.parentNode.querySelectorAll(".rbtn").forEach(x=>x.classList.toggle("on",x===b));
},true);
function reset(c,r){const st=c.__s;if(!st)return;setPlay(st,false);st.started=false;st.acc=0;st.t0=null;if(r)set(c,r,"---");setPlay(st,false)}
window.ECG={init,set,play:(c,on)=>c.__s&&setPlay(c.__s,on!==false),reset,rhythms:Object.keys(R)};
})();
